import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { PermissionDecision, PermissionType, TrackingProtectionLevel, VaultItemSummary } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

function generateStrongPassword(length = 18): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

function getStrengthLabel(pw: string): { label: string; score: number } {
  if (!pw) return { label: 'Empty', score: 0 };
  let score = 0;
  if (pw.length >= 10) score += 25;
  if (pw.length >= 16) score += 25;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 20;
  if (/[0-9]/.test(pw)) score += 15;
  if (/[^A-Za-z0-9]/.test(pw)) score += 15;
  if (score >= 85) return { label: 'Strong', score };
  if (score >= 55) return { label: 'Moderate', score };
  return { label: 'Weak', score };
}

export const PasswordVaultPage: React.FC = () => {
  const vaultInitialized = useExoraStore((s) => s.vaultInitialized);
  const setVaultInitialized = useExoraStore((s) => s.setVaultInitialized);
  const vaultToken = useExoraStore((s) => s.vaultToken);
  const setVaultToken = useExoraStore((s) => s.setVaultToken);
  const addToast = useExoraStore((s) => s.addToast);

  const [masterPassword, setMasterPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [items, setItems] = useState<VaultItemSummary[]>([]);
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showPlaintextExportConfirm, setShowPlaintextExportConfirm] = useState(false);

  // Form
  const [entryType, setEntryType] = useState<'credential' | 'note'>('credential');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!vaultToken) return;
    void (async () => {
      try {
        const res = await fetch('/api/vault/items', {
          headers: { Authorization: `Bearer ${vaultToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setItems(data.items || []);
        } else {
          setVaultToken(null);
        }
      } catch {
        addToast('Unable to fetch vault entries.', 'error');
      }
    })();
  }, [vaultToken, setVaultToken, addToast]);

  const handleInitOrUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const endpoint = vaultInitialized ? '/api/vault/unlock' : '/api/vault/init';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ masterPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed');
        return;
      }
      setVaultInitialized(true);
      setVaultToken(data.token);
      setMasterPassword('');
      if (data.items) setItems(data.items);
      addToast(vaultInitialized ? 'Vault unlocked.' : 'Encrypted vault initialized.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach Password Vault.');
    }
  };

  const handleLock = async () => {
    try {
      if (vaultToken) {
        await fetch('/api/vault/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${vaultToken}` },
        });
      }
    } catch {
      // Clear local session regardless
    } finally {
      setVaultToken(null);
      setItems([]);
      setRevealedIds({});
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultToken || !title.trim()) return;
    try {
      const res = await fetch('/api/vault/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${vaultToken}`,
        },
        body: JSON.stringify({
          type: entryType,
          title: title.trim(),
          url: url.trim() || undefined,
          username: username.trim() || undefined,
          password: password || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        addToast('Vault session expired. Unlock again.', 'error');
        setVaultToken(null);
        return;
      }
      const { item } = await res.json();
      setItems((prev) => [item, ...prev]);
      setTitle('');
      setUrl('');
      setUsername('');
      setPassword('');
      setNotes('');
      addToast('Encrypted entry saved to SQLite.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to save vault entry.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!vaultToken) return;
    try {
      const res = await fetch(`/api/vault/items/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${vaultToken}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      addToast('Failed to delete vault record.', 'error');
    }
  };

  const exportPlaintextCsv = () => {
    const header = 'type,title,url,username,password,notes\n';
    const rows = items
      .map((i) =>
        [
          i.data.type,
          i.data.title,
          i.data.url || '',
          i.data.username || '',
          i.data.password || '',
          (i.data.notes || '').replace(/\n/g, ' '),
        ]
          .map((v) => `"${v.replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exora-vault-plaintext-export.csv';
    a.click();
    setShowPlaintextExportConfirm(false);
    addToast('Exported CSV. Securely delete this file immediately after importing elsewhere.', 'warning');
  };

  const strength = getStrengthLabel(password);

  if (!vaultToken) {
    return (
      <div className="max-w-md mx-auto py-16 px-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold">
                {vaultInitialized ? 'Unlock Password Vault' : 'Create Vault Master Password'}
              </h1>
              <p className="text-xs text-slate-500">AES-256-GCM · scrypt key derivation</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {vaultInitialized
              ? 'Enter your master password to decrypt credentials in memory. Passwords are never stored in plaintext.'
              : 'Set a strong master password (minimum 8 characters) to initialize your encrypted local credential vault.'}
          </p>

          <form onSubmit={handleInitOrUnlock} className="space-y-3">
            <input
              type="password"
              value={masterPassword}
              onChange={(e) => setMasterPassword(e.target.value)}
              placeholder="Master password"
              autoFocus
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            {authError && <div className="text-xs text-red-600">{authError}</div>}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Unlock className="w-3.5 h-3.5" />
              {vaultInitialized ? 'Unlock Vault' : 'Initialize Encrypted Vault'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filtered = items.filter((i) => {
    const q = search.toLowerCase();
    return (
      !q ||
      i.data.title.toLowerCase().includes(q) ||
      (i.data.url || '').toLowerCase().includes(q) ||
      (i.data.username || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Password Vault</h1>
          <p className="text-sm text-slate-500 mt-1">
            {items.length} encrypted record(s) · Automatically locks on inactivity
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPlaintextExportConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => void handleLock()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Vault
          </button>
        </div>
      </div>

      {showPlaintextExportConfirm && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            Security Warning: Plaintext Export
          </div>
          <p className="text-amber-700 dark:text-amber-200">
            Exported CSV files contain unencrypted passwords readable by any application on disk.
            Delete the exported file immediately after migration.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={exportPlaintextCsv}
              className="px-3 py-1.5 rounded bg-amber-600 text-white font-medium"
            >
              Confirm Plaintext Export
            </button>
            <button
              onClick={() => setShowPlaintextExportConfirm(false)}
              className="px-3 py-1.5 rounded border border-amber-300 dark:border-amber-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Add Credential / Secure Note */}
      <form
        onSubmit={handleSaveEntry}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold">Add Encrypted Record</h2>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['credential', 'note'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setEntryType(t)}
                className={`px-2.5 py-1 rounded text-xs font-medium capitalize ${
                  entryType === t ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. GitHub Account)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          {entryType === 'credential' && (
            <>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Website URL (https://...)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username or email"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setPassword(generateStrongPassword())}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Generate strong password"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
                {password && (
                  <div className="text-[11px] text-slate-500">
                    Strength: <span className="font-semibold">{strength.label}</span> ({strength.score}/100)
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional encrypted note..."
          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          Encrypt & Save
        </button>
      </form>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search saved credentials & notes..."
        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No encrypted vault entries yet.</div>
        ) : (
          filtered.map((item) => {
            const revealed = Boolean(revealedIds[item.id]);
            return (
              <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="text-sm font-semibold">{item.data.title}</span>
                    <span className="text-xs text-slate-400 capitalize">· {item.data.type}</span>
                  </div>
                  {item.data.url && (
                    <div className="text-xs font-mono text-slate-400">{item.data.url}</div>
                  )}
                  {item.data.username && (
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      User: <span className="font-mono">{item.data.username}</span>
                    </div>
                  )}
                  {item.data.password && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                      Pass: {revealed ? item.data.password : '••••••••••••••••'}
                    </div>
                  )}
                  {item.data.notes && (
                    <div className="text-xs text-slate-500">
                      {revealed || item.data.type === 'note' ? item.data.notes : 'Encrypted note hidden'}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs">
                  {item.data.username && (
                    <button
                      onClick={() => {
                        void navigator.clipboard.writeText(item.data.username!);
                        addToast('Username copied.', 'info');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700"
                    >
                      <Copy className="w-3 h-3" />
                      User
                    </button>
                  )}
                  {item.data.password && (
                    <>
                      <button
                        onClick={() =>
                          setRevealedIds((r) => ({ ...r, [item.id]: !r[item.id] }))
                        }
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                        title={revealed ? 'Hide' : 'Reveal'}
                      >
                        {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => {
                          void navigator.clipboard.writeText(item.data.password!);
                          addToast('Password copied to clipboard.', 'info');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700"
                      >
                        <Copy className="w-3 h-3" />
                        Pass
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => void handleDelete(item.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const PrivacyCenterPage: React.FC = () => {
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const privacyStats = useExoraStore((s) => s.privacyStats);
  const permissions = useExoraStore((s) => s.permissions);
  const setSitePermission = useExoraStore((s) => s.setSitePermission);
  const deleteSitePermission = useExoraStore((s) => s.deleteSitePermission);
  const cookies = useExoraStore((s) => s.cookies);
  const refreshCookies = useExoraStore((s) => s.refreshCookies);
  const deleteCookie = useExoraStore((s) => s.deleteCookie);
  const clearCookies = useExoraStore((s) => s.clearCookies);
  const openTab = useExoraStore((s) => s.openTab);
  const addToast = useExoraStore((s) => s.addToast);

  const [origin, setOrigin] = useState('https://example.com');
  const [permType, setPermType] = useState<PermissionType>('camera');
  const [decision, setDecision] = useState<PermissionDecision>('block');
  const [checkUrl, setCheckUrl] = useState('');
  const [urlAudit, setUrlAudit] = useState<{ status: string; reasons: string[]; trackers: number } | null>(null);
  const [auditing, setAuditing] = useState(false);

  const runUrlAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkUrl.trim()) return;
    setAuditing(true);
    setUrlAudit(null);
    try {
      const normalized = checkUrl.startsWith('http') ? checkUrl.trim() : `https://${checkUrl.trim()}`;
      const res = await fetch('/api/browse/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalized }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audit failed');
      setUrlAudit({
        status: data.page.reputation.status,
        reasons: data.page.reputation.reasons,
        trackers: data.page.trackersDetected.length,
      });
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'URL check failed', 'error');
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">EXORA SHIELD</h1>
          <p className="text-sm text-slate-500 mt-1">
            Privacy, tracker blocking, HTTPS enforcement, Safe Browsing inspection, and Private Browsing.
          </p>
        </div>
        <button
          onClick={() => openTab('exora://home', { isPrivate: true })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
        >
          <Lock className="w-3.5 h-3.5" />
          Open Private Tab (Ctrl+Shift+N)
        </button>
      </div>

      {/* Live Protection Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Trackers Blocked (Recorded)</div>
          <div className="font-display text-2xl font-bold mt-1 tabular-nums">
            {(privacyStats.trackers_blocked || 0).toLocaleString()}
          </div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">HTTPS Upgrades</div>
          <div className="font-display text-2xl font-bold mt-1 tabular-nums">
            {(privacyStats.https_upgrades || 0).toLocaleString()}
          </div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Explicit Site Rules</div>
          <div className="font-display text-2xl font-bold mt-1 tabular-nums">
            {permissions.length}
          </div>
        </div>
      </div>

      {/* Safe Browsing / Live URL Inspector */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <h2 className="font-display text-sm font-semibold">Safe Browsing & Tracker Inspector</h2>
        <form onSubmit={runUrlAudit} className="flex flex-col sm:flex-row gap-2">
          <input
            value={checkUrl}
            onChange={(e) => setCheckUrl(e.target.value)}
            placeholder="https://example.com"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={auditing}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {auditing ? 'Inspecting...' : 'Inspect URL'}
          </button>
        </form>
        {urlAudit && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="font-semibold capitalize">
              Reputation Status: {urlAudit.status} · Trackers Detected: {urlAudit.trackers}
            </div>
            <div className="text-slate-500">{urlAudit.reasons.join(' ')}</div>
          </div>
        )}
      </section>

      {/* Tracking & Connection Controls */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <h2 className="font-display text-sm font-semibold">Tracking & Browsing Protection</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['standard', 'strict', 'custom'] as TrackingProtectionLevel[]).map((lvl) => (
            <button
              key={lvl}
              onClick={() => void updateSettings({ trackingProtection: lvl })}
              className={`text-left p-3.5 rounded-lg border text-xs ${
                settings.trackingProtection === lvl
                  ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="font-semibold capitalize">{lvl}</div>
              <div className="text-slate-500 mt-1">
                {lvl === 'standard' && 'Blocks known ad trackers & analytics.'}
                {lvl === 'strict' && 'Strips third-party trackers & blocks cross-site cookies.'}
                {lvl === 'custom' && 'Manual per-site exceptions only.'}
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-2 pt-2 text-xs">
          <label className="flex items-center justify-between">
            <span>HTTPS-First navigation (upgrade HTTP connections when available)</span>
            <input
              type="checkbox"
              checked={settings.httpsFirst}
              onChange={(e) => void updateSettings({ httpsFirst: e.target.checked })}
              className="accent-blue-600 h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Block third-party cookies</span>
            <input
              type="checkbox"
              checked={settings.blockThirdPartyCookies}
              onChange={(e) => void updateSettings({ blockThirdPartyCookies: e.target.checked })}
              className="accent-blue-600 h-4 w-4"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Dangerous URL & phishing reputation warnings</span>
            <input
              type="checkbox"
              checked={settings.phishingProtection}
              onChange={(e) => void updateSettings({ phishingProtection: e.target.checked })}
              className="accent-blue-600 h-4 w-4"
            />
          </label>
        </div>
      </section>

      {/* Site Permissions */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h2 className="font-display text-sm font-semibold">Website Permissions</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!origin.trim()) return;
            try {
              await setSitePermission(origin.trim(), permType, decision);
              addToast('Permission rule saved.', 'success');
            } catch (err) {
              addToast(err instanceof Error ? err.message : 'Failed to save permission rule.', 'error');
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2"
        >
          <input
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="https://example.com"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <select
            value={permType}
            onChange={(e) => setPermType(e.target.value as PermissionType)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="camera">Camera</option>
            <option value="microphone">Microphone</option>
            <option value="location">Location</option>
            <option value="notifications">Notifications</option>
            <option value="clipboard">Clipboard</option>
            <option value="screen_share">Screen Sharing</option>
            <option value="popups">Popups</option>
            <option value="downloads">Automatic Downloads</option>
            <option value="usb">USB Devices</option>
          </select>
          <select
            value={decision}
            onChange={(e) => setDecision(e.target.value as PermissionDecision)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="block">Block</option>
            <option value="ask">Ask</option>
            <option value="allow">Allow</option>
          </select>
          <button
            type="submit"
            className="py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            Save Rule
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {permissions.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Default policy: deny or ask explicitly for every permission request.
            </p>
          ) : (
            permissions.map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono">{p.origin}</span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span className="capitalize">{p.permissionType.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="capitalize font-medium">{p.decision}</span>
                  <button
                    onClick={() => void deleteSitePermission(p.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Cookies & Storage */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold">Cookies & Site Storage</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {cookies.length} captured site cookie(s) stored in SQLite (non-private navigation only).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void refreshCookies()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              onClick={async () => {
                await clearCookies();
                addToast('Cleared stored site cookies.', 'info');
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Clear All Site Cookies
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
          {cookies.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No site cookies stored yet. Visit external websites in normal tabs to inspect Set-Cookie headers.
            </p>
          ) : (
            cookies.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-semibold truncate">
                    {c.domain} · {c.name}
                  </div>
                  <div className="text-slate-500 font-mono truncate">
                    {c.valuePreview} · {c.secure ? 'Secure' : 'Plain'}
                    {c.httpOnly ? ' · HttpOnly' : ''}
                    {c.thirdParty ? ' · 3rd-Party' : ''}
                  </div>
                </div>
                <button
                  onClick={() => void deleteCookie(c.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                  title="Delete cookie"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
