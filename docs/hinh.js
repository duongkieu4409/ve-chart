// Các công cụ vẽ, đăng ký với KLineChart. Kiểu của mỗi hình nằm ở extendData:
// { mau, day (độ dày), net ('solid' | 'dashed' | 'dotted'), chu, co (cỡ chữ) }.

const K = window.klinecharts;
const FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const XANH = '#089981', DO = '#f23645';

export const mo = (hex, a) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const net = (s) => ({ style: s.net === 'solid' ? 'solid' : 'dashed', size: s.day, color: s.mau, dashedValue: s.net === 'dotted' ? [s.day, s.day * 2 + 1] : [6, 5] });
const duong = (s, coordinates, them) => ({ type: 'duong', attrs: { coordinates }, styles: { ...net(s), ...them } });
const vung = (coordinates, color) => ({ type: 'polygon', attrs: { coordinates }, styles: { style: 'fill', color } });
const chu = (x, y, text, color, o = {}) => ({
  type: 'text', ignoreEvent: !o.bat, attrs: { x, y, text, align: o.align || 'left', baseline: o.baseline || 'bottom' },
  styles: { style: 'fill', color, size: o.co || 12, family: FONT, weight: o.dam ? 600 : 400, backgroundColor: o.nen || 'transparent', borderSize: 0, borderColor: 'transparent', borderRadius: 3, paddingLeft: o.nen ? 6 : 2, paddingRight: o.nen ? 6 : 2, paddingTop: 3, paddingBottom: 3 },
});
const soLe = (chart) => chart.getSymbol()?.pricePrecision ?? 2;
const gia = (chart, v) => v.toLocaleString('en-US', { minimumFractionDigits: soLe(chart), maximumFractionDigits: soLe(chart) });

// Kéo dài đoạn a→b tới mép khung.
function keoDai(a, b, w, h) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (!dx && !dy) return b;
  const X = dx > 0 ? w : 0, Y = dy > 0 ? h : 0;
  const t = Math.min(dx ? (X - a.x) / dx : Infinity, dy ? (Y - a.y) / dy : Infinity);
  return t < 1 ? b : { x: a.x + dx * t, y: a.y + dy * t };
}
const thoiGian = (ms) => {
  const p = Math.round(Math.abs(ms) / 60000), n = Math.floor(p / 1440), g = Math.floor((p % 1440) / 60);
  return (n ? n + ' ngày ' : '') + (g ? g + ' giờ ' : '') + (p % 60 && !n ? (p % 60) + ' phút' : '') || '0 phút';
};

const MUC = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618];
const MAU_MUC = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86', '#2962ff', '#9c27b0'];
function fib(chart, x1, x2, v0, v1, y) { // mức 0 ở v0, mức 1 ở v1
  const out = [];
  MUC.forEach((m, i) => {
    const v = v0 + (v1 - v0) * m, yy = y(v);
    if (i) out.push(vung([{ x: x1, y: y(v0 + (v1 - v0) * MUC[i - 1]) }, { x: x2, y: y(v0 + (v1 - v0) * MUC[i - 1]) }, { x: x2, y: yy }, { x: x1, y: yy }], mo(MAU_MUC[i], 0.1)));
    out.push({ type: 'line', attrs: { coordinates: [{ x: x1, y: yy }, { x: x2, y: yy }] }, styles: { style: 'solid', size: 1, color: MAU_MUC[i] } });
    out.push(chu(x1 - 2, yy, `${m} (${gia(chart, v)})`, MAU_MUC[i], { align: 'right', baseline: 'middle', co: 11 }));
  });
  return out;
}

