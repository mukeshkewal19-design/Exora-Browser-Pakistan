# EXORA Browser — Audit, API Contracts, Test Report & Legal Attribution

**Product:** EXORA Browser (*The Browser Beyond Browsing*)  
**Parent Company:** Avora Group, Pakistan  
**Founder & CEO:** Mukesh Heerani  

---

## 1. Functionality Audit & Remediated Gaps

| Area | Prior Audit Finding | Implemented Remediation |
| :--- | :--- | :--- |
| **Private Browsing** | No isolated private tab lifecycle | Added `isPrivate` tabs (`Ctrl+Shift+N`), skipped SQLite `history`, `sessions`, and `site_cookies` persistence, isolated Electron `exora-private-ephemeral` session partition, and cleared Android `CookieManager` & `WebStorage`. |
| **PDF Viewer & AI** | External PDFs lacked inline rendering & AI analysis | Added SSRF-checked `/api/browse/pdf` stream, `<iframe src="/api/browse/pdf?url=...">` viewer in `WebViewport.tsx`, and multimodal PDF `inlineData` analysis in `src/server/ai.ts`. |
| **AI Extraction Honesty** | Potential fallback guesses when page fetch failed | Added `extractionOk` + `extractionError` flags in `browserProxy.ts`, UI warning banners in `WebViewport.tsx` & `AiPanel.tsx`, and backend guard in `ai.ts` rejecting context requests lacking extracted text or PDF data. |
| **Cookies & Extensions** | Domain-level clear only; static extension list | Added real `Set-Cookie` capture into SQLite `site_cookies`, per-cookie inspector/delete UI, MV3 `manifest.json` importer, and Electron `session.defaultSession.extensions.loadExtension` IPC. |
| **EXORA Suite Surfaces** | Core tabs/vault existed without unified brand modules | Implemented `exora://orbit`, `exora://intel`, `exora://nebula`, `exora://shield`, `exora://memory`, `exora://bridge`, `exora://company`, `exora://official`, and live `exora://updates`. |
| **Desktop / Mobile Sync** | Local-only SQLite without account sync | Implemented `exora_accounts`, `bridge_devices`, `bridge_sync_snapshots` in `db.ts`, AES-256-GCM encrypted sync endpoints in `bridge.ts`, web UI in `BridgePage`, and Android client in `BridgeApiClient.kt`. |
| **Android Native App** | Missing SSL warning, downloads & voice input | Completed `android/` Kotlin + Jetpack Compose + Chromium `WebView` + Room + `AndroidKeyStore` project (`com.avoragroup.exora`) with `onReceivedSslError`, `DownloadManager`, `onShowFileChooser`, release signing hook, and speech input. |

---

## 2. Shared Backend API Contracts

- `GET /api/bootstrap` — Returns workspaces, tabs, tab groups, bookmarks, notes, collections, settings, downloads, permissions, vault lock status, and active Bridge account/devices.
- `POST /api/browse/fetch` — SSRF-safe page/PDF fetcher returning `{ url, finalUrl, title, text, html, links, trackerCount, https, isPdf, extractionOk, extractionError }` and capturing non-private cookies.
- `GET /api/browse/pdf?url=...` — Streams validated `application/pdf` binary for inline viewing.
- `POST /api/browse/inspect` — Safe Browsing & threat audit returning risk level and matched advisories.
- `GET /api/privacy/cookies` / `DELETE /api/privacy/cookies` — Lists and deletes captured HTTP cookies in SQLite.
- `GET /api/system/updates` — Compares running app version against `public/release-manifest.json` for `exora://updates`.
- `POST /api/ai/health` — Checks server `GEMINI_API_KEY` availability and live model reachability without leaking secrets.
- `POST /api/ai/stream` — Server-Sent Events stream (`chat`, `summarize`, `explain`, `keypoints`, `compare`, `research`, `write`, `translate`, `pdf`) enforcing explicit `contextMode` and extracted context checks.
- `POST /api/bridge/register`, `POST /api/bridge/login`, `POST /api/bridge/logout`, `GET /api/bridge/status`, `POST /api/bridge/push`, `POST /api/bridge/pull` — `scrypt` account authentication (`Bearer` token) and passphrase-encrypted AES-256-GCM sync snapshots.
- `POST /api/vault/setup`, `POST /api/vault/unlock`, `POST /api/vault/lock`, `GET /api/vault/entries`, `POST /api/vault/entries`, `DELETE /api/vault/entries/:id` — Encrypted Password Vault management.

