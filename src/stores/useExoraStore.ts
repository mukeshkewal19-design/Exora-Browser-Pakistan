import { create } from 'zustand';
import { DEFAULT_SETTINGS, INTERNAL_PAGES, SEARCH_ENGINES } from '../shared/constants.ts';
import type {
  AiConversation,
  Bookmark,
  BookmarkFolder,
  BridgeDevice,
  BridgeSyncSnapshot,
  BrowserTab,
  Collection,
  CollectionItem,
  CustomThemeConfig,
  DownloadItem,
  ExoraAccount,
  ExoraSettings,
  ExtensionRecord,
  FetchedPageData,
  HistoryEntry,
  NoteEntry,
  SavedSession,
  SiteCookieRecord,
  SitePermission,
  TabGroup,
  Workspace,
} from '../shared/types.ts';
import { getDesktopBridge } from '../shared/desktopBridge.ts';
import { playUiSound } from '../utils/soundEffects.ts';

export interface ToastNotice {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface ClosedTabRecord {
  title: string;
  url: string;
  workspaceId: string;
  pinned: boolean;
}

interface ExoraState {
  bootstrapped: boolean;
  loadingBootstrap: boolean;
  bootstrapError: string | null;

  settings: ExoraSettings;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: BrowserTab[];
  activeTabId: string;
  closedTabs: ClosedTabRecord[];
  tabGroups: TabGroup[];
  pageCache: Record<string, FetchedPageData>;

  bookmarkFolders: BookmarkFolder[];
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  downloads: DownloadItem[];
  extensions: ExtensionRecord[];
  permissions: SitePermission[];
  cookies: SiteCookieRecord[];
  privacyStats: Record<string, number>;
  collections: Collection[];
  collectionItems: CollectionItem[];
  notes: NoteEntry[];
  themes: CustomThemeConfig[];
  sessions: SavedSession[];
  conversations: AiConversation[];
  vaultInitialized: boolean;
  vaultToken: string | null;
  bridgeToken: string | null;
  bridgeAccount: ExoraAccount | null;
  bridgeDevices: BridgeDevice[];
  bridgeSnapshots: BridgeSyncSnapshot[];

  // UI Overlays & Panels
  showSplash: boolean;
  showWelcomeWizard: boolean;
  showSessionRecoveryPrompt: boolean;
  aiPanelOpen: boolean;
  aiPreloadedText: string | null;
  aiActiveConversationId: string | null;
  commandCenterOpen: boolean;
  focusModeActive: boolean;
  focusTimerSeconds: number;
  focusTaskLabel: string;
  readerModeTabIds: Record<string, boolean>;
  findInPageOpen: boolean;
  findQuery: string;
  websiteInfoOpen: boolean;
  universalSaveOpen: boolean;
  smartTabIntelOpen: boolean;
  toasts: ToastNotice[];

  // Actions
  bootstrap: () => Promise<void>;
  dismissSplash: () => void;
  setShowWelcomeWizard: (show: boolean) => void;
  setShowSessionRecoveryPrompt: (show: boolean) => void;
  addToast: (message: string, type?: ToastNotice['type']) => void;
  removeToast: (id: string) => void;

  // Navigation & Tabs
  openTab: (
    url?: string,
    opts?: {
      workspaceId?: string;
      pinned?: boolean;
      activate?: boolean;
      title?: string;
      groupId?: string | null;
      isPrivate?: boolean;
    }
  ) => string;
  activateTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  reopenClosedTab: () => void;
  duplicateTab: (tabId: string) => void;
  togglePinTab: (tabId: string) => void;
  toggleMuteTab: (tabId: string) => void;
  toggleSleepTab: (tabId: string) => void;
  suspendBackgroundTabs: () => number;
  reorderTab: (fromId: string, toId: string) => void;
  assignTabGroup: (tabId: string, groupId: string | null) => void;
  createTabGroup: (name: string, color: string) => Promise<void>;
  navigateTab: (tabId: string, rawInput: string, transition?: HistoryEntry['transitionType']) => Promise<void>;
  goBack: (tabId: string) => void;
  goForward: (tabId: string) => void;
  reloadTab: (tabId: string) => void;
  toggleReaderMode: (tabId: string) => void;

  // Workspaces
  switchWorkspace: (workspaceId: string) => void;
  launchFocusEnvironment: (workspaceId: string) => void;
  createWorkspace: (data: { name: string; description: string; color: string; icon: string; startupUrls: string[] }) => Promise<void>;
  updateWorkspace: (id: string, data: Partial<Workspace>) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;

  // Settings & Themes
  updateSettings: (partial: Partial<ExoraSettings>) => Promise<void>;
  saveCustomTheme: (theme: CustomThemeConfig) => Promise<void>;
  deleteCustomTheme: (id: string) => Promise<void>;

  // Bookmarks & History
  addBookmark: (data: { title: string; url: string; folderId?: string | null; isFavorite?: boolean }) => Promise<void>;
  updateBookmark: (id: string, data: Partial<Bookmark>) => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;
  createBookmarkFolder: (name: string) => Promise<void>;
  deleteBookmarkFolder: (id: string) => Promise<void>;
  importBookmarksHtml: (html: string) => Promise<number>;
  deleteHistoryEntry: (id: string) => Promise<void>;
  clearHistory: (range: 'hour' | 'day' | 'week' | 'all') => Promise<void>;

