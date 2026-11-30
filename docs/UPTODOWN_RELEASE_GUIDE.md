# EXORA Browser v1.0.0 — Uptodown Release & Packaging Guide

**Product:** EXORA Browser (*The Browser Beyond Browsing*)  
**Developer / Publisher:** Avora Group, Pakistan  
**Founder & CEO:** Mukesh Heerani  
**Version:** `1.0.0` (`versionCode = 1`)  
**Android Package ID:** `com.avoragroup.exora`  
**Windows App ID:** `com.avoragroup.exora.desktop`

---

## 1. Release Verification Pre-Flight

Before packaging binaries for Uptodown, run the workspace verification checks:

```bash
npm run lint
npm run build
npm run electron:compile
npm run release:check
```

`npm run release:check` verifies that `public/release-manifest.json`, Windows `.ico`/`.png` icons, Android `mipmap-*` launcher icons, `electron-builder.yml`, and `android/app/build.gradle.kts` match version `1.0.0`, and writes `release/SHA256SUMS.txt`.

---

## 2. Building Windows 10/11 x64 Installers (`.exe`)

Run on a Windows x64 machine (or via `.github/workflows/release.yml`):

```powershell
npm ci
npm install --no-save electron@35.1.5 electron-builder@25.1.8
npm run electron:build
```

Outputs generated inside `release/`:
- `EXORA Browser Setup 1.0.0.exe` (NSIS installer — recommended primary upload for Uptodown Windows)
- `EXORA Browser 1.0.0 Portable.exe` (Standalone portable binary)

Optional Authenticode signing for Windows SmartScreen trust:
Set `CSC_LINK` and `CSC_KEY_PASSWORD` before running `npm run electron:build`.

---

## 3. Building & Signing Android APK (`.apk`)

Generate a release keystore once (store safely outside Git):

```bash
keytool -genkey -v -keystore exora-release.jks -keyalg RSA -keysize 4096 -validity 10000 -alias exora
```

Set signing environment variables (or configure CI secrets in GitHub):

```bash
export EXORA_KEYSTORE_PATH="/absolute/path/to/exora-release.jks"
export EXORA_KEYSTORE_PASS="<your-keystore-password>"
export EXORA_KEY_ALIAS="exora"
export EXORA_KEY_PASS="<your-key-password>"
```

Build the signed APK inside `android/` (via Gradle 8.9 or Android Studio):

```bash
cd android
gradle assembleRelease
```

Signed Uptodown upload artifact:
- `android/app/build/outputs/apk/release/app-release.apk`

---

## 4. Uptodown Developer Console Listing Metadata

- **App Name:** EXORA Browser
- **Company / Developer:** Avora Group (Mukesh Heerani, Founder & CEO)
- **Country:** Pakistan
- **Primary Category (Windows):** Internet -> Browsers
- **Primary Category (Android):** Communication -> Web Browsers
- **License:** Proprietary / Freeware
- **Minimum OS:** Windows 10 / 11 (x64); Android 8.0 Oreo (API 26+)
- **Icon Asset:** `build/icon.png` (512x512)
- **Short Summary (<= 80 chars):**
  `The Browser Beyond Browsing — Chromium speed, privacy shield & EXORA AI.`
- **Full Store Description:**
  > EXORA Browser by Avora Group (Pakistan), founded by Mukesh Heerani, combines Chromium rendering with privacy protection and integrated workspace productivity.
  >
  > Key features:
  > - Real Chromium web browsing with multi-tab workspaces, tab groups, reading mode, and PDF viewer
  > - EXORA Shield: tracker blocking, Safe Browsing inspection, private ephemeral browsing, cookie & permission controls, and AES-256-GCM password vault
  > - EXORA AI: honest page/PDF understanding, multi-tab research synthesis (EXORA INTEL), and visual tab workspace (EXORA NEBULA)
  > - EXORA Memory: local-first highlights, collections, and Markdown notes
  > - EXORA Bridge: end-to-end encrypted synchronization between Windows Desktop and Android

---

## 5. Uptodown Security & Review Checklist

1. Scan both `EXORA Browser Setup 1.0.0.exe` and `app-release.apk` with VirusTotal and keep SHA-256 checksums (`release/SHA256SUMS.txt`).
2. Confirm `app-release.apk` is signed with your v1/v2/v3 release keystore (`apksigner verify --verbose app-release.apk`) — never upload an unsigned APK to Uptodown.
3. Verify Android permission disclosures match `AndroidManifest.xml` (`INTERNET`, `ACCESS_NETWORK_STATE`, `RECORD_AUDIO` for optional voice prompts to EXORA AI).
4. Keep `public/release-manifest.json` updated with download URLs once published on Uptodown so `exora://updates` shows live release status.
