import {
  app,
  BrowserWindow,
  WebContentsView,
  dialog,
  ipcMain,
  Menu,
  Tray,
  Notification,
  session,
  shell,
} from 'electron';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// When bundled via esbuild to dist-electron/main.cjs, __dirname is natively defined.
const currentDir = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
const isDev = !app.isPackaged;

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let embeddedServer: http.Server | null = null;
let embeddedPort: number | null = null;

const views = new Map<string, WebContentsView>();
let activeTabId: string | null = null;
let chromeTopHeight = 104;
let sidePanelWidth = 0;

function isTrustedSender(event: Electron.IpcMainInvokeEvent): boolean {
  if (!mainWindow) return false;
  return event.sender.id === mainWindow.webContents.id;
}

function layoutActiveView(): void {
  if (!mainWindow || !activeTabId) return;
  const view = views.get(activeTabId);
  if (!view) return;
  const [width, height] = mainWindow.getContentSize();
  view.setBounds({
    x: 0,
    y: chromeTopHeight,
    width: Math.max(200, width - sidePanelWidth),
    height: Math.max(160, height - chromeTopHeight),
  });
}

async function startEmbeddedBackendIfPackaged(): Promise<string> {
  if (isDev) {
    return 'http://localhost:3000';
  }
  if (embeddedPort) {
    return `http://127.0.0.1:${embeddedPort}`;
  }

  const userDataDir = path.join(app.getPath('userData'), 'exora-data');
  const distDir = path.resolve(currentDir, '../dist');
  process.env.EXORA_DATA_DIR = userDataDir;
  process.env.EXORA_DIST_DIR = distDir;

  // Lazy-import backend router AFTER EXORA_DATA_DIR is assigned
  const { createApiRouter } = await import('../src/server/routes.ts');

  const serverApp = express();
  serverApp.use(express.json({ limit: '6mb' }));
  serverApp.use('/api', createApiRouter());
  serverApp.use(express.static(distDir));
  serverApp.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });

  embeddedPort = await new Promise<number>((resolve, reject) => {
    const srv = serverApp.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr && typeof addr === 'object') {
        embeddedServer = srv;
        resolve(addr.port);
      } else {
        reject(new Error('Failed to bind local EXORA desktop API server'));
      }
    });
    srv.on('error', reject);
  });

  return `http://127.0.0.1:${embeddedPort}`;
}

