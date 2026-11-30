import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  BookOpen,
  Building2,
  ChevronDown,
  Cloud,
  Command,
  Compass,
  Download,
  FileText,
  FolderKanban,
  Globe,
  History,
  Home,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Moon,
  Network,
  Pin,
  Plus,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { INTERNAL_PAGES, SEARCH_ENGINES } from '../../shared/constants.ts';
import { getDesktopBridge } from '../../shared/desktopBridge.ts';
import type { BrowserTab } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { AiPanel } from '../ai/AiPanel.tsx';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';
import {
  CommandCenterModal,
  SessionRecoveryModal,
  SmartTabIntelligenceModal,
  UniversalSavePopover,
  WebsiteIntelligencePopover,
} from '../overlays/BrowserOverlays.tsx';
import { MobileBrowserShell } from './MobileBrowserShell.tsx';
import { ViewportRouter } from './ViewportRouter.tsx';

export const BrowserShell: React.FC = () => {
  const settings = useExoraStore((s) => s.settings);
  const workspaces = useExoraStore((s) => s.workspaces);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const tabs = useExoraStore((s) => s.tabs);
  const activeTabId = useExoraStore((s) => s.activeTabId);
  const closedTabs = useExoraStore((s) => s.closedTabs);
  const tabGroups = useExoraStore((s) => s.tabGroups);
  const bookmarks = useExoraStore((s) => s.bookmarks);
  const history = useExoraStore((s) => s.history);
  const downloads = useExoraStore((s) => s.downloads);

  const openTab = useExoraStore((s) => s.openTab);
  const activateTab = useExoraStore((s) => s.activateTab);
  const closeTab = useExoraStore((s) => s.closeTab);
  const reopenClosedTab = useExoraStore((s) => s.reopenClosedTab);
  const duplicateTab = useExoraStore((s) => s.duplicateTab);
  const togglePinTab = useExoraStore((s) => s.togglePinTab);
  const toggleMuteTab = useExoraStore((s) => s.toggleMuteTab);
  const toggleSleepTab = useExoraStore((s) => s.toggleSleepTab);
  const reorderTab = useExoraStore((s) => s.reorderTab);
  const assignTabGroup = useExoraStore((s) => s.assignTabGroup);
  const createTabGroup = useExoraStore((s) => s.createTabGroup);
  const navigateTab = useExoraStore((s) => s.navigateTab);
  const goBack = useExoraStore((s) => s.goBack);
  const goForward = useExoraStore((s) => s.goForward);
  const reloadTab = useExoraStore((s) => s.reloadTab);
  const toggleReaderMode = useExoraStore((s) => s.toggleReaderMode);
  const switchWorkspace = useExoraStore((s) => s.switchWorkspace);
  const addBookmark = useExoraStore((s) => s.addBookmark);
  const deleteBookmark = useExoraStore((s) => s.deleteBookmark);

  const aiPanelOpen = useExoraStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const setCommandCenterOpen = useExoraStore((s) => s.setCommandCenterOpen);
  const focusModeActive = useExoraStore((s) => s.focusModeActive);
  const focusTimerSeconds = useExoraStore((s) => s.focusTimerSeconds);
  const focusTaskLabel = useExoraStore((s) => s.focusTaskLabel);
  const setFocusModeActive = useExoraStore((s) => s.setFocusModeActive);
  const tickFocusTimer = useExoraStore((s) => s.tickFocusTimer);
  const setFindInPageOpen = useExoraStore((s) => s.setFindInPageOpen);
  const setWebsiteInfoOpen = useExoraStore((s) => s.setWebsiteInfoOpen);
  const setUniversalSaveOpen = useExoraStore((s) => s.setUniversalSaveOpen);
  const setSmartTabIntelOpen = useExoraStore((s) => s.setSmartTabIntelOpen);
  const commandCenterOpen = useExoraStore((s) => s.commandCenterOpen);
  const websiteInfoOpen = useExoraStore((s) => s.websiteInfoOpen);
  const universalSaveOpen = useExoraStore((s) => s.universalSaveOpen);
  const smartTabIntelOpen = useExoraStore((s) => s.smartTabIntelOpen);
  const showWelcomeWizard = useExoraStore((s) => s.showWelcomeWizard);
  const showSessionRecoveryPrompt = useExoraStore((s) => s.showSessionRecoveryPrompt);
  const readerModeTabIds = useExoraStore((s) => s.readerModeTabIds);
  const addToast = useExoraStore((s) => s.addToast);
  const applyNativeNavigation = useExoraStore((s) => s.applyNativeNavigation);
  const updateTabTitle = useExoraStore((s) => s.updateTabTitle);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const [addressValue, setAddressValue] = useState(activeTab?.url || 'exora://home');
  const [addressFocused, setAddressFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [tabOverflowOpen, setTabOverflowOpen] = useState(false);
  const [tabContextMenu, setTabContextMenu] = useState<{
    tab: BrowserTab;
    x: number;
    y: number;
  } | null>(null);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const addressInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (activeTab && !addressFocused) {
      setAddressValue(activeTab.url);
    }
  }, [activeTab, addressFocused]);

  // Focus mode timer tick
  useEffect(() => {
    if (!focusModeActive) return;
    const t = setInterval(() => tickFocusTimer(), 1000);
    return () => clearInterval(t);
  }, [focusModeActive, tickFocusTimer]);

  // Electron Desktop WebContentsView IPC event subscriptions
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop) return;
    const unsubNav = desktop.onTabNavigated(({ tabId, url, title }) => {
      applyNativeNavigation(tabId, url, title);
    });
    const unsubTitle = desktop.onTabTitle(({ tabId, title }) => {
      updateTabTitle(tabId, title);
    });
    const unsubNewTab = desktop.onOpenNewTab(({ url, isPrivate }) => {
      openTab(url, { isPrivate, activate: true });
    });
    const unsubPerm = desktop.onPermissionRequest(({ origin, permission }) => {
      addToast(`Permission blocked by default: ${permission} for ${origin}`, 'info');
    });
    return () => {
      unsubNav();
      unsubTitle();
      unsubNewTab();
      unsubPerm();
    };
  }, [applyNativeNavigation, updateTabTitle, openTab, addToast]);

  // Sync Electron WebContentsView active tab visibility and chrome bounds
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop || !activeTab) return;
    const hasOverlay =
      menuOpen ||
      wsMenuOpen ||
      tabOverflowOpen ||
      Boolean(tabContextMenu) ||
      commandCenterOpen ||
      websiteInfoOpen ||
      universalSaveOpen ||
      smartTabIntelOpen ||
      showWelcomeWizard ||
      showSessionRecoveryPrompt;
    const isExternal = !activeTab.url.startsWith('exora://');
    const isReader = Boolean(readerModeTabIds[activeTab.id]);
    const shouldShowNativeView =
      !isMobileViewport && isExternal && !isReader && !activeTab.sleeping && !hasOverlay;

    const topHeight =
      (settings.tabBarOrientation === 'vertical' ? 0 : 42) +
      46 +
      (focusModeActive ? 30 : 0) +
      (settings.showBookmarksBar && !focusModeActive ? 29 : 0);
    const rightWidth = aiPanelOpen && settings.sidebarPosition === 'right' ? 400 : 0;

    void desktop.updateLayoutBounds(topHeight, rightWidth);
    void desktop.activateTabView(activeTab.id, shouldShowNativeView);
  }, [
    activeTab,
    isMobileViewport,
    menuOpen,
    wsMenuOpen,
    tabOverflowOpen,
    tabContextMenu,
    commandCenterOpen,
    websiteInfoOpen,
    universalSaveOpen,
    smartTabIntelOpen,
    showWelcomeWizard,
    showSessionRecoveryPrompt,
    readerModeTabIds,
    settings.tabBarOrientation,
    settings.showBookmarksBar,
    settings.sidebarPosition,
    focusModeActive,
    aiPanelOpen,
  ]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setCommandCenterOpen(true);
      } else if (ctrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandCenterOpen(true);
      } else if (ctrl && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAiPanelOpen(!aiPanelOpen);
      } else if (ctrl && e.key.toLowerCase() === 'f' && !e.shiftKey) {
        e.preventDefault();
        setFindInPageOpen(true);
      } else if (ctrl && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusModeActive(!focusModeActive);
      } else if (ctrl && e.key.toLowerCase() === 't' && !e.shiftKey) {
        e.preventDefault();
        openTab('exora://home');
      } else if (ctrl && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openTab('exora://home', { isPrivate: true });
      } else if (ctrl && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        reopenClosedTab();
      } else if (ctrl && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeTab) closeTab(activeTab.id);
      } else if (ctrl && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        openTab('exora://downloads');
      } else if (ctrl && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        openTab('exora://history');
      } else if (ctrl && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openTab('exora://bookmarks');
      } else if (ctrl && e.key === ',') {
        e.preventDefault();
        openTab('exora://settings');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    aiPanelOpen,
    focusModeActive,
    activeTab,
    setCommandCenterOpen,
    setAiPanelOpen,
    setFindInPageOpen,
    setFocusModeActive,
    openTab,
    reopenClosedTab,
    closeTab,
  ]);

  const wsTabs = useMemo(
    () => tabs.filter((t) => t.workspaceId === activeWorkspaceId),
    [tabs, activeWorkspaceId]
  );
  const pinnedTabs = useMemo(() => wsTabs.filter((t) => t.pinned), [wsTabs]);
  const regularTabs = useMemo(() => wsTabs.filter((t) => !t.pinned), [wsTabs]);

  const suggestions = useMemo(() => {
    if (!addressFocused) return [];
    const q = addressValue.trim().toLowerCase();
    if (!q) return INTERNAL_PAGES.slice(0, 5).map((p) => ({ label: p.title, url: p.url, type: 'Page' }));

    const list: Array<{ label: string; url: string; type: string }> = [];
    bookmarks.forEach((b) => {
      if (b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)) {
        list.push({ label: b.title, url: b.url, type: 'Bookmark' });
      }
    });
    history.forEach((h) => {
      if (
        (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) &&
        !list.some((x) => x.url === h.url)
      ) {
        list.push({ label: h.title, url: h.url, type: 'History' });
      }
    });
    INTERNAL_PAGES.forEach((p) => {
      if (p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)) {
        list.push({ label: p.title, url: p.url, type: 'EXORA' });
      }
    });
    return list.slice(0, 7);
  }, [addressFocused, addressValue, bookmarks, history]);

  const isBookmarked = activeTab ? bookmarks.some((b) => b.url === activeTab.url) : false;
  const activeDownloadsCount = downloads.filter((d) => d.state === 'in_progress').length;
  const searchEngine = SEARCH_ENGINES[settings.defaultSearchEngine] || SEARCH_ENGINES.duckduckgo;
  const isVerticalTabs = settings.tabBarOrientation === 'vertical';

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    setAddressFocused(false);
    addressInputRef.current?.blur();
    void navigateTab(activeTab.id, addressValue, 'typed');
  };

  const renderTabPill = (t: BrowserTab) => {
    const isActive = t.id === activeTab?.id;
    const grp = tabGroups.find((g) => g.id === t.groupId);
    const radiusClass =
      settings.tabAppearance === 'pill'
        ? 'rounded-full'
        : settings.tabAppearance === 'minimal'
        ? 'rounded-md'
        : 'rounded-t-lg';

    return (
      <div
        key={t.id}
        draggable
        onDragStart={() => setDragTabId(t.id)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => {
          if (dragTabId) reorderTab(dragTabId, t.id);
          setDragTabId(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setTabContextMenu({
            tab: t,
            x: Math.min(e.clientX, window.innerWidth - 210),
            y: Math.min(e.clientY, window.innerHeight - 240),
          });
        }}
        title={`${t.title}\n${t.url}`}
        className={`group flex items-center gap-2 px-2.5 py-1.5 text-xs select-none cursor-pointer transition-colors ${radiusClass} ${
          isVerticalTabs ? 'w-full' : t.pinned ? 'w-10 justify-center shrink-0' : 'min-w-[130px] max-w-[210px]'
        } ${
          isActive
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
        }`}
        onClick={() => activateTab(t.id)}
      >
        {grp && (
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: grp.color }}
            title={`Group: ${grp.name}`}
          />
        )}
        {t.loading ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
        ) : t.isPrivate ? (
          <Lock className="w-3.5 h-3.5 text-slate-900 dark:text-slate-100 shrink-0" />
        ) : t.url.startsWith('exora://') ? (
          <ExoraLogo size={14} className="shrink-0" />
        ) : (
          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}

        {(!t.pinned || isVerticalTabs) && (
          <span className={`flex-1 truncate ${t.sleeping ? 'opacity-50 italic' : ''}`}>
            {t.isPrivate ? `Private · ${t.title}` : t.title}
          </span>
        )}

        {t.muted && (!t.pinned || isVerticalTabs) && (
          <VolumeX className="w-3 h-3 text-slate-400 shrink-0" />
        )}

        {(!t.pinned || isVerticalTabs) && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              closeTab(t.id);
            }}
            className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
            aria-label={`Close ${t.title}`}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  if (isMobileViewport) {
    return <MobileBrowserShell />;
  }

  const focusMinutes = String(Math.floor(focusTimerSeconds / 60)).padStart(2, '0');
  const focusSecondsRem = String(focusTimerSeconds % 60).padStart(2, '0');

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
      onClick={() => {
        setMenuOpen(false);
        setWsMenuOpen(false);
        setTabOverflowOpen(false);
        setTabContextMenu(null);
      }}
    >
      {/* Top Horizontal Tab Strip */}
      {!isVerticalTabs && (
        <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1 bg-slate-100 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800/80">
          {/* Workspace Switcher Pill */}
          <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setWsMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-slate-300 dark:hover:border-slate-700 whitespace-nowrap"
            >
              <span
                className="w-2 h-2 rounded-sm"
                style={{ backgroundColor: activeWorkspace?.color || '#2563eb' }}
              />
              <span>{activeWorkspace?.name || 'Personal'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {wsMenuOpen && (
              <div className="absolute left-0 top-9 z-40 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs">
                {workspaces
                  .filter((w) => !w.archived)
                  .map((w) => (
                    <button
                      key={w.id}
                      onClick={() => {
                        switchWorkspace(w.id);
                        setWsMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: w.color }} />
                        {w.name}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {tabs.filter((t) => t.workspaceId === w.id).length}
                      </span>
                    </button>
                  ))}
                <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                  <button
                    onClick={() => {
                      openTab('exora://workspaces');
                      setWsMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Manage Workspaces...
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pinned Tabs separated from regular tabs */}
          {pinnedTabs.length > 0 && (
            <div className="flex items-center gap-1 pr-1.5 border-r border-slate-300 dark:border-slate-800 shrink-0">
              {pinnedTabs.map(renderTabPill)}
            </div>
          )}

          {/* Regular Tabs */}
          <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {regularTabs.map(renderTabPill)}
            <button
              onClick={() => openTab('exora://home')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
              title="New tab (Ctrl+T)"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Right Tab Controls */}
          <div className="flex items-center gap-1 shrink-0 relative" onClick={(e) => e.stopPropagation()}>
            {closedTabs.length > 0 && (
              <button
                onClick={reopenClosedTab}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                title="Restore closed tab (Ctrl+Shift+T)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => setSmartTabIntelOpen(true)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              title="Smart Tab Intelligence"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTabOverflowOpen((v) => !v)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              title="All open tabs"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {tabOverflowOpen && (
              <div className="absolute right-0 top-9 z-40 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs max-h-80 overflow-y-auto">
                <div className="px-3 py-1.5 font-semibold text-slate-500">
                  Open Tabs in {activeWorkspace?.name} ({wsTabs.length})
                </div>
                {wsTabs.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      activateTab(t.id);
                      setTabOverflowOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 truncate"
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Navigation Toolbar */}
      <header className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        {/* Nav Buttons */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => activeTab && goBack(activeTab.id)}
            disabled={!activeTab || activeTab.historyIndex <= 0}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => activeTab && goForward(activeTab.id)}
            disabled={!activeTab || activeTab.historyIndex >= activeTab.historyStack.length - 1}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
            title="Forward"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => activeTab && void reloadTab(activeTab.id)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Reload"
          >
            <RefreshCw className={`w-4 h-4 ${activeTab?.loading ? 'animate-spin' : ''}`} />
          </button>
          {settings.showHomeButton && (
            <button
              onClick={() => activeTab && void navigateTab(activeTab.id, 'exora://home')}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Home"
            >
              <Home className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Address / Search Omnibox */}
        <div className="flex-1 relative">
          <form
            onSubmit={handleAddressSubmit}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${
              addressFocused
                ? 'border-blue-500 bg-white dark:bg-slate-950'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-100/80 dark:bg-slate-950/70'
            }`}
          >
            <button
              type="button"
              onClick={() => setWebsiteInfoOpen(true)}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
              title="Website Intelligence & Connection Info"
            >
              {activeTab?.securityState === 'https' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              ) : activeTab?.securityState === 'http' || activeTab?.securityState === 'warning' ? (
                <ShieldAlert className="w-4 h-4 text-amber-600" />
              ) : (
                <Search className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            <input
              ref={addressInputRef}
              value={addressValue}
              onFocus={(e) => {
                setAddressFocused(true);
                e.currentTarget.select();
              }}
              onBlur={() => setTimeout(() => setAddressFocused(false), 160)}
              onChange={(e) => setAddressValue(e.target.value)}
              placeholder={`Search with ${searchEngine.name} or enter URL...`}
              className="flex-1 bg-transparent text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none min-w-0"
            />

            {addressValue && addressFocused && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setAddressValue('');
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {activeTab && !activeTab.url.startsWith('exora://') && (
              <button
                type="button"
                onClick={() => toggleReaderMode(activeTab.id)}
                className={`p-1 rounded ${
                  readerModeTabIds[activeTab.id]
                    ? 'text-blue-600'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="Reader Mode"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
            )}

            {activeTab && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const existing = bookmarks.find((b) => b.url === activeTab.url);
                    if (existing) {
                      await deleteBookmark(existing.id);
                    } else {
                      await addBookmark({
                        title: activeTab.title || activeTab.url,
                        url: activeTab.url,
                        isFavorite: false,
                      });
                    }
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'Bookmark action failed.', 'error');
                  }
                }}
                className={`p-1 rounded ${
                  isBookmarked ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'
                }`}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              >
                <Star className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            )}
          </form>

          {/* Omnibox Autocomplete Dropdown */}
          {addressFocused && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-10 z-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs">
              {suggestions.map((s, idx) => (
                <button
                  key={`${s.url}-${idx}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setAddressFocused(false);
                    if (activeTab) void navigateTab(activeTab.id, s.url, 'typed');
                  }}
                  className="w-full flex items-center justify-between gap-4 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{s.label}</div>
                    <div className="font-mono text-[11px] text-slate-400 truncate">{s.url}</div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{s.type}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Toolbar Actions */}
        <div className="flex items-center gap-1 shrink-0 relative" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setUniversalSaveOpen(true)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Universal Save (Bookmarks, Reading List, Collection)"
          >
            <BookmarkPlus className="w-4 h-4" />
          </button>

          {!focusModeActive && settings.showDownloadsButton && (
            <button
              onClick={() => openTab('exora://downloads')}
              className="relative p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Downloads (Ctrl+J)"
            >
              <Download className="w-4 h-4" />
              {activeDownloadsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono tabular-nums">
                  {activeDownloadsCount}
                </span>
              )}
            </button>
          )}

          {!focusModeActive && settings.showExtensionsButton && (
            <button
              onClick={() => openTab('exora://extensions')}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Extensions"
            >
              <Puzzle className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setFocusModeActive(!focusModeActive)}
            className={`p-1.5 rounded-lg transition-colors ${
              focusModeActive
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Focus Mode (Ctrl+Shift+F)"
          >
            <Timer className="w-4 h-4" />
          </button>

          <button
            onClick={() => setCommandCenterOpen(true)}
            className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="EXORA Command Center (Ctrl+Shift+P)"
          >
            <Command className="w-4 h-4" />
          </button>

          {settings.showAiButton && (
            <button
              onClick={() => setAiPanelOpen(!aiPanelOpen)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                aiPanelOpen
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="EXORA AI Assistant (Ctrl+Shift+A)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden md:inline">EXORA AI</span>
            </button>
          )}

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Main Menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl py-1.5 text-xs max-h-[80vh] overflow-y-auto">
              {[
                { label: 'New Tab', icon: Plus, action: () => openTab('exora://home') },
                { label: 'New Private Tab', icon: Lock, action: () => openTab('exora://home', { isPrivate: true }) },
                { label: 'EXORA ORBIT', icon: Compass, action: () => openTab('exora://orbit') },
                { label: 'EXORA INTEL', icon: Sparkles, action: () => openTab('exora://intel') },
                { label: 'EXORA NEBULA', icon: Network, action: () => openTab('exora://nebula') },
                { label: 'EXORA SHIELD', icon: Shield, action: () => openTab('exora://shield') },
                { label: 'EXORA MEMORY', icon: BookOpen, action: () => openTab('exora://memory') },
                { label: 'EXORA BRIDGE', icon: Cloud, action: () => openTab('exora://bridge') },
                { label: 'Command Palette', icon: Command, action: () => setCommandCenterOpen(true) },
                { label: 'Workspaces', icon: Layers, action: () => openTab('exora://workspaces') },
                { label: 'Bookmarks', icon: Bookmark, action: () => openTab('exora://bookmarks') },
                { label: 'History', icon: History, action: () => openTab('exora://history') },
                { label: 'Downloads', icon: Download, action: () => openTab('exora://downloads') },
                { label: 'Password Vault', icon: KeyRound, action: () => openTab('exora://vault') },
                { label: 'Collections', icon: FolderKanban, action: () => openTab('exora://collections') },
                { label: 'Notes & Reader', icon: FileText, action: () => openTab('exora://notes') },
                { label: 'Extensions', icon: Puzzle, action: () => openTab('exora://extensions') },
                { label: 'Performance Center', icon: Activity, action: () => openTab('exora://performance') },
                { label: 'Settings', icon: Settings, action: () => openTab('exora://settings') },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    item.action();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <item.icon className="w-3.5 h-3.5 text-slate-400" />
                  <span>{item.label}</span>
                </button>
              ))}
              <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                <button
                  onClick={() => {
                    openTab('exora://company');
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Avora Group</span>
                </button>
                <button
                  onClick={() => {
                    openTab('exora://official');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Official EXORA Portal
                </button>
                <button
                  onClick={() => {
                    openTab('exora://updates');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Update Center
                </button>
                <button
                  onClick={() => {
                    openTab('exora://about');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  About EXORA
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Focus Mode Active Strip */}
      {focusModeActive && (
        <div className="flex items-center justify-between px-4 py-1.5 bg-blue-600 text-white text-xs shrink-0">
          <div className="flex items-center gap-2">
            <Timer className="w-3.5 h-3.5" />
            <span className="font-medium">Focus Mode · {focusTaskLabel}</span>
            <span className="font-mono tabular-nums">
              {focusMinutes}:{focusSecondsRem}
            </span>
          </div>
          <button
            onClick={() => setFocusModeActive(false)}
            className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-xs"
          >
            Exit Focus Mode
          </button>
        </div>
      )}

      {/* Optional Bookmarks Bar */}
      {settings.showBookmarksBar && !focusModeActive && (
        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs overflow-x-auto shrink-0">
          {bookmarks.slice(0, 10).map((b) => (
            <button
              key={b.id}
              onClick={() => activeTab && void navigateTab(activeTab.id, b.url, 'link')}
              className="px-2 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 truncate max-w-[160px] whitespace-nowrap shrink-0"
            >
              {b.title}
            </button>
          ))}
          <button
            onClick={() => openTab('exora://bookmarks')}
            className="ml-auto text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
          >
            All Bookmarks
          </button>
        </div>
      )}

      {/* Main Content Area (Optional Vertical Tabs + Viewport + AI Sidebar) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {isVerticalTabs && (
          <aside className="w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-2 flex flex-col gap-2 overflow-y-auto">
            <div className="flex items-center justify-between px-1.5 py-1 text-xs font-semibold text-slate-500">
              <span>{activeWorkspace?.name} Tabs</span>
              <button
                onClick={() => openTab('exora://home')}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {pinnedTabs.length > 0 && (
              <div className="space-y-1 pb-2 border-b border-slate-200 dark:border-slate-800">
                {pinnedTabs.map(renderTabPill)}
              </div>
            )}
            <div className="space-y-1 flex-1">{regularTabs.map(renderTabPill)}</div>
          </aside>
        )}

        {settings.sidebarPosition === 'left' && activeTab?.url !== 'exora://ai' && <AiPanel />}

        <main className="flex-1 min-w-0 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950">
          <ViewportRouter tab={activeTab} />
        </main>

        {settings.sidebarPosition === 'right' && activeTab?.url !== 'exora://ai' && <AiPanel />}
      </div>

      {/* Tab Context Menu */}
      {tabContextMenu && (
        <div
          style={{ top: tabContextMenu.y, left: tabContextMenu.x }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl py-1.5 text-xs"
        >
          <button
            onClick={() => {
              void reloadTab(tabContextMenu.tab.id);
              setTabContextMenu(null);
            }}
            className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Reload tab
          </button>
          <button
            onClick={() => {
              duplicateTab(tabContextMenu.tab.id);
              setTabContextMenu(null);
            }}
            className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Duplicate tab
          </button>
          <button
            onClick={() => {
              togglePinTab(tabContextMenu.tab.id);
              setTabContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pin className="w-3.5 h-3.5" />
            {tabContextMenu.tab.pinned ? 'Unpin tab' : 'Pin tab'}
          </button>
          <button
            onClick={() => {
              toggleMuteTab(tabContextMenu.tab.id);
              setTabContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {tabContextMenu.tab.muted ? (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                Unmute tab
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                Mute tab
              </>
            )}
          </button>
          <button
            onClick={() => {
              toggleSleepTab(tabContextMenu.tab.id);
              setTabContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Moon className="w-3.5 h-3.5" />
            {tabContextMenu.tab.sleeping ? 'Wake tab' : 'Sleep tab'}
          </button>
          <button
            onClick={async () => {
              try {
                await createTabGroup('Research Group', '#2563eb');
                const latestGroup = useExoraStore.getState().tabGroups.slice(-1)[0];
                if (latestGroup) assignTabGroup(tabContextMenu.tab.id, latestGroup.id);
                setTabContextMenu(null);
              } catch (err) {
                addToast(err instanceof Error ? err.message : 'Failed to create tab group.', 'error');
              }
            }}
            className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Add to new tab group
          </button>
          <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
            <button
              onClick={() => {
                closeTab(tabContextMenu.tab.id);
                setTabContextMenu(null);
              }}
              className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              Close tab
            </button>
          </div>
        </div>
      )}

      {/* Overlays */}
      <CommandCenterModal />
      <WebsiteIntelligencePopover />
      <UniversalSavePopover />
      <SmartTabIntelligenceModal />
      <SessionRecoveryModal />
    </div>
  );
};