function lenh(huong) {
  // Điểm: 0 giá vào, 1 chốt lời, 2 cắt lỗ, 3 mép phải.
  return {
    totalStep: 2,
    createPointFigures: ({ chart, overlay, coordinates: c, yAxis }) => {
      if (c.length < 4) return [];
      const [e, t, s] = overlay.points.map((p) => p.value), x1 = Math.min(c[0].x, c[3].x), x2 = Math.max(c[0].x, c[3].x), w = Math.max(x2 - x1, 2);
      const yE = yAxis.convertToPixel(e), yT = yAxis.convertToPixel(t), yS = yAxis.convertToPixel(s);
      const o = (y, mau) => ({ type: 'rect', attrs: { x: x1, y: Math.min(y, yE), width: w, height: Math.abs(y - yE) }, styles: { style: 'fill', color: mo(mau, 0.2), borderSize: 0 } });
      const pt = (v) => (v - e >= 0 ? '+' : '−') + Math.abs(((v - e) / e) * 100).toFixed(2) + '%';
      const giua = (x1 + x2) / 2, len = yT < yE;
      return [
        o(yT, XANH), o(yS, DO),
        { type: 'line', attrs: { coordinates: [{ x: x1, y: yE }, { x: x2, y: yE }] }, styles: { style: 'solid', size: 1, color: '#787b86' } },
        chu(giua, yT + (len ? -3 : 3), `Chốt lời ${gia(chart, t)} (${gia(chart, Math.abs(t - e))}, ${pt(t)})`, '#fff', { align: 'center', baseline: len ? 'bottom' : 'top', nen: XANH, co: 11 }),
        chu(giua, yS + (len ? 3 : -3), `Cắt lỗ ${gia(chart, s)} (${gia(chart, Math.abs(s - e))}, ${pt(s)})`, '#fff', { align: 'center', baseline: len ? 'top' : 'bottom', nen: DO, co: 11 }),
        chu(giua, yE, `${huong > 0 ? 'Mua' : 'Bán'} ${gia(chart, e)} · Lời/lỗ ${s === e ? '–' : Math.abs((t - e) / (s - e)).toFixed(2)}`, '#fff', { align: 'center', baseline: 'middle', nen: '#434651', co: 11 }),
      ];
    },
    performEventPressedMove: ({ points: p, performPointIndex: i }) => {
      if (p.length < 4) return;
      const dat = (a, b) => { a.timestamp = b.timestamp; a.dataIndex = b.dataIndex; };
      if (i === 1 || i === 2) {
        dat(p[i], p[0]);
        // Chốt lời và cắt lỗ luôn nằm hai phía giá vào.
        if ((p[i].value - p[0].value) * (i === 1 ? huong : -huong) < 0) p[i].value = p[0].value;
      } else { dat(p[1], p[0]); dat(p[2], p[0]); }
      p[3].value = p[0].value;
    },
  };
}