  // Downloads
  startDownload: (url: string, filename?: string) => Promise<void>;
  refreshDownloads: () => Promise<void>;
  downloadAction: (id: string, action: 'cancel' | 'pause' | 'approve_warning' | 'remove') => Promise<void>;

  // Collections & Notes
  createCollection: (name: string, description: string) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  addCollectionItem: (
    collectionId: string,
    item: { itemType: CollectionItem['itemType']; title: string; url: string | null; contentReference: string; tags: string[] }
  ) => Promise<void>;
  deleteCollectionItem: (id: string) => Promise<void>;
  saveNote: (note: { id?: string; title: string; content: string; sourceUrl?: string | null; collectionId?: string | null; tags?: string[] }) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  // Extensions & Privacy
  installExtension: (ext: { extensionId: string; name: string; version: string; description: string; permissionsSummary: string[]; compatibilityNote?: string }) => Promise<void>;
  toggleExtension: (id: string, enabled: boolean) => Promise<void>;
  removeExtension: (id: string) => Promise<void>;
  setSitePermission: (origin: string, permissionType: SitePermission['permissionType'], decision: SitePermission['decision']) => Promise<void>;
  deleteSitePermission: (id: string) => Promise<void>;
  refreshCookies: () => Promise<void>;
  deleteCookie: (id: string) => Promise<void>;
  clearCookies: () => Promise<void>;
  applyNativeNavigation: (tabId: string, url: string, title: string) => void;
  updateTabTitle: (tabId: string, title: string) => void;

  // Sessions, Vault, Bridge & AI UI
  saveSessionSnapshot: (label?: string) => Promise<void>;
  restoreSession: (session: SavedSession) => void;
  setVaultToken: (token: string | null) => void;
  setVaultInitialized: (val: boolean) => void;
  setBridgeSession: (token: string | null, account: ExoraAccount | null) => void;
  refreshBridgeStatus: () => Promise<void>;
  pushBridgeSync: (deviceName: string, platform: 'windows-x64' | 'android-mobile' | 'web-preview') => Promise<void>;
  pullBridgeSync: (snapshotId?: string) => Promise<void>;
  logoutBridge: () => Promise<void>;
  refreshConversations: () => Promise<void>;
  setAiPanelOpen: (open: boolean, preloadedText?: string | null) => void;
  setAiActiveConversationId: (id: string | null) => void;
  setCommandCenterOpen: (open: boolean) => void;
  setFocusModeActive: (active: boolean, taskLabel?: string) => void;
  tickFocusTimer: () => void;
  setFindInPageOpen: (open: boolean) => void;
  setFindQuery: (q: string) => void;
  setWebsiteInfoOpen: (open: boolean) => void;
  setUniversalSaveOpen: (open: boolean) => void;
  setSmartTabIntelOpen: (open: boolean) => void;
}

function resolveUserInputToUrl(rawInput: string, settings: ExoraSettings): { url: string; isSearch: boolean } {
  const trimmed = rawInput.trim();
  if (!trimmed) return { url: 'exora://home', isSearch: false };

  if (trimmed.startsWith('exora://')) {
    return { url: trimmed, isSearch: false };
  }

  // Search engine shortcut prefix e.g. "@ddg linux"
  for (const eng of Object.values(SEARCH_ENGINES)) {
    if (trimmed.toLowerCase().startsWith(`${eng.shortcut} `)) {
      const q = trimmed.slice(eng.shortcut.length + 1).trim();
      const tpl = eng.id === 'custom' ? settings.customSearchUrl : eng.searchUrlTemplate;
      return { url: tpl.replace('{query}', encodeURIComponent(q)), isSearch: true };
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, isSearch: false };
  }

  // Looks like a domain (has dot, no spaces)
  if (!trimmed.includes(' ') && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#:].*)?$/.test(trimmed)) {
    return { url: `${settings.httpsFirst ? 'https' : 'http'}://${trimmed}`, isSearch: false };
  }

  const activeEngine = SEARCH_ENGINES[settings.defaultSearchEngine] || SEARCH_ENGINES.duckduckgo;
  const tpl = activeEngine.id === 'custom' ? settings.customSearchUrl : activeEngine.searchUrlTemplate;
  return { url: tpl.replace('{query}', encodeURIComponent(trimmed)), isSearch: true };
}

function getInternalTitle(url: string): string {
  const match = INTERNAL_PAGES.find((p) => p.url === url);
  return match ? match.title : 'EXORA';
}

export const useExoraStore = create<ExoraState>((set, get) => ({
  bootstrapped: false,
  loadingBootstrap: true,
  bootstrapError: null,

  settings: DEFAULT_SETTINGS,
  workspaces: [],
  activeWorkspaceId: 'ws-personal',
  tabs: [],
  activeTabId: '',
  closedTabs: [],
  tabGroups: [],
  pageCache: {},

  bookmarkFolders: [],
  bookmarks: [],
  history: [],
  downloads: [],
  extensions: [],
  permissions: [],
  cookies: [],
  privacyStats: { trackers_blocked: 0, https_upgrades: 0 },
  collections: [],
  collectionItems: [],
  notes: [],
  themes: [],
  sessions: [],
  conversations: [],
  vaultInitialized: false,
  vaultToken: null,
  bridgeToken: null,
  bridgeAccount: null,
  bridgeDevices: [],
  bridgeSnapshots: [],

  showSplash: true,
  showWelcomeWizard: false,
  showSessionRecoveryPrompt: false,
  aiPanelOpen: false,
  aiPreloadedText: null,
  aiActiveConversationId: null,
  commandCenterOpen: false,
  focusModeActive: false,
  focusTimerSeconds: 25 * 60,
  focusTaskLabel: 'Deep Work Session',
  readerModeTabIds: {},
  findInPageOpen: false,
  findQuery: '',
  websiteInfoOpen: false,
  universalSaveOpen: false,
  smartTabIntelOpen: false,
  toasts: [],

  addToast: (message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, type }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 4000);
  },

  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  bootstrap: async () => {
    set({ loadingBootstrap: true, bootstrapError: null });
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load browser database');
      const data = await res.json();

      const settings: ExoraSettings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
      const workspaces: Workspace[] = data.workspaces || [];
      const firstWsId = workspaces[0]?.id || 'ws-personal';

      const initialUrl =
        settings.startupBehavior === 'custom_pages' && settings.startupCustomUrls.length > 0
          ? settings.startupCustomUrls[0]
          : 'exora://home';

      const initialTabId = `tab-${Date.now()}`;
      const initialTab: BrowserTab = {
        id: initialTabId,
        workspaceId: firstWsId,
        title: initialUrl.startsWith('exora://') ? getInternalTitle(initialUrl) : initialUrl,
        url: initialUrl,
        pinned: false,
        muted: false,
        sleeping: false,
        loading: false,
        groupId: null,
        lastActiveAt: Date.now(),
        historyStack: [initialUrl],
        historyIndex: 0,
        securityState: initialUrl.startsWith('exora://') ? 'internal' : 'https',
      };

      const hasSavedSessions = Array.isArray(data.sessions) && data.sessions.length > 0;

      set({
        bootstrapped: true,
        loadingBootstrap: false,
        settings,
        workspaces,
        activeWorkspaceId: firstWsId,
        tabs: [initialTab],
        activeTabId: initialTabId,
        bookmarkFolders: data.bookmarkFolders || [],
        bookmarks: data.bookmarks || [],
        history: data.history || [],
        downloads: data.downloads || [],
        extensions: data.extensions || [],
        permissions: data.permissions || [],
        cookies: data.cookies || [],
        privacyStats: data.privacyStats || { trackers_blocked: 0, https_upgrades: 0 },
        collections: data.collections || [],
        collectionItems: data.collectionItems || [],
        notes: data.notes || [],
        themes: data.themes || [],
        tabGroups: data.tabGroups || [],
        sessions: data.sessions || [],
        conversations: data.conversations || [],
        vaultInitialized: Boolean(data.vaultInitialized),
        showWelcomeWizard: !settings.onboardingCompleted,
        showSessionRecoveryPrompt:
          settings.onboardingCompleted &&
          settings.startupBehavior === 'restore_session' &&
          hasSavedSessions,
      });

      if (!initialUrl.startsWith('exora://')) {
        void get().navigateTab(initialTabId, initialUrl, 'session');
      }
    } catch (err) {
      set({
        loadingBootstrap: false,
        bootstrapError: err instanceof Error ? err.message : 'Initialization error',
      });
    }
  },

