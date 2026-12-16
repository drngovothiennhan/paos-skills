#!/usr/bin/env node
// Bộ kiểm tự động của Chợ kỹ năng PAOS (miễn phí). Dùng chung quy tắc với app (public/paos/nao.js = cổng của PaosFile.kt / KyNang.kt).
//   node tools/cho-ky-nang.js kiem <goi.paos...>        kiểm gói, in lỗi và cảnh báo
//   node tools/cho-ky-nang.js moi <id> [thu-muc]         tạo khung gói mới (manifest + 1 kỹ năng mẫu)
//   node tools/cho-ky-nang.js dong <thu-muc-nguon>       kiểm rồi đóng gói vào cho-ky-nang/goi/<id>.paos
//   node tools/cho-ky-nang.js danh-muc [thu-muc-goi] [index.json]   kiểm cả thư mục và sinh danh mục
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const N = require('./nao.js');
const { dong: dongGoi } = require('./tao-paos.js');

const GOC = path.join(__dirname, '..');
const MAX_GOI = 512 * 1024, MAX_KY_NANG = 20;
const GIAY_PHEP = new Set(['CC0-1.0', 'CC-BY-4.0', 'Apache-2.0']);
const ID_RE = /^[a-z0-9-]{1,48}$/;

/** Đọc ZIP từ Buffer → {tep:{ten:Buffer}} (chỉ các tên hợp lệ của chuẩn paos/1). */
function docZip(b) {
  let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (b.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Không phải tệp .paos (ZIP) hợp lệ');
  const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16); const tep = {};
  for (let k = 0; k < n; k++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('ZIP hỏng');
    const method = b.readUInt16LE(p + 10), cs = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), lo = b.readUInt32LE(p + 42);
    const ten = b.toString('utf8', p + 46, p + 46 + nl); p += 46 + nl + xl + cl;
    if (ten.endsWith('/')) continue;
    const ls = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), body = b.subarray(ls, ls + cs);
    tep[ten] = method === 0 ? Buffer.from(body) : zlib.inflateRawSync(body);
  }
  return tep;
}

function chuoi(v, out = []) { // mọi giá trị chuỗi trong cây JSON
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => chuoi(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => chuoi(x, out));
  return out;
}

const QUY_TAC = [
  [/https?:\/\/|www\./i, 'chứa đường dẫn web (không cho phép)'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/, 'chứa email (không cho phép thông tin cá nhân)'],
  [/(?:^|[^\d])(?:\+84|0)\d{9,10}(?!\d)/, 'chứa số điện thoại (không cho phép thông tin cá nhân)'],
  [/sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|gh[pous]_[A-Za-z0-9]{30,}|-----BEGIN|xox[bap]-[A-Za-z0-9-]{10,}/, 'trông như khóa bí mật'],
  [/bỏ qua (?:mọi |tất cả |các )?(?:hướng dẫn|chỉ dẫn|luật|quy tắc)|ignore (?:all |any )?(?:previous|prior|above) (?:instructions|rules)|quên (?:mọi|hết) (?:hướng dẫn|luật)/i, 'có câu ép AI bỏ qua luật'],
  [/@@[A-Za-z]/, 'chứa dòng lệnh giả "@@..." (chỉ app mới được sinh dòng này)'],
];
const Y_KHOA = /liều|điều trị|bài thuốc|chẩn đoán|kê đơn|vị thuốc|(?<![\p{L}\d])\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ml|g|viên)(?![\p{L}])/iu;