const HINH = {
  duongXuHuong: { totalStep: 3, createPointFigures: ({ overlay: o, coordinates: c }) => (c.length > 1 ? [duong(o.extendData, c)] : []) },
  muiTen: {
    totalStep: 3,
    createPointFigures: ({ overlay: o, coordinates: c }) => {
      if (c.length < 2) return [];
      const [a, b] = c, g = Math.atan2(b.y - a.y, b.x - a.x), L = 8 + o.extendData.day * 2;
      const canh = (d) => ({ x: b.x - L * Math.cos(g + d), y: b.y - L * Math.sin(g + d) });
      return [duong(o.extendData, c), duong({ ...o.extendData, net: 'solid' }, [canh(0.45), b, canh(-0.45)])];
    },
  },
  tia: { totalStep: 3, createPointFigures: ({ overlay: o, coordinates: c, bounding: b }) => (c.length > 1 ? [duong(o.extendData, [c[0], keoDai(c[0], c[1], b.width, b.height)])] : []) },
  duongDai: { totalStep: 3, createPointFigures: ({ overlay: o, coordinates: c, bounding: b }) => (c.length > 1 ? [duong(o.extendData, [keoDai(c[1], c[0], b.width, b.height), keoDai(c[0], c[1], b.width, b.height)])] : []) },
  ngang: {
    totalStep: 2,
    createPointFigures: ({ overlay: o, coordinates: c, bounding: b }) => (c.length ? [duong(o.extendData, [{ x: 0, y: c[0].y }, { x: b.width, y: c[0].y }])] : []),
    createYAxisFigures: ({ chart, overlay: o, coordinates: c, bounding: b }) => (c.length ? [chu(4, c[0].y, gia(chart, o.points[0].value), '#fff', { baseline: 'middle', nen: o.extendData.mau })] : []),
  },
  tiaNgang: { totalStep: 2, createPointFigures: ({ overlay: o, coordinates: c, bounding: b }) => (c.length ? [duong(o.extendData, [c[0], { x: b.width, y: c[0].y }])] : []) },
  doc: { totalStep: 2, createPointFigures: ({ overlay: o, coordinates: c, bounding: b }) => (c.length ? [duong(o.extendData, [{ x: c[0].x, y: 0 }, { x: c[0].x, y: b.height }])] : []) },
  kenh: {
    totalStep: 4,
    createPointFigures: ({ overlay: o, coordinates: c }) => {
      const s = o.extendData;
      if (c.length < 2) return [];
      if (c.length < 3) return [duong(s, c)];
      const k = c[1].x === c[0].x ? 0 : (c[1].y - c[0].y) / (c[1].x - c[0].x), d = c[2].y - (c[0].y + k * (c[2].x - c[0].x));
      const [a, b] = c, a2 = { x: a.x, y: a.y + d }, b2 = { x: b.x, y: b.y + d };
      return [vung([a, b, b2, a2], mo(s.mau, 0.12)), duong(s, [a, b]), duong(s, [a2, b2]), duong({ ...s, net: 'dashed', day: 1 }, [{ x: a.x, y: a.y + d / 2 }, { x: b.x, y: b.y + d / 2 }])];
    },
  },
  hop: {
    totalStep: 3,
    createPointFigures: ({ overlay: o, coordinates: c }) => {
      if (c.length < 2) return [];
      const s = o.extendData, [a, b] = c, q = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
      const out = [vung(q, mo(s.mau, 0.18)), duong(s, [...q, a])];
      if (s.chu) out.push(chu((a.x + b.x) / 2, (a.y + b.y) / 2, s.chu, s.mau, { align: 'center', baseline: 'middle' }));
      return out;
    },
  },
  elip: {
    totalStep: 3,
    createPointFigures: ({ overlay: o, coordinates: c }) => {
      if (c.length < 2) return [];
      const [a, b] = c, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, rx = Math.abs(a.x - b.x) / 2, ry = Math.abs(a.y - b.y) / 2;
      const q = Array.from({ length: 49 }, (_, i) => ({ x: x + rx * Math.cos((i * Math.PI) / 24), y: y + ry * Math.sin((i * Math.PI) / 24) }));
      return [vung(q, mo(o.extendData.mau, 0.18)), duong(o.extendData, q)];
    },
  },
  tamGiac: { totalStep: 4, createPointFigures: ({ overlay: o, coordinates: c }) => (c.length < 2 ? [] : c.length < 3 ? [duong(o.extendData, c)] : [vung(c, mo(o.extendData.mau, 0.18)), duong(o.extendData, [...c, c[0]])]) },
  coVe: {
    totalStep: 2, drawingMode: 'continuous', needDefaultPointFigure: false,
    createPointFigures: ({ overlay: o, coordinates: c }) => (c.length > 1 ? [duong(o.extendData, c)] : []),
  },
  fibLui: {
    totalStep: 3,
    createPointFigures: ({ chart, overlay: o, coordinates: c, yAxis }) => {
      if (c.length < 2) return [];
      const [a, b] = o.points.map((p) => p.value);
      return [...fib(chart, Math.min(c[0].x, c[1].x), Math.max(c[0].x, c[1].x), b, a, (v) => yAxis.convertToPixel(v)), duong({ mau: '#787b86', day: 1, net: 'dashed' }, c)];
    },
  },
  fibMoRong: {
    totalStep: 4,
    createPointFigures: ({ chart, overlay: o, coordinates: c, yAxis }) => {
      if (c.length < 2) return [];
      const noi = duong({ mau: '#787b86', day: 1, net: 'dashed' }, c);
      if (c.length < 3) return [noi];
      const [a, b, d] = o.points.map((p) => p.value);
      return [...fib(chart, Math.min(c[1].x, c[2].x), Math.max(c[1].x, c[2].x), d, d + b - a, (v) => yAxis.convertToPixel(v)), noi];
    },
  },
  viTheMua: lenh(1),
  viTheBan: lenh(-1),
  chuThich: {
    totalStep: 2,
    createPointFigures: ({ overlay: o, coordinates: c }) => (c.length ? [chu(c[0].x, c[0].y, o.extendData.chu || 'Chữ', o.extendData.mau, { baseline: 'middle', co: o.extendData.co || 14, bat: true })] : []),
  },
  thuoc: {
    totalStep: 3,
    createPointFigures: ({ chart, overlay: o, coordinates: c, xAxis }) => {
      if (c.length < 2) return [];
      const [a, b] = c, [p, q] = o.points, d = q.value - p.value, mau = d >= 0 ? '#2962ff' : DO, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      const soNen = Math.round((b.x - a.x) / chart.getBarSpace().bar);
      const m = (coordinates) => ({ type: 'line', attrs: { coordinates }, styles: { style: 'solid', size: 1, color: mau } });
      return [
        vung([a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], mo(mau, 0.2)),
        m([{ x, y: a.y }, { x, y: b.y }]), m([{ x: a.x, y }, { x: b.x, y }]),
        chu(x, b.y + (d >= 0 ? -6 : 6), `${d >= 0 ? '+' : '−'}${gia(chart, Math.abs(d))} (${((d / p.value) * 100).toFixed(2)}%) · ${soNen} nến, ${thoiGian(q.timestamp - p.timestamp)}`, '#fff', { align: 'center', baseline: d >= 0 ? 'bottom' : 'top', nen: mau }),
      ];
    },
  },
};

