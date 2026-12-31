import { KHUNG, MA, khungCua, moMucLuc, layNen, coKhung, cuoiKy, docCSV, themRieng, xoaRieng } from './nen.js';
import { dangKyHinh, NHOM, bieuTuong, tenHinh, kieuDau } from './hinh.js';
import { vePine, khoang, coDe, bangPine } from './ve-pine.js';
import { apKieu, mucKieu } from './kieu.js';
import { MAU, CODE_MOI } from './mau.js';
import { taoSoan } from './soan.js';

const K = window.klinecharts, $ = (id) => document.getElementById(id), NEN = 'candle_pane';
const el = (tag, p = {}, ...con) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(p)) if (k in e) e[k] = v; else e.setAttribute(k, v);
  e.append(...con.filter((c) => c != null));
  return e;
};
const id = () => Math.random().toString(36).slice(2, 10);
const nhip = (f, ms) => { let t; return () => { t ??= setTimeout(() => { t = null; f(); }, ms); }; }; // chạy đều trong lúc kéo
const dem = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };

// ---- Lưu trong trình duyệt ----
const doc = (k, md) => { try { return JSON.parse(localStorage.getItem('ve-' + k)) ?? md; } catch { return md; } };
let hetCho = false;
const luu = (k, v) => {
  try { localStorage.setItem('ve-' + k, JSON.stringify(v)); hetCho = false; } catch {
    if (!hetCho) bao('Trình duyệt không lưu được nữa. Vào Cài đặt, bấm Tải bản sao lưu để giữ hình và code.');
    hetCho = true;
  }
};
let tBao;
function bao(s, nut, f) {
  $('bao').replaceChildren(s, ...(nut ? [el('button', { className: 'nut', textContent: nut, onclick: () => { $('bao').classList.remove('hien'); f(); } })] : []));
  $('bao').classList.add('hien');
  clearTimeout(tBao);
  tBao = setTimeout(() => $('bao').classList.remove('hien'), nut ? 9000 : 4200);
}

const S = {
  ma: 'XAUUSD', k: '15', kieu: 'candle_solid', sang: false, mui: 'Asia/Ho_Chi_Minh', log: false, soNen: 5000, kl: true, keNen: false,
  cham: 'normal', giu: false, code: null, moCode: false, ...doc('dat', {}),
};
const luuS = () => luu('dat', S);
let cacCode = doc('code', []); // { id, ten, code }
let chiBao = doc('chi-bao', []); // { id, ten, code, nhap, an, maCode }
const luuCB = () => luu('chi-bao', chiBao);
const R = new Map(); // id chỉ báo → { kq, lech, t0, khoang, dang, tomau }

let tatCa = []; // mọi nến của mã và khung đang mở
let tua = null; // khi tua lại: { n, chay, tocDo, chon }
let themNen = null, chart, daSan = false;
const dp = () => MA[S.ma].dp;
const viet = (v, n = dp()) => (v == null || !Number.isFinite(v) ? '–' : v.toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n }));
const nenDoi = (b) => ({ timestamp: b[0], open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] });
const soHien = () => (tua && !tua.chon ? tua.n : tatCa.length);
const ngay = (t, gio = true) => new Date(t).toLocaleString('vi-VN', { timeZone: S.mui, day: '2-digit', month: '2-digit', year: 'numeric', ...(gio ? { hour: '2-digit', minute: '2-digit' } : {}) });

// ---- Chart ----
const mauNen = () => {
  const s = S.sang, chu = s ? '#131722' : '#b2b5be', luoi = s ? '#f0f3fa' : '#161616', vien = s ? '#e0e3eb' : '#2e2e2e', FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const T = '#089981', G = '#f23645';
  const truc = { axisLine: { show: false }, tickLine: { show: false }, tickText: { color: chu, size: 12, family: FONT } };
  const nhan = { backgroundColor: s ? '#131722' : '#363a45', borderColor: 'transparent', color: '#fff', size: 12, family: FONT, borderRadius: 2 };
  const ch = { line: { style: 'dashed', color: s ? '#9598a1' : '#758696', dashedValue: [4, 4] }, text: nhan };
  return {
    grid: { show: S.keNen, horizontal: { color: luoi, style: 'solid' }, vertical: { color: luoi, style: 'solid' } },
    candle: {
      type: S.kieu === 'candle_stroke' ? 'candle_up_stroke' : S.kieu,
      bar: toNen({ upColor: T, downColor: G, noChangeColor: T, upBorderColor: T, downBorderColor: G, noChangeBorderColor: T, upWickColor: T, downWickColor: G, noChangeWickColor: T, compareRule: 'current_open' }),
      area: { lineColor: '#2962ff', point: { animation: false } },
      priceMark: { high: { show: false }, low: { show: false }, last: { upColor: T, downColor: G, noChangeColor: T, line: { style: 'dashed', dashedValue: [1, 3] }, text: { size: 12, family: FONT, borderRadius: 2 } } },
      tooltip: { showRule: 'none' },
    },
    indicator: { tooltip: { showRule: 'none' }, lastValueMark: { show: false } },
    xAxis: truc, yAxis: truc,
    separator: { size: 1, color: vien, activeBackgroundColor: '#2962ff33' },
    crosshair: { horizontal: ch, vertical: ch },
    overlay: { point: { color: s ? '#fff' : '#000', borderColor: '#2962ff', borderSize: 1.5, radius: 4.5, activeColor: s ? '#fff' : '#000', activeBorderColor: '#2962ff', activeBorderSize: 2.5, activeRadius: 5 } },
  };
};
// Màu nến do code Pine tô (barcolor) thắng màu thường.
function toNen(thuong) {
  const co = chiBao.map((c) => R.get(c.id)).filter((r) => r?.tomau && !r.cb.an && !r.cb.kieu?.Barcolors?.an);
  if (!co.length) return thuong;
  return ({ current: b }) => {
    for (let i = co.length - 1; i >= 0; i--) { const c = co[i].tomau.get(b.timestamp); if (c) return { color: c, borderColor: c, wickColor: c }; }
    const c = b.close >= b.open ? thuong.upColor : thuong.downColor;
    return { color: c, borderColor: c, wickColor: c };
  };
}

K.registerIndicator({
  name: 'KL', series: 'normal', figures: [], calc: (d) => d.map(() => ({})),
  draw: ({ ctx, chart: c, xAxis, bounding: b }) => {
    const { from, to } = c.getVisibleRange(), d = c.getDataList(), bs = c.getBarSpace();
    let m = 0;
    for (let i = from; i < to; i++) m = Math.max(m, d[i]?.volume || 0);
    if (!m) return true;
    for (let i = from; i < to; i++) {
      const n = d[i];
      if (!n) continue;
      const h = (n.volume / m) * b.height * 0.17;
      ctx.fillStyle = n.close >= n.open ? '#08998155' : '#f2364555';
      ctx.fillRect(xAxis.convertToPixel(i) - bs.halfGapBar, b.height - h, Math.max(1, bs.gapBar), h);
    }
    return true;
  },
});
function tinhKhoang(d, ind) {
  const r = R.get(ind.extendData.id), k = r?.khoang;
  if (!k || ind.extendData.de) return d.map(() => ({}));
  return d.map((_, i) => { const j = i - r.lech; return j >= 0 && k.hi[j] != null ? { hi: k.hi[j], lo: k.lo[j] } : {}; });
}
K.registerIndicator({
  name: 'PINE', series: 'normal', figures: [{ key: 'hi' }, { key: 'lo' }],
  calc: (d, ind) => tinhKhoang(d, ind),
  draw: (p) => {
    const { id: i, de } = p.indicator.extendData, r = R.get(i);
    if (r?.kq) {
      try { vePine(p, r.kq, r.lech, p.chart.getDataList(), { de, kieuSang: S.sang }); } catch (e) { console.error(e); }
      if (de === null || !de) xepLop();
    }
    return true;
  },
});

function khoiTao() {
  dangKyHinh();
  chart = K.init('chart', {
    styles: mauNen(), timezone: S.mui, hotkey: { enabled: false }, zoomAnchor: { main: 'cursor', xAxis: 'last_bar' },
    thousandsSeparator: { sign: ',' }, layout: { barSpaceLimit: { min: 0.5, max: 60 } },
    formatter: { formatBigNumber: (v) => String(v) },
  });
  chart.setDataLoader({
    getBars: ({ type, callback }) => callback(type === 'init' ? tatCa.slice(0, soHien()).map(nenDoi) : [], false),
    subscribeBar: ({ callback }) => { themNen = callback; },
    unsubscribeBar: () => { themNen = null; },
  });
  chart.setOffsetRightDistance(innerWidth > 760 ? 90 : 30);
  chart.subscribeAction('onCrosshairChange', () => veGia());
  chart.subscribeAction('onVisibleRangeChange', () => { xepLop(); chayDoanMoi(); chayTheoVung(); });
  chart.subscribeAction('onPaneDrag', () => xepLop());
  new ResizeObserver(() => { chart.resize(); xepLop(); }).observe($('vungChart'));
}

let luotMo = 0;
async function moNen({ giuMoc } = {}) {
  const luot = ++luotMo, k = khungCua(S.k), moc = giuMoc ?? null;
  luuHinh.ngay?.();
  dungChay();
  $('dangTai').hidden = false;
  $('dangTai').textContent = 'Đang tải nến…';
  let nen;
  try { nen = await layNen(S.ma, k); } catch (e) {
    if (luot === luotMo) $('dangTai').textContent = e.message + '. Kiểm tra mạng rồi chọn lại khung.';
    return;
  }
  if (luot !== luotMo) return;
  tatCa = nen;
  if (tua && !tua.chon) { // giữ đúng thời điểm đang tua khi đổi khung
    let n = tatCa.findIndex((b) => cuoiKy(b[0], k, S.ma) > tua.den);
    n = n < 0 ? tatCa.length : n;
    if (n < 2) { bao('Khung này chưa có nến ở thời điểm đang tua, đã thoát tua lại.'); thoatTua(false); } else tua.n = n;
  }
  for (const r of R.values()) { r.kq = null; r.khoang = null; r.tomau = null; }
  doiHinh = true;
  chart.removeOverlay({ groupId: 've' });
  chart.setSymbol({ ticker: S.ma, pricePrecision: dp(), volumePrecision: 2 });
  chart.setPeriod({ type: k.p[0], span: k.p[1] });
  chart.setStyles(mauNen());
  $('dangTai').hidden = true;
  if (moc != null) chart.scrollToTimestamp(moc); else chart.scrollToRealTime();
  hinhVao(doc('hinh-' + S.ma, []));
  doiHinh = false;
  lichSu = [JSON.stringify(hinhRa())]; viTri = 0; nutLichSu();
  veThanh();
  xepLop();
  chayHet();
}

// ---- Chạy code Pine ----
let tho = null, soViec = 0;
const cho = new Map();
function moTho() {
  tho = new Worker('tho-pine.js');
  tho.onmessage = ({ data }) => { cho.get(data.so)?.(data.kq); cho.delete(data.so); };
  tho.onerror = (e) => { for (const f of cho.values()) f({ Error: 'Phần chạy Pine bị lỗi: ' + (e.message || 'không rõ'), Kind: 'run' }); cho.clear(); tho = null; };
}
let hang = Promise.resolve();
const goi = (code, req, choToi = req.Bars.length > 20000 ? 180 : 40) => (hang = hang.then(() => new Promise((ok) => {
  if (!tho) moTho();
  const so = ++soViec;
  const t = setTimeout(() => {
    tho?.terminate(); tho = null; cho.delete(so);
    ok({ Error: `Code chạy quá ${choToi} giây nên đã dừng. Thử giảm số nến trong Cài đặt, hoặc xem lại vòng lặp.`, Kind: 'run' });
  }, choToi * 1000);
  cho.set(so, (kq) => { clearTimeout(t); ok(kq); });
  tho.postMessage({ so, code, req });
})));

