import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Folder,
  FolderPlus,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useExoraStore } from '../../stores/useExoraStore.ts';

export const BookmarksPage: React.FC = () => {
  const bookmarks = useExoraStore((s) => s.bookmarks);
  const folders = useExoraStore((s) => s.bookmarkFolders);
  const addBookmark = useExoraStore((s) => s.addBookmark);
  const updateBookmark = useExoraStore((s) => s.updateBookmark);
  const deleteBookmark = useExoraStore((s) => s.deleteBookmark);
  const createBookmarkFolder = useExoraStore((s) => s.createBookmarkFolder);
  const deleteBookmarkFolder = useExoraStore((s) => s.deleteBookmarkFolder);
  const importBookmarksHtml = useExoraStore((s) => s.importBookmarksHtml);
  const openTab = useExoraStore((s) => s.openTab);
  const addToast = useExoraStore((s) => s.addToast);

  const [selectedFolder, setSelectedFolder] = useState<string | 'all' | 'favorites'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title'>('recent');
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFolderName, setNewFolderName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = bookmarks.filter((b) => {
      if (selectedFolder === 'favorites' && !b.isFavorite) return false;
      if (selectedFolder !== 'all' && selectedFolder !== 'favorites' && b.folderId !== selectedFolder)
        return false;
      if (!q) return true;
      return b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q);
    });
    if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [bookmarks, selectedFolder, search, sortBy]);

  const duplicateUrls = useMemo(() => {
    const counts = new Map<string, number>();
    bookmarks.forEach((b) => counts.set(b.url, (counts.get(b.url) || 0) + 1));
    return new Set(Array.from(counts.entries()).filter(([, c]) => c > 1).map(([u]) => u));
  }, [bookmarks]);

  const exportHtml = () => {
    const rows = bookmarks
      .map((b) => `    <DT><A HREF="${b.url}">${b.title}</A>`)
      .join('\n');
    const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>EXORA Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${rows}\n</DL><p>`;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exora-bookmarks.html';
    a.click();
    addToast('Exported bookmarks HTML.', 'success');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await importBookmarksHtml(await file.text());
      addToast(`Imported ${count} bookmark(s).`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Import failed.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Bookmarks Manager</h1>
          <p className="text-sm text-slate-500 mt-1">
            {bookmarks.length} bookmark(s) · {duplicateUrls.size} duplicate URL(s) detected
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            Import HTML
            <input type="file" accept=".html,.htm" onChange={handleImport} className="hidden" />
          </label>
          <button
            onClick={exportHtml}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Export HTML
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Folders Sidebar */}
        <aside className="space-y-2">
          <button
            onClick={() => setSelectedFolder('all')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
              selectedFolder === 'all'
                ? 'bg-blue-600 text-white'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Bookmarks ({bookmarks.length})
          </button>
          <button
            onClick={() => setSelectedFolder('favorites')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
              selectedFolder === 'favorites'
                ? 'bg-blue-600 text-white'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Favorites ({bookmarks.filter((b) => b.isFavorite).length})
          </button>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
            {folders.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-1">
                <button
                  onClick={() => setSelectedFolder(f.id)}
                  className={`flex-1 flex items-center gap-2 text-left px-3 py-2 rounded-lg text-xs font-medium ${
                    selectedFolder === f.id
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </button>
                <button
                  onClick={() => void deleteBookmarkFolder(f.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600"
                  title="Delete folder"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newFolderName.trim()) return;
              try {
                await createBookmarkFolder(newFolderName.trim());
                setNewFolderName('');
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Failed to create folder.', 'error');
              }
            }}
            className="flex items-center gap-1 pt-2"
          >
            <input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="New folder..."
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="submit"
              className="p-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
              title="Create folder"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </form>
        </aside>

        {/* Main List */}
        <div className="md:col-span-3 space-y-4">
          {/* Add Bookmark & Search */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newTitle.trim() || !newUrl.trim()) return;
              try {
                const url = /^https?:\/\//i.test(newUrl.trim())
                  ? newUrl.trim()
                  : `https://${newUrl.trim()}`;
                await addBookmark({
                  title: newTitle.trim(),
                  url,
                  folderId:
                    selectedFolder !== 'all' && selectedFolder !== 'favorites' ? selectedFolder : null,
                  isFavorite: selectedFolder === 'favorites',
                });
                setNewTitle('');
                setNewUrl('');
                addToast('Bookmark added.', 'success');
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Failed to add bookmark.', 'error');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Bookmark title"
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bookmark
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search bookmarks..."
                className="flex-1 bg-transparent text-xs focus:outline-none"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'title')}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="recent">Sort: Recent</option>
              <option value="title">Sort: A–Z</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No bookmarks match this filter.</div>
            ) : (
              filtered.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <button
                      onClick={() => openTab(b.url)}
                      className="text-sm font-medium hover:text-blue-600 truncate block text-left"
                    >
                      {b.title}
                      {duplicateUrls.has(b.url) && (
                        <span className="ml-2 text-[11px] text-amber-600 font-normal">
                          · Duplicate URL
                        </span>
                      )}
                    </button>
                    <div className="text-xs font-mono text-slate-400 truncate">{b.url}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={b.folderId || ''}
                      onChange={(e) => void updateBookmark(b.id, { folderId: e.target.value || null })}
                      className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="">Unfiled</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => void updateBookmark(b.id, { isFavorite: !b.isFavorite })}
                      className={`p-1.5 rounded-lg ${
                        b.isFavorite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'
                      }`}
                      title="Toggle favorite"
                    >
                      <Star className="w-3.5 h-3.5" fill={b.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      onClick={() => openTab(b.url)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => void deleteBookmark(b.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                      title="Delete bookmark"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const HistoryPage: React.FC = () => {
  const history = useExoraStore((s) => s.history);
  const deleteHistoryEntry = useExoraStore((s) => s.deleteHistoryEntry);
  const clearHistory = useExoraStore((s) => s.clearHistory);
  const openTab = useExoraStore((s) => s.openTab);
  const addToast = useExoraStore((s) => s.addToast);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week'>('all');
  const [groupByDomain, setGroupByDomain] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return history.filter((h) => {
      if (dateFilter === 'today' && now - h.visitTime > 86_400_000) return false;
      if (dateFilter === 'week' && now - h.visitTime > 604_800_000) return false;
      if (!q) return true;
      return h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q);
    });
  }, [history, search, dateFilter]);

  const grouped = useMemo(() => {
    if (!groupByDomain) return null;
    const map = new Map<string, typeof filtered>();
    filtered.forEach((item) => {
      let host = 'internal';
      try {
        host = new URL(item.url).hostname;
      } catch {
        // ignore
      }
      map.set(host, [...(map.get(host) || []), item]);
    });
    return Array.from(map.entries());
  }, [groupByDomain, filtered]);

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Browsing History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Chronological visit log stored locally in SQLite.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              await clearHistory('hour');
              addToast('Cleared last hour of history.', 'info');
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Clear Last Hour
          </button>
          <button
            onClick={async () => {
              await clearHistory('all');
              addToast('All browsing history cleared.', 'info');
            }}
            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
          >
            Clear All History
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title or domain..."
            className="flex-1 bg-transparent text-xs focus:outline-none"
          />
        </div>
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | 'week')}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">All Time</option>
          <option value="today">Past 24 Hours</option>
          <option value="week">Past 7 Days</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={groupByDomain}
            onChange={(e) => setGroupByDomain(e.target.checked)}
            className="accent-blue-600"
          />
          Group by website
        </label>
      </div>

      {groupByDomain && grouped ? (
        <div className="space-y-4">
          {grouped.map(([domain, items]) => (
            <div
              key={domain}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
            >
              <div className="font-display text-sm font-semibold">
                {domain} · <span className="text-slate-400 font-normal">{items.length} visit(s)</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((h) => (
                  <div key={h.id} className="py-2 flex items-center justify-between gap-4 text-xs">
                    <button
                      onClick={() => openTab(h.url)}
                      className="text-left hover:text-blue-600 truncate font-medium"
                    >
                      {h.title}
                    </button>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-slate-400 tabular-nums">
                        {new Date(h.visitTime).toLocaleString()}
                      </span>
                      <button
                        onClick={() => void deleteHistoryEntry(h.id)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No history records found.</div>
          ) : (
            filtered.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <button
                    onClick={() => openTab(h.url)}
                    className="text-sm font-medium hover:text-blue-600 truncate block text-left"
                  >
                    {h.title}
                  </button>
                  <div className="text-xs font-mono text-slate-400 truncate">{h.url}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className="text-slate-400 font-mono tabular-nums">
                    {new Date(h.visitTime).toLocaleString()}
                  </span>
                  <button
                    onClick={() => void deleteHistoryEntry(h.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