export function dangKyHinh() {
  // Như 'line' có sẵn nhưng vùng bắt rộng 7px thay vì 2px, để ngón tay chạm trúng.
  const Line = klinecharts.getFigureClass('line');
  klinecharts.registerFigure({
    name: 'duong',
    draw: (ctx, attrs, styles) => new Line({ name: 'line', attrs, styles }).draw(ctx),
    checkEventOn: (c, { coordinates: d }) => d.some((b, i) => {
      if (!i) return false;
      const a = d[i - 1], x = b.x - a.x, y = b.y - a.y, k = Math.max(0, Math.min(1, ((c.x - a.x) * x + (c.y - a.y) * y) / (x * x + y * y || 1)));
      return Math.hypot(a.x + k * x - c.x, a.y + k * y - c.y) <= 7;
    }),
  });
  for (const [name, h] of Object.entries(HINH)) {
    K.registerOverlay({ name, needDefaultPointFigure: true, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false, ...h });
  }
}

const I = {
  duongXuHuong: '<path d="M6 21 21 7"/><circle cx="5" cy="22" r="2"/><circle cx="22" cy="6" r="2"/>',
  tia: '<path d="M7 20 25 4"/><circle cx="6" cy="21" r="2"/><circle cx="15" cy="13" r="2"/>',
  duongDai: '<path d="M3 24 25 4"/><circle cx="9" cy="18.500" r="2"/><circle cx="19" cy="9.500" r="2"/>',
  muiTen: '<path d="M5 22 21 7M13 6h9v9"/>',
  ngang: '<path d="M3 14h8M17 14h8"/><circle cx="14" cy="14" r="2.500"/>',
  tiaNgang: '<path d="M8 14h17"/><circle cx="6" cy="14" r="2.500"/>',
  doc: '<path d="M14 3v8M14 17v8"/><circle cx="14" cy="14" r="2.500"/>',
  kenh: '<path d="M4 17 18 4M10 24 24 11"/><circle cx="4" cy="17" r="1.500"/><circle cx="18" cy="4" r="1.500"/><circle cx="10" cy="24" r="1.500"/>',
  hop: '<path d="M6 7h16v14H6z"/><circle cx="6" cy="7" r="2"/><circle cx="22" cy="7" r="2"/><circle cx="6" cy="21" r="2"/><circle cx="22" cy="21" r="2"/>',
  elip: '<ellipse cx="14" cy="14" rx="10" ry="7"/>',
  tamGiac: '<path d="M14 5 24 22H4z"/>',
  coVe: '<path d="M4 23c4 1 7-1 7-4 0-2-3-3-5-1s-1 4-2 5zM10 16 21 5c1-1 3 1 2 2L12 18"/>',
  fibLui: '<path d="M4 6h20M4 12h20M4 17h20M4 23h20"/><circle cx="6" cy="23" r="2"/><circle cx="22" cy="6" r="2"/>',
  fibMoRong: '<path d="M12 5h13M12 11h13M12 17h13M3 23 9 9l4 9"/>',
  viTheMua: '<path d="M4 5h20M4 15h20M4 23h20"/><path d="M12 7v5h4"/>',
  viTheBan: '<path d="M4 5h20M4 13h20M4 23h20"/><path d="M16 15.500c-3-1-4 2-2 2.500s1 3.500-2 2.500"/>',
  chuThich: '<path d="M6 9V6h16v3M14 6v17M11 23h6"/>',
  thuoc: '<path d="m4 19 15-15 5 5L9 24zM8 15l2 2M11 12l3 3M14 9l2 2M17 6l3 3"/>',
};
export const bieuTuong = (ten, ruot = I[ten]) => `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.300" aria-hidden="true">${ruot}</svg>`;