function configureSecurityPolicies(): void {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const origin = details.requestingUrl ? new URL(details.requestingUrl).origin : 'unknown';
    if (mainWindow && webContents.id !== mainWindow.webContents.id) {
      mainWindow.webContents.send('exora:permission-request', { origin, permission });
    }
    callback(false);
  });

  session.defaultSession.on('will-download', (_event, item) => {
    const filename = item.getFilename();
    const totalBytes = item.getTotalBytes();
    const url = item.getURL();
    mainWindow?.webContents.send('exora:download-started', { filename, totalBytes, url });

    item.on('updated', (_ev, state) => {
      mainWindow?.webContents.send('exora:download-progress', {
        filename,
        state,
        receivedBytes: item.getReceivedBytes(),
        totalBytes: item.getTotalBytes(),
      });
    });

    item.once('done', (_ev, state) => {
      mainWindow?.webContents.send('exora:download-complete', {
        filename,
        state,
        savePath: item.getSavePath(),
      });
      if (Notification.isSupported() && state === 'completed') {
        new Notification({
          title: 'EXORA Download Complete',
          body: `${filename} finished downloading.`,
        }).show();
      }
    });
  });
}

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.resolve(currentDir, '../build/icon.png'),
    path.resolve(process.cwd(), 'build/icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function createMainWindow(startUrl: string): void {
  const preloadPath = fs.existsSync(path.join(currentDir, 'preload.cjs'))
    ? path.join(currentDir, 'preload.cjs')
    : path.join(currentDir, 'preload.js');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'EXORA — The Browser Beyond Browsing | Avora Group',
    icon: resolveAppIcon(),
    backgroundColor: '#090d16',
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  void mainWindow.loadURL(startUrl);

  mainWindow.on('resize', layoutActiveView);
  mainWindow.on('closed', () => {
    for (const view of views.values()) {
      view.webContents.close();
    }
    views.clear();
    void session.fromPartition('exora-private-ephemeral').clearStorageData();
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle(
    'exora:tab:create',
    (event, { tabId, url, isPrivate }: { tabId: string; url: string; isPrivate?: boolean }) => {
      if (!isTrustedSender(event)) throw new Error('Unauthorized IPC sender');
      if (!mainWindow) return;

      const existing = views.get(tabId);
      if (existing) {
        if (url.startsWith('http://') || url.startsWith('https://')) {
          void existing.webContents.loadURL(url);
        }
        return;
      }

      const view = new WebContentsView({
        webPreferences: {
          partition: isPrivate ? 'exora-private-ephemeral' : 'persist:exora-default',
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
        },
      });

      view.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
        if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
          mainWindow?.webContents.send('exora:open-new-tab', { url: targetUrl, isPrivate });
        }
        return { action: 'deny' };
      });

      view.webContents.on('did-navigate', (_ev, navUrl) => {
        mainWindow?.webContents.send('exora:tab-navigated', {
          tabId,
          url: navUrl,
          title: view.webContents.getTitle(),
          canGoBack: view.webContents.navigationHistory.canGoBack(),
          canGoForward: view.webContents.navigationHistory.canGoForward(),
        });
      });

      view.webContents.on('page-title-updated', (_ev, title) => {
        mainWindow?.webContents.send('exora:tab-title', { tabId, title });
      });

      view.webContents.on('render-process-gone', (_ev, details) => {
        mainWindow?.webContents.send('exora:tab-crashed', { tabId, reason: details.reason });
      });

      views.set(tabId, view);
      if (url.startsWith('http://') || url.startsWith('https://')) {
        void view.webContents.loadURL(url);
      }
    }
  );

  ipcMain.handle('exora:tab:activate', (event, { tabId, visible }: { tabId: string | null; visible: boolean }) => {
    if (!isTrustedSender(event) || !mainWindow) return;
    for (const [id, view] of views.entries()) {
      mainWindow.contentView.removeChildView(view);
      if (id === tabId && visible) {
        mainWindow.contentView.addChildView(view);
      }
    }
    activeTabId = visible ? tabId : null;
    layoutActiveView();
  });

  ipcMain.handle('exora:tab:navigate', (event, { tabId, url }: { tabId: string; url: string }) => {
    if (!isTrustedSender(event)) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) return;
    const view = views.get(tabId);
    if (view) {
      void view.webContents.loadURL(url);
    }
  });

  ipcMain.handle('exora:tab:back', (event, { tabId }: { tabId: string }) => {
    if (!isTrustedSender(event)) return;
    const view = views.get(tabId);
    if (view?.webContents.navigationHistory.canGoBack()) {
      view.webContents.navigationHistory.goBack();
    }
  });

  ipcMain.handle('exora:tab:forward', (event, { tabId }: { tabId: string }) => {
    if (!isTrustedSender(event)) return;
    const view = views.get(tabId);
    if (view?.webContents.navigationHistory.canGoForward()) {
      view.webContents.navigationHistory.goForward();
    }
  });

  ipcMain.handle('exora:tab:reload', (event, { tabId }: { tabId: string }) => {
    if (!isTrustedSender(event)) return;
    const view = views.get(tabId);
    view?.webContents.reload();
  });

  ipcMain.handle('exora:tab:close', (event, { tabId }: { tabId: string }) => {
    if (!isTrustedSender(event) || !mainWindow) return;
    const view = views.get(tabId);
    if (view) {
      mainWindow.contentView.removeChildView(view);
      view.webContents.close();
      views.delete(tabId);
    }
  });

  ipcMain.handle('exora:private:clear', async (event) => {
    if (!isTrustedSender(event)) return;
    await session.fromPartition('exora-private-ephemeral').clearStorageData();
  });

  ipcMain.handle('exora:layout:update', (event, { topHeight, rightWidth }: { topHeight: number; rightWidth: number }) => {
    if (!isTrustedSender(event)) return;
    chromeTopHeight = topHeight;
    sidePanelWidth = rightWidth;
    layoutActiveView();
  });

  ipcMain.handle('exora:extension:load', async (event) => {
    if (!isTrustedSender(event) || !mainWindow) return { loaded: false };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Unpacked Manifest V3 Extension Folder',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { loaded: false };
    }
    const ext = await session.defaultSession.extensions.loadExtension(result.filePaths[0], {
      allowFileAccess: false,
    });
    return {
      loaded: true,
      id: ext.id,
      name: ext.name,
      version: ext.version,
    };
  });

  ipcMain.handle('exora:shell:open-external', async (event, { url }: { url: string }) => {
    if (!isTrustedSender(event)) return;
    if (url.startsWith('https://') || url.startsWith('http://')) {
      await shell.openExternal(url);
    }
  });
}

app.whenReady().then(async () => {
  app.setAboutPanelOptions({
    applicationName: 'EXORA Browser',
    applicationVersion: '1.0.0',
    copyright: 'EXORA is a product of Avora Group, Pakistan. Founded by Mukesh Heerani.',
  });
  configureSecurityPolicies();
  registerIpcHandlers();

  let startUrl = 'http://localhost:3000';
  try {
    startUrl = await startEmbeddedBackendIfPackaged();
  } catch {
    const fallbackIndex = path.resolve(currentDir, '../dist/index.html');
    startUrl = pathToFileURL(fallbackIndex).toString();
  }
  createMainWindow(startUrl);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(startUrl);
    }
  });
});

app.on('window-all-closed', () => {
  if (embeddedServer) {
    embeddedServer.close();
    embeddedServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

export { tray, Menu };
