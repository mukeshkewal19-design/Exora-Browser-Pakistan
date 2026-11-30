import crypto from 'node:crypto';
import type { VaultEntryPayload, VaultItemSummary } from '../shared/types.ts';
import { getDb } from './db.ts';

interface VaultSession {
  key: Buffer;
  expiresAt: number;
}

const activeSessions = new Map<string, VaultSession>();

function getSetting(key: string): string | null {
  const db = getDb();
  const row = db
    .prepare('SELECT setting_value FROM app_settings WHERE setting_key = ?')
    .get(key) as { setting_value: string } | undefined;
  return row ? JSON.parse(row.setting_value) : null;
}

function setSetting(key: string, value: unknown): void {
  const db = getDb();
  const now = Date.now();
  db.prepare(
    `INSERT INTO app_settings (setting_key, setting_value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), now);
}

function deriveKey(masterPassword: string, saltHex: string): Buffer {
  return crypto.scryptSync(masterPassword, Buffer.from(saltHex, 'hex'), 32, { N: 16384, r: 8, p: 1 });
}

function encryptPayload(key: Buffer, payload: VaultEntryPayload): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString('hex'),
    tag: authTag.toString('hex'),
    data: encrypted.toString('hex'),
  });
}

function decryptPayload(key: Buffer, encryptedJson: string): VaultEntryPayload {
  const parsed = JSON.parse(encryptedJson) as { iv: string; tag: string; data: string };
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(parsed.data, 'hex')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8')) as VaultEntryPayload;
}

export function isVaultInitialized(): boolean {
  const hash = getSetting('vault_master_hash');
  const salt = getSetting('vault_salt');
  return Boolean(hash && salt);
}

export function initializeVault(masterPassword: string, autoLockMinutes = 15): string {
  if (isVaultInitialized()) {
    throw new Error('Vault is already initialized.');
  }
  if (!masterPassword || masterPassword.length < 8) {
    throw new Error('Master password must be at least 8 characters.');
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const key = deriveKey(masterPassword, saltHex);
  const verificationHash = crypto.createHash('sha256').update(key).digest('hex');

  setSetting('vault_salt', saltHex);
  setSetting('vault_master_hash', verificationHash);

  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    key,
    expiresAt: Date.now() + autoLockMinutes * 60_000,
  });
  return token;
}

export function unlockVault(masterPassword: string, autoLockMinutes = 15): string {
  const saltHex = getSetting('vault_salt');
  const storedHash = getSetting('vault_master_hash');
  if (!saltHex || !storedHash) {
    throw new Error('Vault has not been initialized yet.');
  }

  const key = deriveKey(masterPassword, saltHex);
  const candidateHash = crypto.createHash('sha256').update(key).digest('hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  const candidateBuf = Buffer.from(candidateHash, 'hex');

  if (storedBuf.length !== candidateBuf.length || !crypto.timingSafeEqual(storedBuf, candidateBuf)) {
    throw new Error('Incorrect master password.');
  }

  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    key,
    expiresAt: Date.now() + autoLockMinutes * 60_000,
  });
  return token;
}

export function lockVault(token?: string): void {
  if (token) {
    activeSessions.delete(token);
  }
}

export function getSessionKey(token: string | undefined, autoLockMinutes = 15): Buffer {
  if (!token) {
    throw new Error('Vault is locked. Provide a valid session token.');
  }
  const session = activeSessions.get(token);
  if (!session) {
    throw new Error('Vault session expired or invalid.');
  }
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    throw new Error('Vault locked automatically due to inactivity.');
  }
  session.expiresAt = Date.now() + autoLockMinutes * 60_000;
  return session.key;
}

export function listVaultItems(token: string | undefined, autoLockMinutes = 15): VaultItemSummary[] {
  const key = getSessionKey(token, autoLockMinutes);
  const db = getDb();
  const rows = db
    .prepare('SELECT id, encrypted_payload, encryption_version, created_at, updated_at FROM password_entries ORDER BY updated_at DESC')
    .all() as Array<{
    id: string;
    encrypted_payload: string;
    encryption_version: number;
    created_at: number;
    updated_at: number;
  }>;

  return rows.map((row) => ({
    id: row.id,
    encryptionVersion: row.encryption_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    data: decryptPayload(key, row.encrypted_payload),
  }));
}

export function saveVaultItem(
  token: string | undefined,
  payload: Omit<VaultEntryPayload, 'updatedAt'>,
  id?: string,
  autoLockMinutes = 15
): VaultItemSummary {
  const key = getSessionKey(token, autoLockMinutes);
  const db = getDb();
  const now = Date.now();
  const fullPayload: VaultEntryPayload = { ...payload, updatedAt: now };
  const encrypted = encryptPayload(key, fullPayload);
  const entryId = id || `vault-${crypto.randomUUID()}`;

  const existing = db.prepare('SELECT created_at FROM password_entries WHERE id = ?').get(entryId) as
    | { created_at: number }
    | undefined;

  if (existing) {
    db.prepare(
      'UPDATE password_entries SET encrypted_payload = ?, updated_at = ? WHERE id = ?'
    ).run(encrypted, now, entryId);
    return {
      id: entryId,
      encryptionVersion: 1,
      createdAt: existing.created_at,
      updatedAt: now,
      data: fullPayload,
    };
  }

  db.prepare(
    'INSERT INTO password_entries (id, encrypted_payload, encryption_version, created_at, updated_at) VALUES (?, ?, 1, ?, ?)'
  ).run(entryId, encrypted, now, now);

  return {
    id: entryId,
    encryptionVersion: 1,
    createdAt: now,
    updatedAt: now,
    data: fullPayload,
  };
}

export function deleteVaultItem(token: string | undefined, id: string, autoLockMinutes = 15): void {
  getSessionKey(token, autoLockMinutes);
  const db = getDb();
  db.prepare('DELETE FROM password_entries WHERE id = ?').run(id);
}
