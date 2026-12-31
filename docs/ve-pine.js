// Vẽ kết quả của một code Pine lên canvas của KLineChart.
// R là câu trả lời của engine; nến thứ i trong R là nến thứ i + lech trên chart.

const FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const CO = [12, 8, 10, 13, 18, 28]; // cỡ chữ: tự động, tiny, small, normal, large, huge
const coChu = (s) => (s > 5 ? Math.min(s, 60) : CO[s] ?? 12);
const NET = (s, w) => (s === 1 ? [w * 3 + 3, w * 2 + 2] : s === 2 ? [w, w * 2 + 1] : []);

// Mọi thứ của R có nằm đè lên nến khi code có khung riêng không.
export const coDe = (R) => [R.Plots, R.Bgs, R.Shapes, R.Labels, R.Lines, R.Boxes, R.Polylines].some((a) => a?.some((x) => x.over));

// Khoảng giá trị mỗi nến, để khung riêng tự co trục giá.
export function khoang(R) {
  const n = Math.max(0, ...(R.Plots || []).map((p) => p.vals.length));
  const hi = new Array(n).fill(null), lo = new Array(n).fill(null);
  const them = (i, v) => {
    if (v == null || i < 0 || i >= n) return;
    if (hi[i] == null || v > hi[i]) hi[i] = v;
    if (lo[i] == null || v < lo[i]) lo[i] = v;
  };
  for (const p of R.Plots || []) {
    if (p.hidden || p.over) continue;
    for (let i = 0; i < n; i++) {
      them(i, p.vals[i]);
      if (p.h) { them(i, p.h[i]); them(i, p.l[i]); }
      if ((p.style === 3 || p.style === 4) && p.vals[i] != null) them(i, p.base ?? 0);
    }
  }
  for (const h of R.Hlines || []) if (!h.hidden) for (let i = 0; i < n; i++) them(i, h.y);
  return { hi, lo };
}

