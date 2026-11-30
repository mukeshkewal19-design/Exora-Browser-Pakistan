import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Clock,
  Cloud,
  Compass,
  FolderOpen,
  History,
  Layers,
  Network,
  Plus,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_SETTINGS, SEARCH_ENGINES } from '../../shared/constants.ts';
import type { SearchEngineId } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';

export const HomePage: React.FC<{ tabId: string }> = ({ tabId }) => {
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const workspaces = useExoraStore((s) => s.workspaces);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const launchFocusEnvironment = useExoraStore((s) => s.launchFocusEnvironment);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const history = useExoraStore((s) => s.history);
  const closedTabs = useExoraStore((s) => s.closedTabs);
  const reopenClosedTab = useExoraStore((s) => s.reopenClosedTab);
  const navigateTab = useExoraStore((s) => s.navigateTab);
  const openTab = useExoraStore((s) => s.openTab);
  const notes = useExoraStore((s) => s.notes);
  const saveNote = useExoraStore((s) => s.saveNote);
  const addToast = useExoraStore((s) => s.addToast);

  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [addShortcutOpen, setAddShortcutOpen] = useState(false);
  const [newScTitle, setNewScTitle] = useState('');
  const [newScUrl, setNewScUrl] = useState('');
  const [newScFolder, setNewScFolder] = useState('General');
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [quickTaskText, setQuickTaskText] = useState('');

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void navigateTab(tabId, query.trim(), 'search');
  };

  const handleAddShortcut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScTitle.trim() || !newScUrl.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(newScUrl.trim())
      ? newScUrl.trim()
      : `https://${newScUrl.trim()}`;
    const next = [
      ...settings.homeShortcuts,
      {
        id: `sc-${Date.now()}`,
        title: newScTitle.trim(),
        url: normalizedUrl,
        folder: newScFolder.trim() || 'General',
      },
    ];
    await updateSettings({ homeShortcuts: next });
    setNewScTitle('');
    setNewScUrl('');
    setAddShortcutOpen(false);
  };

  const removeShortcut = async (id: string) => {
    await updateSettings({
      homeShortcuts: settings.homeShortcuts.filter((s) => s.id !== id),
    });
  };

  const uniqueRecentSites = Array.from(
    new Map(history.filter((h) => h.url.startsWith('http')).map((h) => [h.url, h])).values()
  ).slice(0, 6);

  const folders = ['All', ...Array.from(new Set(settings.homeShortcuts.map((s) => s.folder || 'General')))];
  const visibleShortcuts =
    folderFilter === 'All'
      ? settings.homeShortcuts
      : settings.homeShortcuts.filter((s) => (s.folder || 'General') === folderFilter);

  const backdropClasses: Record<typeof settings.homeBackdrop, string> = {
    clean: 'bg-slate-50 dark:bg-slate-950',
    architectural:
      'bg-gradient-to-b from-slate-100 via-slate-50 to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950',
    horizon:
      'bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-50 dark:from-slate-950 dark:via-blue-950/20 dark:to-slate-950',
    slate: 'bg-zinc-100 dark:bg-zinc-950',
  };

  return (
    <div className={`min-h-full ${backdropClasses[settings.homeBackdrop]} px-6 py-8 md:px-12`}>
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Top Row: Brand & Customize Trigger */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ExoraLogo size={32} />
            <div>
              <h1 className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                EXORA
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">The Browser Beyond Browsing.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {settings.homeShowClock && (
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mr-3 tabular-nums font-mono">
                <span>
                  {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span>·</span>
                <span>{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>
              </div>
            )}
            <button
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Home
            </button>
          </div>
        </div>

        {/* Customize Panel */}
        {customizeOpen && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">Homepage Layout & Widgets</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={async () => {
                    await updateSettings({
                      homeShowWidgets: DEFAULT_SETTINGS.homeShowWidgets,
                      homeShowClock: DEFAULT_SETTINGS.homeShowClock,
                      homeShowCalendar: DEFAULT_SETTINGS.homeShowCalendar,
                      homeShowProductivity: DEFAULT_SETTINGS.homeShowProductivity,
                      homeShowRecentSites: DEFAULT_SETTINGS.homeShowRecentSites,
                      homeBackdrop: DEFAULT_SETTINGS.homeBackdrop,
                      homeShortcuts: DEFAULT_SETTINGS.homeShortcuts,
                    });
                    addToast('Homepage reset to defaults.', 'info');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Homepage
                </button>
                <button onClick={() => setCustomizeOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.homeShowClock}
                  onChange={(e) => updateSettings({ homeShowClock: e.target.checked })}
                  className="accent-blue-600"
                />
                Show Clock
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.homeShowWidgets}
                  onChange={(e) => updateSettings({ homeShowWidgets: e.target.checked })}
                  className="accent-blue-600"
                />
                Show Productivity Panel
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.homeShowRecentSites}
                  onChange={(e) => updateSettings({ homeShowRecentSites: e.target.checked })}
                  className="accent-blue-600"
                />
                Show Recent Sites
              </label>
              <select
                value={settings.homeBackdrop}
                onChange={(e) =>
                  updateSettings({ homeBackdrop: e.target.value as typeof settings.homeBackdrop })
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="clean">Backdrop: Clean</option>
                <option value="architectural">Backdrop: Architectural</option>
                <option value="horizon">Backdrop: Horizon</option>
                <option value="slate">Backdrop: Slate</option>
              </select>
            </div>
          </div>
        )}

        {/* Smart Search Hub */}
        <section className="max-w-3xl mx-auto space-y-3">
          <form
            onSubmit={handleSearch}
            className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm focus-within:border-blue-500 transition-colors"
          >
            <select
              value={settings.defaultSearchEngine}
              onChange={(e) => updateSettings({ defaultSearchEngine: e.target.value as SearchEngineId })}
              className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
              aria-label="Select Search Engine"
            >
              {Object.values(SEARCH_ENGINES).map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.name}
                </option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the web or enter any URL (e.g. wikipedia.org, mdn)..."
              className="flex-1 bg-transparent px-2 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              Go
            </button>
          </form>

          {/* Exclusive EXORA Suite Launcher */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
            {[
              { label: 'ORBIT', url: 'exora://orbit', icon: Compass },
              { label: 'INTEL', url: 'exora://intel', icon: Sparkles },
              { label: 'NEBULA', url: 'exora://nebula', icon: Network },
              { label: 'SHIELD', url: 'exora://shield', icon: Shield },
              { label: 'MEMORY', url: 'exora://memory', icon: BookOpen },
              { label: 'BRIDGE', url: 'exora://bridge', icon: Cloud },
            ].map((mod) => (
              <button
                key={mod.url}
                onClick={() => openTab(mod.url)}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-blue-500 transition-colors"
              >
                <mod.icon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{mod.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Quick-Access Shortcuts */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Quick Access
              </h2>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
                {folders.map((folder) => (
                  <button
                    key={folder}
                    onClick={() => setFolderFilter(folder)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      folderFilter === folder
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {folder}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setAddShortcutOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Shortcut
            </button>
          </div>

          {addShortcutOpen && (
            <form
              onSubmit={handleAddShortcut}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                value={newScTitle}
                onChange={(e) => setNewScTitle(e.target.value)}
                placeholder="Site Title"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                value={newScUrl}
                onChange={(e) => setNewScUrl(e.target.value)}
                placeholder="https://example.com"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                value={newScFolder}
                onChange={(e) => setNewScFolder(e.target.value)}
                placeholder="Folder (e.g. Engineering)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setAddShortcutOpen(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {visibleShortcuts.map((sc) => {
              let host = sc.url;
              try {
                host = new URL(sc.url).hostname.replace(/^www\./, '');
              } catch {
                // ignore
              }
              return (
                <div
                  key={sc.id}
                  className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-blue-400 dark:hover:border-blue-600 transition-colors"
                >
                  <button
                    onClick={() => void navigateTab(tabId, sc.url, 'link')}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-display text-xs font-bold text-slate-700 dark:text-slate-200">
                        {sc.title.charAt(0).toUpperCase()}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {sc.title}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">{host}</div>
                  </button>
                  <button
                    onClick={() => void removeShortcut(sc.id)}
                    className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 p-1 rounded bg-white/90 dark:bg-slate-900/90 text-slate-400 hover:text-red-600 transition-opacity"
                    title="Remove shortcut"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workspace Focus Environments & Productivity Widgets */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Workspaces & Continue Browsing */}
          <div className="lg:col-span-2 space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <h2 className="font-display text-sm font-semibold">Workspace Focus Environments</h2>
                </div>
                <button
                  onClick={() => openTab('exora://workspaces')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Manage all
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {workspaces
                  .filter((w) => !w.archived)
                  .slice(0, 4)
                  .map((ws) => (
                    <div
                      key={ws.id}
                      className={`p-3.5 rounded-lg border transition-colors ${
                        ws.id === activeWorkspaceId
                          ? 'border-blue-600/60 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => switchWorkspace(ws.id)}
                          className="text-sm font-semibold text-left hover:text-blue-600 truncate"
                        >
                          {ws.name}
                        </button>
                        <button
                          onClick={() => launchFocusEnvironment(ws.id)}
                          className="text-[11px] font-medium px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white transition-colors shrink-0"
                        >
                          Launch Set
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                        {ws.description}
                      </p>
                    </div>
                  ))}
              </div>
            </section>

            {settings.homeShowRecentSites && (
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-slate-500" />
                    <h2 className="font-display text-sm font-semibold">Continue Browsing</h2>
                  </div>
                  {closedTabs.length > 0 && (
                    <button
                      onClick={reopenClosedTab}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Reopen closed tab ({closedTabs.length})
                    </button>
                  )}
                </div>
                {uniqueRecentSites.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Visited websites will appear here as you browse.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {uniqueRecentSites.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => void navigateTab(tabId, item.url, 'link')}
                        className="w-full flex items-center justify-between gap-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 truncate">{item.url}</div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                          {new Date(item.visitTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Daily Productivity Panel */}
          {settings.homeShowWidgets && (
            <aside className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <h2 className="font-display text-sm font-semibold">Daily Productivity</h2>
                </div>
                <button
                  onClick={() => openTab('exora://notes')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  All Notes
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!quickTaskText.trim()) return;
                  try {
                    await saveNote({
                      title: `Quick Note · ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                      content: quickTaskText.trim(),
                      tags: ['daily'],
                    });
                    setQuickTaskText('');
                    addToast('Saved note to SQLite.', 'success');
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'Failed to save quick note.', 'error');
                  }
                }}
                className="space-y-2"
              >
                <textarea
                  rows={3}
                  value={quickTaskText}
                  onChange={(e) => setQuickTaskText(e.target.value)}
                  placeholder="Jot down a quick research note or task..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={!quickTaskText.trim()}
                  className="w-full py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium disabled:opacity-40"
                >
                  Save Quick Note
                </button>
              </form>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500">Recent Notes ({notes.length})</div>
                {notes.slice(0, 3).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => openTab('exora://notes')}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-medium truncate">
                      <FolderOpen className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{n.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{n.content}</div>
                  </button>
                ))}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
