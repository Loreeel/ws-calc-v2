/**
 * Чтение архива игры warspear.pak (формат MDPK) и его таблиц. Копия читалки из ../ws-dd-counter
 * (tools/game-data/pak.mjs, csd.mjs, imgp.mjs), чтобы импорт не зависел от другого репозитория.
 *
 * MDPK: "MDPK", u16 версия, u32 число файлов, дата, затем по 68 байт на файл
 * (offset:u32, size:u32, unpacked:u32, packed:u8 — 2 Brotli / 0 без сжатия, имя 55 байт).
 * strings_<lang>.dat: подряд `id:u32, текст UTF-16LE, 0000`.
 * *.csd: записи `tag:u8 | длина ULEB128 | тело`.
 */
import { closeSync, openSync, readSync } from "node:fs";
import { brotliDecompressSync, deflateSync } from "node:zlib";

export function openPak(path) {
  const fd = openSync(path, "r");
  const at = (pos, len) => {
    const b = Buffer.alloc(len);
    if (readSync(fd, b, 0, len, pos) !== len) throw new Error("short read: not a complete warspear.pak?");
    return b;
  };

  const head = at(0, 26);
  if (head.toString("latin1", 0, 4) !== "MDPK") throw new Error(`${path} is not an MDPK archive`);
  const count = head.readUInt32LE(6);
  const table = at(26, count * 68);
  const index = new Map();
  for (let i = 0; i < count; i++) {
    const o = i * 68;
    const name = table.toString("latin1", o + 13, o + 68).replace(/\0.*$/s, "");
    index.set(name, { off: table.readUInt32LE(o), size: table.readUInt32LE(o + 4), unpacked: table.readUInt32LE(o + 8), packed: table[o + 12] });
  }

  /** The unpacked bytes of one archive file. */
  function file(name) {
    const e = index.get(name);
    if (!e) throw new Error(`${name} is not in the archive`);
    const raw = at(e.off, e.size);
    const data = e.packed === 0 ? raw : e.packed === 2 ? brotliDecompressSync(raw) : null;
    if (!data) throw new Error(`${name}: unknown packing ${e.packed}`);
    if (data.length !== e.unpacked) throw new Error(`${name}: unpacked to ${data.length} bytes, expected ${e.unpacked}`);
    return data;
  }

  /** A strings_<lang>.dat table as Map<string id, text>. */
  function strings(name) {
    const b = file(name), map = new Map();
    for (let i = 0; i + 6 <= b.length;) {
      const id = b.readUInt32LE(i);
      i += 4;
      let j = i;
      while (j + 1 < b.length && (b[j] !== 0 || b[j + 1] !== 0)) j += 2;
      map.set(id, b.toString("utf16le", i, j));
      i = j + 2;
    }
    return map;
  }

  return {
    path,
    /** Game data build, e.g. "2026-07-15". */
    version: file("version.txt").toString().trim(),
    file,
    strings,
    has: (name) => index.has(name),
    names: () => [...index.keys()],
    close: () => closeSync(fd),
  };
}

// CSD tables use a one-byte tag followed by a ULEB128 body length.
export function records(buf, tag, name) {
  const rows = [];
  for (let i = 0; i < buf.length;) {
    const start = i;
    if (buf[i++] !== tag) throw new Error(`${name}: unexpected tag at ${start}`);
    let length = 0, shift = 0, byte;
    do {
      if (i >= buf.length || shift > 28) throw new Error(`${name}: invalid length at ${start}`);
      byte = buf[i++];
      length += (byte & 127) * 2 ** shift;
      shift += 7;
    } while (byte & 128);
    if (i + length > buf.length) throw new Error(`${name}: truncated record at ${start}`);
    rows.push(buf.subarray(i, i + length));
    i += length;
  }
  return rows;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c >>> 0;
});

function crc32Fast(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/**
 * A compact PNG file of RGBA pixels, for large pictures (an icon atlas): each row gets the
 * filter that compresses it best (None, Sub, Up or Paeth), deflate at level 9.
 */
export function pngBytes(width, height, rgba) {
  const stride = width * 4;
  const out = Buffer.alloc((stride + 1) * height);
  const row = Buffer.alloc(stride);
  const zero = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const cur = rgba.subarray(y * stride, (y + 1) * stride);
    const prev = y ? rgba.subarray((y - 1) * stride, y * stride) : zero;
    let best = Infinity;
    for (const filter of [0, 1, 2, 4]) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= 4 ? cur[i - 4] : 0, b = prev[i], c = i >= 4 ? prev[i - 4] : 0;
        const v = (cur[i] - (filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : paeth(a, b, c))) & 255;
        row[i] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < best) {
        best = sum;
        out[y * (stride + 1)] = filter;
        row.copy(out, y * (stride + 1) + 1);
      }
    }
  }
  const pngChunk = (type, data) => {
    const c = Buffer.alloc(12 + data.length);
    c.writeUInt32BE(data.length, 0);
    c.write(type, 4, 4, "ascii");
    data.copy(c, 8);
    c.writeUInt32BE(crc32Fast(c.subarray(4, 8 + data.length)), 8 + data.length);
    return c;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = 6; // RGBA, 8 bit
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), pngChunk("IHDR", head), pngChunk("IDAT", deflateSync(out, { level: 9 })), pngChunk("IEND", Buffer.alloc(0))]);
}

