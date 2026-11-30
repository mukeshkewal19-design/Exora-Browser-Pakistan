import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Clock,
  FolderPlus,
  Globe,
  Layers,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { INTERNAL_PAGES } from '../../shared/constants.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

export const CommandCenterModal: React.FC = () => {
  const open = useExoraStore((s) => s.commandCenterOpen);
  const setOpen = useExoraStore((s) => s.setCommandCenterOpen);
  const tabs = useExoraStore((s) => s.tabs);
  const workspaces = useExoraStore((s) => s.workspaces);
  const bookmarks = useExoraStore((s) => s.bookmarks);
  const history = useExoraStore((s) => s.history);
  const activateTab = useExoraStore((s) => s.activateTab);
  const openTab = useExoraStore((s) => s.openTab);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const setFocusModeActive = useExoraStore((s) => s.setFocusModeActive);

  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: Array<{
      id: string;
      category: string;
      label: string;
      detail: string;
      action: () => void;
    }> = [];

    tabs.forEach((t) => {
      if (!q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)) {
        items.push({
          id: `tab-${t.id}`,
          category: 'Open Tab',
          label: t.title || t.url,
          detail: t.url,
          action: () => activateTab(t.id),
        });
      }
    });

    workspaces.forEach((w) => {
      if (!q || w.name.toLowerCase().includes(q)) {
        items.push({
          id: `ws-${w.id}`,
          category: 'Workspace',
          label: `Switch to ${w.name}`,
          detail: w.description,
          action: () => switchWorkspace(w.id),
        });
      }
    });

    INTERNAL_PAGES.forEach((p) => {
      if (!q || p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)) {
        items.push({
          id: `int-${p.url}`,
          category: 'EXORA Page',
          label: p.title,
          detail: p.url,
          action: () => openTab(p.url),
        });
      }
    });

    bookmarks.slice(0, 15).forEach((b) => {
      if (!q || b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) {
        items.push({
          id: `bm-${b.id}`,
          category: 'Bookmark',
          label: b.title,
          detail: b.url,
          action: () => openTab(b.url),
        });
      }
    });

    if (q) {
      history.slice(0, 15).forEach((h) => {
        if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
          items.push({
            id: `hist-${h.id}`,
            category: 'History',
            label: h.title,
            detail: h.url,
            action: () => openTab(h.url),
          });
        }
      });
    }

    return items.slice(0, 14);
  }, [query, tabs, workspaces, bookmarks, history, activateTab, openTab, switchWorkspace]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-950/50 backdrop-blur-[2px] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && results.length > 0) {
                results[0].action();
                setOpen(false);
              }
            }}
            placeholder="Search tabs, workspaces, bookmarks, settings, or enter URL..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={() => setOpen(false)}
            className="text-xs font-mono text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {query.trim() && (
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/70 dark:bg-slate-950/40">
              <button
                onClick={() => {
                  openTab(query.trim());
                  setOpen(false);
                }}
                className="inline-flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Globe className="w-3.5 h-3.5" />
                Open or search "{query.trim()}" in new tab
              </button>
              <button
                onClick={() => {
                  setAiPanelOpen(true, query.trim());
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask EXORA AI
              </button>
            </div>
          )}

          {results.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                item.action();
                setOpen(false);
              }}
              className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {item.label}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                  {item.detail}
                </div>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">{item.category}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setFocusModeActive(true);
                setOpen(false);
              }}
              className="hover:text-slate-900 dark:hover:text-slate-100"
            >
              Start Focus Mode
            </button>
            <span>·</span>
            <button
              onClick={() => {
                openTab('exora://settings');
                setOpen(false);
              }}
              className="hover:text-slate-900 dark:hover:text-slate-100"
            >
              Open Settings
            </button>
          </div>
          <span className="font-mono">Ctrl+Shift+P</span>
        </div>
      </div>
    </div>
  );
};