  dismissSplash: () => set({ showSplash: false }),
  setShowWelcomeWizard: (show) => set({ showWelcomeWizard: show }),
  setShowSessionRecoveryPrompt: (show) => set({ showSessionRecoveryPrompt: show }),

  openTab: (url = 'exora://home', opts) => {
    const state = get();
    const workspaceId = opts?.workspaceId || state.activeWorkspaceId;
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const resolved = url.startsWith('exora://')
      ? { url, isSearch: false }
      : resolveUserInputToUrl(url, state.settings);

    const newTab: BrowserTab = {
      id,
      workspaceId,
      title: opts?.title || (resolved.url.startsWith('exora://') ? getInternalTitle(resolved.url) : resolved.url),
      url: resolved.url,
      pinned: Boolean(opts?.pinned),
      muted: false,
      sleeping: false,
      loading: false,
      isPrivate: Boolean(opts?.isPrivate),
      groupId: opts?.groupId ?? null,
      lastActiveAt: Date.now(),
      historyStack: [resolved.url],
      historyIndex: 0,
      securityState: resolved.url.startsWith('exora://')
        ? 'internal'
        : resolved.url.startsWith('https://')
        ? 'https'
        : 'http',
    };

    const activate = opts?.activate !== false;
    set((s) => ({
      tabs: [...s.tabs, newTab],
      activeTabId: activate ? id : s.activeTabId,
      activeWorkspaceId: activate ? workspaceId : s.activeWorkspaceId,
    }));

    playUiSound('tab', state.settings.soundEffectsEnabled);

    if (!resolved.url.startsWith('exora://')) {
      const desktop = getDesktopBridge();
      if (desktop) {
        void desktop.createTabView(id, resolved.url, Boolean(opts?.isPrivate));
      }
      void get().navigateTab(id, resolved.url, 'typed');
    }
    return id;
  },

