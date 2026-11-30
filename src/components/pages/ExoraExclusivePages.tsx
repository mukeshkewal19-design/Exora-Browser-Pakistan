import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Compass,
  Download,
  FilePlus2,
  FolderKanban,
  Globe,
  Laptop,
  Layers,
  Lock,
  Network,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { INTERNAL_PAGES } from '../../shared/constants.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

// 1. EXORA ORBIT — Universal Browser Command Center
export const OrbitPage: React.FC = () => {
  const tabs = useExoraStore((s) => s.tabs);
  const workspaces = useExoraStore((s) => s.workspaces);
  const bookmarks = useExoraStore((s) => s.bookmarks);
  const history = useExoraStore((s) => s.history);
  const notes = useExoraStore((s) => s.notes);
  const activateTab = useExoraStore((s) => s.activateTab);
  const openTab = useExoraStore((s) => s.openTab);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const suspendBackgroundTabs = useExoraStore((s) => s.suspendBackgroundTabs);

  const [query, setQuery] = useState('');

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INTERNAL_PAGES.filter(
      (p) => !q || p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q) || p.url.includes(q)
    );
  }, [query]);

  const matchedTabs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tabs.filter((t) => !q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q));
  }, [tabs, query]);

  const matchedBookmarks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bookmarks.slice(0, 6);
    return bookmarks.filter((b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)).slice(0, 10);
  }, [bookmarks, query]);

  const matchedNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes.slice(0, 4);
    return notes.filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)).slice(0, 8);
  }, [notes, query]);

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Compass className="w-6 h-6 text-blue-600" />
            EXORA ORBIT
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Universal browser command center across open tabs, workspaces, memory, and tools.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openTab('exora://home', { isPrivate: true })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            <Lock className="w-3.5 h-3.5" />
            New Private Tab
          </button>
          <button
            onClick={() => suspendBackgroundTabs()}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Sleep Idle Tabs
          </button>
        </div>
      </div>

      {/* Universal Command Bar */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) {
              openTab(query.trim());
            }
          }}
          placeholder="Jump to tab, workspace, EXORA module, bookmark, note, or enter URL..."
          className="flex-1 bg-transparent text-sm focus:outline-none"
        />
        {query.trim() && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => openTab(query.trim())}
              className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Navigate
            </button>
            <button
              onClick={() => setAiPanelOpen(true, query.trim())}
              className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              Ask AI
            </button>
          </div>
        )}
      </div>

      {/* Exclusive EXORA Modules Grid */}
      <section className="space-y-2.5">
        <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-500">
          EXORA Modules & Internal Pages
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredPages.map((p) => (
            <button
              key={p.url}
              onClick={() => openTab(p.url)}
              className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 transition-colors"
            >
              <div className="text-sm font-semibold">{p.title}</div>
              <div className="text-xs text-slate-500 mt-1 line-clamp-1">{p.subtitle}</div>
              <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400 mt-2">{p.url}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Live Workspace & Tab Index */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">Open Tabs ({matchedTabs.length})</h3>
            <span className="text-xs text-slate-400">{workspaces.length} Workspaces</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {matchedTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => activateTab(t.id)}
                className="w-full py-2 flex items-center justify-between gap-2 text-left text-xs hover:text-blue-600"
              >
                <span className="truncate font-medium">
                  {t.isPrivate ? '[Private] ' : ''}
                  {t.title}
                </span>
                <span className="font-mono text-[11px] text-slate-400 truncate max-w-[180px]">{t.url}</span>
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
            {workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => switchWorkspace(w.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: w.color }} />
                {w.name}
              </button>
            ))}
          </div>
        </section>

        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h3 className="font-display text-sm font-semibold">
            Bookmarks & Memory ({matchedBookmarks.length + matchedNotes.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto text-xs">
            {matchedBookmarks.map((b) => (
              <button
                key={b.id}
                onClick={() => openTab(b.url)}
                className="w-full py-2 flex items-center justify-between gap-2 text-left hover:text-blue-600"
              >
                <span className="truncate font-medium">{b.title}</span>
                <span className="text-slate-400 shrink-0">Bookmark</span>
              </button>
            ))}
            {matchedNotes.map((n) => (
              <button
                key={n.id}
                onClick={() => openTab('exora://memory')}
                className="w-full py-2 flex items-center justify-between gap-2 text-left hover:text-blue-600"
              >
                <span className="truncate font-medium">{n.title}</span>
                <span className="text-slate-400 shrink-0">Memory Note</span>
              </button>
            ))}
            {history.slice(0, 4).map((h) => (
              <button
                key={h.id}
                onClick={() => openTab(h.url)}
                className="w-full py-2 flex items-center justify-between gap-2 text-left hover:text-blue-600"
              >
                <span className="truncate font-medium">{h.title}</span>
                <span className="text-slate-400 shrink-0">Recent</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

// 2. EXORA INTEL — Intelligent Research Environment
export const IntelPage: React.FC = () => {
  const tabs = useExoraStore((s) => s.tabs);
  const pageCache = useExoraStore((s) => s.pageCache);
  const settings = useExoraStore((s) => s.settings);
  const openTab = useExoraStore((s) => s.openTab);
  const saveNote = useExoraStore((s) => s.saveNote);
  const addToast = useExoraStore((s) => s.addToast);

  const loadedPages = useMemo(
    () =>
      tabs
        .map((t) => ({ tab: t, page: pageCache[t.id] }))
        .filter((x) => x.page && x.page.extractionOk),
    [tabs, pageCache]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadedPages.slice(0, 3).map((x) => x.tab.id)
  );
  const [researchUrl, setResearchUrl] = useState('');
  const [researchGoal, setResearchGoal] = useState(
    'Synthesize key arguments, factual differences, and citations across the selected sources.'
  );
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSynthesis = async () => {
    const chosen = loadedPages.filter((x) => selectedIds.includes(x.tab.id));
    if (chosen.length === 0) {
      setError('Load and select at least 1 readable webpage tab first.');
      return;
    }
    setRunning(true);
    setOutput('');
    setError(null);
    try {
      const res = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: researchGoal,
          model: settings.aiModel,
          taskType: chosen.length > 1 ? 'multi_tab' : 'research',
          contextMode: chosen.length > 1 ? 'selected_tabs' : 'current_page',
          contextPages: chosen.map((c) => ({
            title: c.page.title,
            url: c.page.finalUrl,
            content: c.page.plainText,
          })),
          saveConversation: settings.aiSaveConversations,
        }),
      });
      if (!res.ok || !res.body) {
        const e = await res.json().catch(() => ({ error: 'Synthesis failed' }));
        throw new Error(e.error || 'Synthesis failed');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const events = buf.split('\n\n');
        buf = events.pop() || '';
        for (const ev of events) {
          const lines = ev.split('\n');
          const evLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!evLine || !dataLine) continue;
          const evType = evLine.slice(6).trim();
          const data = JSON.parse(dataLine.slice(5).trim());
          if (evType === 'chunk' && data.text) setOutput((p) => p + data.text);
          if (evType === 'error') throw new Error(data.error);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research synthesis failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-blue-600" />
            EXORA INTEL
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Multi-tab intelligent research workbench with grounded extraction and Memory export.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!researchUrl.trim()) return;
            openTab(researchUrl.trim(), { activate: false });
            setResearchUrl('');
            addToast('Loading source in background tab for EXORA INTEL.', 'info');
          }}
          className="flex items-center gap-2"
        >
          <input
            value={researchUrl}
            onChange={(e) => setResearchUrl(e.target.value)}
            placeholder="Add source URL (e.g. wikipedia.org)"
            className="w-64 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />
          <button type="submit" className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium">
            Load Source
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h2 className="font-display text-sm font-semibold">
            Readable Sources ({loadedPages.length})
          </h2>
          {loadedPages.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              No extracted external web pages are open yet. Open websites or load a source URL above to synthesize them here.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {loadedPages.map(({ tab, page }) => (
                <label
                  key={tab.id}
                  className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(tab.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, tab.id] : prev.filter((id) => id !== tab.id)
                      )
                    }
                    className="mt-0.5 accent-blue-600"
                  />
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold truncate">{page.title}</div>
                    <div className="font-mono text-[11px] text-slate-400 truncate">{page.finalUrl}</div>
                    <div className="text-slate-500 mt-1 tabular-nums">{page.wordCount.toLocaleString()} words</div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500">Research Objective</label>
            <textarea
              rows={2}
              value={researchGoal}
              onChange={(e) => setResearchGoal(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={() => void runSynthesis()}
                disabled={running || loadedPages.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {running ? 'Synthesizing...' : 'Synthesize Selected Sources'}
              </button>
              {output && (
                <button
                  onClick={async () => {
                    try {
                      await saveNote({
                        title: `INTEL Brief · ${new Date().toLocaleDateString()}`,
                        content: output,
                        sourceUrl: loadedPages[0]?.page.finalUrl || null,
                        tags: ['exora-intel'],
                      });
                      addToast('Saved research brief to EXORA Memory.', 'success');
                    } catch (err) {
                      addToast(err instanceof Error ? err.message : 'Failed to save brief.', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Save Brief to Memory
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="min-h-[260px] p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-sm whitespace-pre-wrap leading-relaxed">
            {output || 'Select one or more loaded sources and click Synthesize to generate a source-cited intelligence brief.'}
          </div>
        </section>
      </div>
    </div>
  );
};

// 3. EXORA NEBULA — Visual Connected-Tab Workspace
export const NebulaPage: React.FC = () => {
  const tabs = useExoraStore((s) => s.tabs);
  const workspaces = useExoraStore((s) => s.workspaces);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const tabGroups = useExoraStore((s) => s.tabGroups);
  const activateTab = useExoraStore((s) => s.activateTab);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const createTabGroup = useExoraStore((s) => s.createTabGroup);
  const assignTabGroup = useExoraStore((s) => s.assignTabGroup);
  const addToast = useExoraStore((s) => s.addToast);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const wsTabs = useMemo(
    () => tabs.filter((t) => t.workspaceId === activeWorkspaceId),
    [tabs, activeWorkspaceId]
  );

  // Position tabs radially around central workspace hub and group hubs
  const nodes = useMemo(() => {
    const cx = 360;
    const cy = 220;
    const radius = 155;
    return wsTabs.map((t, idx) => {
      const angle = (idx / Math.max(1, wsTabs.length)) * Math.PI * 2 - Math.PI / 2;
      return {
        tab: t,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      };
    });
  }, [wsTabs]);

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Network className="w-6 h-6 text-blue-600" />
            EXORA NEBULA
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Visual connected-tab graph mapping active workspaces, tab groups, and web nodes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {workspaces.map((w) => (
            <button
              key={w.id}
              onClick={() => switchWorkspace(w.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                w.id === activeWorkspaceId
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: w.color }} />
              {w.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive SVG Tab Graph */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
          <svg viewBox="0 0 720 440" className="w-full h-[400px]">
            {/* Connections */}
            {nodes.map((n) => {
              const grp = tabGroups.find((g) => g.id === n.tab.groupId);
              return (
                <line
                  key={`line-${n.tab.id}`}
                  x1={360}
                  y1={220}
                  x2={n.x}
                  y2={n.y}
                  stroke={grp?.color || activeWs?.color || '#3b82f6'}
                  strokeWidth={2}
                  strokeOpacity={0.45}
                />
              );
            })}

            {/* Central Workspace Hub */}
            <g>
              <circle
                cx={360}
                cy={220}
                r={42}
                fill={activeWs?.color || '#2563eb'}
                fillOpacity={0.14}
                stroke={activeWs?.color || '#2563eb'}
                strokeWidth={2}
              />
              <text
                x={360}
                y={216}
                textAnchor="middle"
                className="fill-slate-900 dark:fill-slate-100 text-xs font-bold"
              >
                {activeWs?.name || 'Workspace'}
              </text>
              <text x={360} y={232} textAnchor="middle" className="fill-slate-500 text-[10px]">
                {wsTabs.length} tabs
              </text>
            </g>

            {/* Tab Nodes */}
            {nodes.map(({ tab, x, y }) => {
              const grp = tabGroups.find((g) => g.id === tab.groupId);
              return (
                <g
                  key={tab.id}
                  onClick={() => activateTab(tab.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x - 74}
                    y={y - 22}
                    width={148}
                    height={44}
                    rx={10}
                    className="fill-slate-50 dark:fill-slate-950 stroke-slate-300 dark:stroke-slate-700 hover:stroke-blue-500"
                    strokeWidth={1.5}
                  />
                  <circle cx={x - 56} cy={y} r={5} fill={grp?.color || '#3b82f6'} />
                  <text
                    x={x - 44}
                    y={y - 2}
                    className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
                  >
                    {(tab.title || 'Tab').slice(0, 17)}
                  </text>
                  <text x={x - 44} y={y + 12} className="fill-slate-400 text-[9px]">
                    {tab.url.replace(/^https?:\/\//, '').slice(0, 20)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Cluster & Group Inspector */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">Workspace Nodes</h2>
            <button
              onClick={async () => {
                try {
                  await createTabGroup(`Cluster ${tabGroups.length + 1}`, '#2563eb');
                  addToast('Created new NEBULA cluster group.', 'success');
                } catch (err) {
                  addToast(err instanceof Error ? err.message : 'Failed to create cluster.', 'error');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium"
            >
              <Plus className="w-3 h-3" />
              New Cluster
            </button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {wsTabs.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button onClick={() => activateTab(t.id)} className="font-semibold truncate hover:text-blue-600">
                    {t.title}
                  </button>
                  {t.isPrivate && <span className="text-[10px] font-mono text-slate-400">PRIVATE</span>}
                </div>
                <select
                  value={t.groupId || ''}
                  onChange={(e) => assignTabGroup(t.id, e.target.value || null)}
                  className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="">Unclustered</option>
                  {tabGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// 4. EXORA MEMORY — Personal Knowledge Library
export const MemoryPage: React.FC = () => {
  const collections = useExoraStore((s) => s.collections);
  const collectionItems = useExoraStore((s) => s.collectionItems);
  const notes = useExoraStore((s) => s.notes);
  const createCollection = useExoraStore((s) => s.createCollection);
  const saveNote = useExoraStore((s) => s.saveNote);
  const openTab = useExoraStore((s) => s.openTab);
  const addToast = useExoraStore((s) => s.addToast);

  const [query, setQuery] = useState('');
  const [newColName, setNewColName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter(
      (n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, query]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return collectionItems.filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.contentReference.toLowerCase().includes(q) ||
        (i.url || '').toLowerCase().includes(q)
    );
  }, [collectionItems, query]);

  const exportMarkdown = () => {
    const md = [
      '# EXORA MEMORY Export',
      `Exported: ${new Date().toISOString()}`,
      '',
      '## Notes',
      ...notes.map((n) => `### ${n.title}\n${n.sourceUrl ? `Source: ${n.sourceUrl}\n` : ''}\n${n.content}\n`),
      '## Collections',
      ...collections.map(
        (c) =>
          `### ${c.name}\n` +
          collectionItems
            .filter((i) => i.collectionId === c.id)
            .map((i) => `- [${i.title}](${i.url || '#'}): ${i.contentReference}`)
            .join('\n')
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exora-memory.md';
    a.click();
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" />
            EXORA MEMORY
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Personal knowledge library unifying notes, web highlights, AI briefs, and collections.
          </p>
        </div>
        <button
          onClick={exportMarkdown}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          Export Markdown
        </button>
      </div>

      <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search across all saved notes, highlights, and collections..."
          className="flex-1 bg-transparent text-xs focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Memory Capture & Notes */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h2 className="font-display text-sm font-semibold">Quick Knowledge Capture</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!noteTitle.trim()) return;
              try {
                await saveNote({ title: noteTitle.trim(), content: noteBody, tags: ['memory'] });
                setNoteTitle('');
                setNoteBody('');
                addToast('Saved to EXORA Memory.', 'success');
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Failed to save note.', 'error');
              }
            }}
            className="space-y-2.5"
          >
            <input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Knowledge note title..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <textarea
              rows={3}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write insights, citations, or excerpts..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium">
              Save to Memory
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {filteredNotes.map((n) => (
              <div key={n.id} className="py-3 space-y-1">
                <div className="text-xs font-semibold">{n.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
                  {n.content}
                </p>
                {n.sourceUrl && (
                  <button
                    onClick={() => openTab(n.sourceUrl!)}
                    className="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline truncate block max-w-full"
                  >
                    {n.sourceUrl}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Research Collections */}
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-blue-600" />
              Collections ({collections.length})
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newColName.trim()) return;
                try {
                  await createCollection(newColName.trim(), 'Created from EXORA Memory');
                  setNewColName('');
                } catch (err) {
                  addToast(err instanceof Error ? err.message : 'Failed to create collection.', 'error');
                }
              }}
              className="flex items-center gap-1.5"
            >
              <input
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New collection"
                className="w-36 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button type="submit" className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium">
                Add
              </button>
            </form>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <p className="text-xs text-slate-500">
                Save web pages via Universal Save or EXORA INTEL to populate your library.
              </p>
            ) : (
              filteredItems.map((item) => {
                const col = collections.find((c) => c.id === item.collectionId);
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{item.title}</span>
                      <span className="text-slate-400 shrink-0">{col?.name || 'Collection'}</span>
                    </div>
                    <p className="text-slate-500 line-clamp-2">{item.contentReference}</p>
                    {item.url && (
                      <button
                        onClick={() => openTab(item.url!)}
                        className="font-mono text-[11px] text-blue-600 hover:underline truncate block max-w-full"
                      >
                        {item.url}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

// 5. EXORA BRIDGE — Encrypted Desktop & Android Sync
export const BridgePage: React.FC = () => {
  const bridgeToken = useExoraStore((s) => s.bridgeToken);
  const bridgeAccount = useExoraStore((s) => s.bridgeAccount);
  const bridgeDevices = useExoraStore((s) => s.bridgeDevices);
  const bridgeSnapshots = useExoraStore((s) => s.bridgeSnapshots);
  const setBridgeSession = useExoraStore((s) => s.setBridgeSession);
  const refreshBridgeStatus = useExoraStore((s) => s.refreshBridgeStatus);
  const pushBridgeSync = useExoraStore((s) => s.pushBridgeSync);
  const pullBridgeSync = useExoraStore((s) => s.pullBridgeSync);
  const logoutBridge = useExoraStore((s) => s.logoutBridge);
  const addToast = useExoraStore((s) => s.addToast);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [deviceName, setDeviceName] = useState(
    typeof window !== 'undefined' && /Android/i.test(navigator.userAgent)
      ? 'Android Smartphone'
      : 'EXORA Windows x64 Desktop'
  );
  const [platform, setPlatform] = useState<'windows-x64' | 'android-mobile' | 'web-preview'>(
    typeof window !== 'undefined' && /Android/i.test(navigator.userAgent)
      ? 'android-mobile'
      : 'windows-x64'
  );
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    try {
      const endpoint = mode === 'register' ? '/api/bridge/register' : '/api/bridge/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'register' ? { email, displayName, password } : { email, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      setBridgeSession(data.token, data.account);
      setPassword('');
      await refreshBridgeStatus();
      addToast('Connected to EXORA Bridge.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  if (!bridgeToken || !bridgeAccount) {
    return (
      <div className="max-w-lg mx-auto py-12 px-6 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold">EXORA BRIDGE</h1>
              <p className="text-xs text-slate-500">AES-256-GCM Encrypted Desktop & Android Sync</p>
            </div>
          </div>

          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              onClick={() => setMode('login')}
              className={`flex-1 py-1.5 rounded-md font-medium ${
                mode === 'login' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setMode('register')}
              className={`flex-1 py-1.5 rounded-md font-medium ${
                mode === 'register' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            {mode === 'register' && (
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display Name (e.g. Mukesh)"
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Account email"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            {authError && <div className="text-xs text-red-600">{authError}</div>}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? 'Authenticating...' : mode === 'register' ? 'Create EXORA Bridge Account' : 'Sign In to EXORA Bridge'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Cloud className="w-6 h-6 text-blue-600" />
            EXORA BRIDGE
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Signed in as <span className="font-medium text-slate-900 dark:text-slate-100">{bridgeAccount.displayName}</span> ({bridgeAccount.email})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void refreshBridgeStatus()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={() => void logoutBridge()}
            className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Sync Controls */}
      <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h2 className="font-display text-sm font-semibold">Encrypted Workspace Synchronization</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Device Name"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as typeof platform)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="windows-x64">Windows 10/11 x64</option>
            <option value="android-mobile">Android Smartphone</option>
            <option value="web-preview">EXORA Workspace</option>
          </select>
          <div className="flex gap-2">
            <button
              onClick={() => void pushBridgeSync(deviceName, platform)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Upload className="w-3.5 h-3.5" />
              Push Sync
            </button>
            <button
              onClick={() => void pullBridgeSync()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              Pull Latest
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h2 className="font-display text-sm font-semibold">Linked Devices ({bridgeDevices.length})</h2>
          {bridgeDevices.length === 0 ? (
            <p className="text-xs text-slate-500">Push a sync snapshot to register this device.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {bridgeDevices.map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {d.platform === 'android-mobile' ? (
                      <Smartphone className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Laptop className="w-4 h-4 text-blue-600" />
                    )}
                    <div>
                      <div className="font-semibold">{d.deviceName}</div>
                      <div className="text-slate-400 font-mono text-[11px]">{d.platform}</div>
                    </div>
                  </div>
                  <span className="text-slate-500 tabular-nums">
                    {new Date(d.lastSyncAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h2 className="font-display text-sm font-semibold">Encrypted Sync Snapshots ({bridgeSnapshots.length})</h2>
          {bridgeSnapshots.length === 0 ? (
            <p className="text-xs text-slate-500">No encrypted snapshots stored yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {bridgeSnapshots.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      {s.deviceName}
                    </div>
                    <div className="text-slate-500 tabular-nums">
                      {s.tabCount} tabs · {s.bookmarkCount} bookmarks · {s.noteCount} notes
                    </div>
                  </div>
                  <button
                    onClick={() => void pullBridgeSync(s.id)}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Restore Tabs
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