---

## 3. Feature Completion & Environment Verification Matrix

### Completed & Verified in Workspace Runtime
- Full-stack Express + Vite + React 19 + TypeScript + SQLite (`node:sqlite`) application running on port `3000`.
- TypeScript check (`npm run lint`), Vite build (`npm run build`), Electron CJS bundle (`npm run electron:compile`), and release pre-flight (`npm run release:check`) verified cleanly.
- Live HTTP smoke verification against `http://localhost:3000` for bootstrap, updates manifest, performance telemetry, SSRF-safe web fetch, cookies API, EXORA Bridge AES-256-GCM round-trip, and AI provider health endpoint.

### Native Target Release Packaging (Host / GitHub Actions CI)
- **Windows x64 Desktop (`.exe`)**: Complete `electron/main.ts`, `electron/preload.ts`, embedded Express/SQLite server bootstrap (`EXORA_DATA_DIR`), `build/icon.ico`, and `electron-builder.yml` verified; run `npm run electron:build` on Windows x64 (or `.github/workflows/release.yml`) to output Uptodown NSIS/Portable `.exe` installers.
- **Android APK (`android/`)**: Complete Kotlin + Jetpack Compose + Chromium `WebView` + Room + `AndroidKeyStore` project (`com.avoragroup.exora`), mipmap launcher icons, Gradle 8.9 wrapper config, and release signing configuration; see `docs/UPTODOWN_RELEASE_GUIDE.md` for keystore signing and `gradle assembleRelease`.

---

## 4. AI Provider Configuration Guide

1. Open the AI Studio **Secrets** panel (or `.env` in self-hosted Node/Docker deployments).
2. Set `GEMINI_API_KEY` to a valid Google Gemini API key.
3. Restart the server or click **Test Connection** inside `EXORA AI` or `exora://settings` (`POST /api/ai/health`).
4. Choose `gemini-4-hydrogen` (Deep Reasoning) or `gemini-3.1-flash-lite` (Fast) in Settings or the AI panel.

---

## 5. Privacy Policy, Terms of Use & User Manual

### Privacy Policy Summary
- **Local-First Storage**: Bookmarks, browsing history, notes, collections, and passwords stay locally in SQLite (Desktop) or Room/`AndroidKeyStore` (Android).
- **Private Browsing**: Private tabs suppress history/session persistence and clear ephemeral cookies and storage when closed.
- **Zero Telemetry**: EXORA never sells browsing data or transmits telemetry to Avora Group or third parties.
- **Explicit AI Context**: Webpage content is sent to EXORA AI only when the user enables page/tab context sharing for a prompt.

### Terms of Use & Attribution
- EXORA Browser and EXORA AI are proprietary software products of **Avora Group, Pakistan**, founded and led by **Mukesh Heerani, Founder & CEO of Avora Group**.
- Official branding uses the Avora Group emblem solely in parent-company attribution views (`Welcome`, `About EXORA`, `exora://company`, `exora://official`, and installer metadata).

### Quick User Manual
- **Omnibox**: Type a URL or search query; use `Ctrl+L` to focus.
- **Tabs & Workspaces**: `Ctrl+T` (New Tab), `Ctrl+Shift+N` (Private Tab), `Ctrl+W` (Close Tab). Group tabs and switch workspaces from the top bar.
- **EXORA ORBIT (`Ctrl+Shift+P` / `exora://orbit`)**: Search tabs, bookmarks, history, notes, settings, and launch AI tasks from one keyboard-first launcher.
- **EXORA INTEL (`exora://intel`)**: Select multiple open tabs and synthesize comparative briefs or research citations.
- **EXORA NEBULA (`exora://nebula`)**: Explore and cluster open tabs on an interactive workspace graph.
- **EXORA SHIELD (`exora://shield`)**: Review blocked trackers, inspect any URL with Safe Browsing checks, manage site permissions/cookies, and launch Private Tabs.
- **EXORA MEMORY (`exora://memory`)**: Save highlights and structured notes into collections and export to Markdown.
- **EXORA BRIDGE (`exora://bridge`)**: Register an Avora/EXORA account, set a sync passphrase, and push/pull encrypted snapshots between Desktop and Android.