  activateTab: (tabId) => {
    set((s) => {
      const target = s.tabs.find((t) => t.id === tabId);
      if (!target) return s;
      return {
        activeTabId: tabId,
        activeWorkspaceId: target.workspaceId,
        tabs: s.tabs.map((t) =>
          t.id === tabId ? { ...t, sleeping: false, lastActiveAt: Date.now() } : t
        ),
      };
    });
  },

  closeTab: (tabId) => {
    const state = get();
    const target = state.tabs.find((t) => t.id === tabId);
    if (!target) return;

    const wsTabs = state.tabs.filter((t) => t.workspaceId === target.workspaceId);
    const remainingAll = state.tabs.filter((t) => t.id !== tabId);

    // Always keep at least one tab in the workspace
    if (wsTabs.length <= 1) {
      const fallbackId = `tab-${Date.now()}`;
      const homeTab: BrowserTab = {
        id: fallbackId,
        workspaceId: target.workspaceId,
        title: 'Home',
        url: 'exora://home',
        pinned: false,
        muted: false,
        sleeping: false,
        loading: false,
        groupId: null,
        lastActiveAt: Date.now(),
        historyStack: ['exora://home'],
        historyIndex: 0,
        securityState: 'internal',
      };
      set((s) => ({
        tabs: [...remainingAll, homeTab],
        activeTabId: fallbackId,
        closedTabs: [
          { title: target.title, url: target.url, workspaceId: target.workspaceId, pinned: target.pinned },
          ...s.closedTabs.slice(0, 19),
        ],
      }));
      return;
    }

    let nextActive = state.activeTabId;
    if (state.activeTabId === tabId) {
      const idx = wsTabs.findIndex((t) => t.id === tabId);
      const neighbor = wsTabs[idx - 1] || wsTabs[idx + 1];
      nextActive = neighbor.id;
    }

    const desktop = getDesktopBridge();
    if (desktop) {
      void desktop.closeTabView(tabId);
      if (target.isPrivate && !remainingAll.some((t) => t.isPrivate)) {
        void desktop.clearPrivateSession();
      }
    }

    playUiSound('close', state.settings.soundEffectsEnabled);

    set((s) => ({
      tabs: remainingAll,
      activeTabId: nextActive,
      closedTabs: target.isPrivate
        ? s.closedTabs
        : [
            { title: target.title, url: target.url, workspaceId: target.workspaceId, pinned: target.pinned },
            ...s.closedTabs.slice(0, 19),
          ],
    }));
  },

  reopenClosedTab: () => {
    const state = get();
    if (state.closedTabs.length === 0) return;
    const [latest, ...rest] = state.closedTabs;
    set({ closedTabs: rest });
    get().openTab(latest.url, {
      workspaceId: latest.workspaceId,
      pinned: latest.pinned,
      title: latest.title,
      activate: true,
    });
  },

