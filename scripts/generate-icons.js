'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function alphaOver(dst, r, g, b, a) {
  const sa = clamp01(a);
  if (sa <= 0) return dst;
  const da = dst[3];
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    (r * sa + dst[0] * da * (1 - sa)) / outA,
    (g * sa + dst[1] * da * (1 - sa)) / outA,
    (b * sa + dst[2] * da * (1 - sa)) / outA,
    outA,
  ];
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.15 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;

      // Obsidian squircle (#18181b -> #09090b)
      const boxDist = sdRoundedBox(u, v, 0.455, 0.455, 0.14);
      const bgAlpha = clamp01(0.5 - boxDist / aa);

      let color = [0, 0, 0, 0];
      if (bgAlpha > 0) {
        const t = clamp01((u + v) * 0.65 + 0.5);
        color = [lerp(28, 10, t), lerp(28, 10, t), lerp(32, 13, t), bgAlpha];

        // Crisp hairline inner border
        const borderWidth = size <= 16 ? 0.032 : 0.018;
        const borderDist = Math.abs(boxDist + borderWidth * 0.5) - borderWidth * 0.5;
        const borderAlpha = clamp01(0.5 - borderDist / aa) * 0.24 * bgAlpha;
        color = alphaOver(color, 255, 255, 255, borderAlpha);

        // Minimal geometric search handle
        const handleStroke = size <= 16 ? 0.052 : 0.042;
        const handleDist = sdSegment(u, v, 0.075, 0.075, 0.245, 0.245) - handleStroke;
        const handleAlpha = clamp01(0.5 - handleDist / aa) * bgAlpha;
        color = alphaOver(color, 250, 250, 250, handleAlpha);

        // Minimal geometric lens ring
        const cx = -0.05;
        const cy = -0.05;
        const ringOuter = 0.21;
        const ringStroke = size <= 16 ? 0.068 : 0.052;
        const lensDist = Math.abs(Math.hypot(u - cx, v - cy) - (ringOuter - ringStroke * 0.5)) - ringStroke * 0.5;
        const lensAlpha = clamp01(0.5 - lensDist / aa) * bgAlpha;
        color = alphaOver(color, 250, 250, 250, lensAlpha);

        // Refined cobalt precision dot centered inside the lens
        const dotR = size <= 16 ? 0.068 : 0.054;
        const dotDist = Math.hypot(u - cx, v - cy) - dotR;
        const dotAlpha = clamp01(0.5 - dotDist / aa) * bgAlpha;
        color = alphaOver(color, 59, 130, 246, dotAlpha);
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(Math.min(255, Math.max(0, color[0])));
      rgba[idx + 1] = Math.round(Math.min(255, Math.max(0, color[1])));
      rgba[idx + 2] = Math.round(Math.min(255, Math.max(0, color[2])));
      rgba[idx + 3] = Math.round(Math.min(255, Math.max(0, color[3] * 255)));
    }
  }

  return encodePNG(size, size, rgba);
}

const outDir = path.join(__dirname, '..', 'assets');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [16, 48, 128]) {
  const filePath = path.join(outDir, `icon${size}.png`);
  const png = renderIcon(size);
  fs.writeFileSync(filePath, png);
  console.log(`Generated ${filePath} (${png.length} bytes)`);
}
