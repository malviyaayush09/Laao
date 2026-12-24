/** Generates simple PNG app icons (magenta tile, paper "L" + dashed route) with no image libraries. */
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
function png(size: number, maskable: boolean): Buffer {
  const magenta = [0xd6, 0x12, 0x7e], paper = [0xfb, 0xfb, 0xf2];
  const rows: Buffer[] = [];
  const pad = maskable ? 0.2 : 0.12;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const inL = (u > 0.3 && u < 0.42 && v > 0.22 && v < 0.74) || (u > 0.3 && u < 0.68 && v > 0.64 && v < 0.74);
      const dash = v > 0.8 && v < 0.83 && u > 0.3 && u < 0.7 && Math.floor(u * 20) % 2 === 0;
      const inside = maskable || (u > pad / 3 && u < 1 - pad / 3 && v > pad / 3 && v < 1 - pad / 3);
      const c = !inside ? paper : inL || dash ? paper : magenta;
      row.set(c, 1 + x * 3);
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