  duplicateTab: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    get().openTab(tab.url, {
      workspaceId: tab.workspaceId,
      title: tab.title,
      groupId: tab.groupId,
      activate: true,
    });
  },

  togglePinTab: (tabId) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, pinned: !t.pinned } : t)),
    })),

  toggleMuteTab: (tabId) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, muted: !t.muted } : t)),
    })),

  toggleSleepTab: (tabId) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, sleeping: !t.sleeping } : t)),
    })),

  suspendBackgroundTabs: () => {
    let count = 0;
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId && !t.pinned && !t.sleeping && !t.url.startsWith('exora://')) {
          count++;
          return { ...t, sleeping: true };
        }
        return t;
      }),
    }));
    get().addToast(
      count > 0 ? `Suspended ${count} background tab(s) to free memory.` : 'No eligible background tabs to suspend.',
      'info'
    );
    return count;
  },

  reorderTab: (fromId, toId) => {
    if (fromId === toId) return;
    set((s) => {
      const list = [...s.tabs];
      const fromIdx = list.findIndex((t) => t.id === fromId);
      const toIdx = list.findIndex((t) => t.id === toId);
      if (fromIdx === -1 || toIdx === -1) return s;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { tabs: list };
    });
  },

  assignTabGroup: (tabId, groupId) =>
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, groupId } : t)),
    })),

  createTabGroup: async (name, color) => {
    const workspaceId = get().activeWorkspaceId;
    const res = await fetch('/api/tab-groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, name, color, position: get().tabGroups.length }),
    });
    if (!res.ok) throw new Error('Failed to create tab group');
    const { group } = await res.json();
    set((s) => ({ tabGroups: [...s.tabGroups, group] }));
  },

  navigateTab: async (tabId, rawInput, transition = 'typed') => {
    const state = get();
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;

    const { url, isSearch } = resolveUserInputToUrl(rawInput, state.settings);

    if (url.startsWith('exora://')) {
      const title = getInternalTitle(url);
      const nextStack = tab.historyStack.slice(0, tab.historyIndex + 1);
      if (nextStack[nextStack.length - 1] !== url) nextStack.push(url);

      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                url,
                title,
                loading: false,
                sleeping: false,
                errorMessage: null,
                securityState: 'internal',
                historyStack: nextStack,
                historyIndex: nextStack.length - 1,
                lastActiveAt: Date.now(),
              }
            : t
        ),
      }));
      return;
    }

    const nextStack = tab.historyStack.slice(0, tab.historyIndex + 1);
    if (nextStack[nextStack.length - 1] !== url) nextStack.push(url);

    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === tabId
          ? {
              ...t,
              url,
              loading: true,
              sleeping: false,
              errorMessage: null,
              historyStack: nextStack,
              historyIndex: nextStack.length - 1,
              lastActiveAt: Date.now(),
            }
          : t
      ),
    }));

    try {
      const desktop = getDesktopBridge();
      if (desktop) {
        void desktop.createTabView(tabId, url, Boolean(tab.isPrivate));
      }

      const res = await fetch('/api/browse/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, isPrivate: Boolean(tab.isPrivate) }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || `Failed to load ${url}`);
      }
      const page: FetchedPageData = payload.page;

      set((s) => ({
        pageCache: { ...s.pageCache, [tabId]: page },
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                url: page.finalUrl,
                title: page.title || page.siteName,
                favicon: page.favicon,
                loading: false,
                errorMessage: null,
                securityState:
                  page.reputation.status === 'warning'
                    ? 'warning'
                    : page.https
                    ? 'https'
                    : 'http',
              }
            : t
        ),
        privacyStats: {
          ...s.privacyStats,
          trackers_blocked:
            (s.privacyStats.trackers_blocked || 0) +
            (s.settings.trackingProtection !== 'custom' ? page.trackersDetected.length : 0),
        },
      }));

      // Record in SQLite history & refresh captured cookies only for non-private tabs
      if (!tab.isPrivate) {
        void get().refreshCookies();
        if (state.settings.recordHistory) {
          const histRes = await fetch('/api/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: page.title || page.finalUrl,
              url: page.finalUrl,
              workspaceId: tab.workspaceId,
              transitionType: isSearch ? 'search' : transition,
            }),
          });
          if (histRes.ok) {
            const histData = await histRes.json();
            if (histData.entry) {
              set((s) => ({ history: [histData.entry, ...s.history].slice(0, 300) }));
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach website';
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? { ...t, loading: false, errorMessage: msg, title: 'Navigation Error' }
            : t
        ),
      }));
    }
  },

  goBack: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.historyIndex <= 0) return;
    const prevIdx = tab.historyIndex - 1;
    const prevUrl = tab.historyStack[prevIdx];
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, historyIndex: prevIdx, url: prevUrl } : t)),
    }));
    if (!prevUrl.startsWith('exora://')) {
      const desktop = getDesktopBridge();
      if (desktop) void desktop.goBackTabView(tabId);
      void get().reloadTab(tabId);
    } else {
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? { ...t, title: getInternalTitle(prevUrl), securityState: 'internal', errorMessage: null }
            : t
        ),
      }));
    }
  },

  goForward: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.historyIndex >= tab.historyStack.length - 1) return;
    const nextIdx = tab.historyIndex + 1;
    const nextUrl = tab.historyStack[nextIdx];
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, historyIndex: nextIdx, url: nextUrl } : t)),
    }));
    if (!nextUrl.startsWith('exora://')) {
      const desktop = getDesktopBridge();
      if (desktop) void desktop.goForwardTabView(tabId);
      void get().reloadTab(tabId);
    } else {
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? { ...t, title: getInternalTitle(nextUrl), securityState: 'internal', errorMessage: null }
            : t
        ),
      }));
    }
  },

  reloadTab: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab || tab.url.startsWith('exora://')) return;
    const desktop = getDesktopBridge();
    if (desktop) {
      void desktop.reloadTabView(tabId);
    }
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, loading: true, errorMessage: null } : t)),
    }));
    try {
      const res = await fetch('/api/browse/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: tab.url, isPrivate: Boolean(tab.isPrivate) }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Reload failed');
      const page: FetchedPageData = payload.page;
      set((s) => ({
        pageCache: { ...s.pageCache, [tabId]: page },
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? {
                ...t,
                title: page.title || page.siteName,
                favicon: page.favicon,
                loading: false,
                errorMessage: null,
                securityState: page.https ? 'https' : 'http',
              }
            : t
        ),
      }));
      if (!tab.isPrivate) {
        void get().refreshCookies();
      }
    } catch (err) {
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === tabId
            ? { ...t, loading: false, errorMessage: err instanceof Error ? err.message : 'Reload failed' }
            : t
        ),
      }));
    }
  },

  toggleReaderMode: (tabId) =>
    set((s) => ({
      readerModeTabIds: { ...s.readerModeTabIds, [tabId]: !s.readerModeTabIds[tabId] },
    })),

  switchWorkspace: (workspaceId) => {
    const state = get();
    const existingTabs = state.tabs.filter((t) => t.workspaceId === workspaceId);
    if (existingTabs.length > 0) {
      set({ activeWorkspaceId: workspaceId, activeTabId: existingTabs[0].id });
      return;
    }
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    const startupUrl = ws?.startupUrls?.[0] || 'exora://home';
    set({ activeWorkspaceId: workspaceId });
    get().openTab(startupUrl, { workspaceId, activate: true });
  },

  launchFocusEnvironment: (workspaceId) => {
    const ws = get().workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    const urls = ws.startupUrls.length > 0 ? ws.startupUrls : ['exora://home'];
    set({ activeWorkspaceId: workspaceId });
    urls.forEach((u, idx) => {
      get().openTab(u, { workspaceId, activate: idx === 0 });
    });
    get().addToast(`Launched Focus Environment: ${ws.name}`, 'success');
  },

  createWorkspace: async (data) => {
    const res = await fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create workspace');
    const { workspace } = await res.json();
    set((s) => ({ workspaces: [...s.workspaces, workspace] }));
  },

  updateWorkspace: async (id, data) => {
    const res = await fetch(`/api/workspaces/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update workspace');
    const { workspace } = await res.json();
    set((s) => ({ workspaces: s.workspaces.map((w) => (w.id === id ? workspace : w)) }));
  },

  deleteWorkspace: async (id) => {
    const res = await fetch(`/api/workspaces/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Delete failed');
    }
    set((s) => ({
      workspaces: s.workspaces.filter((w) => w.id !== id),
      activeWorkspaceId: s.activeWorkspaceId === id ? 'ws-personal' : s.activeWorkspaceId,
    }));
  },

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    const attemptPut = () =>
      fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });
    try {
      let res = await attemptPut();
      if (!res.ok) {
        get().addToast('Failed to save settings to SQLite.', 'error');
      }
      void res;
    } catch {
      // Retry once after brief delay in case dev server was restarting
      await new Promise((r) => setTimeout(r, 600));
      try {
        const retryRes = await attemptPut();
        if (!retryRes.ok) {
          get().addToast('Failed to save settings to SQLite.', 'error');
        }
      } catch {
        get().addToast('Unable to reach EXORA backend to save settings.', 'warning');
      }
    }
  },

  saveCustomTheme: async (theme) => {
    const res = await fetch('/api/themes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(theme),
    });
    if (!res.ok) throw new Error('Failed to save theme');
    const { theme: saved } = await res.json();
    set((s) => ({
      themes: s.themes.some((t) => t.id === saved.id)
        ? s.themes.map((t) => (t.id === saved.id ? saved : t))
        : [...s.themes, saved],
    }));
    await get().updateSettings({
      activeThemeId: saved.id,
      themeMode: saved.mode,
      cornerRadius: saved.cornerRadius,
      density: saved.density,
      tabAppearance: saved.tabStyle,
    });
  },

  deleteCustomTheme: async (id) => {
    try {
      await fetch(`/api/themes/${id}`, { method: 'DELETE' });
      set((s) => ({ themes: s.themes.filter((t) => t.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete theme.', 'error');
    }
  },

  addBookmark: async (data) => {
    const res = await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to add bookmark');
    const { bookmark } = await res.json();
    set((s) => ({ bookmarks: [bookmark, ...s.bookmarks] }));
  },

  updateBookmark: async (id, data) => {
    const res = await fetch(`/api/bookmarks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update bookmark');
    const { bookmark } = await res.json();
    set((s) => ({ bookmarks: s.bookmarks.map((b) => (b.id === id ? bookmark : b)) }));
  },

  deleteBookmark: async (id) => {
    try {
      await fetch(`/api/bookmarks/${id}`, { method: 'DELETE' });
      set((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete bookmark.', 'error');
    }
  },

  createBookmarkFolder: async (name) => {
    const res = await fetch('/api/bookmark-folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error('Failed to create folder');
    const { folder } = await res.json();
    set((s) => ({ bookmarkFolders: [...s.bookmarkFolders, folder] }));
  },

  deleteBookmarkFolder: async (id) => {
    try {
      await fetch(`/api/bookmark-folders/${id}`, { method: 'DELETE' });
      set((s) => ({
        bookmarkFolders: s.bookmarkFolders.filter((f) => f.id !== id),
        bookmarks: s.bookmarks.map((b) => (b.folderId === id ? { ...b, folderId: null } : b)),
      }));
    } catch {
      get().addToast('Unable to reach backend to delete folder.', 'error');
    }
  },

  importBookmarksHtml: async (html) => {
    const res = await fetch('/api/bookmarks/import-html', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html }),
    });
    if (!res.ok) throw new Error('Failed to import HTML bookmarks');
    const data = await res.json();
    set((s) => ({ bookmarks: [...data.bookmarks, ...s.bookmarks] }));
    return data.importedCount as number;
  },

  deleteHistoryEntry: async (id) => {
    try {
      await fetch(`/api/history/${id}`, { method: 'DELETE' });
      set((s) => ({ history: s.history.filter((h) => h.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete history item.', 'error');
    }
  },

  clearHistory: async (range) => {
    try {
      await fetch('/api/history/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ range }),
      });
      if (range === 'all') {
        set({ history: [] });
      } else {
        const msMap = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 };
        const cutoff = Date.now() - msMap[range];
        set((s) => ({ history: s.history.filter((h) => h.visitTime < cutoff) }));
      }
    } catch {
      get().addToast('Unable to reach backend to clear history.', 'error');
    }
  },

  startDownload: async (url, filename) => {
    const res = await fetch('/api/downloads/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, filename }),
    });
    const data = await res.json();
    if (!res.ok) {
      get().addToast(data.error || 'Download failed to start', 'error');
      throw new Error(data.error || 'Download failed');
    }
    set((s) => ({ downloads: [data.download, ...s.downloads] }));
    get().addToast(`Downloading ${data.download.filename}`, 'info');
  },

  refreshDownloads: async () => {
    try {
      const res = await fetch('/api/downloads');
      if (res.ok) {
        const data = await res.json();
        set({ downloads: data.downloads || [] });
      }
    } catch {
      // ignore transient polling network errors
    }
  },

  downloadAction: async (id, action) => {
    try {
      await fetch(`/api/downloads/${id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      await get().refreshDownloads();
    } catch {
      get().addToast('Unable to reach backend for download action.', 'error');
    }
  },

  createCollection: async (name, description) => {
    const res = await fetch('/api/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    });
    if (!res.ok) throw new Error('Failed to create collection');
    const { collection } = await res.json();
    set((s) => ({ collections: [collection, ...s.collections] }));
  },

  deleteCollection: async (id) => {
    try {
      await fetch(`/api/collections/${id}`, { method: 'DELETE' });
      set((s) => ({
        collections: s.collections.filter((c) => c.id !== id),
        collectionItems: s.collectionItems.filter((i) => i.collectionId !== id),
      }));
    } catch {
      get().addToast('Unable to reach backend to delete collection.', 'error');
    }
  },

  addCollectionItem: async (collectionId, item) => {
    const res = await fetch(`/api/collections/${collectionId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!res.ok) throw new Error('Failed to save item to collection');
    const { item: saved } = await res.json();
    set((s) => ({ collectionItems: [saved, ...s.collectionItems] }));
  },

  deleteCollectionItem: async (id) => {
    try {
      await fetch(`/api/collection-items/${id}`, { method: 'DELETE' });
      set((s) => ({ collectionItems: s.collectionItems.filter((i) => i.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete item.', 'error');
    }
  },

  saveNote: async (note) => {
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note),
    });
    if (!res.ok) throw new Error('Failed to save note');
    const { note: saved } = await res.json();
    set((s) => ({
      notes: s.notes.some((n) => n.id === saved.id)
        ? s.notes.map((n) => (n.id === saved.id ? saved : n))
        : [saved, ...s.notes],
    }));
  },

  deleteNote: async (id) => {
    try {
      await fetch(`/api/notes/${id}`, { method: 'DELETE' });
      set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete note.', 'error');
    }
  },

  installExtension: async (ext) => {
    const res = await fetch('/api/extensions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ext),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Extension install failed');
    set((s) => ({ extensions: [...s.extensions, data.extension] }));
  },

  toggleExtension: async (id, enabled) => {
    try {
      await fetch(`/api/extensions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      set((s) => ({
        extensions: s.extensions.map((e) => (e.id === id ? { ...e, enabled } : e)),
      }));
    } catch {
      get().addToast('Unable to reach backend to update extension.', 'error');
    }
  },

  removeExtension: async (id) => {
    try {
      await fetch(`/api/extensions/${id}`, { method: 'DELETE' });
      set((s) => ({ extensions: s.extensions.filter((e) => e.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to remove extension.', 'error');
    }
  },

  setSitePermission: async (origin, permissionType, decision) => {
    const res = await fetch('/api/privacy/permissions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, permissionType, decision }),
    });
    if (!res.ok) throw new Error('Failed to update permission');
    const { permission } = await res.json();
    set((s) => {
      const exists = s.permissions.some(
        (p) => p.origin === origin && p.permissionType === permissionType
      );
      return {
        permissions: exists
          ? s.permissions.map((p) =>
              p.origin === origin && p.permissionType === permissionType ? permission : p
            )
          : [permission, ...s.permissions],
      };
    });
  },

  deleteSitePermission: async (id) => {
    try {
      await fetch(`/api/privacy/permissions/${id}`, { method: 'DELETE' });
      set((s) => ({ permissions: s.permissions.filter((p) => p.id !== id) }));
    } catch {
      get().addToast('Unable to reach backend to delete permission.', 'error');
    }
  },

  refreshCookies: async () => {
    try {
      const res = await fetch('/api/privacy/cookies');
      if (res.ok) {
        const data = await res.json();
        set({ cookies: data.cookies || [] });
      }
    } catch {
      // ignore transient network errors
    }
  },

  deleteCookie: async (id) => {
    try {
      const res = await fetch(`/api/privacy/cookies/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      set((s) => ({ cookies: s.cookies.filter((c) => c.id !== id) }));
    } catch {
      get().addToast('Unable to remove site cookie record.', 'error');
    }
  },

  clearCookies: async () => {
    try {
      await fetch('/api/privacy/cookies/clear', { method: 'POST' });
      set({ cookies: [] });
    } catch {
      get().addToast('Unable to reach backend to clear cookies.', 'error');
    }
  },

  applyNativeNavigation: (tabId, url, title) => {
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== tabId) return t;
        const nextStack = t.historyStack.slice(0, t.historyIndex + 1);
        if (nextStack[nextStack.length - 1] !== url) nextStack.push(url);
        return {
          ...t,
          url,
          title: title || t.title || url,
          loading: false,
          securityState: url.startsWith('https://') ? 'https' : 'http',
          historyStack: nextStack,
          historyIndex: nextStack.length - 1,
          lastActiveAt: Date.now(),
        };
      }),
    }));
  },

  updateTabTitle: (tabId, title) => {
    if (!title) return;
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, title } : t)),
    }));
  },

  saveSessionSnapshot: async (label = 'Saved workspace session') => {
    const state = get();
    const wsTabs = state.tabs.filter((t) => t.workspaceId === state.activeWorkspaceId && !t.isPrivate);
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: state.activeWorkspaceId,
        label,
        tabs: wsTabs.map((t) => ({
          title: t.title,
          url: t.url,
          pinned: t.pinned,
          groupId: t.groupId,
        })),
      }),
    });
    if (!res.ok) throw new Error('Failed to save session');
    const { session } = await res.json();
    set((s) => ({ sessions: [session, ...s.sessions] }));
    get().addToast(`Session saved (${wsTabs.length} tabs).`, 'success');
  },

  restoreSession: (session) => {
    set({ activeWorkspaceId: session.workspaceId, showSessionRecoveryPrompt: false });
    session.tabs.forEach((t, idx) => {
      get().openTab(t.url, {
        workspaceId: session.workspaceId,
        pinned: t.pinned,
        title: t.title,
        groupId: t.groupId,
        activate: idx === 0,
      });
    });
    get().addToast(`Restored ${session.tabs.length} tab(s) from "${session.label}".`, 'success');
  },

  setVaultToken: (token) => set({ vaultToken: token }),
  setVaultInitialized: (val) => set({ vaultInitialized: val }),

  setBridgeSession: (token, account) => set({ bridgeToken: token, bridgeAccount: account }),

  refreshBridgeStatus: async () => {
    const token = get().bridgeToken;
    if (!token) return;
    try {
      const res = await fetch('/api/bridge/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        set({
          bridgeAccount: data.account,
          bridgeDevices: data.devices || [],
          bridgeSnapshots: data.snapshots || [],
        });
      } else {
        set({ bridgeToken: null, bridgeAccount: null });
      }
    } catch {
      // keep state on transient network glitch
    }
  },

  pushBridgeSync: async (deviceName, platform) => {
    const token = get().bridgeToken;
    if (!token) throw new Error('Sign in to EXORA Bridge first.');
    const openTabs = get()
      .tabs.filter((t) => !t.isPrivate)
      .map((t) => ({ title: t.title, url: t.url }));
    const res = await fetch('/api/bridge/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ deviceName, platform, tabs: openTabs }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sync push failed');
    await get().refreshBridgeStatus();
    playUiSound('complete', get().settings.soundEffectsEnabled);
    get().addToast('Encrypted workspace bundle pushed to EXORA Bridge.', 'success');
  },

  pullBridgeSync: async (snapshotId) => {
    const token = get().bridgeToken;
    if (!token) throw new Error('Sign in to EXORA Bridge first.');
    const res = await fetch('/api/bridge/pull', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ snapshotId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sync pull failed');
    const bundle = data.bundle as {
      tabs: Array<{ title: string; url: string }>;
      bookmarks: Array<{ id: string; title: string; url: string }>;
      notes: Array<{ id: string; title: string; content: string; sourceUrl?: string | null }>;
    };
    const existingUrls = new Set(get().tabs.map((t) => t.url));
    let opened = 0;
    bundle.tabs.forEach((t) => {
      if (!existingUrls.has(t.url) && !t.url.startsWith('exora://bridge')) {
        get().openTab(t.url, { title: t.title, activate: false });
        opened++;
      }
    });
    playUiSound('complete', get().settings.soundEffectsEnabled);
    get().addToast(
      `Pulled snapshot from ${data.deviceName} (${opened} new tab(s), ${bundle.bookmarks.length} bookmarks verified).`,
      'success'
    );
  },

  logoutBridge: async () => {
    const token = get().bridgeToken;
    if (token) {
      try {
        await fetch('/api/bridge/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // clear local session regardless
      }
    }
    set({ bridgeToken: null, bridgeAccount: null, bridgeDevices: [], bridgeSnapshots: [] });
  },

  refreshConversations: async () => {
    try {
      const res = await fetch('/api/ai/conversations');
      if (res.ok) {
        const data = await res.json();
        set({ conversations: data.conversations || [] });
      }
    } catch {
      // ignore transient network errors
    }
  },

  setAiPanelOpen: (open, preloadedText = null) =>
    set({ aiPanelOpen: open, aiPreloadedText: preloadedText }),
  setAiActiveConversationId: (id) => set({ aiActiveConversationId: id }),
  setCommandCenterOpen: (open) => set({ commandCenterOpen: open }),

  setFocusModeActive: (active, taskLabel) =>
    set((s) => ({
      focusModeActive: active,
      focusTaskLabel: taskLabel ?? s.focusTaskLabel,
      focusTimerSeconds: active ? 25 * 60 : s.focusTimerSeconds,
    })),

  tickFocusTimer: () =>
    set((s) => ({
      focusTimerSeconds: s.focusTimerSeconds > 0 ? s.focusTimerSeconds - 1 : 0,
    })),

  setFindInPageOpen: (open) => set({ findInPageOpen: open, findQuery: open ? get().findQuery : '' }),
  setFindQuery: (q) => set({ findQuery: q }),
  setWebsiteInfoOpen: (open) => set({ websiteInfoOpen: open }),
  setUniversalSaveOpen: (open) => set({ universalSaveOpen: open }),
  setSmartTabIntelOpen: (open) => set({ smartTabIntelOpen: open }),
}));