// Code có biến chart.left_visible_bar_time thì chạy lại khi kéo chart sang vùng khác.
const theoVung = (cb) => /_visible_bar_time/.test(cb.code);
const vungNhin = () => {
  const d = chart?.getDataList() || [], v = chart?.getVisibleRange();
  return d.length ? [d[Math.max(0, Math.min(d.length - 1, v.from))].timestamp, d[Math.max(0, Math.min(d.length, v.to) - 1)].timestamp] : [0, 0];
};
// Chỉ báo tính trên một đoạn nến bao quanh chỗ đang xem, có thêm nến phía trước để EMA dài kịp đúng.
// Đang xem gần nến mới nhất thì dùng đúng số nến trong Cài đặt. Chiến lược luôn tính tới nến mới nhất.
const NEN_DEM = 1000;
const laChienLuoc = (cb) => /^\s*strategy\s*\(/m.test(cb.code);
const canNenCuoi = (cb) => /barstate\.islast|last_bar_(index|time)/.test(cb.code);
function doanTinh(cb) {
  const n = soHien(), moi = Math.max(0, n - S.soNen), v = chart?.getVisibleRange();
  if (laChienLuoc(cb) || !v || v.to <= v.from || v.from >= n || !moi || v.from >= moi + NEN_DEM) return [moi, n];
  const dau = Math.max(0, v.from - Math.max(2 * NEN_DEM, S.soNen >> 1));
  let cuoi = Math.min(n, v.to + NEN_DEM);
  if (canNenCuoi(cb) && n - dau <= 20000) cuoi = n;
  return [Math.min(dau, cuoi), cuoi];
}
// Đoạn đã tính còn phủ được chỗ đang xem không.
function conPhu(cb, r) {
  const n = soHien(), v = chart.getVisibleRange();
  if (laChienLuoc(cb) || v.to <= v.from) return true;
  return (!r.lech || v.from >= r.lech + NEN_DEM) && (r.het >= n || v.to + NEN_DEM / 4 <= r.het);
}
const chayDoanMoi = nhip(() => {
  for (const cb of chiBao) { const r = R.get(cb.id); if (!cb.an && r?.kq && !r.dang && !conPhu(cb, r)) chay(cb); }
}, 150);
let vungCu = '';
const chayTheoVung = dem(() => {
  const ds = chiBao.filter((cb) => !cb.an && theoVung(cb)), v = S.ma + S.k + vungNhin();
  if (!ds.length || v === vungCu) return;
  vungCu = v;
  ds.forEach(chay);
}, 500);

async function tinh(cb) {
  const k = khungCua(S.k), [dau, n] = doanTinh(cb), nen = tatCa.slice(dau, n);
  const req = { Bars: nen, Ticker: S.ma, Period: k.ma, IntervalMs: k.ms, Tick: 10 ** -dp(), Inputs: cb.nhap || {}, Zone: MA[S.ma].ny ? 'America/New_York' : '', Feeds: {}, Missing: {} };
  if (theoVung(cb)) [req.Left, req.Right] = vungNhin();
  const het = n && cuoiKy(tatCa[n - 1][0], k, S.ma), tu = nen[0]?.[0];
  for (let v = 0; v < 8; v++) {
    const kq = await goi(cb.code, req);
    kq.Error = kq.Error?.replace(/^OpenBar does not know the function (.+)$/, 'Web chưa hỗ trợ hàm $1').replace(/OpenBar/g, 'Web');
    if (!kq.Need?.length) return { kq, lech: dau, het: n, t0: tu };
    for (const f of kq.Need) {
      const [ma, tf] = [f.slice(0, f.lastIndexOf(' ')), f.slice(f.lastIndexOf(' ') + 1)];
      const kk = khungCua(tf.replace(/^1(?=[DWM]$)/, '')), m = MA[ma] ? ma : /XAU/.test(ma) ? 'XAUUSD' : /BTC/.test(ma) ? 'BTCUSDT' : /ETH/.test(ma) ? 'ETHUSDT' : '';
      try {
        if (!kk || !coKhung(m, kk)) throw 0;
        // Không đưa nến ở tương lai của thời điểm đang tua.
        req.Feeds[f] = (await layNen(m, kk)).filter((b) => b[0] >= tu - 400 * kk.ms && cuoiKy(b[0], kk, m) <= het);
      } catch { req.Missing[f] = true; }
    }
  }
  return { kq: { Error: 'Code xin quá nhiều loại nến khác nhau.', Kind: 'run' }, lech: dau, het: n, t0: tu };
}

async function chay(cb) { // chạy một chỉ báo; nếu có yêu cầu mới trong lúc chạy thì chạy lại lần cuối
  let r = R.get(cb.id);
  if (!r) R.set(cb.id, (r = { cb }));
  if (r.dang) { r.lai = true; return r.dang; }
  r.dang = (async () => {
    do {
      r.lai = false;
      const luot = luotMo, x = await tinh(cb);
      if (!R.has(cb.id)) return;
      if (luot !== luotMo) { r.lai = true; continue; }
      r.cu = false;
      apKieu(x.kq, cb.kieu);
      Object.assign(r, x, { khoang: x.kq.Overlay === false ? khoang(x.kq) : null, tomau: null });
      if (x.kq.Barcolors?.length) {
        r.tomau = new Map();
        const d = chart.getDataList();
        for (const b of x.kq.Barcolors) b.cols?.forEach((c, i) => { const n = d[i + b.off + r.lech]; if (c && n) r.tomau.set(n.timestamp, c); });
      }
      gan(cb, r);
    } while (r.lai && R.has(cb.id));
  })().finally(() => { r.dang = null; chayDoanMoi(); });
  return r.dang;
}
// Chỉ báo đang ẩn thì không tính, lúc hiện lại mới chạy.
const chayHet = () => Promise.all(chiBao.map((cb) => { if (!cb.an) return chay(cb); const r = R.get(cb.id); if (r) r.cu = true; }));

function gan(cb, r) { // đưa kết quả lên chart
  const kq = r.kq, rieng = kq.Overlay === false, pane = 'p_' + cb.id;
  const loai = kq.Error && !kq.Title ? 'loi' : rieng ? (coDe(kq) ? 'ca2' : 'rieng') : 'nen';
  r.nhip = (r.nhip || 0) + 1;
  if (r.loai !== loai) {
    goVe(cb.id);
    r.loai = loai;
    if (loai === 'nen') chart.createIndicator({ name: 'PINE', id: cb.id, paneId: NEN, extendData: { id: cb.id, de: null }, visible: !cb.an }, true);
    if (rieng) {
      chart.createIndicator({ name: 'PINE', id: cb.id, paneId: pane, precision: kq.Precision >= 0 ? kq.Precision : dp(), extendData: { id: cb.id, de: false }, visible: !cb.an }, false);
      chart.setPaneOptions({ id: pane, height: cb.cao || 150, minHeight: 60 });
    }
    if (loai === 'ca2') chart.createIndicator({ name: 'PINE', id: cb.id + '_de', paneId: NEN, extendData: { id: cb.id, de: true }, visible: !cb.an }, true);
  } else if (loai !== 'loi') {
    chart.overrideIndicator({ id: cb.id, name: 'PINE', extendData: { id: cb.id, de: rieng ? false : null, nhip: r.nhip }, calc: tinhLai() });
    if (loai === 'ca2') chart.overrideIndicator({ id: cb.id + '_de', name: 'PINE', extendData: { id: cb.id, de: true, nhip: r.nhip } });
  }
  chart.setStyles(mauNen());
  xepLop();
  if (kq.Strategy) veKetQua();
  baoCode(cb, kq);
}
// Hàm mới mỗi lần để KLineChart biết phải tính lại khoảng giá.
const tinhLai = () => (d, ind) => tinhKhoang(d, ind);
function goVe(i) { chart.removeIndicator({ id: i }); chart.removeIndicator({ id: i + '_de' }); }

function themCB(ten, code, maCode) {
  const cb = { id: id(), ten, code, nhap: {}, an: false, maCode };
  chiBao.push(cb);
  luuCB();
  if (/^\s*strategy\s*\(/m.test(code)) moKetQua(true);
  return chay(cb);
}
// Xoá nhiều thứ một lần: cbs là các chỉ báo, hinhs là id các hình vẽ. Lấy lại được bằng nút trên dòng báo.
function xoaNhom(cbs, hinhs) {
  if (!cbs.length && !hinhs.length) return;
  const cu = chiBao, anCu = tamAn;
  chonHinh(null);
  for (const i of hinhs) chart.removeOverlay({ id: i });
  if (hinhs.length) ghiHinh();
  for (const cb of cbs) { goVe(cb.id); R.delete(cb.id); }
  if (cbs.length) {
    chiBao = chiBao.filter((c) => !cbs.includes(c));
    datTamAn(tamAn.filter((i) => chiBao.some((c) => c.id === i)));
    luuCB();
    chart.setStyles(mauNen());
    veKetQua();
  }
  xepLop();
  veThanh();
  const ma = S.ma, moc = lichSu[viTri];
  const ten = cbs.length === 1 && !hinhs.length ? '"' + cbs[0].ten + '"' : [hinhs.length && hinhs.length + ' hình vẽ', cbs.length && cbs.length + ' chỉ báo'].filter(Boolean).join(' và ');
  bao(`Đã xoá ${ten}.`, 'Lấy lại', () => {
    if (hinhs.length && S.ma === ma && lichSu[viTri] === moc) veLai(-1);
    if (!cbs.length) return;
    const moi = chiBao.filter((c) => !cu.includes(c));
    chiBao = [...cu.filter((c) => cbs.includes(c) || chiBao.includes(c)), ...moi];
    datTamAn(anCu);
    luuCB();
    cbs.filter((c) => !c.an).forEach(chay);
    xepLop();
    veThanh();
  });
}
const xoaCB = (cb) => xoaNhom([cb], []);
const idHinh = () => hinhRa().map((h) => h.id);

let tamAn = doc('tam-an', []); // id các chỉ báo bị tắt bởi lệnh Ẩn mọi chỉ báo
function datTamAn(ds) { tamAn = ds; luu('tam-an', ds); }
function anCB(cb) {
  cb.an = !cb.an;
  if (!cb.an && tamAn.includes(cb.id)) datTamAn(tamAn.filter((i) => i !== cb.id));
  luuCB();
  for (const i of [cb.id, cb.id + '_de']) chart.overrideIndicator({ id: i, visible: !cb.an });
  const r = R.get(cb.id);
  if (!cb.an && (!r?.kq || r.cu || !conPhu(cb, r))) chay(cb);
  chart.setStyles(mauNen());
  xepLop();
}
function anMoiCB(v) {
  if (v) { const ds = chiBao.filter((c) => !c.an); ds.forEach(anCB); datTamAn(ds.map((c) => c.id)); }
  else chiBao.filter((c) => c.an && tamAn.includes(c.id)).forEach(anCB);
  veThanh();
}
function doiKieu(cb, khoa, x) { // đổi kiểu một thành phần, thấy ngay trên chart
  cb.kieu = { ...cb.kieu, [khoa]: { ...cb.kieu?.[khoa], ...x } };
  apLai(cb);
}
function apLai(cb) {
  luuCB();
  const r = R.get(cb.id);
  if (!r?.kq || r.kq.Error) return;
  apKieu(r.kq, cb.kieu);
  r.khoang = r.kq.Overlay === false ? khoang(r.kq) : null;
  gan(cb, r);
}

// ---- Lớp chữ nằm trên chart: chú giải, thẻ giá, bảng của Pine ----
let henXep = 0;
const xepLop = () => { if (!henXep) henXep = requestAnimationFrame(() => { henXep = 0; veLop(); }); };
function veLop() {
  if (!chart || !tatCa.length) return;
  const lop = $('lop'), dangTro = lop.querySelector('.cb:focus-within')?.dataset.id;
  lop.textContent = '';
  const khung = new Map([[NEN, []]]);
  for (const cb of chiBao) {
    const r = R.get(cb.id), p = r?.loai === 'rieng' || r?.loai === 'ca2' ? 'p_' + cb.id : NEN;
    if (!khung.has(p)) khung.set(p, []);
    khung.get(p).push(cb);
  }
  const rongTruc = chart.getSize(NEN, 'yAxis')?.width || 60;
  for (const [p, ds] of khung) {
    const b = chart.getSize(p, 'root');
    if (!b) continue;
    const bang = el('div', { className: 'chuGiai' });
    bang.style.top = b.top + 6 + 'px';
    if (p === NEN) bang.append(el('div', { className: 'dau1', id: 'giaNen' }));
    for (const cb of ds) bang.append(dongCB(cb));
    lop.append(bang);
    const o = el('div', { className: 'khungBang' });
    o.style.cssText = `top:${b.top}px;height:${b.height}px;left:0;right:${rongTruc}px`;
    for (const cb of ds) {
      const r = R.get(cb.id);
      if (cb.an || !r?.kq) continue;
      for (const t of r.kq.Tables || []) { const x = bangPine(t); if (x) o.append(x); }
      const pine = chart.getYAxes({ paneId: p })[0];
      for (const pl of r.kq.Plots || []) { // thẻ giá cuối cùng trên trục phải
        if (pl.hidden || pl.over || !pine || (p === NEN && pl.style > 9)) continue;
        const i = pl.vals.length - 1, v = pl.vals[i], c = pl.cols ? pl.cols[i] : pl.color;
        if (v == null || !c) continue;
        const y = pine.convertToPixel(v);
        if (y < 8 || y > b.height - 8) continue;
        const th = el('div', { className: 'the', textContent: viet(v, p === NEN || r.kq.Precision < 0 ? dp() : r.kq.Precision) });
        th.style.cssText = `top:${b.top + y}px;left:calc(100% - ${rongTruc}px);background:${c.slice(0, 7)};color:${sangMau(c) ? '#000' : '#fff'}`;
        lop.append(th);
      }
    }
    lop.append(o);
  }
  veGia();
  if (dangTro) lop.querySelector(`[data-id="${dangTro}"] button`)?.focus();
}
const sangMau = (c) => { const n = parseInt(c.slice(1, 7), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 165; };
function dongCB(cb) {
  const r = R.get(cb.id), kq = r?.kq;
  const d = el('div', { className: 'cb' + (cb.an ? ' an' : '') });
  d.dataset.id = cb.id;
  const ten = el('b', { textContent: kq?.Title || cb.ten, title: 'Bấm đúp để chỉnh', ondblclick: () => hopChinh(cb) });
  const so = (kq?.Inputs || []).filter((i) => (i.kind === 'int' || i.kind === 'float') && !i.fixed).slice(0, 6).map((i) => +(+i.val).toFixed(4)).join(' ');
  const nut = (net, nhan, f) => el('button', { innerHTML: bieuTuong('', net), title: nhan, 'aria-label': nhan, onclick: f });
  d.append(ten, el('span', { className: 'mo', textContent: so }));
  if (!kq) { if (!cb.an) d.append(el('span', { className: 'cho', textContent: 'đang chạy…' })); }
  else if (kq.Error) d.append(el('span', { className: 'loi', textContent: 'Lỗi' + (kq.Line ? ' dòng ' + kq.Line : ''), title: kq.Error, onclick: () => moCB(cb) }));
  d.append(el('span', { className: 'so' }), el('span', { className: 'viec' },
    nut(MAT + (cb.an ? '<path d="M5 23 23 5"/>' : ''), cb.an ? 'Hiện' : 'Ẩn', () => anCB(cb)),
    nut('<path d="m9 5-5 9 5 9h10l5-9-5-9z"/><circle cx="14" cy="14" r="3.5"/>', 'Cài đặt', () => hopChinh(cb)),
    nut('<path d="M11 5c-6 0-1 9-6 9 5 0 0 9 6 9M17 5c6 0 1 9 6 9-5 0 0 9-6 9"/>', 'Xem và sửa code', () => moCB(cb)),
    nut(THUNG, 'Xoá khỏi chart', () => xoaCB(cb))));
  return d;
}
const MAT = '<path d="M3 14s4-7 11-7 11 7 11 7-4 7-11 7S3 14 3 14z"/><circle cx="14" cy="14" r="3"/>', THUNG = '<path d="M6 8h16M11 8V5h6v3M8 8l1 15h10l1-15M12 12v7M16 12v7"/>';
let chiSoTro = null; // nến dưới con trỏ
function veGia() {
  const o = $('giaNen');
  if (!o) return;
  const d = chart.getDataList();
  let i = chiSoTro != null && chiSoTro >= 0 && chiSoTro < d.length ? chiSoTro : d.length - 1;
  const b = d[i];
  if (!b) return;
  const tr = d[i - 1]?.close ?? b.open, dt = b.close - tr, lop = dt >= 0 ? 'tang' : 'giam';
  o.replaceChildren(el('b', { textContent: S.ma + ' · ' + khungCua(S.k).ten }), ...[['O', b.open], ['H', b.high], ['L', b.low], ['C', b.close]].map(([c, v]) => el('span', {}, c, el('span', { className: lop, textContent: viet(v) }))), el('span', { className: lop, textContent: `${dt >= 0 ? '+' : '−'}${viet(Math.abs(dt))} (${dt >= 0 ? '+' : '−'}${Math.abs((dt / tr) * 100).toFixed(2)}%)` }));
  if (tua && !tua.chon) o.append(el('span', { className: 'mo', textContent: 'Đang tua lại' }));
  for (const cb of chiBao) {
    const r = R.get(cb.id), s = document.querySelector(`#lop [data-id="${cb.id}"] .so`);
    if (!s || !r?.kq?.Plots) continue;
    s.replaceChildren(...r.kq.Plots.filter((p) => !(p._goc || p).hidden).slice(0, 8).map((p) => {
      const tat = p.hidden, ten = p._khoa.slice(6);
      const j = (i < r.het ? i : Math.min(r.het, chart.getVisibleRange().to) - 1) - r.lech - p.off, v = p.vals[j], c = (p.cols ? p.cols[j] : p.color) || '';
      const x = el('button', { className: tat ? 'tat' : '', textContent: tat ? '∅' : v == null ? '' : viet(v, r.kq.Precision >= 0 ? r.kq.Precision : dp()), title: (tat ? 'Hiện ' : 'Ẩn ') + ten, 'aria-label': (tat ? 'Hiện ' : 'Ẩn ') + ten, onclick: () => doiKieu(cb, p._khoa, { an: !tat }) });
      if (c && !tat) x.style.color = c.slice(0, 7);
      return x;
    }));
  }
}

// ---- Hình vẽ ----
let dangVe = null, hinhChon = null, lichSu = ['[]'], viTri = 0, doiHinh = false, anHinh = false, khoaHinh = false;
let kieuNho = doc('kieu', {});
const hinhRa = () => chart.getOverlays({ groupId: 've' }).filter((o) => o.currentStep === -1 || o.points.length).map((o) => ({
  id: o.id, name: o.name, points: o.points.map((p) => ({ timestamp: p.timestamp, value: p.value })), extendData: o.extendData, lock: o.lock,
}));
const suKien = {
  onDrawEnd: ({ overlay: o }) => { xongVe(o); return false; },
  onPressedMoveEnd: () => { ghiHinh(); return false; },
  onSelected: ({ overlay: o }) => { chonHinh(o.id); return false; },
  onDeselected: () => { setTimeout(() => { if (hinhChon && !dangChinh()) chonHinh(null); }, 0); return false; },
  onRightClick: (e) => { e.preventDefault?.(); chonHinh(e.overlay.id); phaiHinh = e.overlay.id; return true; },
};
let phaiHinh = null; // hình vừa bấm chuột phải
const dangChinh = () => $('thanhHinh').contains(document.activeElement);
function hinhVao(ds) {
  const cu = doiHinh;
  doiHinh = true;
  if (ds.length) chart.createOverlay(ds.map((h) => ({ ...structuredClone(h), groupId: 've', paneId: NEN, visible: !anHinh, mode: S.cham, lock: khoaHinh || h.lock, ...suKien })));
  doiHinh = cu;
}
const luuHinh = dem(() => luuHinh.ngay(), 150);
luuHinh.ngay = null;
function ghiHinh() {
  if (doiHinh) return;
  const s = JSON.stringify(hinhRa()), ma = S.ma;
  if (s === lichSu[viTri]) return;
  lichSu = [...lichSu.slice(Math.max(0, viTri - 80), viTri + 1), s];
  viTri = lichSu.length - 1;
  nutLichSu();
  luuHinh.ngay = () => { luuHinh.ngay = null; luu('hinh-' + ma, JSON.parse(s)); };
  luuHinh();
}
function veLai(buoc) {
  const v = viTri + buoc;
  if (v < 0 || v >= lichSu.length) return;
  viTri = v;
  const ds = JSON.parse(lichSu[v]);
  huyVe();
  chonHinh(null);
  doiHinh = true;
  chart.removeOverlay({ groupId: 've' });
  hinhVao(ds);
  doiHinh = false;
  luuHinh.ngay = null;
  luu('hinh-' + S.ma, ds);
  nutLichSu();
}
function nutLichSu() { $('nutLui').disabled = viTri <= 0; $('nutToi').disabled = viTri >= lichSu.length - 1; }

function batDauVe(ten) {
  huyVe();
  if (tua?.chon) return;
  if (anHinh) datAn(false);
  xoaThuoc();
  chonHinh(null);
  const x = ten === 'thuoc';
  dangVe = { ten, id: id() };
  chart.createOverlay({ name: ten, id: dangVe.id, groupId: x ? 'thuoc' : 've', paneId: NEN, mode: S.cham, extendData: { ...kieuDau(ten), ...kieuNho[ten] }, ...suKien, ...(x ? { lock: true } : {}) });
  veThanh();
}
function huyVe() {
  if (!dangVe) return;
  const i = dangVe.id;
  dangVe = null;
  doiHinh = true; chart.removeOverlay({ id: i }); doiHinh = false;
  veThanh();
}
const xoaThuoc = () => chart.removeOverlay({ groupId: 'thuoc' });
function xongVe(o) {
  const ten = o.name;
  dangVe = null;
  if (ten === 'viTheMua' || ten === 'viTheBan') { // từ một điểm bấm thành hộp có chốt lời và cắt lỗ
    const h = chart.getSize(NEN, 'main').height, y = chart.getYAxes({ paneId: NEN })[0], d = ten === 'viTheMua' ? 1 : -1;
    const lo = Math.abs(y.convertFromPixel(0) - y.convertFromPixel(h)) * 0.09, p = o.points[0], ms = khungCua(S.k).ms, w = Math.max(8, Math.round(150 / chart.getBarSpace().bar));
    const tr = (v) => +v.toFixed(dp()), e = tr(p.value);
    const p3 = chart.getDataList()[p.dataIndex + w]?.timestamp ?? p.timestamp + w * ms;
    chart.overrideOverlay({ id: o.id, points: [{ timestamp: p.timestamp, value: e }, { timestamp: p.timestamp, value: tr(e + d * lo * 2) }, { timestamp: p.timestamp, value: tr(e - d * lo) }, { timestamp: p3, value: e }] });
  }
  setTimeout(() => {
    if (ten !== 'thuoc') { ghiHinh(); chonHinh(o.id); }
    if (S.giu && ten !== 'thuoc') batDauVe(ten); else veThanh();
    if (ten === 'chuThich') $('thanhHinh').querySelector('input[type=text]')?.focus();
  }, 0);
}
function chonHinh(i) {
  const o = i && chart.getOverlays({ id: i })[0];
  hinhChon = o && o.name !== 'thuoc' ? i : null;
  const t = $('thanhHinh');
  t.hidden = !hinhChon;
  if (!hinhChon) return;
  const s = o.extendData, doi = (x) => {
    Object.assign(s, x);
    const { chu, ...nho } = s;
    kieuNho[o.name] = nho;
    luu('kieu', kieuNho);
    chart.overrideOverlay({ id: i, extendData: { ...s } });
    ghiHinh();
  };
  const fib = o.name.startsWith('fib'), lenh = o.name.startsWith('viThe'), chu = o.name === 'chuThich';
  t.replaceChildren(el('span', { className: 'mo', textContent: tenHinh[o.name] || 'Hình', style: 'padding:0 8px;white-space:nowrap' }));
  if (!fib && !lenh) t.append(el('input', { type: 'color', value: s.mau, title: 'Màu', oninput: (e) => doi({ mau: e.target.value }) }));
  if (!fib && !lenh && !chu) {
    t.append(chonO([[1, '1px'], [2, '2px'], [3, '3px'], [4, '4px']], s.day, 'Độ dày', (v) => doi({ day: +v })), chonO([['solid', 'Liền'], ['dashed', 'Gạch'], ['dotted', 'Chấm']], s.net, 'Kiểu nét', (v) => doi({ net: v })));
  }
  if (chu) t.append(chonO([10, 12, 14, 18, 24, 32].map((v) => [v, v + 'px']), s.co || 14, 'Cỡ chữ', (v) => doi({ co: +v })));
  if (chu || o.name === 'hop') t.append(el('input', { type: 'text', value: s.chu || '', placeholder: 'Nhập chữ…', oninput: (e) => doi({ chu: e.target.value }), onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.target.blur(); if (chu) chonHinh(null); } } }));
  if (lenh && tua && !tua.chon) t.append(el('button', { className: 'nut chinh', textContent: 'Vào lệnh theo hộp', onclick: () => vaoLenh(o.name === 'viTheMua' ? 1 : -1, o.points.map((p) => p.value)) }));
  t.append(
    el('button', { className: 'nut' + (o.lock ? ' bat' : ''), textContent: o.lock ? 'Mở khoá' : 'Khoá', onclick: () => khoaMot(i) }),
    el('button', { className: 'nut', textContent: 'Chép', onclick: () => chepHinh(i) }),
    el('button', { className: 'nut', textContent: 'Xoá', title: 'Phím Delete', onclick: xoaHinhChon }),
  );
}
const chonO = (ds, v, title, f) => el('select', { className: 'nut', title, onchange: (e) => f(e.target.value) }, ...ds.map(([a, b]) => el('option', { value: a, textContent: b, selected: String(a) === String(v) })));
function chepHinh(i) {
  const h = hinhRa().find((x) => x.id === i), y = chart.getYAxes({ paneId: NEN })[0], d = Math.abs(y.convertFromPixel(0) - y.convertFromPixel(24));
  h.id = id(); h.lock = false;
  for (const p of h.points) p.value -= d;
  hinhVao([h]); ghiHinh(); chonHinh(h.id);
}
function khoaMot(i) { chart.overrideOverlay({ id: i, lock: !chart.getOverlays({ id: i })[0].lock }); ghiHinh(); chonHinh(i); }
function xoaHinhChon() {
  if (!hinhChon) return;
  const i = hinhChon;
  chonHinh(null);
  chart.removeOverlay({ id: i });
  ghiHinh();
}
function datAn(v) { anHinh = v; for (const o of chart.getOverlays({ groupId: 've' })) chart.overrideOverlay({ id: o.id, visible: !v }); if (v) chonHinh(null); veThanh(); }

let nhoNhom = doc('nhom', {});
function veThanh() {
  const t = $('trai');
  t.textContent = '';
  const nut = (svg, title, bat, f) => el('button', { innerHTML: svg, title, 'aria-label': title, className: bat ? 'bat' : '', onclick: f });
  const cu = (...x) => el('div', { className: 'cu' }, ...x);
  t.append(cu(nut(bieuTuong('', '<path d="M14 4v8M14 16v8M4 14h8M16 14h8"/>'), 'Con trỏ (Esc)', !dangVe, () => { huyVe(); xoaThuoc(); })));
  for (const n of NHOM) {
    const ten = nhoNhom[n.ten] || n.ds[0][0], [, nhan, phim] = n.ds.find((d) => d[0] === ten);
    const o = cu(nut(bieuTuong(ten), nhan + (phim ? ' (' + phim + ')' : ''), dangVe && n.ds.some((d) => d[0] === dangVe.ten), () => (dangVe?.ten === ten ? huyVe() : batDauVe(ten))));
    if (n.ds.length > 1) {
      const m = el('button', { className: 'mui', textContent: '›', title: 'Chọn loại ' + n.ten.toLowerCase(), 'aria-label': 'Chọn loại ' + n.ten.toLowerCase() });
      m.onclick = (e) => { e.stopPropagation(); moBang(m, n.ds.map(([a, b, c]) => [bieuTuong(a), b, c, a === ten, () => { nhoNhom[n.ten] = a; luu('nhom', nhoNhom); batDauVe(a); }])); };
      o.append(m);
    }
    t.append(o);
  }
  const doiCham = () => { S.cham = S.cham === 'normal' ? 'weak_magnet' : 'normal'; luuS(); for (const o of chart.getOverlays({ groupId: 've' })) chart.overrideOverlay({ id: o.id, mode: S.cham }); veThanh(); bao(S.cham === 'normal' ? 'Đã tắt nam châm.' : 'Đã bật nam châm: điểm vẽ tự hút vào giá mở, cao, thấp, đóng.'); };
  t.append(el('hr'),
    cu(nut(bieuTuong('', '<path d="M7 5v10a7 7 0 0 0 14 0V5h-4v10a3 3 0 0 1-6 0V5zM7 9h4M17 9h4"/>'), 'Nam châm: hút vào giá nến', S.cham !== 'normal', doiCham)),
    cu(nut(bieuTuong('', '<path d="m6 22 2-6L19 5l4 4-11 11zM17 7l4 4"/>'), 'Vẽ liên tiếp cùng một công cụ', S.giu, () => { S.giu = !S.giu; luuS(); veThanh(); })),
    cu(nut(bieuTuong('', '<path d="M7 13h14v10H7zM10 13V9a4 4 0 0 1 8 0' + (khoaHinh ? 'v4' : '') + '"/>'), khoaHinh ? 'Mở khoá mọi hình' : 'Khoá mọi hình', khoaHinh, () => { khoaHinh = !khoaHinh; for (const o of chart.getOverlays({ groupId: 've' })) chart.overrideOverlay({ id: o.id, lock: khoaHinh }); ghiHinh(); veThanh(); })),
    cuMuc(nut(bieuTuong('', MAT + (anHinh ? '<path d="M5 23 23 5"/>' : '')), anHinh ? 'Hiện mọi hình vẽ' : 'Ẩn mọi hình vẽ', anHinh || tamAn.length, () => datAn(!anHinh)), 'Chọn thứ cần ẩn', mucAn),
    el('hr'),
    cuMuc(nut(bieuTuong('', THUNG), 'Xoá: chọn hình vẽ hoặc chỉ báo', false, (e) => moBang(e.currentTarget, mucXoa())), 'Chọn thứ cần xoá', mucXoa));
}
function cuMuc(nutChinh, nhan, muc) { // nút có mũi tên mở menu
  const m = el('button', { className: 'mui', textContent: '›', title: nhan, 'aria-label': nhan, onclick: () => moBang(m, muc()) });
  return el('div', { className: 'cu' }, nutChinh, m);
}
function mucAn() {
  const cb = tamAn.length > 0, het = anHinh && cb, coCB = cb || chiBao.some((c) => !c.an);
  return [
    ['', anHinh ? 'Hiện hình vẽ' : 'Ẩn hình vẽ', '', anHinh, () => datAn(!anHinh)],
    ['', cb ? 'Hiện chỉ báo' : 'Ẩn chỉ báo', '', cb, coCB && (() => anMoiCB(!cb))],
    ['', het ? 'Hiện tất cả' : 'Ẩn tất cả', '', het, () => { if (cb === het && coCB) anMoiCB(!het); datAn(!het); }],
  ];
}
function mucXoa() {
  const h = idHinh(), c = chiBao;
  return [
    ['', `Xoá ${h.length} hình vẽ`, '', false, h.length && (() => xoaNhom([], h))],
    ['', `Xoá ${c.length} chỉ báo`, '', false, c.length && (() => xoaNhom(c, []))],
    ['', 'Xoá hình vẽ và chỉ báo', '', false, h.length && c.length && (() => xoaNhom(c, h))],
    null,
    ['', 'Chọn từng thứ để xoá…', '', false, (h.length || c.length) && hopXoa],
  ];
}
function hopXoa() {
  const dongChon = (gt, ten, phu) => el('label', { className: 'dong' }, el('input', { type: 'checkbox', value: gt }), el('span', {}, ten, el('small', { textContent: phu })));
  const hs = hinhRa(), o = el('div', { className: 'chonXoa' },
    ...(hs.length ? [el('h3', { textContent: 'Hình vẽ' })] : []), ...hs.map((h) => dongChon('h' + h.id, (tenHinh[h.name] || 'Hình') + (h.extendData?.chu ? ': ' + h.extendData.chu : ''), `${ngay(h.points[0].timestamp)} · giá ${viet(h.points[0].value)}`)),
    ...(chiBao.length ? [el('h3', { textContent: 'Chỉ báo' })] : []), ...chiBao.map((c) => dongChon('c' + c.id, c.ten, c.an ? 'Đang ẩn' : 'Đang hiện')));
  hop('Chọn thứ cần xoá', [o], [
    ['Chọn hết', () => { const x = [...o.querySelectorAll('input')], v = x.some((i) => !i.checked); x.forEach((i) => { i.checked = v; }); return false; }],
    ['Xoá mục đã chọn', () => {
      const v = [...o.querySelectorAll('input:checked')].map((i) => i.value);
      if (!v.length) { bao('Chưa chọn mục nào.'); return false; }
      xoaNhom(chiBao.filter((c) => v.includes('c' + c.id)), hs.map((h) => h.id).filter((i) => v.includes('h' + i)));
    }, true]]);
}
function dongBang() { document.querySelector('.bang')?.remove(); }
function moBang(goc, ds) {
  dongBang();
  const r = goc.getBoundingClientRect(), b = el('div', { className: 'bang', role: 'menu' });
  for (const m of ds) {
    if (!m) { b.append(el('hr')); continue; }
    const [svg, ten, phim, bat, f] = m;
    const n = el('button', { className: bat ? 'bat' : '', disabled: !f, role: 'menuitem', onclick: () => { dongBang(); f(); } });
    if (svg) n.innerHTML = svg;
    n.append(ten);
    if (phim) n.append(el('kbd', { textContent: phim }));
    b.append(n);
  }
  document.body.append(b);
  const w = b.getBoundingClientRect();
  b.style.left = Math.min(r.right + 6, innerWidth - w.width - 8) + 'px';
  b.style.top = Math.max(8, Math.min(r.top, innerHeight - w.height - 8)) + 'px';
  b.querySelector('button:enabled')?.focus({ focusVisible: false });
}

// ---- Tua lại và lệnh giả ----
let taiKhoan = doc('tap', []); // các lệnh tập đã đóng
let viThe = null; // { huong, gia, sl, tp, kl, t }
function moTua() {
  if (tua) { thoatTua(); return; }
  if (tatCa.length < 60) { bao('Mã này quá ít nến để tua lại.'); return; }
  huyVe();
  tua = { chon: true, tocDo: 1 };
  $('nutTua').classList.add('bat');
  $('chart').style.cursor = 'crosshair';
  veTua();
}
function chonMoc(n) {
  const tc = tua?.tocDo || 1;
  dungChay();
  dongViThe('đổi mốc tua', true);
  tua = { n: Math.max(30, Math.min(n, tatCa.length - 1)), tocDo: tc, chay: null };
  tua.den = cuoiKy(tatCa[tua.n - 1][0], khungCua(S.k), S.ma);
  $('chart').style.cursor = '';
  napLai();
  veTua();
}
function napLai() { // nạp lại nến, giữ độ phóng
  const bs = chart.getBarSpace().bar;
  chart.resetData();
  chart.setBarSpace(bs);
  chart.scrollToRealTime();
  chayHet();
}
function buoc(d) {
  if (!tua || tua.chon) return;
  if (d < 0) {
    if (tua.n <= 30) return;
    if (viThe && viThe.t >= tatCa[tua.n - 1][0]) { viThe = null; veViThe(); }
    tua.n--;
    tua.den = cuoiKy(tatCa[tua.n - 1][0], khungCua(S.k), S.ma);
    napLai();
  } else {
    if (tua.n >= tatCa.length) { dungChay(); bao('Đã tới nến cuối cùng.'); return; }
    const b = tatCa[tua.n++];
    tua.den = cuoiKy(b[0], khungCua(S.k), S.ma);
    themNen?.(nenDoi(b));
    xetViThe(b);
    chayHet();
  }
  veTua();
}
function dungChay() { if (tua?.chay) { clearInterval(tua.chay); tua.chay = null; if (!$('thanhTua').hidden) veTua(); } }
function chayTua() {
  if (tua.chay) { dungChay(); return; }
  tua.chay = setInterval(() => buoc(1), 1000 / tua.tocDo);
  veTua();
}
function thoatTua(nap = true) {
  dungChay();
  dongViThe('thoát tua', true);
  const chon = tua?.chon;
  tua = null;
  $('nutTua').classList.remove('bat');
  $('chart').style.cursor = '';
  $('thanhTua').hidden = true;
  if (nap && !chon) napLai();
  if (hinhChon) chonHinh(hinhChon);
  xepLop();
}
function veTua() {
  const t = $('thanhTua');
  t.hidden = !tua;
  if (!tua) return;
  const nut = (chu, title, f, lop = '') => el('button', { className: 'nut ' + lop, textContent: chu, title, onclick: f });
  if (tua.chon) {
    t.replaceChildren(el('span', { textContent: 'Bấm vào một nến trên chart để bắt đầu tua từ đó.' }), nut('Chọn ngẫu nhiên', 'Lấy một mốc bất kỳ', () => chonMoc(Math.floor(tatCa.length * (0.1 + Math.random() * 0.85)))), el('span', { className: 'gian' }), nut('Thoát', '', () => thoatTua()));
    return;
  }
  const giu = Object.fromEntries([...t.querySelectorAll('input')].map((i) => [i.name, i.value]));
  const o = (name, nhan, md) => el('label', {}, nhan, el('input', { name, value: giu[name] ?? md, inputMode: 'decimal', placeholder: '–', onkeydown: (e) => e.stopPropagation() }));
  const nam = document.activeElement?.closest?.('#thanhTua') && document.activeElement.name;
  t.replaceChildren(
    nut('◀', 'Lùi một nến (Shift+←)', () => buoc(-1)), nut(tua.chay ? '❚❚ Dừng' : '▶ Chạy', 'Chạy hoặc dừng (Shift+↓)', chayTua, tua.chay ? 'bat' : ''), nut('▶❘', 'Tới một nến (Shift+→)', () => buoc(1)),
    chonO([[0.5, '0,5 nến/giây'], [1, '1 nến/giây'], [3, '3 nến/giây'], [5, '5 nến/giây'], [10, '10 nến/giây']], tua.tocDo, 'Tốc độ', (v) => { const c = tua.chay; dungChay(); tua.tocDo = +v; if (c) chayTua(); }),
    nut('Đổi mốc', 'Chọn lại điểm bắt đầu', () => { dungChay(); dongViThe('đổi mốc tua', true); tua = { chon: true, tocDo: tua.tocDo }; $('chart').style.cursor = 'crosshair'; napLai(); veTua(); }),
    el('span', { className: 'vach' }),
  );
  if (viThe) {
    const g = tatCa[tua.n - 1][4], l = (g - viThe.gia) * viThe.huong * viThe.kl;
    t.append(el('span', { textContent: `${viThe.huong > 0 ? 'Mua' : 'Bán'} ${viThe.kl} tại ${viet(viThe.gia)}` }), el('b', { className: l >= 0 ? 'tang' : 'giam', textContent: (l >= 0 ? '+' : '−') + viet(Math.abs(l), 2) }), nut('Đóng lệnh', '', () => { dongViThe('tự đóng'); veTua(); }));
  } else {
    t.append(o('kl', 'Khối lượng', '1'), o('sl', 'Cắt lỗ cách', ''), o('tp', 'Chốt lời cách', ''), nut('Mua', 'Mua giả tại giá đóng nến này', () => vaoLenh(1), 'mua'), nut('Bán', 'Bán giả tại giá đóng nến này', () => vaoLenh(-1), 'ban'));
  }
  const n = taiKhoan.length, th = taiKhoan.filter((x) => x.lai > 0).length, tong = taiKhoan.reduce((a, x) => a + x.lai, 0);
  t.append(el('span', { className: 'gian' }), nut(n ? `Đã tập ${n} lệnh, thắng ${Math.round((th / n) * 100)}%, ${tong >= 0 ? '+' : '−'}${viet(Math.abs(tong), 2)}` : 'Chưa có lệnh tập', 'Xem các lệnh tập', hopTap), nut('Thoát tua', '', () => thoatTua()));
  if (nam) t.querySelector(`[name="${nam}"]`)?.focus();
}
function vaoLenh(huong, theoHop) {
  if (viThe) { bao('Đang có một lệnh mở, đóng lệnh đó trước.'); return; }
  const so = (n) => { const s = $('thanhTua').querySelector(`[name=${n}]`)?.value.trim().replace(',', '.'); return s ? +s : null; };
  const g = tatCa[tua.n - 1][4], kl = so('kl') ?? 1;
  let sl = null, tp = null;
  if (theoHop) [, tp, sl] = theoHop;
  else {
    const a = so('sl'), b = so('tp');
    if ([a, b].some((x) => x !== null && !(x > 0))) { bao('Khoảng cắt lỗ và chốt lời phải là số lớn hơn 0.'); return; }
    if (a) sl = g - huong * a;
    if (b) tp = g + huong * b;
  }
  if (!(kl > 0)) { bao('Khối lượng phải là số lớn hơn 0.'); return; }
  if ((sl !== null && (g - sl) * huong <= 0) || (tp !== null && (tp - g) * huong <= 0)) { bao(`Giá hiện tại ${viet(g)} đã vượt cắt lỗ hoặc chốt lời của hộp, chưa vào được lệnh.`); return; }
  viThe = { huong, gia: g, sl, tp, kl, t: tatCa[tua.n - 1][0] };
  veViThe();
  veTua();
}
function xetViThe(b) { // nến chạm cả hai mức thì tính cắt lỗ trước
  if (!viThe) return;
  const { huong: h, sl, tp } = viThe, xau = h > 0 ? b[3] : b[2], tot = h > 0 ? b[2] : b[3];
  if (sl !== null && (xau - sl) * h <= 0) dongViThe('cắt lỗ', false, (b[1] - sl) * h < 0 ? b[1] : sl);
  else if (tp !== null && (tot - tp) * h >= 0) dongViThe('chốt lời', false, (b[1] - tp) * h > 0 ? b[1] : tp);
}
function dongViThe(ly, im, gia) {
  if (!viThe) return;
  const n = tatCa[Math.min(tua?.n ?? tatCa.length, tatCa.length) - 1], g = gia ?? n[4], v = viThe;
  viThe = null;
  const lai = (g - v.gia) * v.huong * v.kl;
  taiKhoan.push({ ma: S.ma, k: S.k, h: v.huong, vao: v.gia, ra: g, kl: v.kl, t1: v.t, t2: n[0], lai, ly });
  luu('tap', taiKhoan);
  veViThe();
  if (!im) bao(`Đã đóng lệnh (${ly}): ${lai >= 0 ? '+' : '−'}${viet(Math.abs(lai), 2)}`);
}
function veViThe() {
  doiHinh = true;
  chart.removeOverlay({ groupId: 'lenh' });
  if (viThe) {
    const t = viThe.t, d = (value, mau, net = 'dashed') => value !== null && chart.createOverlay({ name: 'ngang', groupId: 'lenh', paneId: NEN, lock: true, points: [{ timestamp: t, value }], extendData: { mau, day: 1, net }, needDefaultPointFigure: false });
    d(viThe.gia, viThe.huong > 0 ? '#2962ff' : '#f23645', 'solid'); d(viThe.sl, '#f23645'); d(viThe.tp, '#089981');
  }
  doiHinh = false;
}
function hopTap() {
  const b = bangLenh(['#', 'Loại', 'Mã', 'Vào', 'Giá vào', 'Giá ra', 'Lý do', 'Lời/lỗ'], taiKhoan.map((x, i) => [i + 1, x.h > 0 ? 'Mua' : 'Bán', x.ma + ' ' + khungCua(x.k).ten, ngay(x.t1), viet(x.vao, 2), viet(x.ra, 2), x.ly, x.lai]).reverse());
  hop('Lệnh tập', [taiKhoan.length ? b : el('p', { textContent: 'Bấm Tua lại, chọn một nến rồi bấm Mua hoặc Bán. Lệnh đóng xong sẽ nằm ở đây.' })], taiKhoan.length ? [['Xoá hết lệnh tập', () => { if (!confirm(`Xoá ${taiKhoan.length} lệnh tập? Không lấy lại được.`)) return false; taiKhoan = []; luu('tap', []); if (tua) veTua(); }]] : []);
}

// ---- Kết quả chiến lược ----
let theKQ = 0;
const chienLuoc = () => chiBao.map((c) => ({ c, r: R.get(c.id) })).filter((x) => x.r?.kq?.Result);
let chonKQ = null;
function moKetQua(v) { $('ketQua').hidden = !v; $('nutKetQua').classList.toggle('bat', v); veKetQua(); }
function veKetQua() {
  const o = $('ketQua');
  if (o.hidden) return;
  const ds = chienLuoc(), x = ds.find((d) => d.c.id === chonKQ) || ds.at(-1);
  if (!x) {
    o.replaceChildren(el('div', { className: 'than' }, el('p', { textContent: 'Chưa có chiến lược nào trên chart. Bấm Chỉ báo, chọn một chiến lược mẫu, hoặc chạy code bắt đầu bằng strategy(...).' })));
    return;
  }
  const { kq, lech } = x.r, s = kq.Result;
  const tab = (i, chu) => el('button', { className: 'nut' + (theKQ === i ? ' bat' : ''), textContent: chu, onclick: () => { theKQ = i; veKetQua(); } });
  const dau = el('div', { className: 'the-tab' }, ds.length > 1 ? chonO(ds.map((d) => [d.c.id, d.r.kq.Title]), x.c.id, 'Chiến lược', (v) => { chonKQ = v; veKetQua(); }) : el('b', { textContent: kq.Title, style: 'padding:0 8px;white-space:nowrap' }), tab(0, 'Tổng quan'), tab(1, `Danh sách lệnh (${s.total})`), el('span', { className: 'gian' }), el('button', { className: 'nut vuong', textContent: '×', 'aria-label': 'Đóng', onclick: () => moKetQua(false) }));
  const than = el('div', { className: 'than' });
  if (kq.Error) than.append(el('p', { className: 'giam', textContent: 'Code dừng giữa chừng: ' + kq.Error }));
  if (theKQ === 0) {
    const so = (nhan, v, lop) => el('div', {}, el('span', { textContent: nhan }), el('strong', { className: lop || '', textContent: v }));
    const rong = s.trades.reduce((a, t) => a + t.pnl, 0), dau2 = (v) => (v >= 0 ? '+' : '−') + viet(Math.abs(v), 2);
    const pt = (v) => (v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%');
    than.append(el('div', { className: 'so-lieu' },
      so('Lời/lỗ các lệnh đã đóng', `${dau2(rong)} (${pt((rong / s.capital) * 100)})`, rong >= 0 ? 'tang' : 'giam'),
      so('Số lệnh đã đóng', s.total), so('Tỷ lệ thắng', s.total ? `${((s.wins / s.total) * 100).toFixed(1)}% (${s.wins}/${s.total})` : '–'),
      so('Tổng lời / tổng lỗ', s.total && s.grossL ? viet(Math.abs(s.grossP / s.grossL), 2) : '–'),
      so('Sụt vốn lớn nhất', `${viet(Math.abs(s.dd), 2)} (${Math.abs(s.ddPct || 0).toFixed(2)}%)`),
      so('Lời TB / lỗ TB', s.total ? `${viet(Math.abs(s.avgWin), 2)} / ${viet(Math.abs(s.avgLoss), 2)}` : '–'),
      so('Lệnh đang mở', s.posSide ? `${s.posSide > 0 ? 'Mua' : 'Bán'} ${viet(s.posPrice)} (${dau2(s.net - rong)})` : 'Không')));
    than.append(duongVon(s.equity, s.capital));
    const a = tatCa[lech], b = tatCa[lech + (s.first || 0) + s.equity.length - 1];
    if (a && b) than.append(el('p', { className: 'mo', textContent: `Tính trên ${s.equity.length.toLocaleString('vi-VN')} nến, từ ${ngay(a[0], false)} đến ${ngay(b[0], false)}. Phí và trượt giá chỉ có nếu code khai báo.` }));
  } else {
    than.append(bangLenh(['#', 'Loại', 'Tên', 'Vào lúc', 'Giá vào', 'Ra lúc', 'Giá ra', 'Lời/lỗ'], s.trades.map((t, i) => [i + 1, t.side > 0 ? 'Mua' : 'Bán', t.id + (t.exit ? ' → ' + t.exit : ''), ngay(t.t1), viet(t.p1), ngay(t.t2), viet(t.p2), t.pnl]).reverse(), (i) => {
      const t = s.trades[s.trades.length - 1 - i];
      chart.scrollToDataIndex(Math.min(chart.getDataList().length - 1, Math.round((t.bar1 + t.bar2) / 2) + lech + Math.round(chart.getSize(NEN, 'main').width / chart.getBarSpace().bar / 2)), 200);
    }));
  }
  o.replaceChildren(dau, than);
}
function duongVon(v, von) {
  const n = v.length, W = 1000, H = 110, NS = 'http://www.w3.org/2000/svg';
  const b = Math.max(1, Math.floor(n / 1000)), p = [];
  for (let i = 0; i < n; i += b) if (v[i] != null) p.push([i, v[i]]);
  if (n && v[n - 1] != null) p.push([n - 1, v[n - 1]]);
  const lo = Math.min(von, ...p.map((x) => x[1])), hi = Math.max(von, ...p.map((x) => x[1])), X = (i) => (i / Math.max(1, n - 1)) * W, Y = (x) => H - 6 - ((x - lo) / (hi - lo || 1)) * (H - 12);
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'von'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Đường vốn');
  const net = (tag, a) => { const e = document.createElementNS(NS, tag); for (const [k, x] of Object.entries({ fill: 'none', 'vector-effect': 'non-scaling-stroke', ...a })) e.setAttribute(k, x); s.append(e); };
  net('line', { x1: 0, x2: W, y1: Y(von), y2: Y(von), stroke: '#787b86', 'stroke-dasharray': '4 4' });
  if (p.length > 1) net('polyline', { points: p.map(([i, x]) => X(i).toFixed(1) + ',' + Y(x).toFixed(1)).join(' '), stroke: p.at(-1)[1] >= von ? '#089981' : '#f23645', 'stroke-width': 2 });
  return s;
}
function bangLenh(cot, hangs, bam) {
  const t = el('table', { className: 'bangLenh' });
  t.append(el('thead', {}, el('tr', {}, ...cot.map((c) => el('th', { textContent: c })))));
  const b = el('tbody');
  hangs.slice(0, 1000).forEach((h, i) => {
    const l = h.at(-1);
    b.append(el('tr', { onclick: bam ? () => bam(i) : null }, ...h.slice(0, -1).map((v) => el('td', { textContent: v })), el('td', { className: l >= 0 ? 'tang' : 'giam', textContent: (l >= 0 ? '+' : '−') + viet(Math.abs(l), 2) })));
  });
  t.append(b);
  return t;
}

// ---- Hộp thoại ----
function hop(ten, noiDung, nutDuoi = []) {
  const h = $('hopThoai');
  h.replaceChildren(el('h2', {}, ten, el('button', { className: 'nut vuong', textContent: '×', 'aria-label': 'Đóng', onclick: () => h.close() })), el('div', { className: 'than' }, ...noiDung));
  if (nutDuoi.length) h.append(el('div', { className: 'chanHop' }, ...nutDuoi.map(([c, f, chinh]) => el('button', { className: 'nut' + (chinh ? ' chinh' : ''), textContent: c, onclick: () => { if (f() !== false) h.close(); } }))));
  if (!h.open) h.showModal();
}
$('hopThoai').addEventListener('click', (e) => { if (e.target === $('hopThoai')) $('hopThoai').close(); });
$('hopThoai').addEventListener('pointerdown', (e) => { // nắm tiêu đề để dời hộp, xem được chart phía sau
  const h = $('hopThoai');
  if (!e.target.closest('h2') || e.target.closest('button')) return;
  const r = h.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  const dich = (x) => { h.style.margin = '0'; h.style.left = Math.max(60 - r.width, Math.min(innerWidth - 60, x.clientX - dx)) + 'px'; h.style.top = Math.max(0, Math.min(innerHeight - 40, x.clientY - dy)) + 'px'; };
  const thoi = () => { removeEventListener('pointermove', dich); removeEventListener('pointerup', thoi); removeEventListener('pointercancel', thoi); };
  addEventListener('pointermove', dich); addEventListener('pointerup', thoi); addEventListener('pointercancel', thoi);
});
$('hopThoai').addEventListener('close', () => { $('hopThoai').style.cssText = ''; });
$('hopThoai').addEventListener('keydown', (e) => e.stopPropagation());
const dong = (ten, phu, f, them) => el('div', { className: 'dong', tabIndex: 0, role: 'button', onclick: f, onkeydown: (e) => { if (e.key === 'Enter') f(); } }, el('span', {}, ten, el('small', { textContent: phu })), el('span', { className: 'gian' }), them);

function hopMa() {
  const ds = Object.entries(MA).map(([ma, m]) => {
    const g = m.rieng ? [m.nen[0][0], m.nen.at(-1)[0]] : [Math.min(...Object.values(m.goc).map((x) => x.t0)), Math.max(...Object.values(m.goc).map((x) => x.t1))];
    const xoa = m.rieng && el('button', { className: 'nut', textContent: 'Xoá', onclick: async (e) => {
      e.stopPropagation();
      if (!confirm(`Xoá nến của ${ma} khỏi trình duyệt?`)) return;
      await xoaRieng(ma);
      if (S.ma === ma) doiMa('XAUUSD');
      hopMa();
    } });
    return dong(ma, `${m.ten} · ${ngay(g[0], false)} đến ${ngay(g[1], false)}`, () => { $('hopThoai').close(); doiMa(ma); }, xoa || null);
  });
  hop('Chọn mã', [...ds, el('p', { className: 'mo', textContent: 'XAUUSD là giá vàng giao ngay, khung 1 và 3 phút có hơn 1 tháng, khung 5 phút trở lên có 1 năm, đến 02/12/2026. Các mã còn lại có khoảng 5 tháng ở khung 1 và 3 phút, 1 năm ở khung 5 đến 30 phút. File CSV xuất từ TradingView, MT4, MT5 đều đọc được và chỉ nằm trong trình duyệt của bạn.' })], [['Đưa file nến CSV vào', () => { $('fCSV').click(); }, true]]);
}
function hopChiBao() {
  const o = el('input', { className: 'o', placeholder: 'Tìm chỉ báo…', style: 'width:100%;margin-bottom:8px' }), ds = el('div');
  const ve = () => {
    const q = o.value.trim().toLowerCase(), hop1 = (...s) => s.join(' ').toLowerCase().includes(q);
    const them = (ten, code, ma) => () => { $('hopThoai').close(); themCB(ten, code, ma); };
    ds.replaceChildren(
      ...cacCode.filter((c) => hop1(c.ten)).map((c) => dong(c.ten, 'Code của bạn', them(c.ten, c.code, c.id))),
      ...MAU.filter((m) => hop1(m[0], m[1])).map(([t, m, code, cl]) => dong(t, (cl ? 'Chiến lược mẫu. ' : '') + m, them(t, code))));
    if (!ds.children.length) ds.append(el('p', { className: 'mo', textContent: 'Không có chỉ báo nào khớp. Bạn có thể tự viết ở ô Code Pine.' }));
  };
  o.oninput = ve;
  ve();
  hop('Chỉ báo và chiến lược', [o, ds]);
  o.focus();
}
const goiMau = (h) => { const n = parseInt(h.slice(1).padEnd(8, 'f'), 16); return n >>> 0; };
let tabChinh = 'so';
async function hopChinh(cb) {
  if (!R.get(cb.id)?.kq) await chay(cb);
  const kq = R.get(cb.id)?.kq;
  if (!kq) return;
  const muc = kq.Error ? [] : mucKieu(kq), coSo = !!kq.Inputs?.length;
  if (!coSo && !muc.length) { bao('Chỉ báo này không có gì để chỉnh.'); return; }
  const kieuCu = structuredClone(cb.kieu || {});
  const moi = { ...cb.nhap }, o = el('div', { className: 'nhomO' });
  let nhom = '';
  (kq.Inputs || []).forEach((x, i) => {
    if (x.group && x.group !== nhom) o.append(el('h3', { textContent: (nhom = x.group) }));
    const v = x.val, dat = (n) => { moi[i] = n; };
    let nhap;
    if (x.fixed) nhap = el('input', { className: 'o', value: x.fixed, disabled: true });
    else if (x.kind === 'bool') nhap = el('input', { type: 'checkbox', checked: !!v, onchange: (e) => dat(e.target.checked ? 1 : 0) });
    else if (x.kind === 'color') nhap = el('input', { className: 'o', type: 'color', value: (x.color || '#000000').slice(0, 7), oninput: (e) => dat(goiMau(e.target.value + (x.color || '').slice(7, 9))) });
    else if (x.options?.length) nhap = el('select', { className: 'o', onchange: (e) => dat(+e.target.value) }, ...x.options.map((s, j) => el('option', { value: j, textContent: s, selected: j === v })));
    else if (x.numOptions?.length) nhap = el('select', { className: 'o', onchange: (e) => dat(+e.target.value) }, ...x.numOptions.map((s) => el('option', { value: s, textContent: s, selected: s === v })));
    else nhap = el('input', { className: 'o', type: 'number', value: v, step: x.step ?? (x.kind === 'int' ? 1 : 'any'), oninput: (e) => { const n = e.target.valueAsNumber; if (Number.isFinite(n)) dat(Math.min(x.max ?? Infinity, Math.max(x.min ?? -Infinity, x.kind === 'int' ? Math.round(n) : n))); } });
    nhap.id = 'n' + i;
    o.append(el('label', { htmlFor: 'n' + i, textContent: x.title || 'Thông số ' + (i + 1), title: x.tooltip || '' }), nhap);
  });
  const k = el('div', { className: 'dsKieu' });
  const tatHet = el('button', { className: 'nut', onclick: () => { const v = muc.some((m) => !cb.kieu?.[m.khoa]?.an); for (const m of muc) cb.kieu = { ...cb.kieu, [m.khoa]: { ...cb.kieu?.[m.khoa], an: v } }; apLai(cb); veKieu(); } });
  const veKieu = () => {
    tatHet.textContent = muc.some((m) => !cb.kieu?.[m.khoa]?.an) ? 'Tắt hết' : 'Bật hết';
    k.replaceChildren(...muc.map((m, i) => {
      const x = cb.kieu?.[m.khoa] || {}, tat = el('input', { type: 'checkbox', id: 'k' + i, checked: !x.an, onchange: (e) => { doiKieu(cb, m.khoa, { an: !e.target.checked }); veKieu(); k.querySelector('#k' + i).focus(); } });
      const d = el('div', { className: x.an ? 'tat' : '' }, tat, el('label', { htmlFor: 'k' + i, textContent: m.nhan }));
      if (m.mau) d.append(el('input', { type: 'color', value: x.mau || m.mau, title: 'Màu ' + m.nhan, 'aria-label': 'Màu ' + m.nhan, oninput: (e) => doiKieu(cb, m.khoa, { mau: e.target.value }) }));
      if (m.day) d.append(chonO([1, 2, 3, 4, ...(m.day > 4 ? [m.day] : [])].map((v) => [v, v + 'px']), x.day || m.day, 'Độ dày ' + m.nhan, (v) => doiKieu(cb, m.khoa, { day: +v })));
      return d;
    }), ...(muc.length > 1 ? [tatHet] : []));
  };
  veKieu();
  const tab = el('div', { className: 'tabHop', role: 'tablist' });
  const doiTab = (t) => {
    tabChinh = t;
    o.hidden = t !== 'so'; k.hidden = t !== 'kieu';
    tab.replaceChildren(...[['so', 'Thông số', coSo], ['kieu', 'Kiểu', muc.length]].filter((x) => x[2]).map(([a, b]) => el('button', { role: 'tab', className: a === t ? 'bat' : '', 'aria-selected': String(a === t), textContent: b, onclick: () => doiTab(a) })));
  };
  doiTab(!coSo ? 'kieu' : !muc.length ? 'so' : tabChinh);
  hop(kq.Title || cb.ten, [tab, o, k], [
    ['Về mặc định', () => { cb.nhap = {}; cb.kieu = {}; luuCB(); chay(cb); }],
    ['Huỷ', () => { if (JSON.stringify(cb.kieu || {}) !== JSON.stringify(kieuCu)) { cb.kieu = kieuCu; apLai(cb); } }],
    ['OK', () => { if (JSON.stringify(moi) !== JSON.stringify(cb.nhap)) { cb.nhap = moi; luuCB(); chay(cb); } }, true]]);
}
function hopCaiDat() {
  const o = el('div', { className: 'nhomO' }), them = (nhan, nhap) => o.append(el('label', { textContent: nhan }), nhap);
  const chonS = (ds, v, f) => { const s = chonO(ds, v, '', f); s.className = 'o'; return s; };
  them('Nền', chonS([['0', 'Đen'], ['1', 'Trắng']], S.sang ? '1' : '0', (v) => { S.sang = v === '1'; luuS(); giaoDien(); }));
  them('Hiện khối lượng', el('input', { type: 'checkbox', checked: S.kl, onchange: (e) => { S.kl = e.target.checked; luuS(); khoiLuong(); } }));
  them('Hiện đường kẻ nền', el('input', { type: 'checkbox', checked: S.keNen, onchange: (e) => { S.keNen = e.target.checked; luuS(); chart.setStyles(mauNen()); } }));
  them('Số nến mới nhất dùng khi chạy code', chonS([[2000, '2.000'], [5000, '5.000'], [10000, '10.000'], [20000, '20.000'], [50000, '50.000 (chậm)'], [1e6, 'Tất cả (chậm nhất)']], S.soNen, (v) => { S.soNen = +v; luuS(); chayHet(); }));
  hop('Cài đặt', [o,
    el('h3', { textContent: 'Sao lưu' }), el('p', { className: 'mo', textContent: 'Hình vẽ, code và lệnh tập chỉ nằm trong trình duyệt này. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng tải một bản về máy.' }),
    el('div', { className: 'hang' }, el('button', { className: 'nut chinh', textContent: 'Tải bản sao lưu', onclick: saoLuu }), el('button', { className: 'nut', textContent: 'Khôi phục từ file', onclick: khoiPhuc })),
    el('h3', { textContent: 'Phím tắt' }), el('p', { className: 'mo', textContent: 'Alt+T xu hướng, Alt+H ngang, Alt+V dọc, Alt+R hộp, Alt+F Fibonacci, Alt+L lệnh mua, Alt+S lệnh bán, Alt+C chữ, Alt+M thước, Delete xoá hình, Ctrl+Z hoàn tác, / mở chỉ báo, Shift+← → lùi và tới một nến khi tua.' }),
    el('p', { className: 'mo' }, 'Dùng ', ...[['OpenBar', 'https://github.com/margbug01/OpenBar'], ['KLineChart', 'https://github.com/klinecharts/KLineChart']].flatMap(([t, h], i) => [i ? ' và ' : '', el('a', { href: h, target: '_blank', rel: 'noopener', textContent: t, style: 'color:var(--xanh)' })]), '. Nến XAUUSD dựng từ giá của Dukascopy và Exness, các mã khác từ kho công khai của Binance. Web này không liên quan tới TradingView.')]);
}
function taiVe(ten, noi, kieu = 'text/plain') {
  const u = URL.createObjectURL(new Blob([noi], { type: kieu }));
  el('a', { href: u, download: ten }).click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
function saoLuu() {
  luuHinh.ngay?.();
  const x = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('ve-')) x[k] = localStorage.getItem(k); }
  taiVe(`ve-chart-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ veChart: 1, x }), 'application/json');
}
function khoiPhuc() {
  const f = el('input', { type: 'file', accept: '.json' });
  f.onchange = async () => {
    let d;
    try { d = JSON.parse(await f.files[0].text()); } catch { /* báo bên dưới */ }
    if (d?.veChart !== 1 || typeof d.x !== 'object') { bao('File này không phải bản sao lưu của web.'); return; }
    if (!confirm('Khôi phục sẽ thay toàn bộ hình vẽ, code và lệnh tập đang có. Tiếp tục?')) return;
    luuHinh.ngay = null;
    for (const k of Object.keys(localStorage)) if (k.startsWith('ve-')) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(d.x)) if (k.startsWith('ve-') && typeof v === 'string') localStorage.setItem(k, v);
    cacCode = doc('code', []); // lúc đóng trang còn ghi code thêm một lần
    location.reload();
  };
  f.click();
}

// ---- Ô viết code ----
const soan = taoSoan({ doi: (v) => { const c = codeNay(); if (c) { c.code = v; luuCode(); $('cTrang').textContent = ''; } }, chay: () => chayCode() });
let codeDoi = false; // có sửa code mà chưa lưu
const luuCodeNgay = () => { if (codeDoi) { luu('code', cacCode); codeDoi = false; } };
const luuCodeSau = dem(luuCodeNgay, 250);
const luuCode = () => { codeDoi = true; luuCodeSau(); };
const codeNay = () => cacCode.find((c) => c.id === S.code);
function moCode(v = true) {
  S.moCode = v;
  luuS();
  $('phai').hidden = !v;
  $('nutCode').classList.toggle('bat', v);
  if (v) { if (!codeNay()) { if (cacCode.length) S.code = cacCode[0].id; else themCode('Code của tôi', CODE_MOI); } veCode(); }
}
function themCode(ten, code) {
  const c = { id: id(), ten, code };
  cacCode.push(c);
  S.code = c.id;
  luuS();
  luuCode();
  return c;
}
function veCode() {
  const c = codeNay();
  $('dsCode').replaceChildren(...cacCode.map((x) => el('option', { value: x.id, textContent: x.ten, selected: x === c })), el('option', { value: '', textContent: 'Đổi tên…' }));
  soan.dat(c.code);
  $('nhatKy').textContent = '';
  $('cTrang').textContent = '';
}
function moCB(cb) { // mở code của một chỉ báo trên chart; mẫu có sẵn thì tạo bản chép để sửa
  let c = cacCode.find((x) => x.id === cb.maCode);
  if (!c) { c = themCode(cb.ten, cb.code); cb.maCode = c.id; luuCB(); }
  S.code = c.id;
  moCode(true);
  const kq = R.get(cb.id)?.kq;
  if (kq) baoCode(cb, kq);
}
async function chayCode() {
  const c = codeNay();
  if (!c) return;
  if (!c.code.trim()) { bao('Ô code đang trống.'); return; }
  luu('code', cacCode);
  $('cTrang').textContent = 'Đang chạy…';
  const co = chiBao.filter((x) => x.maCode === c.id);
  if (!co.length) { await themCB(c.ten, c.code, c.id); return; }
  if (/^\s*strategy\s*\(/m.test(c.code)) moKetQua(true);
  for (const cb of co) {
    if (cb.code !== c.code && soInput(cb.code) !== soInput(c.code)) cb.nhap = {};
    cb.code = c.code;
    luuCB();
    await chay(cb);
  }
}
// Đổi các dòng input thì thông số cũ không còn khớp chỗ, quay về mặc định.
const soInput = (s) => (s.match(/input[^\n]*/g) || []).join('\n');
function baoCode(cb, kq) {
  if ($('phai').hidden || cb.maCode !== S.code) return;
  const o = $('nhatKy');
  o.textContent = '';
  if (kq.Error) {
    $('cTrang').textContent = kq.Kind === 'compile' ? 'Code chưa chạy được' : 'Code dừng giữa chừng';
    o.append(el('p', {}, kq.Line ? el('button', { textContent: `Dòng ${kq.Line}: ${kq.Error}`, onclick: () => soan.toi(kq.Line) }) : el('span', { className: 'giam', textContent: (kq.Bar ? `Ở nến thứ ${kq.Bar}: ` : '') + kq.Error })));
    if (kq.Line) soan.baoSai(kq.Line);
  } else {
    soan.baoSai(0);
    $('cTrang').textContent = `Chạy xong lúc ${new Date().toLocaleTimeString('vi-VN')}`;
  }
  for (const w of kq.Warnings || []) o.append(el('p', { className: 'mo', textContent: 'Lưu ý, dòng ' + w }));
  for (const l of (kq.Logs || []).slice(-50).reverse()) o.append(el('p', { className: l.Level === 'error' ? 'giam' : 'mo', textContent: `Nến ${l.Bar}: ${l.Msg}` }));
}
$('nutCode').onclick = () => moCode($('phai').hidden);
$('cDong').onclick = () => moCode(false);
$('cChay').onclick = chayCode;
$('cMoi').onclick = () => { const ten = prompt('Tên code mới', 'Code ' + (cacCode.length + 1)); if (ten?.trim()) { themCode(ten.trim(), CODE_MOI); veCode(); } };
$('cMo').onclick = () => $('fPine').click();
$('cTai').onclick = () => { const c = codeNay(); if (c) taiVe(c.ten.replace(/[\\/:*?"<>|]/g, '-') + '.pine', c.code); };
$('cXoa').onclick = () => {
  const c = codeNay();
  if (!c || !confirm(`Xoá code "${c.ten}"? Không lấy lại được.`)) return;
  cacCode = cacCode.filter((x) => x !== c);
  for (const cb of chiBao) if (cb.maCode === c.id) delete cb.maCode;
  luuCB();
  if (!cacCode.length) themCode('Code của tôi', CODE_MOI);
  S.code = cacCode[0].id;
  luuS(); luuCode(); veCode();
};
$('dsCode').onchange = (e) => {
  if (e.target.value) { S.code = e.target.value; luuS(); } else {
    const c = codeNay(), ten = prompt('Tên mới', c.ten);
    if (ten?.trim()) { c.ten = ten.trim(); luuCode(); }
  }
  veCode();
};
// Web đang mở ở tab khác vừa đổi danh sách code: lấy theo, để tab này không ghi đè mất code mới.
addEventListener('storage', (e) => {
  if (e.key !== 've-code' || !e.newValue) return;
  const moi = JSON.parse(e.newValue);
  if (!moi.length && cacCode.length) { luu('code', cacCode); return; } // tab bản cũ ghi danh sách trống khi đóng
  cacCode = moi;
  if (!$('phai').hidden && codeNay()) veCode();
});
$('fPine').onchange = async (e) => {
  const fs = [...e.target.files];
  e.target.value = '';
  for (const f of fs) themCode(f.name.replace(/\.(pine|txt)$/i, ''), (await f.text()).replace(/\r\n/g, '\n').replace(/^\uFEFF/, ''));
  if (fs.length) { veCode(); bao(`Đã thêm ${fs.length} code.`); }
};
$('fCSV').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const x = docCSV(await f.text());
    let ma = f.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 24) || 'CSV';
    if (MA[ma] && !MA[ma].rieng) ma += '-file';
    await themRieng(ma, x);
    if (!KHUNG.some((k) => k.ma === S.k && coKhung(ma, k))) S.k = KHUNG.find((k) => k.ms === x.ms).ma;
    doiMa(ma);
    bao(`Đã đưa vào ${x.nen.length.toLocaleString('vi-VN')} nến${x.hong ? `, bỏ ${x.hong} dòng không đọc được` : ''}.`);
  } catch (err) { bao('Chưa đọc được file: ' + (err.message || err)); }
};
{ // kéo mép để đổi cỡ ô code
  const g = $('keoPhai');
  document.documentElement.style.setProperty('--rongCode', (S.rongCode || 460) + 'px');
  g.onpointerdown = (e) => { g.setPointerCapture(e.pointerId); g.onpointermove = (m) => { S.rongCode = Math.max(320, Math.min(innerWidth * 0.6, innerWidth - m.clientX)); document.documentElement.style.setProperty('--rongCode', S.rongCode + 'px'); }; };
  g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; luuS(); };
}

// ---- Thanh trên, thanh dưới ----
function doiMa(ma) {
  if (tua) thoatTua(false);
  luuHinh.ngay?.();
  S.ma = ma;
  if (!coKhung(ma, khungCua(S.k))) S.k = coKhung(ma, khungCua('60')) ? '60' : KHUNG.find((k) => coKhung(ma, k)).ma;
  luuS();
  veTren();
  return moNen();
}
function doiKhung(k) {
  if (k === S.k) return;
  const vr = chart.getVisibleRange(), d = chart.getDataList(), cuoi = vr.realTo >= d.length - 2;
  S.k = k;
  luuS();
  veTren();
  moNen({ giuMoc: cuoi ? null : d[Math.max(0, vr.realTo - 1)]?.timestamp });
}
function veTren() {
  $('nutMa').textContent = S.ma;
  $('khung').replaceChildren(...KHUNG.map((k) => el('button', { className: 'nut' + (k.ma === S.k ? ' bat' : ''), textContent: k.ten, disabled: !coKhung(S.ma, k), title: coKhung(S.ma, k) ? '' : 'Mã này không có nến khung ' + k.ten, onclick: () => doiKhung(k.ma) })));
  $('kieuNen').value = S.kieu;
}
function giaoDien() {
  document.documentElement.classList.toggle('sang', S.sang);
  chart?.setStyles(mauNen());
  if (chart) xepLop();
}
function khoiLuong() {
  const co = chart.getIndicators({ name: 'KL' }).length;
  if (S.kl && !co) chart.createIndicator({ name: 'KL', paneId: NEN, zLevel: -1 }, true);
  if (!S.kl && co) chart.removeIndicator({ name: 'KL' });
}
$('nutMa').onclick = hopMa;
$('nutChiBao').onclick = hopChiBao;
$('nutCaiDat').onclick = hopCaiDat;
$('nutTua').onclick = moTua;
$('nutLui').onclick = () => veLai(-1);
$('nutToi').onclick = () => veLai(1);
$('kieuNen').onchange = (e) => { S.kieu = e.target.value; luuS(); chart.setStyles(mauNen()); };
$('nutCuoi').onclick = () => chart.scrollToRealTime(200);
$('nutKetQua').onclick = () => moKetQua($('ketQua').hidden);
$('nutLog').onclick = () => { S.log = !S.log; luuS(); datLog(); };
const datLog = () => { chart.overrideYAxis({ paneId: NEN, name: S.log ? 'logarithm' : 'normal' }); $('nutLog').classList.toggle('bat', S.log); xepLop(); };
$('nutAnh').onclick = () => {
  const u = chart.getConvertPictureUrl(true, 'png', S.sang ? '#ffffff' : '#000000');
  el('a', { href: u, download: `${S.ma}-${khungCua(S.k).ten}.png` }).click();
};
$('nutDenNgay').onclick = () => {
  const d = tatCa, f = (t) => new Date(t).toISOString().slice(0, 16);
  const o = el('input', { className: 'o', type: 'datetime-local', min: f(d[0][0]), max: f(d[soHien() - 1][0]), value: f(d[soHien() - 1][0]) });
  hop('Đến ngày', [el('p', { className: 'mo', textContent: `Có nến từ ${ngay(d[0][0])} đến ${ngay(d[soHien() - 1][0])}. Giờ nhập là giờ UTC.` }), o], [['Đi tới', () => {
    const t = Date.parse(o.value + 'Z');
    if (!Number.isFinite(t)) { bao('Chọn ngày trước đã.'); return false; }
    const l = chart.getDataList();
    let i = l.findIndex((b) => b.timestamp >= t);
    if (i < 0) i = l.length - 1;
    chart.scrollToDataIndex(Math.min(l.length - 1, i + Math.round(chart.getSize(NEN, 'main').width / chart.getBarSpace().bar / 2)));
  }, true]]);
};
// Khoảng thời gian nhanh như thanh dưới của TradingView: tự đổi khung rồi thu cho vừa màn hình.
const NGAY = 864e5;
$('khoangNhanh').append(...[['1D', 1, '1'], ['5D', 7, '5'], ['1M', 30, '30'], ['3M', 91, '60'], ['6M', 182, '120'], ['1Y', 365, 'D']].map(([t, n, k]) => el('button', { className: 'nut', textContent: t, title: `Xem ${t} gần nhất, khung ${khungCua(k).ten}`, onclick: async () => {
  if (!coKhung(S.ma, khungCua(k))) { bao(`Mã này không có nến khung ${khungCua(k).ten}.`); return; }
  if (S.k !== k) { S.k = k; luuS(); veTren(); await moNen(); }
  const d = chart.getDataList(), tu = d.at(-1).timestamp - n * NGAY, i = Math.max(0, d.findIndex((b) => b.timestamp >= tu));
  chart.setBarSpace(Math.max(0.5, (chart.getSize(NEN, 'main').width - 90) / (d.length - i)));
  chart.scrollToRealTime();
} })));
const MUI = [['Asia/Ho_Chi_Minh', 'Việt Nam (UTC+7)'], ['Asia/Tokyo', 'Nhật Bản (UTC+9)'], ['Etc/UTC', 'UTC'], ['Europe/London', 'London'], ['America/New_York', 'New York']];
$('mui').append(...MUI.map(([v, t]) => el('option', { value: v, textContent: t, selected: v === S.mui })));
$('mui').onchange = (e) => { S.mui = e.target.value; luuS(); chart.setTimezone(S.mui); };

// ---- Chuột và bàn phím ----
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.bang') && !e.target.closest('.mui')) dongBang(); });
const nenTai = (e) => { const r = $('chart').getBoundingClientRect(), p = chart.convertFromPixel([{ x: e.clientX - r.left, y: 10 }], { paneId: NEN }); return (Array.isArray(p) ? p[0] : p)?.dataIndex; };
$('chart').addEventListener('pointermove', (e) => { chiSoTro = nenTai(e); veGia(); });
$('chart').addEventListener('pointerleave', () => { chiSoTro = null; veGia(); });
let diemNhan = null;
$('chart').addEventListener('pointerdown', (e) => {
  diemNhan = [e.clientX, e.clientY];
  if (!dangVe && chart.getOverlays({ groupId: 'thuoc' }).length) xoaThuoc();
}, true);
$('chart').addEventListener('pointerup', (e) => {
  if (!tua?.chon || !diemNhan || Math.hypot(e.clientX - diemNhan[0], e.clientY - diemNhan[1]) > 5) return;
  const i = nenTai(e);
  if (i != null) setTimeout(() => chonMoc(i + 1), 0);
}, true);
$('chart').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const x = e.clientX, y = e.clientY;
  setTimeout(() => {
    const i = phaiHinh;
    phaiHinh = null;
    if (dangVe) { huyVe(); return; }
    if (!daSan || tua?.chon) return;
    const goc = { getBoundingClientRect: () => ({ right: x - 4, top: y }) };
    const o = i && chart.getOverlays({ id: i })[0];
    if (o) { moBang(goc, [['', 'Chép', '', false, () => chepHinh(i)], ['', o.lock ? 'Mở khoá' : 'Khoá', '', false, () => khoaMot(i)], null, ['', 'Xoá', 'Delete', false, () => xoaNhom([], [i])]]); return; }
    moBang(goc, [
      ['', 'Về nến mới nhất', '', false, () => $('nutCuoi').click()], ['', 'Đến ngày…', 'Alt+G', false, () => $('nutDenNgay').click()], ['', 'Thêm chỉ báo…', '/', false, hopChiBao], null,
      ...mucXoa(), null, ['', 'Cài đặt…', '', false, hopCaiDat]]);
  }, 0);
});
const PHIM = Object.fromEntries(NHOM.flatMap((n) => n.ds.filter((d) => d[2]).map((d) => ['Key' + d[2].slice(-1), d[0]])));
document.addEventListener('keydown', (e) => {
  if (!daSan || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('hopThoai').open) return;
  const lenh = e.ctrlKey || e.metaKey;
  if (lenh && e.code === 'KeyZ') { e.preventDefault(); veLai(e.shiftKey ? 1 : -1); return; }
  if (lenh && e.code === 'KeyY') { e.preventDefault(); veLai(1); return; }
  if (lenh) return;
  if (e.altKey && e.code === 'KeyG') { e.preventDefault(); $('nutDenNgay').click(); return; }
  if (e.altKey && PHIM[e.code]) { e.preventDefault(); batDauVe(PHIM[e.code]); return; }
  if (e.key === '/') { e.preventDefault(); hopChiBao(); return; }
  if (e.key === 'Escape') { dongBang(); if (dangVe) huyVe(); else if (tua?.chon) thoatTua(); else chonHinh(null); xoaThuoc(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { xoaHinhChon(); return; }
  if (tua && !tua.chon && e.shiftKey) {
    if (e.key === 'ArrowRight') { e.preventDefault(); buoc(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); buoc(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); chayTua(); }
  }
});
addEventListener('pagehide', () => { luuHinh.ngay?.(); luuCodeNgay(); });

// ---- Bắt đầu ----
giaoDien();
try {
  await moMucLuc();
  if (!S.xauusd) { S.xauusd = true; if (S.ma === 'XAUUSDT') S.ma = 'XAUUSD'; } // chuyển người dùng cũ sang vàng giao ngay một lần
  if (!MA[S.ma]) S.ma = Object.keys(MA)[0];
  khoiTao();
  khoiLuong();
  if (S.log) datLog();
  if (S.moCode && innerWidth > 760) moCode(true);
  daSan = true;
  await doiMa(S.ma);
} catch (e) {
  console.error(e);
  $('dangTai').hidden = false;
  $('dangTai').textContent = 'Chưa mở được trang: ' + (e.message || e);
}