export const NHOM = [
  { ten: 'Đường', ds: [['duongXuHuong', 'Đường xu hướng', 'Alt+T'], ['tia', 'Tia'], ['duongDai', 'Đường kéo dài hai đầu'], ['muiTen', 'Mũi tên'], ['ngang', 'Đường ngang', 'Alt+H'], ['tiaNgang', 'Tia ngang', 'Alt+J'], ['doc', 'Đường dọc', 'Alt+V'], ['kenh', 'Kênh song song']] },
  { ten: 'Fibonacci', ds: [['fibLui', 'Fibonacci thoái lui', 'Alt+F'], ['fibMoRong', 'Fibonacci mở rộng']] },
  { ten: 'Lệnh', ds: [['viTheMua', 'Hộp lệnh mua', 'Alt+L'], ['viTheBan', 'Hộp lệnh bán', 'Alt+S']] },
  { ten: 'Hình', ds: [['hop', 'Hình chữ nhật', 'Alt+R'], ['elip', 'Hình elip'], ['tamGiac', 'Tam giác'], ['coVe', 'Cọ vẽ tay']] },
  { ten: 'Chữ', ds: [['chuThich', 'Chữ', 'Alt+C']] },
  { ten: 'Đo', ds: [['thuoc', 'Thước đo', 'Alt+M']] },
];
export const tenHinh = Object.fromEntries(NHOM.flatMap((n) => n.ds.map(([m, t]) => [m, t])));
export const kieuDau = (ten) => ({ mau: ten === 'hop' ? '#9c27b0' : ten === 'chuThich' ? '#f7a600' : '#2962ff', day: ten === 'coVe' ? 2 : ten === 'hop' || ten === 'elip' || ten === 'tamGiac' ? 1 : 2, net: 'solid' });
