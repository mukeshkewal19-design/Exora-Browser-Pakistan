export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'brave' | 'custom';

export type ThemeMode = 'light' | 'dark' | 'system' | 'custom';
export type TabBarOrientation = 'horizontal' | 'vertical';
export type DensityMode = 'compact' | 'comfortable' | 'spacious';
export type CornerRadiusMode = 'sharp' | 'balanced' | 'soft';
export type TabAppearanceMode = 'chrome' | 'minimal' | 'pill';
export type TrackingProtectionLevel = 'standard' | 'strict' | 'custom';

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  shortcut: string;
  searchUrlTemplate: string;
  homeUrl: string;
}

export interface BrowserTab {
  id: string;
  workspaceId: string;
  title: string;
  url: string;
  favicon?: string;
  pinned: boolean;
  muted: boolean;
  sleeping: boolean;
  loading: boolean;
  isPrivate?: boolean;
  groupId?: string | null;
  lastActiveAt: number;
  historyStack: string[];
  historyIndex: number;
  securityState: 'internal' | 'https' | 'http' | 'warning';
  errorMessage?: string | null;
}

export interface TabGroup {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  position: number;
  collapsed?: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  archived: boolean;
  startupUrls: string[];
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkFolder {
  id: string;
  name: string;
  parentId: string | null;
  position: number;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folderId: string | null;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitTime: number;
  workspaceId: string;
  transitionType: 'typed' | 'link' | 'search' | 'reload' | 'session';
}

export type DownloadState = 'in_progress' | 'paused' | 'completed' | 'failed' | 'cancelled' | 'warning';

export interface DownloadItem {
  id: string;
  filename: string;
  sourceUrl: string;
  destinationPath: string;
  fileSize: number;
  receivedBytes: number;
  state: DownloadState;
  mimeType?: string;
  dangerous?: boolean;
  errorMessage?: string | null;
  startedAt: number;
  completedAt?: number | null;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface CollectionItem {
  id: string;
  collectionId: string;
  itemType: 'page' | 'link' | 'note' | 'excerpt';
  title: string;
  url: string | null;
  contentReference: string;
  tags: string[];
  createdAt: number;
}

export interface NoteEntry {
  id: string;
  title: string;
  content: string;
  sourceUrl: string | null;
  collectionId: string | null;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface VaultEntryPayload {
  type: 'credential' | 'note';
  title: string;
  url?: string;
  username?: string;
  password?: string;
  notes?: string;
  updatedAt: number;
}

export interface VaultItemSummary {
  id: string;
  encryptionVersion: number;
  createdAt: number;
  updatedAt: number;
  data: VaultEntryPayload;
}

export interface ExtensionRecord {
  id: string;
  extensionId: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  permissionsSummary: string[];
  compatibilityNote: string;
  source: 'curated' | 'local';
}

export type PermissionType =
  | 'camera'
  | 'microphone'
  | 'location'
  | 'notifications'
  | 'clipboard'
  | 'screen_share'
  | 'popups'
  | 'downloads'
  | 'usb';

export type PermissionDecision = 'allow' | 'block' | 'ask';

export interface SitePermission {
  id: string;
  origin: string;
  permissionType: PermissionType;
  decision: PermissionDecision;
  updatedAt: number;
}

export interface SiteCookieRecord {
  id: string;
  domain: string;
  name: string;
  valuePreview: string;
  secure: boolean;
  httpOnly: boolean;
  thirdParty: boolean;
  updatedAt: number;
}

export interface CustomThemeConfig {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  borderColor: string;
  cornerRadius: CornerRadiusMode;
  density: DensityMode;
  tabStyle: TabAppearanceMode;
  fontFamily: string;
  fontSize: 'sm' | 'base' | 'lg';
  newTabBackdrop: 'clean' | 'architectural' | 'horizon' | 'slate';
  createdAt?: number;
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export type AiContextMode = 'none' | 'current_page' | 'selected_text' | 'selected_tabs' | 'manual';

export interface AiMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  contextSummary?: string | null;
  sources?: Array<{ title: string; url: string }>;
  createdAt: number;
}

export interface SavedSession {
  id: string;
  workspaceId: string;
  label: string;
  tabs: Array<{ title: string; url: string; pinned: boolean; groupId?: string | null }>;
  createdAt: number;
}

export interface FetchedPageData {
  url: string;
  finalUrl: string;
  title: string;
  description: string;
  siteName: string;
  favicon: string;
  https: boolean;
  frameable: boolean;
  isPdf?: boolean;
  extractionOk: boolean;
  extractionError?: string | null;
  statusCode: number;
  contentType: string;
  headers: {
    xFrameOptions?: string;
    csp?: string;
    server?: string;
  };
  readableHtml: string;
  plainText: string;
  wordCount: number;
  readingMinutes: number;
  links: Array<{ text: string; href: string }>;
  trackersDetected: string[];
  reputation: {
    status: 'nominal' | 'caution' | 'warning';
    reasons: string[];
  };
}

export interface ExoraShortcutItem {
  id: string;
  title: string;
  url: string;
  folder?: string;
}

export interface ExoraAccount {
  id: string;
  email: string;
  displayName: string;
  createdAt: number;
}

export interface BridgeDevice {
  id: string;
  deviceName: string;
  platform: 'windows-x64' | 'android-mobile' | 'web-preview';
  lastSyncAt: number;
}

export interface BridgeSyncSnapshot {
  id: string;
  updatedAt: number;
  deviceName: string;
  platform: string;
  bookmarkCount: number;
  tabCount: number;
  noteCount: number;
}

export interface ExoraSettings {
  onboardingCompleted: boolean;
  themeMode: ThemeMode;
  activeThemeId: string;
  tabBarOrientation: TabBarOrientation;
  sidebarPosition: 'left' | 'right';
  density: DensityMode;
  cornerRadius: CornerRadiusMode;
  tabAppearance: TabAppearanceMode;
  reducedMotion: boolean;
  soundEffectsEnabled: boolean;
  showBookmarksBar: boolean;
  showHomeButton: boolean;
  showDownloadsButton: boolean;
  showExtensionsButton: boolean;
  showAiButton: boolean;
  defaultSearchEngine: SearchEngineId;
  customSearchUrl: string;
  startupBehavior: 'home' | 'restore_session' | 'custom_pages';
  startupCustomUrls: string[];
  autoSleepTabsMinutes: number;
  recordHistory: boolean;
  httpsFirst: boolean;
  trackingProtection: TrackingProtectionLevel;
  blockThirdPartyCookies: boolean;
  phishingProtection: boolean;
  downloadAskLocation: boolean;
  downloadDirectory: string;
  vaultAutoLockMinutes: number;
  aiModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  aiDefaultContextMode: AiContextMode;
  aiSaveConversations: boolean;
  batterySaver: boolean;
  language: string;
  fontSize: 'sm' | 'base' | 'lg';
  highContrast: boolean;
  notificationsEnabled: boolean;
  homeShowWidgets: boolean;
  homeShowClock: boolean;
  homeShowCalendar: boolean;
  homeShowProductivity: boolean;
  homeShowRecentSites: boolean;
  homeBackdrop: 'clean' | 'architectural' | 'horizon' | 'slate';
  homeShortcuts: ExoraShortcutItem[];
  keyboardShortcuts: Record<string, string>;
}

export interface PerformanceSnapshot {
  timestamp: number;
  processMemory: {
    rssBytes: number;
    heapUsedBytes: number;
    heapTotalBytes: number;
    externalBytes: number;
  };
  uptimeSeconds: number;
  nodeVersion: string;
  platform: string;
  databaseSizeBytes: number;
  recordCounts: {
    bookmarks: number;
    history: number;
    downloads: number;
    workspaces: number;
    notes: number;
    collections: number;
    aiConversations: number;
  };
}
