import React, { useEffect, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Download,
  FileText,
  FolderKanban,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PerformanceSnapshot } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const PerformancePage: React.FC = () => {
  const tabs = useExoraStore((s) => s.tabs);
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const suspendBackgroundTabs = useExoraStore((s) => s.suspendBackgroundTabs);
  const closeTab = useExoraStore((s) => s.closeTab);
  const reloadTab = useExoraStore((s) => s.reloadTab);
  const extensions = useExoraStore((s) => s.extensions);

  const [snapshot, setSnapshot] = useState<PerformanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/system/performance');
      if (res.ok) {
        const data = await res.json();
        setSnapshot(data.snapshot);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchMetrics();
    const timer = setInterval(() => void fetchMetrics(), 5000);
    return () => clearInterval(timer);
  }, []);

  const sleepingCount = tabs.filter((t) => t.sleeping).length;
  const activeCount = tabs.length - sleepingCount;

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Performance Center</h1>
          <p className="text-sm text-slate-500 mt-1">
            Live process memory, SQLite storage telemetry, and tab suspension controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={suspendBackgroundTabs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Moon className="w-3.5 h-3.5" />
            Suspend Idle Tabs
          </button>
          <button
            onClick={() => void fetchMetrics()}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800"
            title="Refresh metrics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Real Telemetry Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Process RSS Memory</div>
          <div className="font-display text-xl font-bold mt-1 tabular-nums">
            {snapshot ? formatMb(snapshot.processMemory.rssBytes) : '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
            Heap: {snapshot ? formatMb(snapshot.processMemory.heapUsedBytes) : '—'}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Active / Sleeping Tabs</div>
          <div className="font-display text-xl font-bold mt-1 tabular-nums">
            {activeCount} / {sleepingCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Total open: {tabs.length}</div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">SQLite Database Size</div>
          <div className="font-display text-xl font-bold mt-1 tabular-nums">
            {snapshot ? `${(snapshot.databaseSizeBytes / 1024).toFixed(1)} KB` : '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {snapshot?.platform || '—'}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Server Uptime</div>
          <div className="font-display text-xl font-bold mt-1 tabular-nums">
            {snapshot ? `${snapshot.uptimeSeconds}s` : '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            Node {snapshot?.nodeVersion || '—'}
          </div>
        </div>
      </div>

      {/* Battery Saver & Auto Sleep */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BatteryCharging className="w-5 h-5 text-blue-600" />
          <div>
            <div className="text-sm font-semibold">Battery Saver & Background Tab Sleeping</div>
            <div className="text-xs text-slate-500">
              Reduces animation intensity and suspends inactive tabs after {settings.autoSleepTabsMinutes} min.
            </div>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={settings.batterySaver}
            onChange={(e) =>
              void updateSettings({
                batterySaver: e.target.checked,
                reducedMotion: e.target.checked ? true : settings.reducedMotion,
              })
            }
            className="accent-blue-600 h-4 w-4"
          />
          Enable Battery Saver
        </label>
      </div>

      {/* Open Tab Process List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            <h2 className="font-display text-sm font-semibold">Active Tab & Extension Processes</h2>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">
            {extensions.filter((e) => e.enabled).length} active extension(s)
          </span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {tabs.map((t) => (
            <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {t.title} {t.sleeping && <span className="text-slate-400">(Sleeping)</span>}
                </div>
                <div className="font-mono text-slate-400 truncate">{t.url}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => void reloadTab(t.id)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700"
                >
                  Reload
                </button>
                <button
                  onClick={() => closeTab(t.id)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-red-600"
                >
                  Close
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export const CollectionsPage: React.FC = () => {
  const collections = useExoraStore((s) => s.collections);
  const collectionItems = useExoraStore((s) => s.collectionItems);
  const createCollection = useExoraStore((s) => s.createCollection);
  const deleteCollection = useExoraStore((s) => s.deleteCollection);
  const addCollectionItem = useExoraStore((s) => s.addCollectionItem);
  const deleteCollectionItem = useExoraStore((s) => s.deleteCollectionItem);
  const openTab = useExoraStore((s) => s.openTab);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const addToast = useExoraStore((s) => s.addToast);

  const [selectedId, setSelectedId] = useState<string>(collections[0]?.id || '');
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [itemTags, setItemTags] = useState('');

  const activeCol = collections.find((c) => c.id === selectedId) || collections[0];
  const items = activeCol ? collectionItems.filter((i) => i.collectionId === activeCol.id) : [];

  const exportMarkdown = () => {
    if (!activeCol) return;
    const md = [
      `# ${activeCol.name}`,
      activeCol.description ? `\n${activeCol.description}\n` : '',
      ...items.map(
        (i) =>
          `\n## ${i.title}\n${i.url ? `- Source: ${i.url}\n` : ''}${
            i.tags.length ? `- Tags: ${i.tags.join(', ')}\n` : ''
          }\n${i.contentReference}`
      ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${activeCol.name.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    addToast('Exported collection to Markdown.', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">EXORA Collections</h1>
          <p className="text-sm text-slate-500 mt-1">
            Organize research topics, saved webpages, excerpts, tags, and exportable briefs.
          </p>
        </div>
        {activeCol && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const combined = items
                  .map((i) => `${i.title} (${i.url || 'note'}): ${i.contentReference}`)
                  .join('\n\n');
                setAiPanelOpen(true, `Collection: ${activeCol.name}\n\n${combined}`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Summarize with AI
            </button>
            <button
              onClick={exportMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Export Markdown
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <aside className="space-y-3">
          <div className="space-y-1">
            {collections.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-1">
                <button
                  onClick={() => setSelectedId(c.id)}
                  className={`flex-1 flex items-center gap-2 text-left px-3 py-2 rounded-lg text-xs font-medium ${
                    activeCol?.id === c.id
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <FolderKanban className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{c.name}</span>
                </button>
                <button
                  onClick={() => void deleteCollection(c.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!colName.trim()) return;
              try {
                await createCollection(colName.trim(), colDesc.trim());
                setColName('');
                setColDesc('');
                addToast('Collection created.', 'success');
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Failed to create collection.', 'error');
              }
            }}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
          >
            <div className="text-xs font-semibold">New Collection</div>
            <input
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Collection name"
              className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
              placeholder="Description"
              className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <button
              type="submit"
              className="w-full py-1.5 rounded bg-blue-600 text-white text-xs font-medium"
            >
              Create
            </button>
          </form>
        </aside>

        <div className="md:col-span-3 space-y-4">
          {activeCol ? (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!itemTitle.trim()) return;
                  try {
                    await addCollectionItem(activeCol.id, {
                      itemType: itemUrl.trim() ? 'page' : 'note',
                      title: itemTitle.trim(),
                      url: itemUrl.trim() || null,
                      contentReference: itemNote.trim(),
                      tags: itemTags
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    });
                    setItemTitle('');
                    setItemUrl('');
                    setItemNote('');
                    setItemTags('');
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'Failed to save item.', 'error');
                  }
                }}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="Item title"
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                  <input
                    value={itemUrl}
                    onChange={(e) => setItemUrl(e.target.value)}
                    placeholder="Optional URL (https://...)"
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                  />
                  <input
                    value={itemTags}
                    onChange={(e) => setItemTags(e.target.value)}
                    placeholder="Tags (comma-separated)"
                    className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={itemNote}
                    onChange={(e) => setItemNote(e.target.value)}
                    placeholder="Excerpt or summary..."
                    className="flex-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Item
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {items.length === 0 ? (
                  <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
                    No items in this collection yet.
                  </div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          {item.url ? (
                            <button
                              onClick={() => openTab(item.url!)}
                              className="text-sm font-semibold hover:text-blue-600 text-left"
                            >
                              {item.title}
                            </button>
                          ) : (
                            <div className="text-sm font-semibold">{item.title}</div>
                          )}
                          <div className="text-xs text-slate-400">
                            {item.itemType}
                            {item.tags.length > 0 && ` · ${item.tags.join(', ')}`}
                          </div>
                        </div>
                        <button
                          onClick={() => void deleteCollectionItem(item.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {item.contentReference && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.contentReference}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">Create a collection to begin.</div>
          )}
        </div>
      </div>
    </div>
  );
};

export const NotesPage: React.FC = () => {
  const notes = useExoraStore((s) => s.notes);
  const saveNote = useExoraStore((s) => s.saveNote);
  const deleteNote = useExoraStore((s) => s.deleteNote);
  const openTab = useExoraStore((s) => s.openTab);
  const addToast = useExoraStore((s) => s.addToast);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      await saveNote({
        id: editingId,
        title: title.trim(),
        content: content.trim(),
        sourceUrl: sourceUrl.trim() || null,
      });
      setEditingId(undefined);
      setTitle('');
      setContent('');
      setSourceUrl('');
      addToast('Note saved to SQLite.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to save note.', 'error');
    }
  };

  const exportNotes = () => {
    const md = notes
      .map(
        (n) =>
          `# ${n.title}\n${n.sourceUrl ? `Source: ${n.sourceUrl}\n` : ''}\n${n.content}\n\n---\n`
      )
      .join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exora-notes.md';
    a.click();
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Reading & Notes Center</h1>
          <p className="text-sm text-slate-500 mt-1">
            Personal notes, reading list highlights, and web page annotations.
          </p>
        </div>
        <button
          onClick={exportNotes}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Export Notes (.md)
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Optional source URL"
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
        </div>
        <textarea
          rows={4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write note or web annotation..."
          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            {editingId ? 'Update Note' : 'Save Note'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setTitle('');
                setContent('');
                setSourceUrl('');
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {notes.map((n) => (
          <div
            key={n.id}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                <h3 className="font-display text-sm font-semibold truncate">{n.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-xs">
                <button
                  onClick={() => {
                    setEditingId(n.id);
                    setTitle(n.title);
                    setContent(n.content);
                    setSourceUrl(n.sourceUrl || '');
                  }}
                  className="text-slate-500 hover:text-blue-600"
                >
                  Edit
                </button>
                <button
                  onClick={() => void deleteNote(n.id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {n.sourceUrl && (
              <button
                onClick={() => openTab(n.sourceUrl!)}
                className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline truncate block max-w-full"
              >
                {n.sourceUrl}
              </button>
            )}
            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {n.content}
            </p>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              Updated {new Date(n.updatedAt).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
