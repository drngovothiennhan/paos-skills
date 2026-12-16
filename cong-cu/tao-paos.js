#!/usr/bin/env node
// Đóng gói thư mục thành tệp .paos (ZIP, chuẩn paos/1). Dùng: node tools/tao-paos.js <thu-muc-nguon> <tep-ra.paos>
// Thư mục nguồn: manifest.json (không cần sha256, công cụ tự điền), hat.jsonl (tùy chọn), kynang/*.json (tùy chọn).
// ZIP thuần Node (zlib + CRC32), không cần thư viện ngoài.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function zip(files) { // files: [{name, data:Buffer}]
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8'), raw = f.data, def = zlib.deflateRawSync(raw, { level: 9 });
    const store = def.length >= raw.length, body = store ? raw : def, crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(store ? 0 : 8, 8);
    h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    parts.push(h, name, body);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(store ? 0 : 8, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, name); off += h.length + name.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

function dong(src, out) {
  const mf = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
  const files = [], sha = {};
  const them = (name, data) => { files.push({ name, data }); sha[name] = crypto.createHash('sha256').update(data).digest('hex'); };
  const hp = path.join(src, 'hat.jsonl');
  if (fs.existsSync(hp)) { const d = fs.readFileSync(hp); them('hat.jsonl', d); mf.soHat = d.toString('utf8').split('\n').filter(Boolean).length; }
  const kd = path.join(src, 'kynang');
  if (fs.existsSync(kd)) for (const n of fs.readdirSync(kd).filter((x) => x.endsWith('.json')).sort()) them('kynang/' + n, fs.readFileSync(path.join(kd, n)));
  mf.chuan = 'paos/1'; mf.taoLuc = Date.now(); mf.sha256 = sha;
  files.unshift({ name: 'manifest.json', data: Buffer.from(JSON.stringify(mf, null, 2), 'utf8') });
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, zip(files));
  return { tep: out, soTep: files.length, soHat: mf.soHat || 0, kyNang: files.filter((f) => f.name.startsWith('kynang/')).length };
}

module.exports = { zip, crc32, dong };
if (require.main === module) {
  const [src, out] = process.argv.slice(2);
  if (!src || !out) { console.error('Dùng: node tools/tao-paos.js <thu-muc-nguon> <tep-ra.paos>'); process.exit(1); }
  console.log(JSON.stringify(dong(src, out)));
}