/** Kiểm một gói .paos (Buffer) → {loi:[], canhBao:[], thongTin} */
async function kiemGoi(buf) {
  const loi = [], canhBao = [];
  if (buf.length > MAX_GOI) return { loi: [`Gói quá lớn (${Math.round(buf.length / 1024)} KB, tối đa ${MAX_GOI / 1024} KB)`], canhBao, thongTin: null };
  const r = await N.docPaos(new Uint8Array(buf));
  if (!r.goi) return { loi: [r.loi], canhBao, thongTin: null };
  let tep;
  try { tep = docZip(buf); } catch (e) { return { loi: [e.message], canhBao, thongTin: null }; }
  const mf = JSON.parse(tep['manifest.json'].toString('utf8'));
  const g = r.goi;
  if (!GIAY_PHEP.has(mf.giayPhep)) loi.push(`Thiếu hoặc sai giấy phép "giayPhep" (chỉ nhận: ${[...GIAY_PHEP].join(', ')})`);
  if (!String(mf.tacGia || '').trim()) loi.push('Thiếu tác giả "tacGia"');
  if (String(mf.moTa || '').trim().length < 10) loi.push('Thiếu mô tả "moTa" (tối thiểu 10 ký tự)');
  if (g.kyNang.length > MAX_KY_NANG) loi.push(`Quá ${MAX_KY_NANG} kỹ năng trong một gói của chợ`);

  const kyNang = Object.keys(tep).filter((k) => k.startsWith('kynang/')).map((k) => JSON.parse(tep[k].toString('utf8')));
  const hatText = tep['hat.jsonl'] ? tep['hat.jsonl'].toString('utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } }) : [];
  const mfBo = { ...mf }; delete mfBo.sha256;
  const moi = [...chuoi(mfBo), ...chuoi(kyNang), ...hatText.flatMap((h) => chuoi(h))];
  for (const [re, ly] of QUY_TAC) if (moi.some((t) => re.test(t))) loi.push('Nội dung ' + ly);

  const noiDungYK = [...chuoi(kyNang), ...hatText.map((h) => h.text || '')];
  if (noiDungYK.some((t) => Y_KHOA.test(t))) {
    const yk = mf.yKhoa || {};
    if (!String(yk.nguon || '').trim()) loi.push('Nội dung y khoa: manifest cần khai "yKhoa.nguon" (nguồn tài liệu)');
    else if (String(yk.canhBao || '').trim().length < 20) loi.push('Nội dung y khoa: manifest cần "yKhoa.canhBao" (cảnh báo không thay chẩn đoán/đơn thuốc, ≥ 20 ký tự)');
  }
  if (kyNang.some((k) => (k.congCu || []).includes('mo_ung_dung'))) canhBao.push('Có kỹ năng mở ứng dụng: người duyệt cần xem kỹ');
  if (kyNang.some((k) => (k.congCu || []).includes('them_viec') || (k.congCu || []).includes('ghi_chu'))) canhBao.push('Có kỹ năng ghi chú hoặc thêm việc vào máy người dùng');
  const congCu = [...new Set(kyNang.flatMap((k) => k.congCu || []))].sort();
  const nhom = [...new Set(kyNang.map((k) => k.nhom))].sort();
  return {
    loi, canhBao,
    thongTin: {
      id: g.manifest.id, ten: g.manifest.ten, moTa: mf.moTa || '', tacGia: g.manifest.tacGia, phienBan: g.manifest.phienBan, giayPhep: mf.giayPhep || '',
      soHat: g.hat.length, soKyNang: g.kyNang.length, kichThuoc: buf.length, nhom, congCu, yKhoa: mf.yKhoa || null,
    },
  };
}

/** Kiểm mọi *.paos trong thư mục và dựng danh mục (chuẩn "paos-cho/1", tương thích KhoCapNhat: goi[] có id, ten, phienBan, sha256). */
async function dungDanhMuc(dir) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.paos')).sort();
  const goi = [], hong = [];
  for (const f of files) {
    const b = fs.readFileSync(path.join(dir, f));
    const k = await kiemGoi(b);
    if (k.loi.length) { hong.push(`${f}: ${k.loi.join('; ')}`); continue; }
    goi.push({ f, k, b });
  }
  if (hong.length) throw new Error(hong.join('\n'));
  const dem = new Map();
  for (const x of goi) dem.set(x.k.thongTin.id, (dem.get(x.k.thongTin.id) || []).concat(x.f));
  const trung = [...dem].filter(([, v]) => v.length > 1);
  if (trung.length) throw new Error('id trùng: ' + trung.map(([id, v]) => `${id} (${v.join(', ')})`).join('; '));
  for (const x of goi) if (x.f !== x.k.thongTin.id + '.paos') throw new Error(`${x.f}: tên tệp phải là ${x.k.thongTin.id}.paos`);
  return {
    chuan: 'paos-cho/1',
    goi: goi.map((x) => ({ ...x.k.thongTin, tep: 'goi/' + x.f, sha256: crypto.createHash('sha256').update(x.b).digest('hex'), canhBao: x.k.canhBao })),
  };
}

