// Nến: đọc file đóng gói sẵn, gộp khung lớn, đọc CSV của người dùng.
// Một nến là [giờ mở (ms), mở, cao, thấp, đóng, khối lượng].

const PHUT = 60000;
export const KHUNG = [
  { ma: '1', ten: '1m', ms: PHUT, goc: '1m', p: ['minute', 1] },
  { ma: '3', ten: '3m', ms: 3 * PHUT, goc: '1m', p: ['minute', 3] },
  { ma: '5', ten: '5m', ms: 5 * PHUT, goc: '5m', p: ['minute', 5] },
  { ma: '15', ten: '15m', ms: 15 * PHUT, goc: '5m', p: ['minute', 15] },
  { ma: '30', ten: '30m', ms: 30 * PHUT, goc: '5m', p: ['minute', 30] },
  { ma: '60', ten: '1h', ms: 60 * PHUT, goc: '1h', p: ['hour', 1] },
  { ma: '120', ten: '2h', ms: 120 * PHUT, goc: '1h', p: ['hour', 2] },
  { ma: '240', ten: '4h', ms: 240 * PHUT, goc: '1h', p: ['hour', 4] },
  { ma: 'D', ten: 'D', ms: 1440 * PHUT, goc: '1h', p: ['day', 1] },
  { ma: 'W', ten: 'W', ms: 7 * 1440 * PHUT, goc: '1h', p: ['week', 1] },
  { ma: 'M', ten: 'M', ms: 30 * 1440 * PHUT, goc: '1h', p: ['month', 1] },
];
export const khungCua = (ma) => KHUNG.find((k) => k.ma === ma);
const MS = { '1m': PHUT, '5m': 5 * PHUT, '1h': 60 * PHUT };

export let MA = {};
const kho = new Map();

export async function moMucLuc() {
  const r = await fetch('nen/muc-luc.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Không tải được danh sách nến (' + r.status + ')');
  MA = await r.json();
  for (const [ma, f] of await tatCaRieng()) MA[ma] = f;
}

async function docGoc(ma, goc) {
  const m = MA[ma], n = m.goc[goc].n;
  const r = await fetch(`nen/${ma}-${goc}.bin?v=${m.goc[goc].t0}-${n}`); // gói mới thì không lấy lại bản cũ trình duyệt đang giữ
  if (!r.ok) throw new Error('Không tải được nến ' + ma + ' (' + r.status + ')');
  let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) {
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const N = n * 6, x = new Int32Array(N);
  for (let i = 0; i < N; i++) x[i] = b[i] | (b[N + i] << 8) | (b[2 * N + i] << 16) | (b[3 * N + i] << 24);
  const p = 10 ** m.dp, v = 10 ** m.vd, iv = MS[goc], out = new Array(n);
  let t = m.goc[goc].t0 - iv, c = 0;
  for (let i = 0; i < n; i++) {
    t += x[i] * iv;
    const o = c + x[n + i];
    c = o + x[2 * n + i];
    out[i] = [t, o / p, (Math.max(o, c) + x[3 * n + i]) / p, (Math.min(o, c) - x[4 * n + i]) / p, c / p, x[5 * n + i] / v];
  }
  return out;
}

// Vàng giao ngay: ngày giao dịch bắt đầu lúc 17:00 New York (22:00 UTC mùa đông, 21:00 mùa hè), giống TradingView.
// Cộng thêm số giờ này thì mỗi ngày giao dịch thành đúng một ngày dương lịch.
const namHe = new Map();
function lechNY(t) {
  const n = new Date(t).getUTCFullYear();
  if (!namHe.has(n)) {
    const cn = (th, thu) => { const d = new Date(Date.UTC(n, th, 1)).getUTCDay(); return Date.UTC(n, th, 1 + ((7 - d) % 7) + 7 * (thu - 1)); };
    namHe.set(n, [cn(2, 2) + 7 * 60 * PHUT, cn(10, 1) + 6 * 60 * PHUT]); // giờ mùa hè: Chủ nhật thứ hai tháng 3 đến Chủ nhật đầu tháng 11
  }
  const [a, b] = namHe.get(n);
  return (t >= a && t < b ? 3 : 2) * 60 * PHUT;
}
const veUTC = (w) => { const t = w - 2 * 60 * PHUT; return lechNY(t - 60 * PHUT) === 3 * 60 * PHUT ? t - 60 * PHUT : t; };

