// Custom minimal 3x3 Zen block puzzle icon artwork (pure Node zlib PNG, zero dependencies).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), payload, u32(crc32(payload))]);
}

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a)
  ];
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return out + Math.min(Math.max(qx, qy), 0) - r;
}

const bgCol = hexToRgb(0xf5f2ea);
const trayCol = hexToRgb(0xe4ddd0);
const slotCol = hexToRgb(0xd7cfc0);
// 3x3 Zen tile layout: L-shaped sage + ochre block + terracotta corner + slate accent
const grid = [
  [0x3d6352, 0x3d6352, 0xc48a42],
  [0x3d6352, 0x000000, 0xc48a42],
  [0xb86552, 0x4f738a, 0x4f738a]
];

mkdirSync('icons', { recursive: true });
for (const size of [180, 192, 512]) {
  const buf = Buffer.alloc((size * 3 + 1) * size);
  const trayHalf = size * 0.37;
  const trayR = size * 0.085;
  const innerPad = size * 0.055;
  const gridSpan = (trayHalf - innerPad) * 2;
  const gap = size * 0.032;
  const cell = (gridSpan - gap * 2) / 3;
  const cellHalf = cell / 2;
  const cellR = cell * 0.22;
  const aa = 1.1;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 3 + 1);
    buf[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let col = bgCol;

      const dTray = sdRoundedBox(px, py, size / 2, size / 2, trayHalf, trayHalf, trayR);
      if (dTray < aa) {
        col = blend(col, trayCol, 0.5 - dTray / (2 * aa));
      }

      const originX = size / 2 - gridSpan / 2;
      const originY = size / 2 - gridSpan / 2;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cx = originX + c * (cell + gap) + cellHalf;
          const cy = originY + r * (cell + gap) + cellHalf;
          const d = sdRoundedBox(px, py, cx, cy, cellHalf, cellHalf, cellR);
          if (d < aa) {
            const tileHex = grid[r][c];
            const tileRgb = tileHex ? hexToRgb(tileHex) : slotCol;
            let shaded = tileRgb;
            if (tileHex && d < 0) {
              const ny = (py - (cy - cellHalf)) / cell;
              if (ny < 0.16) shaded = blend(tileRgb, [255, 255, 255], 0.18);
              else if (ny > 0.85) shaded = blend(tileRgb, [28, 24, 20], 0.16);
            }
            col = blend(col, shaded, 0.5 - d / (2 * aa));
          }
        }
      }

      const off = rowOff + 1 + x * 3;
      buf[off] = col[0];
      buf[off + 1] = col[1];
      buf[off + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(buf, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${size}.png`, png);
}
console.log('Generated Block Puzzle icons (180, 192, 512).');