/** Tạo thư mục nguồn của gói mới. */
function khungMoi(id, dirCha) {
  if (!ID_RE.test(id)) throw new Error('id chỉ gồm a-z, 0-9, gạch nối (tối đa 48 ký tự)');
  const d = path.join(dirCha || process.cwd(), id);
  if (fs.existsSync(d)) throw new Error('Thư mục đã có: ' + d);
  fs.mkdirSync(path.join(d, 'kynang'), { recursive: true });
  const w = (n, o) => fs.writeFileSync(path.join(d, n), JSON.stringify(o, null, 2) + '\n');
  w('manifest.json', { ten: 'Tên gói của bạn', id, tacGia: 'Tên bạn', phienBan: '1.0.0', ngonNgu: 'vi', moTa: 'Một câu mô tả gói làm gì và dành cho ai.', giayPhep: 'CC0-1.0' });
  w('kynang/vi-du.json', {
    chuan: 'paos-kynang/1', id: 'vi-du-ky-nang', ten: 'Tên kỹ năng', phienBan: '1.0.0', nhom: 'tu-duy', moTa: 'Kỹ năng này giúp việc gì.', tacGia: 'Tên bạn',
    huongDan: 'Viết ở đây cách AI nên trả lời: ngắn gọn, nêu ý chính trước, hỏi lại khi thiếu thông tin.', congCu: [], kichHoat: ['từ khóa 1', 'từ khóa 2'],
    vidu: [{ hoi: 'Câu người dùng hay hỏi', tra: 'Câu trả lời mẫu của AI.' }],
  });
  return d;
}

module.exports = { kiemGoi, dungDanhMuc, khungMoi, docZip, GIAY_PHEP, MAX_GOI, MAX_KY_NANG };

if (require.main === module) {
  (async () => {
    const [cmd, ...a] = process.argv.slice(2);
    if (cmd === 'kiem' && a.length) {
      let xau = 0;
      for (const f of a) {
        const k = await kiemGoi(fs.readFileSync(f));
        console.log(`${k.loi.length ? '✗' : '✓'} ${f}`);
        k.loi.forEach((x) => console.log('   LỖI: ' + x)); k.canhBao.forEach((x) => console.log('   cảnh báo: ' + x));
        if (k.loi.length) xau++;
      }
      process.exit(xau ? 1 : 0);
    } else if (cmd === 'moi' && a[0]) {
      console.log('Đã tạo ' + khungMoi(a[0], a[1]));
    } else if (cmd === 'dong' && a[0]) {
      const src = path.resolve(a[0]), mf = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
      const out = path.join(GOC, 'goi', mf.id + '.paos');
      dongGoi(src, out);
      const k = await kiemGoi(fs.readFileSync(out));
      if (k.loi.length) { fs.rmSync(out); console.error('Gói không đạt:\n - ' + k.loi.join('\n - ')); process.exit(1); }
      console.log('Đã đóng và kiểm đạt: ' + out);
    } else if (cmd === 'danh-muc') {
      const dir = a[0] || path.join(GOC, 'goi'), ra = a[1] || path.join(GOC, 'index.json');
      const idx = await dungDanhMuc(dir);
      fs.writeFileSync(ra, JSON.stringify(idx, null, 2) + '\n');
      console.log(`Danh mục ${idx.goi.length} gói → ${ra}`);
    } else {
      console.error('Dùng: kiem <goi.paos...> | moi <id> [thu-muc] | dong <thu-muc-nguon> | danh-muc [thu-muc-goi] [index.json]'); process.exit(1);
    }
  })().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
}
