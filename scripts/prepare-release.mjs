import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const requiredPaths = [
  'build/icon.ico',
  'build/icon.png',
  'public/favicon.png',
  'public/exora-icon.svg',
  'public/release-manifest.json',
  'electron/main.ts',
  'electron/preload.ts',
  'electron-builder.yml',
  'android/app/build.gradle.kts',
  'android/app/src/main/AndroidManifest.xml',
  'android/app/src/main/java/com/avoragroup/exora/MainActivity.kt',
  'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
];

const missing = requiredPaths.filter((p) => !fs.existsSync(path.join(ROOT, p)));
if (missing.length > 0) {
  console.error('Release validation failed — missing required files:', missing);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/release-manifest.json'), 'utf8'));
console.log(`Validated EXORA Browser v${manifest.version} (${manifest.publisher})`);

// Compute SHA-256 sums for any compiled release outputs present
const candidateDirs = [
  path.join(ROOT, 'release'),
  path.join(ROOT, 'android/app/build/outputs/apk/release'),
  path.join(ROOT, 'android/app/build/outputs/bundle/release'),
];

const checksumLines = [];
for (const dir of candidateDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const entry of fs.readdirSync(dir)) {
    if (!/\.(exe|msi|apk|aab|zip)$/i.test(entry)) continue;
    const full = path.join(dir, entry);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    checksumLines.push(`${hash}  ${path.relative(ROOT, full)}`);
  }
}

if (checksumLines.length > 0) {
  fs.mkdirSync(path.join(ROOT, 'release'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'release/SHA256SUMS.txt'), checksumLines.join('\n') + '\n');
  console.log('Wrote release/SHA256SUMS.txt for compiled binaries.');
} else {
  console.log('Source & manifest check passed (no pre-built .exe/.apk binaries found in this container).');
}
