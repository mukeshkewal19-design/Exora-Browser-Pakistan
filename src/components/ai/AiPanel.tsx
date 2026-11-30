import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  History,
  Languages,
  Layers,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { AiContextMode, AiMessage } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';

interface AiPanelProps {
  fullPage?: boolean;
}

export const AiPanel: React.FC<AiPanelProps> = ({ fullPage = false }) => {
  const aiPanelOpen = useExoraStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const preloadedText = useExoraStore((s) => s.aiPreloadedText);
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const tabs = useExoraStore((s) => s.tabs);
  const activeTabId = useExoraStore((s) => s.activeTabId);
  const pageCache = useExoraStore((s) => s.pageCache);
  const conversations = useExoraStore((s) => s.conversations);
  const activeConvId = useExoraStore((s) => s.aiActiveConversationId);
  const setActiveConvId = useExoraStore((s) => s.setAiActiveConversationId);
  const refreshConversations = useExoraStore((s) => s.refreshConversations);
  const saveNote = useExoraStore((s) => s.saveNote);
  const addToast = useExoraStore((s) => s.addToast);

  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [contextMode, setContextMode] = useState<AiContextMode>(settings.aiDefaultContextMode);
  const [selectedTabIds, setSelectedTabIds] = useState<string[]>([]);
  const [manualContext, setManualContext] = useState('');
  const [inspectContext, setInspectContext] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState('Urdu');
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const skipNextConvFetchRef = useRef<string | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const activePage = activeTab ? pageCache[activeTab.id] : undefined;
  const webTabs = useMemo(
    () => tabs.filter((t) => pageCache[t.id] && pageCache[t.id].extractionOk),
    [tabs, pageCache]
  );

  useEffect(() => {
    if (preloadedText) {
      if (preloadedText.startsWith('Analyze PDF document:')) {
        setContextMode('current_page');
        setPrompt('Analyze this PDF document: summarize its core findings, sections, and key figures.');
      } else {
        setContextMode('selected_text');
        setManualContext(preloadedText);
        setPrompt('Explain and analyze this selected text:');
      }
    }
  }, [preloadedText]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    if (skipNextConvFetchRef.current === activeConvId) {
      skipNextConvFetchRef.current = null;
      return;
    }
    void (async () => {
      try {
        const res = await fetch(`/api/ai/conversations/${activeConvId}/messages`);
        if (res.ok) {
          const data = await res.json();
          setMessages(data.messages || []);
        }
      } catch {
        // ignore transient history load error
      }
    })();
  }, [activeConvId]);

  const [clearedForTabId, setClearedForTabId] = useState<string | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, streaming]);

  useEffect(() => {
    setStreamError(null);
    if (!activeTab || activeTab.url.startsWith('exora://')) {
      if (contextMode === 'current_page') {
        setContextMode('none');
      }
      return;
    }
    if (
      activePage &&
      (activePage.extractionOk || activePage.isPdf) &&
      settings.aiDefaultContextMode === 'current_page' &&
      contextMode === 'none' &&
      clearedForTabId !== activeTab.id
    ) {
      setContextMode('current_page');
    }
  }, [
    activeTab?.id,
    activeTab?.url,
    activePage?.extractionOk,
    activePage?.isPdf,
    settings.aiDefaultContextMode,
    clearedForTabId,
  ]);

  if (!fullPage && !aiPanelOpen) return null;

  const buildContextPages = (): Array<{ title: string; url: string; content: string }> => {
    if (contextMode === 'current_page' && activeTab && activePage) {
      return [{ title: activePage.title, url: activePage.finalUrl, content: activePage.plainText }];
    }
    if (contextMode === 'selected_tabs') {
      return selectedTabIds
        .map((id) => pageCache[id])
        .filter(Boolean)
        .map((p) => ({ title: p.title, url: p.finalUrl, content: p.plainText }));
    }
    if (contextMode === 'manual' && manualContext.trim()) {
      return [{ title: 'Manual Context', url: 'exora://manual', content: manualContext }];
    }
    return [];
  };

  const contextPreviewLabel = (() => {
    if (contextMode === 'none') return 'No page context shared';
    if (contextMode === 'current_page') {
      if (!activePage) return 'Current tab has no external web content loaded';
      if (activePage.isPdf) return `PDF Document ready: ${activePage.title}`;
      if (!activePage.extractionOk) return `Extraction failed: ${activePage.extractionError || 'No readable text'}`;
      return `Current page: ${activePage.title} (${activePage.wordCount.toLocaleString()} words)`;
    }
    if (contextMode === 'selected_text') {
      return `Selected text (${manualContext.length.toLocaleString()} chars)`;
    }
    if (contextMode === 'selected_tabs') {
      return `${selectedTabIds.length} tab(s) selected for comparison`;
    }
    return `Manual excerpt (${manualContext.length.toLocaleString()} chars)`;
  })();

  const testProvider = async () => {
    setCheckingHealth(true);
    setHealthStatus(null);
    try {
      const res = await fetch('/api/ai/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: settings.aiModel }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setHealthStatus(data.message);
      } else {
        setHealthStatus(data.error || 'Provider check failed');
      }
    } catch {
      setHealthStatus('Network error reaching AI backend.');
    } finally {
      setCheckingHealth(false);
    }
  };

  const sendPrompt = async (
    customPrompt?: string,
    taskType:
      | 'chat'
      | 'summarize'
      | 'key_points'
      | 'explain'
      | 'multi_tab'
      | 'writing'
      | 'research'
      | 'translate'
      | 'pdf' = 'chat',
    overrideContextMode?: AiContextMode,
    pdfUrlOverride?: string
  ) => {
    const finalPrompt = (customPrompt ?? prompt).trim();
    if (!finalPrompt || streaming) return;

    const isInternalTab = !activeTab || activeTab.url.startsWith('exora://');
    const requestedMode = overrideContextMode ?? contextMode;
    const activePageReady = Boolean(
      activePage && ((activePage.extractionOk && activePage.plainText?.trim()) || activePage.isPdf)
    );
    // For normal chat messages, automatically fall back to general AI mode ('none') if the page
    // is internal, still loading, or returned no extractable text — never block the user's message.
    const effectiveContextMode =
      requestedMode === 'current_page' &&
      (isInternalTab || (!activePageReady && taskType === 'chat' && !overrideContextMode))
        ? 'none'
        : requestedMode;
    const effectivePdfUrl =
      pdfUrlOverride ??
      (effectiveContextMode === 'current_page' && activePage?.isPdf ? activePage.finalUrl : undefined);

    if (
      (effectiveContextMode === 'current_page' || effectiveContextMode === 'selected_tabs') &&
      !effectivePdfUrl
    ) {
      const checkPages =
        effectiveContextMode === 'current_page'
          ? activePage && activePage.extractionOk && activePage.plainText
            ? [activePage]
            : []
          : selectedTabIds.map((id) => pageCache[id]).filter((p) => p && p.extractionOk && p.plainText);
      if (checkPages.length === 0) {
        setStreamError(
          'Page extraction failed or no readable web text is available for this context. EXORA AI never pretends to read an unextracted page. Switch context mode to "No page context" or paste text manually.'
        );
        return;
      }
    }

    setStreamError(null);
    if (!customPrompt) setPrompt('');

    const contextPages =
      effectiveContextMode === 'none'
        ? []
        : effectiveContextMode === 'current_page' && activePage && activePage.extractionOk
        ? [{ title: activePage.title, url: activePage.finalUrl, content: activePage.plainText }]
        : buildContextPages();

    const effectiveSummary = effectivePdfUrl
      ? `PDF: ${effectivePdfUrl}`
      : effectiveContextMode === 'none'
      ? 'No page context shared'
      : contextPreviewLabel;

    const userMsg: AiMessage = {
      id: `local-user-${Date.now()}`,
      conversationId: activeConvId || 'pending',
      role: 'user',
      content: finalPrompt,
      contextSummary: effectiveSummary,
      sources: contextPages.map((p) => ({ title: p.title, url: p.url })),
      createdAt: Date.now(),
    };

    const assistantId = `local-ai-${Date.now()}`;
    const placeholderMsg: AiMessage = {
      id: assistantId,
      conversationId: activeConvId || 'pending',
      role: 'assistant',
      content: '',
      sources: contextPages.map((p) => ({ title: p.title, url: p.url })),
      createdAt: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          prompt: finalPrompt,
          model: settings.aiModel,
          taskType,
          contextMode: effectiveContextMode,
          contextPages,
          selectedText: effectiveContextMode === 'selected_text' ? manualContext : undefined,
          pdfUrl: effectivePdfUrl,
          saveConversation: activeTab?.isPrivate ? false : settings.aiSaveConversations,
        }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({ error: 'AI service error' }));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const ev of events) {
          const lines = ev.split('\n');
          const eventLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!eventLine || !dataLine) continue;
          const eventType = eventLine.slice(6).trim();
          const data = JSON.parse(dataLine.slice(5).trim());

          if (eventType === 'meta' && data.conversationId && !activeConvId) {
            skipNextConvFetchRef.current = data.conversationId;
            setActiveConvId(data.conversationId);
          } else if (eventType === 'chunk' && data.text) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + data.text } : m))
            );
          } else if (eventType === 'error') {
            throw new Error(data.error || 'Generation error');
          }
        }
      }

      await refreshConversations();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        addToast('AI generation stopped.', 'info');
      } else {
        const msg = err instanceof Error ? err.message : 'AI request failed';
        setStreamError(msg);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      addToast('Voice recognition is not supported in this browser runtime.', 'warning');
      return;
    }
    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = settings.language || 'en-US';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <aside
      className={
        fullPage
          ? 'h-full flex flex-col bg-slate-50 dark:bg-slate-950'
          : 'w-[400px] shrink-0 h-full flex flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <h2 className="font-display text-sm font-semibold">EXORA AI</h2>
          <select
            value={settings.aiModel}
            onChange={(e) =>
              updateSettings({ aiModel: e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' })
            }
            className="ml-1 text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            aria-label="AI Model"
          >
            <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
            <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
          </select>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => void testProvider()}
            disabled={checkingHealth}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Test AI Provider Connection"
          >
            <Activity className={`w-4 h-4 ${checkingHealth ? 'animate-pulse text-blue-600' : ''}`} />
          </button>
          <button
            onClick={() => setShowHistoryDrawer((v) => !v)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Conversation history"
          >
            <History className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
              setStreamError(null);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="New conversation"
          >
            <Plus className="w-4 h-4" />
          </button>
          {!fullPage && (
            <button
              onClick={() => setAiPanelOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Close AI panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation History Drawer */}
      {showHistoryDrawer && (
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 max-h-56 overflow-y-auto space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>Saved Conversations ({conversations.length})</span>
            <button onClick={() => setShowHistoryDrawer(false)} className="hover:text-slate-800">
              Close
            </button>
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">No saved conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                  activeConvId === c.id
                    ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300'
                    : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {renamingId === c.id ? (
                  <input
                    autoFocus
                    value={renameTitle}
                    onChange={(e) => setRenameTitle(e.target.value)}
                    onBlur={async () => {
                      if (renameTitle.trim()) {
                        await fetch(`/api/ai/conversations/${c.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ title: renameTitle.trim() }),
                        });
                        await refreshConversations();
                      }
                      setRenamingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="flex-1 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-blue-500"
                  />
                ) : (
                  <button
                    onClick={() => {
                      setActiveConvId(c.id);
                      setShowHistoryDrawer(false);
                    }}
                    className="flex-1 text-left truncate font-medium"
                  >
                    {c.title}
                  </button>
                )}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setRenamingId(c.id);
                      setRenameTitle(c.title);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700"
                    title="Rename"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={async () => {
                      await fetch(`/api/ai/conversations/${c.id}`, { method: 'DELETE' });
                      if (activeConvId === c.id) setActiveConvId(null);
                      await refreshConversations();
                    }}
                    className="p-1 text-slate-400 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Explicit Context Consent Controls */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Context Shared:
          </span>
          <select
            value={contextMode}
            onChange={(e) => {
              const next = e.target.value as AiContextMode;
              setContextMode(next);
              setStreamError(null);
              if (next === 'none' && activeTab) setClearedForTabId(activeTab.id);
              if (next === 'current_page') setClearedForTabId(null);
            }}
            className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="none">No page context</option>
            <option value="current_page">
              {activeTab?.url.startsWith('exora://')
                ? 'Current active page (no external site open)'
                : 'Current active page'}
            </option>
            <option value="selected_tabs">Multiple selected tabs</option>
            <option value="selected_text">Selected text excerpt</option>
            <option value="manual">Manual pasted context</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate">{contextPreviewLabel}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setInspectContext((v) => !v)}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
            >
              <Eye className="w-3 h-3" />
              Inspect
            </button>
            {contextMode !== 'none' && (
              <button
                onClick={() => {
                  setContextMode('none');
                  setManualContext('');
                  setStreamError(null);
                  if (activeTab) setClearedForTabId(activeTab.id);
                }}
                className="text-slate-400 hover:text-red-600"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {contextMode === 'selected_tabs' && (
          <div className="max-h-24 overflow-y-auto space-y-1 pt-1">
            {webTabs.length === 0 ? (
              <div className="text-xs text-slate-400">Load external web tabs first to compare them.</div>
            ) : (
              webTabs.map((t) => (
                <label key={t.id} className="flex items-center gap-2 text-xs truncate cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedTabIds.includes(t.id)}
                    onChange={(e) =>
                      setSelectedTabIds((ids) =>
                        e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id)
                      )
                    }
                    className="accent-blue-600"
                  />
                  <span className="truncate">{t.title}</span>
                </label>
              ))
            )}
          </div>
        )}

        {(contextMode === 'selected_text' || contextMode === 'manual') && (
          <textarea
            rows={2}
            value={manualContext}
            onChange={(e) => setManualContext(e.target.value)}
            placeholder="Paste or edit the exact text you consent to share..."
            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        )}

        {inspectContext && (
          <div className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono max-h-28 overflow-y-auto text-slate-600 dark:text-slate-300">
            {buildContextPages().length > 0
              ? buildContextPages()
                  .map((p) => `${p.title} (${p.url}): ${p.content.slice(0, 300)}...`)
                  .join('\n\n')
              : contextMode === 'selected_text'
              ? manualContext.slice(0, 300)
              : 'No external content will be sent.'}
          </div>
        )}
      </div>

      {healthStatus && (
        <div className="px-4 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
          <span className="truncate">{healthStatus}</span>
          <button onClick={() => setHealthStatus(null)} className="text-slate-400 hover:text-slate-700 ml-2">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {contextMode === 'current_page' && activePage && !activePage.extractionOk && !activePage.isPdf && (
        <div className="px-4 py-2 border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Extraction failed on this page. Switch context mode to paste text or chat without page context.</span>
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
        {activePage?.isPdf && (
          <button
            onClick={() => {
              setContextMode('current_page');
              void sendPrompt(
                'Analyze this PDF document: summarize the executive overview, key points, and conclusions.',
                'pdf',
                'current_page',
                activePage.finalUrl
              );
            }}
            disabled={streaming}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-600 bg-blue-600 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            <FileText className="w-3 h-3" />
            Analyze PDF
          </button>
        )}
        <button
          onClick={() => {
            setContextMode('current_page');
            void sendPrompt(
              'Summarize the current webpage with key takeaways and source citation.',
              'summarize',
              'current_page'
            );
          }}
          disabled={!activePage || (!activePage.extractionOk && !activePage.isPdf) || streaming}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <BookOpen className="w-3 h-3" />
          Summarize Page
        </button>
        <button
          onClick={() => {
            setContextMode('current_page');
            void sendPrompt(
              'Extract the most important facts and structured study notes from this page.',
              'key_points',
              'current_page'
            );
          }}
          disabled={!activePage || (!activePage.extractionOk && !activePage.isPdf) || streaming}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          Key Points
        </button>
        <button
          onClick={() => {
            setContextMode('selected_tabs');
            if (selectedTabIds.length >= 2) {
              void sendPrompt(
                'Compare these tabs, highlight similarities, differences, and synthesize a source-linked summary table.',
                'multi_tab',
                'selected_tabs'
              );
            } else {
              addToast('Select at least 2 loaded web tabs above to compare.', 'info');
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Layers className="w-3 h-3" />
          Compare Tabs
        </button>
        <div className="inline-flex items-center gap-1 shrink-0">
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            aria-label="Translation language"
          >
            {['Urdu', 'English', 'Arabic', 'Spanish', 'French', 'German', 'Chinese'].map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <button
            onClick={() =>
              void sendPrompt(
                `Translate the shared content accurately into ${targetLanguage}, preserving headings and key terminology.`,
                'translate'
              )
            }
            disabled={streaming || (contextMode === 'current_page' && !activePage?.extractionOk)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <Languages className="w-3 h-3" />
            Translate
          </button>
        </div>
        <button
          onClick={() => setPrompt('Rewrite and improve clarity and grammar for:\n')}
          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Writing Assist
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && !streamError && (
          <div className="py-10 text-center space-y-2 max-w-sm mx-auto">
            <Sparkles className="w-7 h-7 text-blue-600 mx-auto" />
            <h3 className="font-display text-sm font-semibold">Ready for research & synthesis</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Ask questions, summarize the active webpage, compare multiple open tabs, or draft structured
              research notes. EXORA never sends browsing history automatically.
            </p>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl p-3.5 text-sm ${
              m.role === 'user'
                ? 'bg-slate-100 dark:bg-slate-800/80 ml-6'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 mr-2'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
              <span className="font-medium">{m.role === 'user' ? 'You' : 'EXORA AI'}</span>
              {m.contextSummary && <span className="truncate max-w-[200px]">{m.contextSummary}</span>}
            </div>
            <div className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 text-[13px]">
              {m.content || (streaming && m.role === 'assistant' ? 'Thinking...' : '')}
            </div>
            {m.sources && m.sources.length > 0 && m.role === 'assistant' && m.content && (
              <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 space-y-1">
                <div className="font-medium">Referenced Sources:</div>
                {m.sources.map((s, i) => (
                  <div key={i} className="truncate font-mono text-[11px]">
                    {s.title} · {s.url}
                  </div>
                ))}
              </div>
            )}
            {m.role === 'assistant' && m.content && !streaming && (
              <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60">
                <button
                  onClick={() => {
                    void navigator.clipboard.writeText(m.content);
                    setCopiedId(m.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  Copy
                </button>
                <button
                  onClick={async () => {
                    await saveNote({
                      title: `AI Research Note · ${new Date().toLocaleDateString()}`,
                      content: m.content,
                      sourceUrl: activeTab?.url || null,
                      tags: ['exora-ai'],
                    });
                    addToast('Saved AI response to Notes.', 'success');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <FilePlus2 className="w-3 h-3" />
                  Save to Notes
                </button>
                <button
                  onClick={() => {
                    const lastUser = [...messages].reverse().find((msg) => msg.role === 'user');
                    if (lastUser) void sendPrompt(lastUser.content);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 ml-auto"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
              </div>
            )}
          </div>
        ))}

        {streamError && (
          <div className="p-3 rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 space-y-2">
            <div className="font-semibold">EXORA AI Request Failed</div>
            <div>{streamError}</div>
            {contextMode !== 'none' && (
              <button
                onClick={() => {
                  setContextMode('none');
                  setStreamError(null);
                  if (activeTab) setClearedForTabId(activeTab.id);
                }}
                className="px-2.5 py-1 rounded border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 font-medium hover:bg-red-100 dark:hover:bg-red-950/60"
              >
                Switch to No page context
              </button>
            )}
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt();
              }
            }}
            placeholder="Ask EXORA AI about this page, compare tabs, or draft..."
            className="w-full bg-transparent text-sm resize-none focus:outline-none px-1.5 py-1 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
          <div className="flex items-center justify-between pt-1.5">
            <button
              onClick={toggleVoiceInput}
              className={`p-1.5 rounded-lg text-xs ${
                listening
                  ? 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400'
                  : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title="Voice input"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            {streaming ? (
              <button
                onClick={() => abortRef.current?.abort()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            ) : (
              <button
                onClick={() => void sendPrompt()}
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
