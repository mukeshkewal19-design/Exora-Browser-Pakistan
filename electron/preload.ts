import { contextBridge, ipcRenderer } from 'electron';

const exoraElectronBridge = {
  isDesktop: true,
  createTabView: (tabId: string, url: string, isPrivate?: boolean) =>
    ipcRenderer.invoke('exora:tab:create', { tabId, url, isPrivate }),
  activateTabView: (tabId: string | null, visible: boolean) =>
    ipcRenderer.invoke('exora:tab:activate', { tabId, visible }),
  navigateTabView: (tabId: string, url: string) =>
    ipcRenderer.invoke('exora:tab:navigate', { tabId, url }),
  goBackTabView: (tabId: string) =>
    ipcRenderer.invoke('exora:tab:back', { tabId }),
  goForwardTabView: (tabId: string) =>
    ipcRenderer.invoke('exora:tab:forward', { tabId }),
  reloadTabView: (tabId: string) =>
    ipcRenderer.invoke('exora:tab:reload', { tabId }),
  closeTabView: (tabId: string) =>
    ipcRenderer.invoke('exora:tab:close', { tabId }),
  clearPrivateSession: () =>
    ipcRenderer.invoke('exora:private:clear'),
  updateLayoutBounds: (topHeight: number, rightWidth: number) =>
    ipcRenderer.invoke('exora:layout:update', { topHeight, rightWidth }),
  loadLocalExtension: () =>
    ipcRenderer.invoke('exora:extension:load'),
  openExternal: (url: string) =>
    ipcRenderer.invoke('exora:shell:open-external', { url }),
  onTabNavigated: (
    cb: (payload: {
      tabId: string;
      url: string;
      title: string;
      canGoBack: boolean;
      canGoForward: boolean;
    }) => void
  ) => {
    const handler = (
      _event: unknown,
      payload: {
        tabId: string;
        url: string;
        title: string;
        canGoBack: boolean;
        canGoForward: boolean;
      }
    ) => cb(payload);
    ipcRenderer.on('exora:tab-navigated', handler);
    return () => ipcRenderer.removeListener('exora:tab-navigated', handler);
  },
  onTabTitle: (cb: (payload: { tabId: string; title: string }) => void) => {
    const handler = (_event: unknown, payload: { tabId: string; title: string }) => cb(payload);
    ipcRenderer.on('exora:tab-title', handler);
    return () => ipcRenderer.removeListener('exora:tab-title', handler);
  },
  onOpenNewTab: (cb: (payload: { url: string; isPrivate?: boolean }) => void) => {
    const handler = (_event: unknown, payload: { url: string; isPrivate?: boolean }) => cb(payload);
    ipcRenderer.on('exora:open-new-tab', handler);
    return () => ipcRenderer.removeListener('exora:open-new-tab', handler);
  },
  onPermissionRequest: (cb: (payload: { origin: string; permission: string }) => void) => {
    const handler = (_event: unknown, payload: { origin: string; permission: string }) => cb(payload);
    ipcRenderer.on('exora:permission-request', handler);
    return () => ipcRenderer.removeListener('exora:permission-request', handler);
  },
};

contextBridge.exposeInMainWorld('exoraElectron', exoraElectronBridge);
