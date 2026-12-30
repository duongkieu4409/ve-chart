// Chỉ báo và chiến lược có sẵn, đều là code Pine mở ra sửa được.
export const MAU = [
  ['EMA', 'Đường trung bình EMA', `//@version=6
indicator("EMA", overlay=true)
int len = input.int(20, "Độ dài", minval=1)
float src = input.source(close, "Nguồn")
color mau = input.color(#2962ff, "Màu")
plot(ta.ema(src, len), "EMA", mau, 2)`],
  ['SMA', 'Đường trung bình đơn giản', `//@version=6
indicator("SMA", overlay=true)
int len = input.int(50, "Độ dài", minval=1)
float src = input.source(close, "Nguồn")
color mau = input.color(#ff9800, "Màu")
plot(ta.sma(src, len), "SMA", mau, 2)`],
  ['4 EMA', 'EMA 20, 50, 100, 200 cùng lúc', `//@version=6
indicator("4 EMA", overlay=true)
int a = input.int(20, "EMA 1", minval=1)
int b = input.int(50, "EMA 2", minval=1)
int c = input.int(100, "EMA 3", minval=1)
int d = input.int(200, "EMA 4", minval=1)
plot(ta.ema(close, a), "EMA 1", #ff9800, 1)
plot(ta.ema(close, b), "EMA 2", #089981, 1)
plot(ta.ema(close, c), "EMA 3", #9c27b0, 1)
plot(ta.ema(close, d), "EMA 4", #2962ff, 2)`],
  ['Bollinger Bands', 'Dải Bollinger', `//@version=6
indicator("Bollinger", overlay=true)
int len = input.int(20, "Độ dài", minval=1)
float he = input.float(2.0, "Độ lệch", minval=0.1, step=0.1)
[giua, tren, duoi] = ta.bb(close, len, he)
plot(giua, "Giữa", #ff9800)
p1 = plot(tren, "Trên", #2962ff)
p2 = plot(duoi, "Dưới", #2962ff)
fill(p1, p2, color.new(#2962ff, 92))`],
  ['VWAP', 'Giá trung bình theo khối lượng trong ngày', `//@version=6
indicator("VWAP", overlay=true)
plot(ta.vwap(hlc3), "VWAP", #2962ff, 2)`],
  ['Supertrend', 'Hướng xu hướng theo ATR', `//@version=6
indicator("Supertrend", overlay=true)
float he = input.float(3.0, "Hệ số", minval=0.1, step=0.1)
int len = input.int(10, "Độ dài ATR", minval=1)
[st, dir] = ta.supertrend(he, len)
plot(dir < 0 ? st : na, "Tăng", #089981, 2, plot.style_linebr)
plot(dir > 0 ? st : na, "Giảm", #f23645, 2, plot.style_linebr)`],
  ['Đỉnh đáy', 'Đánh dấu đỉnh và đáy đã xác nhận', `//@version=6
indicator("Đỉnh đáy", overlay=true, max_labels_count=500)
int n = input.int(5, "Số nến mỗi bên", minval=1)
float ph = ta.pivothigh(n, n)
float pl = ta.pivotlow(n, n)
if not na(ph)
    label.new(bar_index - n, ph, str.tostring(ph, format.mintick), style=label.style_label_down, color=#f23645, textcolor=color.white, size=size.tiny)
if not na(pl)
    label.new(bar_index - n, pl, str.tostring(pl, format.mintick), style=label.style_label_up, color=#089981, textcolor=color.white, size=size.tiny)`],
  ['Đỉnh đáy ngày trước', 'Giá cao nhất và thấp nhất của hôm trước', `//@version=6
indicator("Đỉnh đáy ngày trước", overlay=true)
[h, l] = request.security(syminfo.tickerid, "D", [high[1], low[1]], lookahead=barmerge.lookahead_on)
plot(h, "Đỉnh hôm trước", #f23645, 1, plot.style_stepline)
plot(l, "Đáy hôm trước", #089981, 1, plot.style_stepline)`],
  ['RSI', 'Chỉ số sức mạnh giá', `//@version=6
indicator("RSI", precision=2)
int len = input.int(14, "Độ dài", minval=1)
int ma = input.int(14, "Đường trung bình", minval=1)
float r = ta.rsi(close, len)
a = hline(70, "Quá mua", #787b86)
hline(50, "Giữa", color.new(#787b86, 50))
b = hline(30, "Quá bán", #787b86)
fill(a, b, color.new(#7e57c2, 90))
plot(r, "RSI", #7e57c2, 2)
plot(ta.sma(r, ma), "Trung bình", #f7a600)`],
  ['MACD', 'Chênh lệch hai đường EMA', `//@version=6
indicator("MACD")
int nhanh = input.int(12, "Nhanh", minval=1)
int cham = input.int(26, "Chậm", minval=1)
int th = input.int(9, "Tín hiệu", minval=1)
[m, s, h] = ta.macd(close, nhanh, cham, th)
color c = h >= 0 ? (h > h[1] ? #26a69a : #b2dfdb) : (h < h[1] ? #ff5252 : #ffcdd2)
plot(h, "Cột", c, style=plot.style_columns)
plot(m, "MACD", #2962ff)
plot(s, "Tín hiệu", #ff6d00)`],
  ['Stochastic', 'Dao động ngẫu nhiên', `//@version=6
indicator("Stochastic", precision=2)
int k = input.int(14, "%K", minval=1)
int muot = input.int(3, "Làm mượt", minval=1)
int d = input.int(3, "%D", minval=1)
float kk = ta.sma(ta.stoch(close, high, low, k), muot)
a = hline(80, "Trên", #787b86)
b = hline(20, "Dưới", #787b86)
fill(a, b, color.new(#2196f3, 92))
plot(kk, "%K", #2962ff)
plot(ta.sma(kk, d), "%D", #ff6d00)`],
  ['ATR', 'Độ biến động trung bình', `//@version=6
indicator("ATR")
int len = input.int(14, "Độ dài", minval=1)
plot(ta.atr(len), "ATR", #b71c1c)`],
  ['Chiến lược 2 EMA', 'Mua khi EMA nhanh cắt lên, bán khi cắt xuống', `//@version=6
strategy("Hai EMA cắt nhau", overlay=true, initial_capital=10000, default_qty_type=strategy.percent_of_equity, default_qty_value=100)
int a = input.int(20, "EMA nhanh", minval=1)
int b = input.int(50, "EMA chậm", minval=1)
float x = ta.ema(close, a)
float y = ta.ema(close, b)
if ta.crossover(x, y)
    strategy.entry("Mua", strategy.long)
if ta.crossunder(x, y)
    strategy.entry("Bán", strategy.short)
plot(x, "EMA nhanh", #ff9800)
plot(y, "EMA chậm", #2962ff, 2)`, true],
  ['Chiến lược RSI có cắt lỗ', 'Mua quá bán theo xu hướng, chốt lời 2 lần mức lỗ', `//@version=6
strategy("RSI có cắt lỗ", overlay=true, initial_capital=10000, default_qty_type=strategy.fixed, default_qty_value=1)
int lenR = input.int(14, "Độ dài RSI", minval=1)
int lenE = input.int(200, "EMA xu hướng", minval=1)
float heSo = input.float(1.5, "Cắt lỗ (số lần ATR)", minval=0.1, step=0.1)
float rr = input.float(2.0, "Chốt lời / cắt lỗ", minval=0.1, step=0.1)
float r = ta.rsi(close, lenR)
float e = ta.ema(close, lenE)
float atr = ta.atr(14)
if strategy.position_size == 0
    if close > e and ta.crossover(r, 30)
        strategy.entry("Mua", strategy.long)
        strategy.exit("Ra mua", "Mua", stop=close - heSo * atr, limit=close + rr * heSo * atr)
    if close < e and ta.crossunder(r, 70)
        strategy.entry("Bán", strategy.short)
        strategy.exit("Ra bán", "Bán", stop=close + heSo * atr, limit=close - rr * heSo * atr)
plot(e, "EMA xu hướng", #2962ff, 2)`, true],
];
export const CODE_MOI = `//@version=6
indicator("Code của tôi", overlay=true)
int len = input.int(20, "Độ dài", minval=1)
float e = ta.ema(close, len)
plot(e, "EMA", #ff9800, 2)

// Mũi tên khi giá cắt đường EMA
plotshape(ta.crossover(close, e), "Cắt lên", shape.triangleup, location.belowbar, #089981, size=size.tiny)
plotshape(ta.crossunder(close, e), "Cắt xuống", shape.triangledown, location.abovebar, #f23645, size=size.tiny)
`;
