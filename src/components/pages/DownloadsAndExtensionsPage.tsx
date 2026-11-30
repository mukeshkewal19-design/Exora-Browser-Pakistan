import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Pause,
  Plus,
  Puzzle,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getDesktopBridge } from '../../shared/desktopBridge.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export const DownloadsPage: React.FC = () => {
  const downloads = useExoraStore((s) => s.downloads);
  const startDownload = useExoraStore((s) => s.startDownload);
  const refreshDownloads = useExoraStore((s) => s.refreshDownloads);
  const downloadAction = useExoraStore((s) => s.downloadAction);
  const addToast = useExoraStore((s) => s.addToast);

  const [urlInput, setUrlInput] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'failed'>('all');

  useEffect(() => {
    const hasActive = downloads.some((d) => d.state === 'in_progress');
    if (!hasActive) return;
    const timer = setInterval(() => void refreshDownloads(), 1000);
    return () => clearInterval(timer);
  }, [downloads, refreshDownloads]);

  const filtered = downloads.filter((d) => {
    if (filter === 'active') return d.state === 'in_progress' || d.state === 'paused';
    if (filter === 'completed') return d.state === 'completed' || d.state === 'warning';
    if (filter === 'failed') return d.state === 'failed' || d.state === 'cancelled';
    return true;
  });

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    try {
      await startDownload(urlInput.trim());
      setUrlInput('');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Download failed to start.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Download Manager</h1>
          <p className="text-sm text-slate-500 mt-1">
            Streamed transfers with file-type security verification. Files never auto-execute.
          </p>
        </div>
        <button
          onClick={() => void refreshDownloads()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <form
        onSubmit={handleStart}
        className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Enter direct file or webpage URL to download (e.g. https://example.com)..."
          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Download className="w-3.5 h-3.5" />
          Start Download
        </button>
      </form>

      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit">
        {(['all', 'active', 'completed', 'failed'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
              filter === tab
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No downloads in this view.</div>
        ) : (
          filtered.map((d) => {
            const pct =
              d.fileSize > 0
                ? Math.min(100, Math.round((d.receivedBytes / d.fileSize) * 100))
                : d.state === 'completed'
                ? 100
                : 0;
            return (
              <div key={d.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold truncate">{d.filename}</span>
                      {d.state === 'warning' && (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Executable / Script Warning
                        </span>
                      )}
                      {d.state === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-slate-400 truncate mt-0.5">{d.sourceUrl}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs">
                    {d.state === 'in_progress' && (
                      <>
                        <button
                          onClick={() => void downloadAction(d.id, 'pause')}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                          title="Pause"
                        >
                          <Pause className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => void downloadAction(d.id, 'cancel')}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-red-600"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    {d.state === 'warning' && (
                      <button
                        onClick={() => void downloadAction(d.id, 'approve_warning')}
                        className="px-2.5 py-1 rounded bg-amber-600 text-white font-medium"
                      >
                        Review & Keep
                      </button>
                    )}
                    {d.state === 'completed' && (
                      <a
                        href={`/api/downloads/${d.id}/file`}
                        className="px-2.5 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-700"
                      >
                        Save to PC
                      </a>
                    )}
                    {d.state === 'failed' && (
                      <button
                        onClick={() => void startDownload(d.sourceUrl, d.filename)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      onClick={() => void downloadAction(d.id, 'remove')}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                      title="Remove record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        d.state === 'failed' ? 'bg-red-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span>
                    {formatBytes(d.receivedBytes)}
                    {d.fileSize > 0 ? ` / ${formatBytes(d.fileSize)}` : ''} ({pct}%)
                  </span>
                </div>
                {d.errorMessage && <div className="text-xs text-red-600">{d.errorMessage}</div>}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const ExtensionsPage: React.FC = () => {
  const extensions = useExoraStore((s) => s.extensions);
  const installExtension = useExoraStore((s) => s.installExtension);
  const toggleExtension = useExoraStore((s) => s.toggleExtension);
  const removeExtension = useExoraStore((s) => s.removeExtension);
  const addToast = useExoraStore((s) => s.addToast);

  const [extName, setExtName] = useState('');
  const [extId, setExtId] = useState('');
  const [extPerms, setExtPerms] = useState('activeTab, storage');
  const [extDesc, setExtDesc] = useState('');

  const desktopBridge = getDesktopBridge();

  const handleInstall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extName.trim() || !extId.trim()) return;
    try {
      await installExtension({
        extensionId: extId.trim(),
        name: extName.trim(),
        version: '1.0.0',
        description: extDesc.trim() || 'User-installed extension manifest.',
        permissionsSummary: extPerms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setExtName('');
      setExtId('');
      setExtDesc('');
      addToast('Extension registered after permission inspection.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Extension registration failed.', 'error');
    }
  };

  const handleManifestFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as {
        name?: string;
        version?: string;
        description?: string;
        manifest_version?: number;
        permissions?: string[];
        host_permissions?: string[];
      };
      if (!raw.name || !raw.version) {
        throw new Error('Invalid manifest.json: missing name or version.');
      }
      const slug = raw.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '');
      await installExtension({
        extensionId: `mv${raw.manifest_version || 3}.${slug || Date.now()}`,
        name: raw.name,
        version: raw.version,
        description: raw.description || 'Imported Manifest JSON package.',
        permissionsSummary: [...(raw.permissions || []), ...(raw.host_permissions || [])],
        compatibilityNote: `Manifest V${raw.manifest_version || 3} · Uploaded manifest.json`,
      });
      addToast(`Imported "${raw.name}" v${raw.version} from manifest.json.`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to parse manifest.json.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadDesktopFolder = async () => {
    if (!desktopBridge) return;
    try {
      const result = await desktopBridge.loadLocalExtension();
      if (result.loaded && result.name) {
        await installExtension({
          extensionId: result.id || `electron.${Date.now()}`,
          name: result.name,
          version: result.version || '1.0.0',
          description: 'Loaded natively via Chromium session.extensions.loadExtension.',
          permissionsSummary: ['Chromium MV3 Runtime'],
          compatibilityNote: 'Electron Chromium unpacked extension',
        });
        addToast(`Loaded Chromium extension "${result.name}".`, 'success');
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to load unpacked extension.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Extension Center</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage EXORA modules and compatible Manifest V3 add-ons. Extensions never install silently
          and cannot escalate permissions without review.
        </p>
      </div>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-3">
        <Shield className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <span>
          Compatibility notice: Chromium extension APIs in Electron support a documented subset of
          Manifest V3 capabilities. Each third-party extension should be verified individually.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {extensions.map((ext) => (
          <div
            key={ext.id}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Puzzle className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-display text-sm font-semibold">
                    {ext.name} <span className="font-mono text-xs text-slate-400">v{ext.version}</span>
                  </h3>
                  <p className="text-xs font-mono text-slate-400">{ext.extensionId}</p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={ext.enabled}
                  onChange={(e) => void toggleExtension(ext.id, e.target.checked)}
                  className="accent-blue-600 h-4 w-4"
                />
                {ext.enabled ? 'Enabled' : 'Disabled'}
              </label>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{ext.description}</p>
            <div className="text-xs text-slate-500">
              Permissions: <span className="font-mono">{ext.permissionsSummary.join(', ') || 'none'}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-400">{ext.compatibilityNote}</span>
              <button
                onClick={() => void removeExtension(ext.id)}
                className="text-slate-400 hover:text-red-600 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleInstall}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
      >
        <h2 className="font-display text-sm font-semibold">Register Local Extension Package</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={extName}
            onChange={(e) => setExtName(e.target.value)}
            placeholder="Extension Name"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            value={extId}
            onChange={(e) => setExtId(e.target.value)}
            placeholder="Extension ID (e.g. org.example.helper)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <input
            value={extPerms}
            onChange={(e) => setExtPerms(e.target.value)}
            placeholder="Requested permissions (comma-separated)"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <input
            value={extDesc}
            onChange={(e) => setExtDesc(e.target.value)}
            placeholder="Description"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Review Permissions & Install
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            Import manifest.json
            <input type="file" accept=".json,application/json" onChange={handleManifestFile} className="hidden" />
          </label>
          {desktopBridge && (
            <button
              type="button"
              onClick={() => void handleLoadDesktopFolder()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-50 dark:hover:bg-blue-950/30"
            >
              Load Unpacked Chromium Folder
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
