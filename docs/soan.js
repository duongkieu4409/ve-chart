// Ô viết code: textarea trong suốt nằm trên lớp chữ đã tô màu.
const $ = (id) => document.getElementById(id);
const TU = new Set('if else for to by in while switch var varip and or not true false na import export type method enum break continue int float bool string color series simple const input array matrix map line label box table linefill polyline'.split(' '));
const LUAT = /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(#[0-9a-fA-F]{6,8}\b)|(\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)(\s*\()?/g;
const thoat = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

function toMau(s) {
  let out = '', cuoi = 0;
  for (const m of s.matchAll(LUAT)) {
    out += thoat(s.slice(cuoi, m.index));
    cuoi = m.index + m[0].length;
    const [ca, gc, chuoi, mau, so, ten, ngoac] = m;
    const lop = gc ? 'g' : chuoi ? 's' : mau ? 'm' : so ? 'n' : TU.has(ten) ? 'k' : ngoac || ten.includes('.') ? 'h' : '';
    const t = ten || ca;
    out += (lop ? `<span class="t-${lop}">${thoat(t)}</span>` : thoat(t)) + (ngoac || '');
  }
  return out + thoat(s.slice(cuoi)) + '\n';
}

export function taoSoan({ doi, chay }) {
  const o = $('oCode'), lop = $('toMau'), so = $('soDong');
  let sai = 0;
  const ve = () => {
    lop.innerHTML = toMau(o.value);
    const n = o.value.split('\n').length;
    so.innerHTML = Array.from({ length: n }, (_, i) => (i + 1 === sai ? `<span class="sai">${i + 1}</span>` : i + 1)).join('\n');
  };
  const chen = (s) => { // giữ được Ctrl+Z của trình duyệt
    if (!document.execCommand('insertText', false, s)) { o.setRangeText(s, o.selectionStart, o.selectionEnd, 'end'); o.dispatchEvent(new Event('input')); }
  };
  o.addEventListener('input', () => { sai = 0; ve(); doi(o.value); });
  o.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); chay(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); return; }
    const a = o.selectionStart, b = o.selectionEnd, v = o.value, dau = v.lastIndexOf('\n', a - 1) + 1;
    if (e.key === 'Escape') { o.blur(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (a === b && !e.shiftKey) { chen('    '); return; }
      const khoi = v.slice(dau, b), moi = khoi.split('\n').map((l) => (e.shiftKey ? l.replace(/^ {1,4}|^\t/, '') : '    ' + l)).join('\n');
      o.setSelectionRange(dau, b);
      chen(moi);
      o.setSelectionRange(dau, dau + moi.length);
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const l = v.slice(dau, a), thut = l.match(/^\s*/)[0];
      chen('\n' + thut + (/(=>|^\s*(if|for|while|else|switch)\b.*)\s*$/.test(l) ? '    ' : ''));
    }
  });
  return {
    dat(v) { o.value = v; sai = 0; ve(); $('soan').scrollTo(0, 0); },
    baoSai(dong) { sai = dong; ve(); },
    toi(dong) {
      const l = o.value.split('\n'), a = l.slice(0, dong - 1).reduce((t, s) => t + s.length + 1, 0);
      o.focus({ preventScroll: true });
      o.setSelectionRange(a, a + (l[dong - 1] || '').length);
      const cao = parseFloat(getComputedStyle(so).lineHeight);
      $('soan').scrollTo({ top: Math.max(0, (dong - 4) * cao) });
    },
  };
}