export function vePine({ ctx, chart, xAxis, yAxis, bounding }, R, lech, nen, { de, kieuSang }) {
  const W = bounding.width, H = bounding.height;
  const chon = de === null ? () => true : (o) => !!o.over === de;
  const vr = chart.getVisibleRange();
  const tu = Math.max(0, vr.from - lech - 1), den = vr.to - lech + 1;
  const bs = chart.getBarSpace(), nua = bs.gapBar / 2;
  const X = (i) => xAxis.convertToPixel(i + lech), Y = (v) => yAxis.convertToPixel(v);
  const chuMacDinh = kieuSang ? '#131722' : '#d1d4dc';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]); // KLineChart để lại nét đứt của đường giá

  // Nền
  for (const b of R.Bgs || []) {
    if (b.hidden || !chon(b)) continue;
    for (let i = tu; i <= den; i++) {
      const c = b.cols?.[i - b.off];
      if (c) { ctx.fillStyle = c; ctx.fillRect(X(i) - bs.halfBar, 0, bs.bar + 0.5, H); }
    }
  }
  // Tô giữa hai đường
  for (const f of R.Fills || []) {
    if (f.hidden) continue;
    if (f.levels) {
      const a = R.Hlines[f.a], b = R.Hlines[f.b], c = f.cols?.find(Boolean);
      if (de !== true && c && a?.y != null && b?.y != null) { ctx.fillStyle = c; ctx.fillRect(0, Math.min(Y(a.y), Y(b.y)), W, Math.abs(Y(a.y) - Y(b.y))); }
      continue;
    }
    const p = R.Plots[f.a], q = R.Plots[f.b];
    if (!p || !q || !chon(p)) continue;
    for (let i = Math.max(tu, 1); i <= den; i++) {
      const a = p.vals[i - 1], b = p.vals[i], c = q.vals[i], d = q.vals[i - 1];
      if (a == null || b == null || c == null || d == null) continue;
      let mau = f.cols?.[i];
      if (f.top) {
        const t = f.top[i], u = f.bot[i];
        if (t == null || u == null) continue;
        mau = ctx.createLinearGradient(0, Y(t), 0, Y(u));
        mau.addColorStop(0, f.topCol?.[i] || '#00000000');
        mau.addColorStop(1, f.botCol?.[i] || '#00000000');
      }
      if (!mau) continue;
      ctx.fillStyle = mau;
      ctx.beginPath();
      ctx.moveTo(X(i - 1 + p.off), Y(a)); ctx.lineTo(X(i + p.off), Y(b)); ctx.lineTo(X(i + q.off), Y(c)); ctx.lineTo(X(i - 1 + q.off), Y(d));
      ctx.fill();
    }
  }
  if (de !== true) for (const h of R.Hlines || []) if (!h.hidden && h.y != null && h.color) ke(ctx, 0, Y(h.y), W, Y(h.y), h.color, h.width, h.style);

  for (const p of R.Plots || []) if (!p.hidden && chon(p)) vePlot(p);
  for (const l of R.LineFills || []) {
    if (!chon(l.a) || !l.color) continue;
    const [a, b] = [diem(l.a), diem(l.b)];
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.lineTo(b[2], b[3]); ctx.lineTo(b[0], b[1]);
    ctx.fill();
  }
  for (const b of R.Boxes || []) if (chon(b)) veHop(b);
  for (const l of R.Lines || []) {
    if (!chon(l) || !l.color) continue;
    const [x1, y1, x2, y2] = diem(l);
    if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > W) continue;
    ke(ctx, x1, y1, x2, y2, l.color, l.width, l.style >= 10 ? 0 : l.style);
    if (l.style === 11 || l.style === 12) dauTen(x1, y1, x2, y2, l);
    if (l.style === 10 || l.style === 12) dauTen(x2, y2, x1, y1, l);
  }
  for (const p of R.Polylines || []) {
    if (!chon(p) || p.pts.length < 2) continue;
    ctx.beginPath();
    p.pts.forEach(([i, v], k) => (k ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    if (p.closed) ctx.closePath();
    if (p.bg) { ctx.fillStyle = p.bg; ctx.fill(); }
    if (p.color) { ctx.strokeStyle = p.color; ctx.lineWidth = p.width; ctx.setLineDash(NET(p.style, p.width)); ctx.stroke(); ctx.setLineDash([]); }
  }
  for (const s of R.Shapes || []) if (!s.hidden && chon(s)) veDau(s);
  for (const l of R.Labels || []) {
    if (!chon(l)) continue;
    const x = X(l.x);
    if (x < -300 || x > W + 300) continue;
    const b = nen[l.x + lech];
    let y = l.y == null ? null : Y(l.y);
    if (l.loc === 0 && b) y = Y(b.high) - 4;
    if (l.loc === 1 && b) y = Y(b.low) + 4;
    if (y != null) nhan(l.style, x, y, coChu(l.size), l.color, l.text, l.textColor || chuMacDinh);
  }
  if (R.Result && !R.anLenh && de !== false) veLenh(R.Result);

  function ke(c, x1, y1, x2, y2, mau, w = 1, s = 0) {
    c.strokeStyle = mau; c.lineWidth = w; c.setLineDash(NET(s, w));
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]);
  }
  function diem(l) { // hai đầu một đường, đã kéo dài
    let x1 = X(l.x1), y1 = Y(l.y1), x2 = X(l.x2), y2 = Y(l.y2);
    if (l.ext && x1 !== x2) {
      const k = (y2 - y1) / (x2 - x1), trai = x1 < x2;
      const keo = (phai) => { const x = phai ? W : 0; return [x, y1 + k * (x - x1)]; };
      if (l.ext === 1 || l.ext === 3) { const [x, y] = keo(!trai); if (trai ? x < x1 : x > x1) [x1, y1, x2, y2] = [x, y, x2, y2]; }
      if (l.ext === 2 || l.ext === 3) { const [x, y] = [trai ? W : 0, y2 + k * ((trai ? W : 0) - x2)]; if (trai ? x > x2 : x < x2) [x2, y2] = [x, y]; }
    }
    return [x1, y1, x2, y2];
  }
  function dauTen(x1, y1, x2, y2, l) {
    const g = Math.atan2(y2 - y1, x2 - x1), L = 6 + l.width * 2;
    ctx.fillStyle = l.color;
    ctx.beginPath(); ctx.moveTo(x2, y2);
    for (const d of [0.45, -0.45]) ctx.lineTo(x2 - L * Math.cos(g + d), y2 - L * Math.sin(g + d));
    ctx.fill();
  }

  function vePlot(p) {
    const v = p.vals, mau = (i) => (p.cols ? p.cols[i] : p.color), w = p.width || 1;
    const dau = p.last > 0 ? Math.max(tu, v.length - p.last) : tu;
    const a = Math.max(0, dau - Math.max(0, p.off)), b = Math.min(v.length - 1, den - Math.min(0, p.off));
    const x = (i) => X(i + p.off);
    switch (p.style) {
      case 0: case 1: case 2: case 7: case 8: case 9: { // đường, bậc thang, vùng
        const noi = p.style === 0 || p.style === 2 || p.style === 7, bac = p.style === 2 || p.style === 9, vungTo = p.style === 7 || p.style === 8;
        let truoc = -1;
        for (let i = a - 1; noi && i >= 0 && i > a - 500; i--) if (v[i] != null) { truoc = i; break; }
        let dang = null;
        const xong = () => { if (dang) ctx.stroke(); dang = null; };
        ctx.lineWidth = w;
        for (let i = a; i <= b; i++) {
          if (v[i] == null) { if (!noi) truoc = -1; continue; }
          const c = mau(i);
          if (truoc >= 0 && c) {
            const x0 = x(truoc), y0 = Y(v[truoc]), x1 = x(i), y1 = Y(v[i]);
            if (vungTo) {
              const y = Y(p.base ?? 0);
              ctx.fillStyle = c;
              ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y); ctx.fill();
            } else {
              if (dang !== c) { xong(); ctx.strokeStyle = dang = c; ctx.beginPath(); ctx.moveTo(x0, y0); }
              if (bac) ctx.lineTo(x1, y0);
              ctx.lineTo(x1, y1);
            }
          } else xong();
          truoc = i;
        }
        xong();
        break;
      }
      case 3: case 4: { // cột
        const y0 = Y(p.base ?? 0), r = p.style === 3 ? Math.min(w, bs.bar) : Math.max(1, bs.bar * 0.6);
        for (let i = a; i <= b; i++) if (v[i] != null && mau(i)) { ctx.fillStyle = mau(i); const y = Y(v[i]); ctx.fillRect(x(i) - r / 2, Math.min(y, y0), r, Math.max(1, Math.abs(y - y0))); }
        break;
      }
      case 5: case 6: // chấm, dấu cộng
        for (let i = a; i <= b; i++) if (v[i] != null && mau(i)) {
          const X0 = x(i), y = Y(v[i]);
          if (p.style === 5) { ctx.fillStyle = mau(i); ctx.beginPath(); ctx.arc(X0, y, w / 2 + 1, 0, 7); ctx.fill(); }
          else { ke(ctx, X0 - w - 2, y, X0 + w + 2, y, mau(i), 1); ke(ctx, X0, y - w - 2, X0, y + w + 2, mau(i), 1); }
        }
        break;
      default: // nến và thanh giá
        for (let i = a; i <= b; i++) {
          const c = mau(i), o = p.o[i], h = p.h[i], l = p.l[i], cl = v[i];
          if (cl == null || o == null || !c) continue;
          const X0 = x(i), yo = Y(o), yc = Y(cl);
          ke(ctx, X0, Y(h), X0, Y(l), p.wick?.[i] || c, 1);
          if (p.style === 11) { ke(ctx, X0 - nua, yo, X0, yo, c, 1); ke(ctx, X0, yc, X0 + nua, yc, c, 1); continue; }
          ctx.fillStyle = c;
          ctx.fillRect(X0 - nua, Math.min(yo, yc), nua * 2, Math.max(1, Math.abs(yo - yc)));
          if (p.border?.[i]) { ctx.strokeStyle = p.border[i]; ctx.lineWidth = 1; ctx.strokeRect(X0 - nua, Math.min(yo, yc), nua * 2, Math.max(1, Math.abs(yo - yc))); }
        }
    }
  }

  function veHop(b) {
    let x1 = X(Math.min(b.l, b.r)), x2 = X(Math.max(b.l, b.r));
    if (b.ext === 1 || b.ext === 3) x1 = Math.min(x1, -5);
    if (b.ext === 2 || b.ext === 3) x2 = Math.max(x2, W + 5);
    if (x2 < 0 || x1 > W || b.t == null || b.b == null) return;
    const y1 = Math.min(Y(b.t), Y(b.b)), y2 = Math.max(Y(b.t), Y(b.b));
    if (b.bg) { ctx.fillStyle = b.bg; ctx.fillRect(x1, y1, x2 - x1, y2 - y1); }
    if (b.border && b.bw > 0) { ctx.strokeStyle = b.border; ctx.lineWidth = b.bw; ctx.setLineDash(NET(b.bs, b.bw)); ctx.strokeRect(x1, y1, x2 - x1, y2 - y1); ctx.setLineDash([]); }
    if (!b.text) return;
    const dong = b.text.split('\n'), co = b.size ? coChu(b.size) : Math.max(8, Math.min(14, (y2 - y1) / dong.length - 3));
    ctx.save();
    ctx.beginPath(); ctx.rect(x1, y1 - 1, x2 - x1, y2 - y1 + 2); ctx.clip();
    ctx.font = `${co}px ${FONT}`; ctx.fillStyle = b.textColor || chuMacDinh;
    ctx.textAlign = b.ha === 0 ? 'left' : b.ha === 2 ? 'right' : 'center'; ctx.textBaseline = 'middle';
    const x = b.ha === 0 ? x1 + 4 : b.ha === 2 ? x2 - 4 : (x1 + x2) / 2, cao = co * 1.25, tong = cao * dong.length;
    const y = b.va === 3 ? y1 + 2 : b.va === 4 ? y2 - tong - 2 : (y1 + y2 - tong) / 2;
    dong.forEach((s, i) => ctx.fillText(s, x, y + cao * (i + 0.5)));
    ctx.restore();
  }

  function veDau(s) {
    for (let i = Math.max(0, tu - Math.abs(s.off)); i <= Math.min(s.vals.length - 1, den + Math.abs(s.off)); i++) {
      const v = s.vals[i];
      if (v == null || (!v && s.loc !== 4)) continue;
      const b = nen[i + s.off + lech];
      const len = s.arrow ? v > 0 : s.loc === 1;
      let y;
      if (s.arrow) { if (!b) continue; y = len ? Y(b.low) + 6 : Y(b.high) - 6; }
      else if (s.loc === 0 || s.loc === 1) { if (!b) continue; y = s.loc ? Y(b.low) + 6 : Y(b.high) - 6; }
      else y = s.loc === 2 ? 12 : s.loc === 3 ? H - 12 : Y(v);
      const mau = s.cols?.[i] || (s.cols ? '' : s.color);
      if (!mau) continue;
      const kieu = s.arrow ? (len ? 5 : 6) : s.style;
      nhan(kieu, X(i + s.off), y, coChu(s.size), mau, s.style === 12 ? s.char + (s.text ? '\n' + s.text : '') : s.text, s.textCols?.[i] || s.textColor || chuMacDinh, s.loc);
    }
  }

  // Dấu hoặc nhãn kiểu `kieu` tại (x, y). loc: 0 trên nến, 1 dưới nến, khác: ngay tại giá.
  function nhan(kieu, x, y, co, mau, text, mauChu, loc = 4) {
    const dong = text ? String(text).split('\n') : [];
    ctx.font = `${co}px ${FONT}`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const cao = co * 1.25, rong = Math.max(0, ...dong.map((d) => ctx.measureText(d).width));
    const vietChu = (cx, cy) => { ctx.fillStyle = mauChu; dong.forEach((d, i) => ctx.fillText(d, cx, cy + (i - (dong.length - 1) / 2) * cao)); };
    if (kieu === 12 || kieu === 13) { // chỉ có chữ
      const h = cao * dong.length;
      if (kieu === 12) mauChu = mau || mauChu;
      vietChu(x, loc === 0 ? y - h / 2 : loc === 1 ? y + h / 2 : kieu === 13 ? y - h / 2 : y);
      return;
    }
    if (kieu === 7 || kieu === 8 || kieu >= 14) { // khung chữ có mũi nhọn
      const w = Math.max(rong + 8, co * 0.9), h = Math.max(cao * dong.length + 4, co * 0.9), n = Math.min(5, co / 2);
      let cx = x, cy = y;
      if (kieu === 7) cy = y + n + h / 2; else if (kieu === 8) cy = y - n - h / 2;
      else if (kieu === 15) cx = x + n + w / 2; else if (kieu === 16) cx = x - n - w / 2;
      if (mau) {
        ctx.fillStyle = mau;
        ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 3); ctx.fill();
        if (kieu !== 14) {
          ctx.beginPath(); ctx.moveTo(x, y);
          if (kieu === 7 || kieu === 8) { const yy = kieu === 7 ? y + n : y - n; ctx.lineTo(x - n, yy); ctx.lineTo(x + n, yy); }
          else { const xx = kieu === 15 ? x + n : x - n; ctx.lineTo(xx, y - n); ctx.lineTo(xx, y + n); }
          ctx.fill();
        }
      }
      vietChu(cx, cy);
      return;
    }
    const r = Math.max(3, co * 0.45), cy = loc === 0 ? y - r : loc === 1 ? y + r : y;
    if (mau) {
      ctx.fillStyle = ctx.strokeStyle = mau; ctx.lineWidth = Math.max(1.5, r / 3);
      ctx.beginPath();
      switch (kieu) {
        case 0: ctx.moveTo(x, cy - r); ctx.lineTo(x + r, cy + r); ctx.lineTo(x - r, cy + r); ctx.fill(); break;
        case 1: ctx.moveTo(x, cy + r); ctx.lineTo(x + r, cy - r); ctx.lineTo(x - r, cy - r); ctx.fill(); break;
        case 2: ctx.arc(x, cy, r, 0, 7); ctx.fill(); break;
        case 3: ctx.moveTo(x - r, cy); ctx.lineTo(x + r, cy); ctx.moveTo(x, cy - r); ctx.lineTo(x, cy + r); ctx.stroke(); break;
        case 4: ctx.moveTo(x - r, cy - r); ctx.lineTo(x + r, cy + r); ctx.moveTo(x + r, cy - r); ctx.lineTo(x - r, cy + r); ctx.stroke(); break;
        case 5: case 6: {
          const d = kieu === 5 ? 1 : -1, u = r / 2.5;
          ctx.moveTo(x, cy - d * r * 1.3); ctx.lineTo(x + r, cy); ctx.lineTo(x + u, cy); ctx.lineTo(x + u, cy + d * r * 1.3); ctx.lineTo(x - u, cy + d * r * 1.3); ctx.lineTo(x - u, cy); ctx.lineTo(x - r, cy); ctx.fill(); break;
        }
        case 9: ctx.fillRect(x - r, cy - r, 2 * r, 2 * r); break;
        case 10: ctx.moveTo(x, cy - r); ctx.lineTo(x + r, cy); ctx.lineTo(x, cy + r); ctx.lineTo(x - r, cy); ctx.fill(); break;
        case 11: ctx.moveTo(x - r, cy + r); ctx.lineTo(x - r, cy - r); ctx.lineTo(x + r, cy - r / 2); ctx.lineTo(x - r, cy); ctx.fill(); break;
      }
    }
    if (dong.length) vietChu(x, loc === 1 ? cy + r + 2 + (cao * dong.length) / 2 : cy - r - 2 - (cao * dong.length) / 2);
  }

  function veLenh(kq) { // mũi tên vào và ra lệnh của code chiến lược
    const mo = nen[kq.posBar + lech];
    if (kq.posSide && mo) nhan(kq.posSide > 0 ? 5 : 6, X(kq.posBar), kq.posSide > 0 ? Y(mo.low) + 6 : Y(mo.high) - 6, 11, kq.posSide > 0 ? '#2962ff' : '#f23645', kq.posSide > 0 ? 'Mua' : 'Bán', kq.posSide > 0 ? '#2962ff' : '#f23645', kq.posSide > 0 ? 1 : 0);
    for (const t of kq.trades) {
      if (t.bar2 < tu || t.bar1 > den) continue;
      const mau = t.side > 0 ? '#2962ff' : '#f23645';
      const a = nen[t.bar1 + lech], b = nen[t.bar2 + lech];
      ke(ctx, X(t.bar1), Y(t.p1), X(t.bar2), Y(t.p2), t.pnl >= 0 ? '#089981' : '#f23645', 1, 2);
      const hien = bs.bar >= 3;
      // Đảo chiều: lệnh sau vào đúng nến này nên chỉ cần mũi tên vào của nó.
      const dao = kq.trades.some((u) => u.bar1 === t.bar2 && u.side !== t.side) || (kq.posSide === -t.side && kq.posBar === t.bar2);
      if (a) nhan(t.side > 0 ? 5 : 6, X(t.bar1), t.side > 0 ? Y(a.low) + 6 : Y(a.high) - 6, 11, mau, hien ? t.id : '', mau, t.side > 0 ? 1 : 0);
      if (b && !dao) nhan(t.side > 0 ? 6 : 5, X(t.bar2), t.side > 0 ? Y(b.high) - 6 : Y(b.low) + 6, 11, '#9c27b0', hien ? t.exit || 'Ra' : '', '#9c27b0', t.side > 0 ? 0 : 1);
    }
  }
}