export const WebsiteIntelligencePopover: React.FC = () => {
  const open = useExoraStore((s) => s.websiteInfoOpen);
  const setOpen = useExoraStore((s) => s.setWebsiteInfoOpen);
  const activeTabId = useExoraStore((s) => s.activeTabId);
  const tabs = useExoraStore((s) => s.tabs);
  const pageCache = useExoraStore((s) => s.pageCache);
  const bookmarks = useExoraStore((s) => s.bookmarks);
  const notes = useExoraStore((s) => s.notes);
  const history = useExoraStore((s) => s.history);
  const openTab = useExoraStore((s) => s.openTab);

  if (!open) return null;

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const page = activeTab ? pageCache[activeTab.id] : undefined;
  if (!activeTab) return null;

  let domain = 'exora://internal';
  try {
    if (activeTab.url.startsWith('http')) {
      domain = new URL(activeTab.url).hostname;
    }
  } catch {
    // ignore
  }

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const domainNotes = notes.filter((n) => n.sourceUrl && n.sourceUrl.includes(domain));
  const lastVisit = history.find((h) => h.url === activeTab.url);

  return (
    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-[98px] left-12 sm:left-32 w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeTab.title}
            </h4>
            <p className="text-xs font-mono text-slate-500 truncate">{domain}</p>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium">
            {activeTab.securityState === 'https' || activeTab.securityState === 'internal' ? (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  {activeTab.securityState === 'internal'
                    ? 'Verified EXORA Internal Surface'
                    : 'HTTPS Transport Encrypted'}
                </span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>Unencrypted HTTP or Caution State</span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {activeTab.securityState === 'https'
              ? 'HTTPS encrypts data in transit, though encryption alone does not verify the trustworthiness of a website.'
              : activeTab.securityState === 'internal'
              ? 'Served directly from local EXORA application storage.'
              : 'Do not submit passwords or sensitive personal information on unencrypted connections.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">Bookmark Status</div>
            <div className="font-medium mt-0.5">{isBookmarked ? 'Saved in Bookmarks' : 'Not bookmarked'}</div>
          </div>
          <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500">Trackers Detected</div>
            <div className="font-medium mt-0.5 tabular-nums">
              {page ? `${page.trackersDetected.length} blocked` : '0'}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 space-y-1">
          <div className="flex items-center justify-between">
            <span>Last recorded visit</span>
            <span className="font-mono">
              {lastVisit ? new Date(lastVisit.visitTime).toLocaleTimeString() : 'Current session'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Saved notes for domain</span>
            <span className="font-mono tabular-nums">{domainNotes.length}</span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={() => {
              openTab('exora://privacy');
              setOpen(false);
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Manage site permissions
          </button>
          <button
            onClick={() => {
              openTab('exora://notes');
              setOpen(false);
            }}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
          >
            View notes
          </button>
        </div>
      </div>
    </div>
  );
};

export const UniversalSavePopover: React.FC = () => {
  const open = useExoraStore((s) => s.universalSaveOpen);
  const setOpen = useExoraStore((s) => s.setUniversalSaveOpen);
  const activeTabId = useExoraStore((s) => s.activeTabId);
  const tabs = useExoraStore((s) => s.tabs);
  const pageCache = useExoraStore((s) => s.pageCache);
  const collections = useExoraStore((s) => s.collections);
  const addBookmark = useExoraStore((s) => s.addBookmark);
  const addCollectionItem = useExoraStore((s) => s.addCollectionItem);
  const saveNote = useExoraStore((s) => s.saveNote);
  const addToast = useExoraStore((s) => s.addToast);

  const [saveBookmark, setSaveBookmark] = useState(true);
  const [saveReadingList, setSaveReadingList] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState(collections[0]?.id || '');
  const [noteText, setNoteText] = useState('');

  if (!open) return null;
  const activeTab = tabs.find((t) => t.id === activeTabId);
  if (!activeTab) return null;
  const page = pageCache[activeTab.id];

  const handleSave = async () => {
    try {
      if (saveBookmark) {
        await addBookmark({
          title: activeTab.title,
          url: activeTab.url,
          isFavorite: false,
        });
      }
      if (selectedCollectionId) {
        await addCollectionItem(selectedCollectionId, {
          itemType: 'page',
          title: activeTab.title,
          url: activeTab.url,
          contentReference: page?.description || noteText || activeTab.url,
          tags: saveReadingList ? ['reading-list'] : [],
        });
      }
      if (saveReadingList || noteText.trim()) {
        await saveNote({
          title: activeTab.title,
          content: noteText.trim() || page?.description || `Saved page: ${activeTab.url}`,
          sourceUrl: activeTab.url,
          collectionId: selectedCollectionId || null,
          tags: saveReadingList ? ['reading-list'] : ['saved'],
        });
      }
      addToast('Saved page to selected destinations.', 'success');
      setNoteText('');
      setOpen(false);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-[98px] right-16 w-88 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkPlus className="w-4 h-4 text-blue-600" />
            <h4 className="font-display text-sm font-semibold">Universal Save</h4>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs text-slate-500 truncate">{activeTab.title}</div>

        <div className="space-y-2 text-sm">
          <label className="flex items-center justify-between">
            <span>Bookmarks</span>
            <input
              type="checkbox"
              checked={saveBookmark}
              onChange={(e) => setSaveBookmark(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
          </label>
          <label className="flex items-center justify-between">
            <span>Reading List & Notes</span>
            <input
              type="checkbox"
              checked={saveReadingList}
              onChange={(e) => setSaveReadingList(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
          </label>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Research Collection</label>
            <select
              value={selectedCollectionId}
              onChange={(e) => setSelectedCollectionId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
            >
              <option value="">None</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Optional annotation</label>
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add research note or key takeaway..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          Save to Destinations
        </button>
      </div>
    </div>
  );
};

export const SmartTabIntelligenceModal: React.FC = () => {
  const open = useExoraStore((s) => s.smartTabIntelOpen);
  const setOpen = useExoraStore((s) => s.setSmartTabIntelOpen);
  const tabs = useExoraStore((s) => s.tabs);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const closeTab = useExoraStore((s) => s.closeTab);
  const createTabGroup = useExoraStore((s) => s.createTabGroup);
  const suspendBackgroundTabs = useExoraStore((s) => s.suspendBackgroundTabs);
  const addToast = useExoraStore((s) => s.addToast);

  if (!open) return null;

  const wsTabs = tabs.filter((t) => t.workspaceId === activeWorkspaceId);

  // Detect duplicate URLs
  const seenUrls = new Map<string, string[]>();
  wsTabs.forEach((t) => {
    const arr = seenUrls.get(t.url) || [];
    arr.push(t.id);
    seenUrls.set(t.url, arr);
  });
  const duplicateGroups = Array.from(seenUrls.entries()).filter(([, ids]) => ids.length > 1);

  // Detect related domains
  const domainMap = new Map<string, typeof wsTabs>();
  wsTabs.forEach((t) => {
    if (!t.url.startsWith('http')) return;
    try {
      const host = new URL(t.url).hostname;
      domainMap.set(host, [...(domainMap.get(host) || []), t]);
    } catch {
      // ignore
    }
  });
  const domainClusters = Array.from(domainMap.entries()).filter(([, list]) => list.length > 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            <h3 className="font-display text-base font-semibold">Smart Tab Intelligence</h3>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          EXORA analyzes your open workspace tabs for duplicates and domain clusters. Tabs are never
          closed automatically without your confirmation.
        </p>

        <div className="space-y-3 max-h-72 overflow-y-auto">
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold mb-2">
              Duplicate URLs ({duplicateGroups.length})
            </div>
            {duplicateGroups.length === 0 ? (
              <p className="text-xs text-slate-500">No duplicate tabs detected in this workspace.</p>
            ) : (
              duplicateGroups.map(([url, ids]) => (
                <div key={url} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <span className="font-mono truncate">{url}</span>
                  <button
                    onClick={() => {
                      ids.slice(1).forEach((id) => closeTab(id));
                      addToast(`Closed ${ids.length - 1} duplicate tab(s).`, 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    Close {ids.length - 1} extra
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold mb-2">
              Related Domain Clusters ({domainClusters.length})
            </div>
            {domainClusters.length === 0 ? (
              <p className="text-xs text-slate-500">No multi-tab domain clusters found.</p>
            ) : (
              domainClusters.map(([host, cluster]) => (
                <div key={host} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <span>
                    {host} · {cluster.length} tabs
                  </span>
                  <button
                    onClick={async () => {
                      try {
                        await createTabGroup(host, '#2563eb');
                        addToast(`Created tab group "${host}".`, 'success');
                      } catch (err) {
                        addToast(err instanceof Error ? err.message : 'Failed to create group.', 'error');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 shrink-0"
                  >
                    <FolderPlus className="w-3 h-3" />
                    Create group
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={() => {
              suspendBackgroundTabs();
              setOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Clock className="w-3.5 h-3.5" />
            Suspend Idle Background Tabs
          </button>
          <button
            onClick={() => setOpen(false)}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export const SessionRecoveryModal: React.FC = () => {
  const open = useExoraStore((s) => s.showSessionRecoveryPrompt);
  const setOpen = useExoraStore((s) => s.setShowSessionRecoveryPrompt);
  const sessions = useExoraStore((s) => s.sessions);
  const restoreSession = useExoraStore((s) => s.restoreSession);

  if (!open || sessions.length === 0) return null;
  const latest = sessions[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-blue-600" />
          <h3 className="font-display text-base font-semibold">Smart Session Recovery</h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Restore your previously saved workspace session "{latest.label}" ({latest.tabs.length}{' '}
          tab(s)) or start fresh.
        </p>
        <div className="max-h-40 overflow-y-auto space-y-1 text-xs border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          {latest.tabs.map((t, i) => (
            <div key={i} className="truncate text-slate-600 dark:text-slate-300">
              {t.title} · <span className="font-mono text-slate-400">{t.url}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => setOpen(false)}
            className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Start Clean Session
          </button>
          <button
            onClick={() => restoreSession(latest)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            Restore Session
          </button>
        </div>
      </div>
    </div>
  );
};