// Đầu kỳ của nến khung k chứa giờ t (giờ UTC, tuần bắt đầu thứ Hai).
export function dauKy(t, k, ma) {
  if (MA[ma]?.ny && k.ms > 60 * PHUT) return veUTC(dauKy(t + lechNY(t), k));
  if (k.ma === 'M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
  if (k.ma === 'W') return t - ((t - 4 * 86400000) % k.ms); // 1/1/1970 là thứ Năm
  return t - (t % k.ms);
}
export const cuoiKy = (t, k, ma) => {
  if (MA[ma]?.ny && k.ms > 60 * PHUT) return veUTC(cuoiKy(t + lechNY(t), k));
  if (k.ma === 'M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
  return t + k.ms;
};

export function gop(nen, k, ma) {
  const out = [];
  let cur = null;
  for (const b of nen) {
    const t = dauKy(b[0], k, ma);
    if (!cur || cur[0] !== t) out.push(cur = [t, b[1], b[2], b[3], b[4], b[5]]);
    else {
      if (b[2] > cur[2]) cur[2] = b[2];
      if (b[3] < cur[3]) cur[3] = b[3];
      cur[4] = b[4];
      cur[5] += b[5];
    }
  }
  return out;
}

export const coKhung = (ma, k) => {
  const m = MA[ma];
  return !!m && (m.rieng ? k.ms >= m.ms && (k.ms % m.ms === 0 || k.ms >= 1440 * PHUT) : k.goc in m.goc);
};

export async function layNen(ma, k) {
  const key = ma + ' ' + k.ma;
  if (!coKhung(ma, k)) throw new Error('Không có nến ' + key);
  if (!kho.has(key)) {
    kho.set(key, (async () => {
      const m = MA[ma];
      if (m.rieng) return k.ms === m.ms ? m.nen : gop(m.nen, k);
      const g = ma + ' goc ' + k.goc;
      if (!kho.has(g)) kho.set(g, docGoc(ma, k.goc).catch((e) => { kho.delete(g); throw e; }));
      const nen = await kho.get(g);
      return MS[k.goc] === k.ms ? nen : gop(nen, k, ma);
    })().catch((e) => { kho.delete(key); throw e; }));
  }
  return kho.get(key);
}

// ---- CSV của người dùng: TradingView, MT4/MT5, hoặc bất kỳ file có cột giờ, mở, cao, thấp, đóng ----

function docGio(s) {
  s = s.trim();
  if (/^\d{9,10}(\.\d+)?$/.test(s)) return +s * 1000;
  if (/^\d{12,14}$/.test(s)) return +s;
  const m = s.match(/^(\d{4})[-./]?(\d{2})[-./]?(\d{2})(?:[T ,]+(\d{1,2}):?(\d{2})(?::?(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/);
  if (!m) return NaN;
  let t = Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  if (m[7] && m[7] !== 'Z') {
    const z = m[7].replace(':', '');
    t -= (z[0] === '-' ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(3, 5)) * PHUT;
  }
  return t;
}

export function docCSV(chu) {
  const dong = chu.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (dong.length < 3) throw new Error('File quá ngắn, chưa thấy nến nào.');
  const tach = dong[0].includes('\t') ? '\t' : dong[0].includes(';') ? ';' : ',';
  const o0 = dong[0].split(tach).map((s) => s.replace(/[<>"]/g, '').trim().toLowerCase());
  const tim = (...ten) => o0.findIndex((s) => ten.includes(s));
  let cot, tu = 0;
  if (tim('open', 'mở', 'o') >= 0) {
    tu = 1;
    cot = { d: tim('time', 'date', 'datetime', 'timestamp', 'gmt time', 'open time', 'open_time'), g: -1, o: tim('open', 'mở', 'o'), h: tim('high', 'cao', 'h'), l: tim('low', 'thấp', 'l'), c: tim('close', 'đóng', 'c'), v: tim('tickvol', 'volume', 'vol', 'v') };
    if (tim('date') >= 0 && tim('time') >= 0) { cot.d = tim('date'); cot.g = tim('time'); }
  } else { // không có dòng tên cột: MT4 là ngày, giờ, mở, cao, thấp, đóng
    const g = /^\d{1,2}:\d{2}/.test((dong[0].split(tach)[1] || '').trim());
    cot = g ? { d: 0, g: 1, o: 2, h: 3, l: 4, c: 5, v: 6 } : { d: 0, g: -1, o: 1, h: 2, l: 3, c: 4, v: 5 };
  }
  if ([cot.d, cot.o, cot.h, cot.l, cot.c].some((i) => i < 0)) throw new Error('Không thấy đủ cột giờ, open, high, low, close trong dòng đầu.');
  const theo = new Map();
  let hong = 0;
  for (let i = tu; i < dong.length; i++) {
    const x = dong[i].split(tach).map((s) => s.replace(/"/g, ''));
    const t = docGio(cot.g >= 0 ? x[cot.d] + ' ' + x[cot.g] : x[cot.d] || '');
    const [o, h, l, c] = [cot.o, cot.h, cot.l, cot.c].map((k) => (x[k] === undefined || x[k].trim() === '' ? NaN : +x[k]));
    if (!Number.isFinite(t + o + h + l + c) || h < Math.max(o, c) || l > Math.min(o, c)) { hong++; continue; }
    theo.set(t, [t, o, h, l, c, cot.v >= 0 && Number.isFinite(+x[cot.v]) ? +x[cot.v] : 0]);
  }
  const nen = [...theo.values()].sort((a, b) => a[0] - b[0]);
  if (nen.length < 2) throw new Error('Không đọc được nến nào. Giờ cần có dạng 2026-12-30 14:05 hoặc số giây Unix.');
  // Khoảng cách hay gặp nhất giữa hai nến là khung của file.
  const dem = new Map();
  for (let i = 1; i < nen.length; i++) { const d = nen[i][0] - nen[i - 1][0]; dem.set(d, (dem.get(d) || 0) + 1); }
  let ms = [...dem].sort((a, b) => b[1] - a[1])[0][0];
  if (ms >= 28 * 1440 * PHUT) ms = khungCua('M').ms;
  if (!KHUNG.some((k) => k.ms === ms)) throw new Error('Khung ' + ms / PHUT + ' phút chưa dùng được. Web nhận 1, 3, 5, 15, 30 phút, 1, 2, 4 giờ, ngày, tuần, tháng.');
  let dp = 0;
  for (const b of nen.slice(-300)) for (const g of b.slice(1, 5)) dp = Math.max(dp, (String(g).split('.')[1] || '').length);
  return { nen, ms, dp: Math.min(dp, 8), hong };
}

// ---- Cất nến riêng trong trình duyệt ----

const moDB = () => new Promise((ok, hong) => {
  const r = indexedDB.open('ve-chart', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('nen');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => hong(r.error);
});
const viec = async (kieu, f) => {
  const db = await moDB();
  return new Promise((ok, hong) => {
    const tx = db.transaction('nen', kieu), r = f(tx.objectStore('nen'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = tx.onabort = () => hong(tx.error);
  });
};
async function tatCaRieng() {
  try {
    const [k, v] = await Promise.all([viec('readonly', (s) => s.getAllKeys()), viec('readonly', (s) => s.getAll())]);
    return k.map((x, i) => [x, v[i]]);
  } catch { return []; }
}
const boKho = (ma) => { for (const k of [...kho.keys()]) if (k.startsWith(ma + ' ')) kho.delete(k); };
export async function themRieng(ma, f) {
  const m = { ten: ma + ' (file của bạn)', dp: f.dp, vd: 2, rieng: true, ms: f.ms, nen: f.nen };
  await viec('readwrite', (s) => s.put(m, ma));
  boKho(ma);
  MA[ma] = m;
}
export async function xoaRieng(ma) {
  await viec('readwrite', (s) => s.delete(ma));
  boKho(ma);
  delete MA[ma];
}