const VITRI = ['top:8px;left:8px', 'top:8px;left:50%;transform:translateX(-50%)', 'top:8px;right:8px', 'top:50%;left:8px;transform:translateY(-50%)', 'top:50%;left:50%;transform:translate(-50%,-50%)', 'top:50%;right:8px;transform:translateY(-50%)', 'bottom:8px;left:8px', 'bottom:8px;left:50%;transform:translateX(-50%)', 'bottom:8px;right:8px'];

// Bảng của Pine thành phần tử HTML. Chữ luôn đưa vào bằng textContent.
export function bangPine(t) {
  const d = document.createElement('table');
  d.className = 'bang-pine';
  d.style.cssText = VITRI[t.pos] || VITRI[2];
  if (t.bg) d.style.background = t.bg;
  if (t.frame && t.fw) d.style.border = `${t.fw}px solid ${t.frame}`;
  const o = new Map(t.cells.map((c) => [c.r + ',' + c.c, c])), an = new Set(), gop = new Map();
  for (const m of t.merges || []) {
    gop.set(m.Row0 + ',' + m.Col0, m);
    for (let r = m.Row0; r <= m.Row1; r++) for (let c = m.Col0; c <= m.Col1; c++) if (r !== m.Row0 || c !== m.Col0) an.add(r + ',' + c);
  }
  const R = Math.max(-1, ...t.cells.map((c) => c.r)), C = Math.max(-1, ...t.cells.map((c) => c.c));
  for (let r = 0; r <= R; r++) {
    const tr = d.insertRow();
    for (let c = 0; c <= C; c++) {
      const k = r + ',' + c;
      if (an.has(k)) continue;
      const td = tr.insertCell(), x = o.get(k), m = gop.get(k);
      if (m) { td.colSpan = m.Col1 - m.Col0 + 1; td.rowSpan = m.Row1 - m.Row0 + 1; }
      if (!x) continue;
      td.textContent = x.text;
      td.style.cssText = `font-size:${x.size ? Math.min(coChu(x.size), 20) : 12}px;text-align:${['left', 'center', 'right'][x.ha] || 'center'}`;
      if (x.color) td.style.color = x.color;
      if (x.bg) td.style.background = x.bg;
      if (t.border && t.bw) td.style.border = `${t.bw}px solid ${t.border}`;
    }
  }
  return R < 0 ? null : d;
}
