// Tắt, bật, đổi màu từng thành phần của một chỉ báo (giống tab Kiểu của TradingView).
// kieu = { khoá: { an, mau, day } }, lưu cùng chỉ báo. Kết quả gốc của engine được giữ trong _goc để trả lại.
const CA_NHOM = [['Labels', 'Nhãn chữ'], ['Lines', 'Đường kẻ của code'], ['Boxes', 'Hộp của code'], ['Polylines', 'Đường gấp khúc'], ['LineFills', 'Tô giữa đường kẻ'], ['Tables', 'Bảng']];
const TUNG_CAI = [['Plots', 'Đường'], ['Hlines', 'Mức ngang'], ['Shapes', 'Dấu'], ['Fills', 'Vùng tô'], ['Bgs', 'Màu nền']];

function duyet(kq, f) { // mỗi thành phần có khoá riêng, trùng tên thì thêm số
  for (const [ds, tenChung] of TUNG_CAI) {
    const dem = {};
    (kq[ds] || []).forEach((x, i) => {
      let ten = x.title;
      if (!ten && ds === 'Fills') { const n = kq[x.levels ? 'Hlines' : 'Plots']; ten = [n?.[x.a]?.title, n?.[x.b]?.title].every(Boolean) ? `Vùng tô ${n[x.a].title} và ${n[x.b].title}` : ''; }
      ten ||= tenChung + ' ' + (i + 1);
      const so = (dem[ten] = (dem[ten] || 0) + 1);
      f(ds, x, `${ds}:${ten}${so > 1 ? '#' + so : ''}`, ten + (so > 1 ? ' ' + so : ''));
    });
  }
}
const motMau = (x) => { // null nếu code tự đổi màu theo từng nến
  if (!('color' in x) && !x.cols) return null;
  const s = new Set((x.cols || [x.color]).filter((c) => c && c.slice(7) !== '00').map((c) => c.slice(0, 7)));
  return s.size === 1 ? [...s][0] : null;
};

export function apKieu(kq, kieu = {}) {
  duyet(kq, (ds, x, khoa) => {
    x._goc ||= { hidden: x.hidden, color: x.color, cols: x.cols, width: x.width };
    x._khoa = khoa;
    const g = x._goc, k = kieu[khoa] || {}, doi = (c) => (c ? k.mau + (c.slice(7) || 'ff') : c);
    x.hidden = g.hidden || !!k.an;
    x.color = k.mau && g.color ? doi(g.color) : g.color;
    x.cols = k.mau && g.cols ? g.cols.map(doi) : g.cols;
    if (g.width != null) x.width = k.day || g.width;
  });
  kq._nhom ||= Object.fromEntries(CA_NHOM.map(([ds]) => [ds, kq[ds]]));
  for (const [ds] of CA_NHOM) kq[ds] = kieu[ds]?.an ? [] : kq._nhom[ds];
  kq.anLenh = !!kieu.Lenh?.an;
}

export function mucKieu(kq) {
  const ra = [];
  duyet(kq, (ds, x, khoa, nhan) => {
    const g = x._goc || x;
    if (!g.hidden) ra.push({ khoa, nhan, mau: motMau(g), day: ds === 'Plots' || ds === 'Hlines' ? g.width : null });
  });
  for (const [ds, nhan] of CA_NHOM) if ((kq._nhom || kq)[ds]?.length) ra.push({ khoa: ds, nhan });
  if (kq.Barcolors?.length) ra.push({ khoa: 'Barcolors', nhan: 'Màu nến do code tô' });
  if (kq.Result) ra.push({ khoa: 'Lenh', nhan: 'Mũi tên vào và ra lệnh' });
  return ra;
}
