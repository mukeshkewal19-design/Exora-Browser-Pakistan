# EXORA Architecture — Desktop, Android Mobile & Shared Services

**Product:** EXORA Browser — *The Browser Beyond Browsing*  
**Company:** Avora Group, Pakistan  
**Founder & CEO:** Mukesh Heerani  

## 1. Cross-Platform Architecture

### EXORA Desktop (Windows 10/11 x64 — `electron/` + `src/`)
1. **Chromium Process Isolation (`electron/main.ts`, `electron/preload.ts`)**:
   - Remote websites render inside Electron `WebContentsView` instances with `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, and `webSecurity: true`.
   - Private tabs (`isPrivate: true`) use the ephemeral `exora-private-ephemeral` session partition and wipe cookies/cache on close.
   - Preload IPC bridges verify `event.sender.id === mainWindow.webContents.id`.
2. **React Browser UI (`src/components/`)**:
   - Desktop shell (`BrowserShell.tsx`), responsive smartphone shell (`MobileBrowserShell.tsx`), shared `ViewportRouter.tsx`, `WebViewport.tsx` (with inline PDF viewer & Reading Mode), and `AiPanel.tsx`.
   - Six exclusive product experiences routed via `exora://*`: `exora://orbit`, `exora://intel`, `exora://nebula`, `exora://shield`, `exora://memory`, and `exora://bridge`, plus `exora://company` and `exora://official`.
3. **Full-Stack Persistence & Browser Proxy (`src/server/`)**:
   - `db.ts`: SQLite (`node:sqlite` `DatabaseSync`, schema `v2`) with WAL mode, foreign keys, `exora_accounts`, `bridge_devices`, `bridge_sync_snapshots`, bookmarks, history, notes, collections, tabs, password vault, permissions, and settings.
   - `browserProxy.ts`: SSRF-hardened fetcher (`fetchSanitizedWebPage`, `fetchPdfBuffer`) with DNS private-IP blocking, Safe Browsing reputation checks, tracker telemetry, and extraction failure signaling (`extractionOk`, `extractionError`).
   - `bridge.ts`: `scryptSync` + `timingSafeEqual` account authentication with AES-256-GCM encrypted device sync snapshots.
   - `ai.ts`: Server-side `@google/genai` streaming client supporting multimodal PDF analysis, translation, multi-tab comparison, and strict page-extraction verification.

### EXORA Mobile (Android — `android/`)
1. **Jetpack Compose + Material 3 Thumb-First UI (`MainActivity.kt`)**:
   - Bottom omnibox & navigation strip (`Back`, `Forward`, `Home`, `Tab Count`, `Menu`), multi-tab switcher with Private Tab isolation, Bookmarks, History, EXORA Memory notes, EXORA AI bottom sheet, and EXORA Bridge sync dialog.
2. **Android Chromium WebView + EXORA Shield (`TrackerBlocker.kt`)**:
   - Intercepts sub-resource requests via `shouldInterceptRequest` to block known third-party trackers, enforces `MIXED_CONTENT_NEVER_ALLOW` and `safeBrowsingEnabled = true`, and isolates Private Tabs with `LOAD_NO_CACHE` and cookie/WebStorage clearing.
3. **Room & AndroidKeyStore (`ExoraDatabase.kt`, `VaultCrypto.kt`)**:
   - Local persistence for `bookmarks`, `history`, `notes`, and `tab_snapshots` using Android Room.
   - Hardware-backed `AndroidKeyStore` AES-256-GCM cipher + `EncryptedSharedPreferences` for Bridge session tokens.
4. **Shared Bridge & AI Client (`BridgeApiClient.kt`)**:
   - Consumes the exact same `/api/bridge/*` and `/api/ai/stream` JSON/SSE contracts as EXORA Desktop over HTTPS.
