// electron/preload.ts
var import_electron = require("electron");
var exoraElectronBridge = {
  isDesktop: true,
  createTabView: (tabId, url, isPrivate) => import_electron.ipcRenderer.invoke("exora:tab:create", { tabId, url, isPrivate }),
  activateTabView: (tabId, visible) => import_electron.ipcRenderer.invoke("exora:tab:activate", { tabId, visible }),
  navigateTabView: (tabId, url) => import_electron.ipcRenderer.invoke("exora:tab:navigate", { tabId, url }),
  goBackTabView: (tabId) => import_electron.ipcRenderer.invoke("exora:tab:back", { tabId }),
  goForwardTabView: (tabId) => import_electron.ipcRenderer.invoke("exora:tab:forward", { tabId }),
  reloadTabView: (tabId) => import_electron.ipcRenderer.invoke("exora:tab:reload", { tabId }),
  closeTabView: (tabId) => import_electron.ipcRenderer.invoke("exora:tab:close", { tabId }),
  clearPrivateSession: () => import_electron.ipcRenderer.invoke("exora:private:clear"),
  updateLayoutBounds: (topHeight, rightWidth) => import_electron.ipcRenderer.invoke("exora:layout:update", { topHeight, rightWidth }),
  loadLocalExtension: () => import_electron.ipcRenderer.invoke("exora:extension:load"),
  openExternal: (url) => import_electron.ipcRenderer.invoke("exora:shell:open-external", { url }),
  onTabNavigated: (cb) => {
    const handler = (_event, payload) => cb(payload);
    import_electron.ipcRenderer.on("exora:tab-navigated", handler);
    return () => import_electron.ipcRenderer.removeListener("exora:tab-navigated", handler);
  },
  onTabTitle: (cb) => {
    const handler = (_event, payload) => cb(payload);
    import_electron.ipcRenderer.on("exora:tab-title", handler);
    return () => import_electron.ipcRenderer.removeListener("exora:tab-title", handler);
  },
  onOpenNewTab: (cb) => {
    const handler = (_event, payload) => cb(payload);
    import_electron.ipcRenderer.on("exora:open-new-tab", handler);
    return () => import_electron.ipcRenderer.removeListener("exora:open-new-tab", handler);
  },
  onPermissionRequest: (cb) => {
    const handler = (_event, payload) => cb(payload);
    import_electron.ipcRenderer.on("exora:permission-request", handler);
    return () => import_electron.ipcRenderer.removeListener("exora:permission-request", handler);
  }
};
import_electron.contextBridge.exposeInMainWorld("exoraElectron", exoraElectronBridge);
