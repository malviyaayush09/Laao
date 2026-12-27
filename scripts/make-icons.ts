/** Generates simple PNG app icons (a yellow luggage tag marked L, on the wine-red shell) with no image libraries. */
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Buffer): number {
  let c = -1;
  for (const b of buf) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const SHELL = [0x4a, 0x12, 0x20], TAG = [0xff, 0xd9, 0x4a], INK = [0x2b, 0x0a, 0x12];
/** The picture on a 64-unit square, the same as public/icons/icon.svg. */
function colourAt(x: number, y: number): number[] {
  const inTag = x < 56 && y > 16 && y < 48 && x > 8 + Math.max(0, Math.abs(y - 32) - 5);
  if (!inTag || Math.hypot(x - 18, y - 32) < 3.5) return SHELL;
  const inL = (x > 29 && x < 35.5 && y > 22 && y < 42) || (x > 29 && x < 47 && y > 36 && y < 42);
  return inL ? INK : TAG;
}
function png(size: number, maskable: boolean): Buffer {
  const rows: Buffer[] = [];
  const zoom = maskable ? 1.18 : 1, fine = 4;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let i = 0; i < fine * fine; i++) {
        const u = ((x + ((i % fine) + 0.5) / fine) / size - 0.5) * 64 * zoom + 32, v = ((y + (Math.floor(i / fine) + 0.5) / fine) / size - 0.5) * 64 * zoom + 32;
        colourAt(u, v).forEach((c, n) => { sum[n] = (sum[n] ?? 0) + c; });
      }
      row.set(sum.map((c) => Math.round(c / (fine * fine))), 1 + x * 3);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
writeFileSync("public/icons/icon-192.png", png(192, false));
writeFileSync("public/icons/icon-512.png", png(512, false));
writeFileSync("public/icons/maskable-512.png", png(512, true));
console.log("icons written");
