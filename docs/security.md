# EXORA Security, Privacy & Compliance Model

1. **Zero Hardcoded Credentials**:
   - `GEMINI_API_KEY` is read strictly on the server via `process.env.GEMINI_API_KEY` inside `src/server/ai.ts`. It is never bundled in Vite client assets, Electron preload scripts, or Android APKs.
2. **Renderer & WebView Sandboxing**:
   - Desktop Electron `WebContentsView`: `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webSecurity: true`, and strict IPC sender validation.
   - Android `WebView`: `safeBrowsingEnabled = true`, `MIXED_CONTENT_NEVER_ALLOW`, `allowBackup="false"`, and `usesCleartextTraffic="false"`.
3. **Password Vault & EXORA Bridge Cryptography**:
   - Desktop Password Vault & Bridge accounts derive keys using `crypto.scryptSync` with random per-record salts and verify hashes via `crypto.timingSafeEqual`.
   - Sync payloads and vault secrets are encrypted using `AES-256-GCM` with fresh random IVs and authenticated tags before writing to SQLite.
   - Android `VaultCrypto` generates a hardware-backed AES-256-GCM key in `AndroidKeyStore` and stores session metadata in `EncryptedSharedPreferences`.
   - Authentication Bearer tokens are held in server memory (`authSessions` / `bridgeSessions`) and never written to `localStorage`.
4. **SSRF & Content Sanitization**:
   - `src/server/browserProxy.ts` blocks non-`http:`/`https:` schemes, resolves hostnames via `dns.lookup`, rejects loopback, private RFC1918, link-local, and unique-local IPv6 addresses, strips `<script>`/`on*` handlers, and inspects URLs for unsafe patterns and dangerous download extensions (`.exe`, `.msi`, `.apk`, `.bat`, `.ps1`, `.vbs`, `.scr`, etc.).
5. **Honest AI Context & Extraction Guard**:
   - If page extraction fails (`extractionOk === false`) or yields insufficient text when `contextMode` is `current_page` or `selected_tabs` (without a valid PDF attachment), both the frontend (`AiPanel.tsx`) and backend (`ai.ts`, `BridgeApiClient.kt`) block the request with an explicit error rather than hallucinating page contents.
6. **Private Browsing Guarantees**:
   - Private tabs (`isPrivate: true`) do not record entries in SQLite `history` or `sessions`, do not write Room history on Android, and clear ephemeral partitions/cookies/WebStorage upon closing.
