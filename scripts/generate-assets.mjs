import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  let t = lenSq === 0 ? 0 : (wx * vx + wy * vy) / lenSq;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.hypot(dx, dy);
}

function sdRoundedRect(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - (halfW - r);
  const qy = Math.abs(py - cy) - (halfH - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderExoraIcon(size, roundShape = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 2; // 2x2 supersampling
  const stroke = 2.6;
  const aa = 64 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = ((x + (sx + 0.5) / samples) / size) * 64;
          const v = ((y + (sy + 0.5) / samples) / size) * 64;

          const bgDist = roundShape
            ? Math.hypot(u - 32, v - 32) - 29.5
            : sdRoundedRect(u, v, 32, 32, 28, 28, 13);

          const bgAlpha = Math.max(0, Math.min(1, 0.5 - bgDist / aa));
          if (bgAlpha <= 0) continue;

          // Subtle gradient background (#090D16 to #101A2F)
          const gradT = (u + v) / 128;
          let r = 9 + (16 - 9) * gradT;
          let g = 13 + (26 - 13) * gradT;
          let b = 22 + (47 - 22) * gradT;

          // Subtle inner rim highlight
          if (bgDist > -1.4) {
            const rim = Math.max(0, Math.min(1, (bgDist + 1.4) / 1.4)) * 0.25;
            r = r * (1 - rim) + 96 * rim;
            g = g * (1 - rim) + 165 * rim;
            b = b * (1 - rim) + 250 * rim;
          }

          // Left white chevron: (19,19)->(30.5,32)->(19,45)
          const dLeft = Math.min(
            distToSegment(u, v, 19, 19, 30.5, 32),
            distToSegment(u, v, 30.5, 32, 19, 45)
          ) - stroke;
          const leftAlpha = Math.max(0, Math.min(1, 0.5 - dLeft / aa));
          if (leftAlpha > 0) {
            r = r * (1 - leftAlpha) + 248 * leftAlpha;
            g = g * (1 - leftAlpha) + 250 * leftAlpha;
            b = b * (1 - leftAlpha) + 252 * leftAlpha;
          }

          // Right cobalt chevron: (45,19)->(33.5,32)->(45,45)
          const dRight = Math.min(
            distToSegment(u, v, 45, 19, 33.5, 32),
            distToSegment(u, v, 33.5, 32, 45, 45)
          ) - stroke;
          const rightAlpha = Math.max(0, Math.min(1, 0.5 - dRight / aa));
          if (rightAlpha > 0) {
            r = r * (1 - rightAlpha) + 59 * rightAlpha;
            g = g * (1 - rightAlpha) + 130 * rightAlpha;
            b = b * (1 - rightAlpha) + 246 * rightAlpha;
          }

          // Center beacon node: circle(32, 32, 3.1)
          const dDot = Math.hypot(u - 32, v - 32) - 3.1;
          const dotAlpha = Math.max(0, Math.min(1, 0.5 - dDot / aa));
          if (dotAlpha > 0) {
            r = r * (1 - dotAlpha) + 96 * dotAlpha;
            g = g * (1 - dotAlpha) + 165 * dotAlpha;
            b = b * (1 - dotAlpha) + 250 * dotAlpha;
          }

          accR += r * bgAlpha;
          accG += g * bgAlpha;
          accB += b * bgAlpha;
          accA += bgAlpha;
        }
      }

      const n = samples * samples;
      const idx = (y * size + x) * 4;
      const avgA = accA / n;
      if (avgA > 0.001) {
        rgba[idx] = Math.round(accR / accA);
        rgba[idx + 1] = Math.round(accG / accA);
        rgba[idx + 2] = Math.round(accB / accA);
        rgba[idx + 3] = Math.round(avgA * 255);
      }
    }
  }

  return encodePng(size, size, rgba);
}

function encodeIco(pngBuffersWithSizes) {
  const count = pngBuffersWithSizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = 6 + count * 16;

  for (const { size, buf } of pngBuffersWithSizes) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffersWithSizes.map((x) => x.buf)]);
}

function writeFileEnsureDir(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

// 1. SVG Vector Emblem
const svgContent = `<svg width="512" height="512" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="4" width="56" height="56" rx="14" fill="#090D16" />
  <path d="M19 19L30.5 32L19 45" stroke="#F8FAFC" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M45 19L33.5 32L45 45" stroke="#3B82F6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="32" cy="32" r="3" fill="#60A5FA" />
</svg>
`;
writeFileEnsureDir('public/exora-icon.svg', svgContent);
writeFileEnsureDir('build/icon.png', renderExoraIcon(512, false));
writeFileEnsureDir('public/favicon.png', renderExoraIcon(64, false));

// 2. Multi-size Windows .ico (16, 32, 48, 64, 128, 256)
const icoSizes = [16, 32, 48, 64, 128, 256].map((size) => ({
  size,
  buf: renderExoraIcon(size, false),
}));
writeFileEnsureDir('build/icon.ico', encodeIco(icoSizes));

// 3. Android mipmap raster icons (mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi)
const densities = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192],
];

for (const [folder, px] of densities) {
  writeFileEnsureDir(`android/app/src/main/res/${folder}/ic_launcher.png`, renderExoraIcon(px, false));
  writeFileEnsureDir(`android/app/src/main/res/${folder}/ic_launcher_round.png`, renderExoraIcon(px, true));
}

console.log('Generated EXORA desktop (.ico, .png), web favicon/SVG, and Android mipmap launcher PNGs.');
