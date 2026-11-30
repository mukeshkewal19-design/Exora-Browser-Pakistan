# EXORA Setup, Desktop Packaging & Android Build Guide

## 1. Web / Full-Stack Runtime (Port 3000)

```bash
npm install
npm run dev
```

Set `GEMINI_API_KEY` in environment secrets to enable EXORA AI streaming, translation, multi-tab synthesis, and multimodal PDF analysis.

## 2. Building EXORA Desktop (Windows 10/11 x64)

Run on a Windows or cross-compile host with Electron tooling installed:

1. Install desktop packaging dependencies:
   ```bash
   npm install -D electron electron-builder
   ```
2. Build web assets (`dist/`) and package Windows NSIS installer + Portable `.exe` via `electron-builder.yml`:
   ```bash
   npm run build
   npx electron-builder --win
   ```
   Installer configuration targets `com.avoragroup.exora`, publisher `Avora Group`, NSIS x64 setup, and portable x64 executable in `release/`.

## 3. Building EXORA Mobile (Android Studio / Gradle)

Open `/android` in Android Studio Ladybug+ (JDK 17, Android SDK 35) or run via Gradle wrapper in a local Android SDK environment:

```bash
cd android
./gradlew assembleDebug
```

- **Minimum SDK**: Android 8.0 (API 26)
- **Target SDK**: Android 15 (API 35)
- **Package ID**: `com.avoragroup.exora`
- **Permissions**:
  - `INTERNET` and `ACCESS_NETWORK_STATE` for web navigation, EXORA AI, and EXORA Bridge HTTPS sync.
  - `RECORD_AUDIO` (optional, requested only if user taps voice input for EXORA AI).
