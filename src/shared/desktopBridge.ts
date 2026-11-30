export interface ExoraElectronBridge {
  isDesktop: boolean;
  createTabView: (tabId: string, url: string, isPrivate?: boolean) => Promise<void>;
  activateTabView: (tabId: string | null, visible: boolean) => Promise<void>;
  navigateTabView: (tabId: string, url: string) => Promise<void>;
  goBackTabView: (tabId: string) => Promise<void>;
  goForwardTabView: (tabId: string) => Promise<void>;
  reloadTabView: (tabId: string) => Promise<void>;
  closeTabView: (tabId: string) => Promise<void>;
  clearPrivateSession: () => Promise<void>;
  updateLayoutBounds: (topHeight: number, rightWidth: number) => Promise<void>;
  loadLocalExtension: () => Promise<{ loaded: boolean; id?: string; name?: string; version?: string }>;
  openExternal: (url: string) => Promise<void>;
  onTabNavigated: (
    cb: (payload: {
      tabId: string;
      url: string;
      title: string;
      canGoBack: boolean;
      canGoForward: boolean;
    }) => void
  ) => () => void;
  onTabTitle: (cb: (payload: { tabId: string; title: string }) => void) => () => void;
  onOpenNewTab: (cb: (payload: { url: string; isPrivate?: boolean }) => void) => () => void;
  onPermissionRequest: (cb: (payload: { origin: string; permission: string }) => void) => () => void;
}

declare global {
  interface Window {
    exoraElectron?: ExoraElectronBridge;
  }
}

export function getDesktopBridge(): ExoraElectronBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.exoraElectron?.isDesktop ? window.exoraElectron : undefined;
}
