import crypto from 'node:crypto';
import type { BridgeDevice, BridgeSyncSnapshot, ExoraAccount } from '../shared/types.ts';
import { getDb } from './db.ts';

interface AccountSession {
  accountId: string;
  email: string;
  displayName: string;
  expiresAt: number;
}

const bridgeSessions = new Map<string, AccountSession>();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function getBridgeServerSecret(): Buffer {
  const envSecret = process.env.EXORA_SYNC_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  const db = getDb();
  const row = db
    .prepare('SELECT setting_value FROM app_settings WHERE setting_key = ?')
    .get('bridge_server_key') as { setting_value: string } | undefined;
  if (row) {
    return Buffer.from(JSON.parse(row.setting_value) as string, 'hex');
  }
  const generated = crypto.randomBytes(32);
  db.prepare(
    'INSERT INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
  ).run('bridge_server_key', JSON.stringify(generated.toString('hex')), Date.now());
  return generated;
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function encryptSyncBundle(syncSalt: string, data: unknown): string {
  const key = crypto.scryptSync(getBridgeServerSecret(), Buffer.from(syncSalt, 'hex'), 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encoded = Buffer.from(JSON.stringify(data), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(encoded), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: ciphertext.toString('hex'),
  });
}

function decryptSyncBundle(syncSalt: string, payloadStr: string): unknown {
  const key = crypto.scryptSync(getBridgeServerSecret(), Buffer.from(syncSalt, 'hex'), 32);
  const parsed = JSON.parse(payloadStr) as { iv: string; tag: string; data: string };
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
  const plain = Buffer.concat([decipher.update(Buffer.from(parsed.data, 'hex')), decipher.final()]);
  return JSON.parse(plain.toString('utf8'));
}

export function registerAccount(
  email: string,
  displayName: string,
  password: string
): { token: string; account: ExoraAccount } {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@')) throw new Error('Valid email is required.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM exora_accounts WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;
  if (existing) {
    throw new Error('An EXORA Bridge account already exists for this email.');
  }

  const id = `acc-${crypto.randomUUID()}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const syncSalt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const now = Date.now();

  db.prepare(
    'INSERT INTO exora_accounts (id, email, display_name, password_hash, password_salt, sync_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, normalizedEmail, displayName.trim() || normalizedEmail.split('@')[0], hash, salt, syncSalt, now);

  const token = crypto.randomBytes(32).toString('hex');
  bridgeSessions.set(token, {
    accountId: id,
    email: normalizedEmail,
    displayName: displayName.trim() || normalizedEmail.split('@')[0],
    expiresAt: now + SESSION_TTL_MS,
  });

  return {
    token,
    account: {
      id,
      email: normalizedEmail,
      displayName: displayName.trim() || normalizedEmail.split('@')[0],
      createdAt: now,
    },
  };
}

export function loginAccount(
  email: string,
  password: string
): { token: string; account: ExoraAccount } {
  const normalizedEmail = email.trim().toLowerCase();
  const db = getDb();
  const row = db
    .prepare('SELECT id, email, display_name, password_hash, password_salt, created_at FROM exora_accounts WHERE email = ?')
    .get(normalizedEmail) as
    | {
        id: string;
        email: string;
        display_name: string;
        password_hash: string;
        password_salt: string;
        created_at: number;
      }
    | undefined;

  if (!row) throw new Error('Invalid email or password.');

  const candidate = Buffer.from(hashPassword(password, row.password_salt), 'hex');
  const stored = Buffer.from(row.password_hash, 'hex');
  if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) {
    throw new Error('Invalid email or password.');
  }

  const token = crypto.randomBytes(32).toString('hex');
  bridgeSessions.set(token, {
    accountId: row.id,
    email: row.email,
    displayName: row.display_name,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  return {
    token,
    account: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at,
    },
  };
}

export function logoutAccount(token?: string): void {
  if (token) bridgeSessions.delete(token);
}

export function requireAccountSession(token?: string): AccountSession {
  if (!token) throw new Error('Authentication required.');
  const sess = bridgeSessions.get(token);
  if (!sess || Date.now() > sess.expiresAt) {
    if (token) bridgeSessions.delete(token);
    throw new Error('Session expired. Please sign in to EXORA Bridge again.');
  }
  return sess;
}

export function getBridgeStatus(token: string): {
  account: ExoraAccount;
  devices: BridgeDevice[];
  snapshots: BridgeSyncSnapshot[];
} {
  const sess = requireAccountSession(token);
  const db = getDb();
  const acc = db
    .prepare('SELECT id, email, display_name as displayName, created_at as createdAt FROM exora_accounts WHERE id = ?')
    .get(sess.accountId) as unknown as ExoraAccount;

  const devices = db
    .prepare(
      'SELECT id, device_name as deviceName, platform, last_sync_at as lastSyncAt FROM bridge_devices WHERE account_id = ? ORDER BY last_sync_at DESC'
    )
    .all(sess.accountId) as unknown as BridgeDevice[];

  const snapshots = db
    .prepare(
      'SELECT id, updated_at as updatedAt, device_name as deviceName, platform, bookmark_count as bookmarkCount, tab_count as tabCount, note_count as noteCount FROM bridge_sync_snapshots WHERE account_id = ? ORDER BY updated_at DESC LIMIT 10'
    )
    .all(sess.accountId) as unknown as BridgeSyncSnapshot[];

  return { account: acc, devices, snapshots };
}

export function pushEncryptedSync(
  token: string,
  input: {
    deviceName: string;
    platform: 'windows-x64' | 'android-mobile' | 'web-preview';
    tabs: Array<{ title: string; url: string }>;
  }
): BridgeSyncSnapshot {
  const sess = requireAccountSession(token);
  const db = getDb();
  const acc = db
    .prepare('SELECT sync_salt FROM exora_accounts WHERE id = ?')
    .get(sess.accountId) as { sync_salt: string };

  const bookmarks = db.prepare('SELECT id, title, url, folder_id as folderId, is_favorite as isFavorite FROM bookmarks').all();
  const notes = db.prepare('SELECT id, title, content, source_url as sourceUrl FROM notes').all();
  const workspaces = db.prepare('SELECT id, name, color, startup_urls as startupUrls FROM workspaces').all();

  const bundle = {
    exportedAt: Date.now(),
    tabs: input.tabs,
    bookmarks,
    notes,
    workspaces,
  };

  const encrypted = encryptSyncBundle(acc.sync_salt, bundle);
  const now = Date.now();
  const snapId = `sync-${crypto.randomUUID()}`;

  db.prepare(
    'INSERT INTO bridge_sync_snapshots (id, account_id, device_name, platform, encrypted_bundle, bookmark_count, tab_count, note_count, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    snapId,
    sess.accountId,
    input.deviceName,
    input.platform,
    encrypted,
    bookmarks.length,
    input.tabs.length,
    notes.length,
    now
  );

  const existingDevice = db
    .prepare('SELECT id FROM bridge_devices WHERE account_id = ? AND device_name = ?')
    .get(sess.accountId, input.deviceName) as { id: string } | undefined;

  if (existingDevice) {
    db.prepare('UPDATE bridge_devices SET last_sync_at = ?, platform = ? WHERE id = ?').run(
      now,
      input.platform,
      existingDevice.id
    );
  } else {
    db.prepare(
      'INSERT INTO bridge_devices (id, account_id, device_name, platform, last_sync_at) VALUES (?, ?, ?, ?, ?)'
    ).run(`dev-${crypto.randomUUID()}`, sess.accountId, input.deviceName, input.platform, now);
  }

  return {
    id: snapId,
    updatedAt: now,
    deviceName: input.deviceName,
    platform: input.platform,
    bookmarkCount: bookmarks.length,
    tabCount: input.tabs.length,
    noteCount: notes.length,
  };
}

export function pullEncryptedSync(token: string, snapshotId?: string): {
  snapshotId: string;
  updatedAt: number;
  deviceName: string;
  bundle: {
    tabs: Array<{ title: string; url: string }>;
    bookmarks: Array<{ id: string; title: string; url: string }>;
    notes: Array<{ id: string; title: string; content: string; sourceUrl?: string | null }>;
  };
} {
  const sess = requireAccountSession(token);
  const db = getDb();
  const acc = db
    .prepare('SELECT sync_salt FROM exora_accounts WHERE id = ?')
    .get(sess.accountId) as { sync_salt: string };

  const row = snapshotId
    ? (db
        .prepare(
          'SELECT id, device_name, encrypted_bundle, updated_at FROM bridge_sync_snapshots WHERE id = ? AND account_id = ?'
        )
        .get(snapshotId, sess.accountId) as
        | { id: string; device_name: string; encrypted_bundle: string; updated_at: number }
        | undefined)
    : (db
        .prepare(
          'SELECT id, device_name, encrypted_bundle, updated_at FROM bridge_sync_snapshots WHERE account_id = ? ORDER BY updated_at DESC LIMIT 1'
        )
        .get(sess.accountId) as
        | { id: string; device_name: string; encrypted_bundle: string; updated_at: number }
        | undefined);

  if (!row) {
    throw new Error('No encrypted sync snapshots available yet.');
  }

  const bundle = decryptSyncBundle(acc.sync_salt, row.encrypted_bundle) as {
    tabs: Array<{ title: string; url: string }>;
    bookmarks: Array<{ id: string; title: string; url: string }>;
    notes: Array<{ id: string; title: string; content: string; sourceUrl?: string | null }>;
  };

  return {
    snapshotId: row.id,
    updatedAt: row.updated_at,
    deviceName: row.device_name,
    bundle,
  };
}
