// Minimal zip reader (stored + deflate), enough for OPUS packages. Zero dependencies.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

export function readZip(file) {
  const buf = readFileSync(file);
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error(`not a zip: ${file}`);
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const entries = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    entries.set(name, { method, csize, usize, off });
    p += 46 + nl + xl + cl;
  }
  return {
    names: [...entries.keys()],
    read(name) {
      const en = entries.get(name);
      if (!en) throw new Error(`no entry ${name}`);
      const o = en.off, nl = buf.readUInt16LE(o + 26), xl = buf.readUInt16LE(o + 28);
      const data = buf.subarray(o + 30 + nl + xl, o + 30 + nl + xl + en.csize);
      return en.method === 0 ? data : inflateRawSync(data);
    },
  };
}
