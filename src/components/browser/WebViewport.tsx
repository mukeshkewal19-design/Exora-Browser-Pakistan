import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Globe,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getDesktopBridge } from '../../shared/desktopBridge.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

interface ContextMenuState {
  x: number;
  y: number;
  linkUrl?: string;
  selectedText?: string;
}

export const WebViewport: React.FC<{ tabId: string }> = ({ tabId }) => {
  const tabs = useExoraStore((s) => s.tabs);
  const pageCache = useExoraStore((s) => s.pageCache);
  const extensions = useExoraStore((s) => s.extensions);
  const readerModeTabIds = useExoraStore((s) => s.readerModeTabIds);
  const toggleReaderMode = useExoraStore((s) => s.toggleReaderMode);
  const navigateTab = useExoraStore((s) => s.navigateTab);
  const openTab = useExoraStore((s) => s.openTab);
  const reloadTab = useExoraStore((s) => s.reloadTab);
  const findInPageOpen = useExoraStore((s) => s.findInPageOpen);
  const setFindInPageOpen = useExoraStore((s) => s.setFindInPageOpen);
  const findQuery = useExoraStore((s) => s.findQuery);
  const setFindQuery = useExoraStore((s) => s.setFindQuery);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const saveNote = useExoraStore((s) => s.saveNote);
  const startDownload = useExoraStore((s) => s.startDownload);
  const addToast = useExoraStore((s) => s.addToast);

  const [readerTheme, setReaderTheme] = useState<'paper' | 'sepia' | 'night'>('paper');
  const [readerFontSize, setReaderFontSize] = useState(17);
  const [readerWidth, setReaderWidth] = useState<'narrow' | 'medium' | 'wide'>('medium');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [showLiveIframe, setShowLiveIframe] = useState(false);

  const contentRef = useRef<HTMLDivElement | null>(null);

  const tab = tabs.find((t) => t.id === tabId);
  const page = pageCache[tabId];
  const isReader = Boolean(readerModeTabIds[tabId]);
  const desktopBridge = getDesktopBridge();
  const darkReaderEnabled = extensions.some(
    (e) => e.extensionId === 'chrome.compat.darkreader' && e.enabled
  );
  const memoryClipperEnabled = extensions.some(
    (e) => e.extensionId === 'exora.memory.clipper' && e.enabled
  );

  const matchCount = useMemo(() => {
    if (!findQuery.trim() || !page?.plainText) return 0;
    const regex = new RegExp(findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    return (page.plainText.match(regex) || []).length;
  }, [findQuery, page]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string; tabId?: string; url?: string } | null;
      if (
        payload &&
        payload.type === 'EXORA_NAVIGATE' &&
        payload.tabId === tabId &&
        typeof payload.url === 'string' &&
        /^https?:\/\//i.test(payload.url)
      ) {
        void navigateTab(tabId, payload.url, 'link');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [tabId, navigateTab]);

  if (!tab) return null;

  if (desktopBridge && !isReader && !tab.sleeping && !tab.url.startsWith('exora://')) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 bg-slate-950 text-slate-300 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 max-w-md text-center space-y-2">
          <div className="font-semibold text-slate-100">Native Chromium WebContentsView Active</div>
          <p className="text-slate-400 font-mono truncate">{tab.url}</p>
          <p className="text-slate-500">
            Overlaying menus or Reader Mode pauses native rendering automatically so UI controls stay responsive.
          </p>
        </div>
      </div>
    );
  }

  if (tab.sleeping) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md space-y-3">
          <h2 className="font-display text-lg font-semibold">Tab Suspended to Save Memory</h2>
          <p className="text-xs text-slate-500 font-mono truncate">{tab.url}</p>
          <button
            onClick={() => void reloadTab(tabId)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            Wake & Reload Tab
          </button>
        </div>
      </div>
    );
  }

  if (tab.loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          <span>Loading {tab.url}...</span>
        </div>
      </div>
    );
  }

  if (tab.errorMessage) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-lg w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-amber-600">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Page Could Not Be Loaded
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{tab.errorMessage}</p>
          <div className="text-xs font-mono text-slate-500 break-all bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
            {tab.url}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={() => void reloadTab(tabId)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try Again
            </button>
            <button
              onClick={() => void navigateTab(tabId, 'exora://home')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8">
        <button
          onClick={() => void reloadTab(tabId)}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
        >
          Load {tab.url}
        </button>
      </div>
    );
  }

  const handleLinkClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const anchor = (e.target as HTMLElement).closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || !href.startsWith('http')) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.button === 1) {
      openTab(href, { activate: false });
      addToast('Opened link in background tab.', 'info');
    } else {
      void navigateTab(tabId, href, 'link');
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const anchor = (e.target as HTMLElement).closest('a');
    const selectedText = window.getSelection()?.toString().trim() || undefined;
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 240),
      y: Math.min(e.clientY, window.innerHeight - 220),
      linkUrl: anchor?.getAttribute('href') || undefined,
      selectedText,
    });
  };

  const readerThemeClass =
    readerTheme === 'sepia'
      ? 'bg-[#f6eedb] text-[#3c2f1f]'
      : readerTheme === 'night'
      ? 'bg-slate-950 text-slate-200'
      : 'bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100';

  const readerMaxWidth =
    readerWidth === 'narrow' ? 'max-w-xl' : readerWidth === 'wide' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div className="h-full flex flex-col relative bg-white dark:bg-slate-950" onClick={() => setContextMenu(null)}>
      {/* Find in Page Bar */}
      {findInPageOpen && (
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs">
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <input
              autoFocus
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              placeholder="Find on page..."
              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs w-56 focus:outline-none"
            />
            {findQuery && (
              <span className="font-mono text-slate-500 tabular-nums">{matchCount} match(es)</span>
            )}
          </div>
          <button onClick={() => setFindInPageOpen(false)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Page Status / Reader Controls Sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          {tab.isPrivate && (
            <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold shrink-0">
              Private Tab
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 font-medium shrink-0">
            {page.https ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            )}
            {page.siteName}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-500 tabular-nums">
            {page.isPdf
              ? 'PDF Document'
              : `${page.wordCount.toLocaleString()} words · ${page.readingMinutes} min read`}
          </span>
          {page.trackersDetected.length > 0 && (
            <>
              <span className="text-slate-400">·</span>
              <span className="text-blue-600 dark:text-blue-400 tabular-nums">
                {page.trackersDetected.length} tracker(s) stripped
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isReader && !page.isPdf && (
            <div className="flex items-center gap-1.5 mr-2">
              <button
                onClick={() => setReaderFontSize((s) => Math.max(13, s - 1))}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700"
              >
                A-
              </button>
              <button
                onClick={() => setReaderFontSize((s) => Math.min(24, s + 1))}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700"
              >
                A+
              </button>
              <select
                value={readerWidth}
                onChange={(e) => setReaderWidth(e.target.value as typeof readerWidth)}
                className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="narrow">Narrow</option>
                <option value="medium">Medium</option>
                <option value="wide">Wide</option>
              </select>
              <select
                value={readerTheme}
                onChange={(e) => setReaderTheme(e.target.value as typeof readerTheme)}
                className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="paper">Paper</option>
                <option value="sepia">Sepia</option>
                <option value="night">Night</option>
              </select>
            </div>
          )}

          {memoryClipperEnabled && (
            <button
              onClick={async () => {
                try {
                  await saveNote({
                    title: `Clip · ${page.title}`,
                    content: `${page.description ? `${page.description}\n\n` : ''}${page.plainText.slice(0, 1200)}`,
                    sourceUrl: page.finalUrl,
                    tags: ['clipped', 'exora-memory'],
                  });
                  addToast('Clipped page to EXORA Memory.', 'success');
                } catch (err) {
                  addToast(err instanceof Error ? err.message : 'Failed to clip page.', 'error');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
              title="EXORA Memory Clipper Extension"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-blue-600" />
              Clip to Memory
            </button>
          )}

          {page.isPdf ? (
            <button
              onClick={() => setAiPanelOpen(true, `Analyze PDF document: ${page.finalUrl}`)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-600 bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Analyze PDF with AI
            </button>
          ) : (
            <button
              onClick={() => toggleReaderMode(tabId)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                isReader
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Reader Mode
            </button>
          )}

          {page.frameable && !page.isPdf && (
            <button
              onClick={() => setShowLiveIframe((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium ${
                showLiveIframe
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-600'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              {showLiveIframe ? 'Styled View' : 'Direct Frame'}
            </button>
          )}

          <button
            onClick={() => void startDownload(page.finalUrl)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Download file"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <a
            href={page.finalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Open original URL in OS browser"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Warning banner for HTTP or reputation caution */}
      {page.reputation.status !== 'nominal' && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{page.reputation.reasons.join(' ')}</span>
        </div>
      )}

      {/* Explicit extraction failure banner */}
      {!page.extractionOk && page.extractionError && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-950/30 border-b border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{page.extractionError}</span>
        </div>
      )}

      {/* Viewport Content */}
      {page.isPdf ? (
        <iframe
          src={`/api/browse/pdf?url=${encodeURIComponent(page.finalUrl)}`}
          title={page.title}
          className="flex-1 w-full border-0 bg-slate-100 dark:bg-slate-900"
        />
      ) : !isReader && !showLiveIframe ? (
        <iframe
          key={`${tabId}:${page.finalUrl}:${darkReaderEnabled ? 'dark' : 'light'}`}
          src={`/api/browse/render?url=${encodeURIComponent(page.finalUrl)}&tabId=${encodeURIComponent(tabId)}&dark=${darkReaderEnabled ? '1' : '0'}`}
          title={page.title}
          sandbox="allow-scripts allow-forms allow-popups allow-same-origin"
          referrerPolicy="no-referrer"
          className="flex-1 w-full border-0 bg-white dark:bg-slate-950"
        />
      ) : showLiveIframe && page.frameable ? (
        <iframe
          src={page.finalUrl}
          title={page.title}
          sandbox="allow-scripts allow-same-origin allow-forms"
          referrerPolicy="no-referrer"
          className="flex-1 w-full border-0 bg-white"
        />
      ) : (
        <div
          ref={contentRef}
          onClick={handleLinkClick}
          onContextMenu={handleContextMenu}
          className={`flex-1 overflow-y-auto px-6 py-8 ${
            isReader
              ? readerThemeClass
              : darkReaderEnabled
              ? 'bg-slate-950 text-slate-100'
              : 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
          }`}
        >
          <article
            className={`mx-auto ${isReader ? readerMaxWidth : 'max-w-4xl'} space-y-6`}
            style={isReader ? { fontSize: `${readerFontSize}px`, lineHeight: 1.7 } : undefined}
          >
            <header className="space-y-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-mono text-slate-400 break-all">{page.finalUrl}</div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                {page.title}
              </h1>
              {page.description && (
                <p className="text-sm text-slate-500 dark:text-slate-400">{page.description}</p>
              )}
            </header>

            <div
              className="exora-web-prose space-y-4 text-sm sm:text-base leading-relaxed [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-6 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_img]:max-w-full [&_img]:rounded-lg [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:bg-slate-100 dark:[&_pre]:bg-slate-900 [&_pre]:overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: page.readableHtml }}
            />

            {page.links.length > 0 && !isReader && (
              <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="font-display text-xs font-semibold text-slate-500">
                  Extracted Page Links ({page.links.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {page.links.slice(0, 16).map((lnk, idx) => (
                    <a
                      key={idx}
                      href={lnk.href}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline truncate"
                    >
                      {lnk.text}
                    </a>
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      )}

      {/* Custom Web Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.linkUrl && (
            <>
              <button
                onClick={() => {
                  openTab(contextMenu.linkUrl!, { activate: true });
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Open link in new tab
              </button>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(contextMenu.linkUrl!);
                  addToast('Link copied to clipboard.', 'info');
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy link address
              </button>
              <button
                onClick={() => {
                  void startDownload(contextMenu.linkUrl!);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Download link target
              </button>
            </>
          )}

          {contextMenu.selectedText && (
            <>
              <button
                onClick={() => {
                  setAiPanelOpen(true, contextMenu.selectedText!);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Explain selection with EXORA AI
              </button>
              <button
                onClick={async () => {
                  try {
                    await saveNote({
                      title: `Annotation · ${page.title}`,
                      content: contextMenu.selectedText!,
                      sourceUrl: page.finalUrl,
                      tags: ['annotation'],
                    });
                    addToast('Saved highlight to Notes.', 'success');
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'Failed to save highlight.', 'error');
                  } finally {
                    setContextMenu(null);
                  }
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Highlight to Notes
              </button>
              <button
                onClick={() => {
                  openTab(contextMenu.selectedText!, { activate: true });
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Search className="w-3.5 h-3.5" />
                Search selected text
              </button>
            </>
          )}

          {!contextMenu.linkUrl && !contextMenu.selectedText && (
            <>
              <button
                onClick={() => {
                  void reloadTab(tabId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Reload page
              </button>
              <button
                onClick={() => {
                  toggleReaderMode(tabId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Toggle Reader Mode
              </button>
              <button
                onClick={() => {
                  setAiPanelOpen(true);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Ask EXORA AI about page
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
