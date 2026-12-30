package main

import (
	"encoding/json"
	"testing"
)

// hour gives n one-hour bars whose close is their number.
func hour(n int) request {
	q := request{Ticker: "X", Period: "60", IntervalMs: 3_600_000, Tick: 1}
	for i := range n {
		c := float64(i)
		q.Bars = append(q.Bars, []float64{c * 3_600_000, c, c, c, c, 1})
	}
	return q
}

// alone is q with no longer bars but those its own merge into.
func alone(q request) request {
	q.Missing = map[string]bool{"X 240": true}
	return q
}

func plots(t *testing.T, src string, q request) [][]*float64 {
	t.Helper()
	req, _ := json.Marshal(q)
	var a struct {
		Error string
		Plots []struct{ Vals []*float64 }
	}
	if err := json.Unmarshal(runJSON(src, req), &a); err != nil || a.Error != "" {
		t.Fatal(err, a.Error)
	}
	var out [][]*float64
	for _, p := range a.Plots {
		out = append(out, p.Vals)
	}
	return out
}

func TestSortIndices(t *testing.T) {
	p := plots(t, `//@version=6
indicator("a")
a = array.from(30.0, na, 10.0, 20.0)
u = a.sort_indices(order.ascending)
d = array.sort_indices(a, order.descending)
plot(u.get(0) * 1000 + u.get(1) * 100 + u.get(2) * 10 + u.get(3))
plot(d.get(0) * 1000 + d.get(1) * 100 + d.get(2) * 10 + d.get(3))
plot(a.get(0))`, hour(2))
	if *p[0][1] != 2301 || *p[1][1] != 321 || *p[2][1] != 30 {
		t.Fatal(*p[0][1], *p[1][1], *p[2][1])
	}
}

// An array request.security gives holds the longer bar's values, and changing
// the copy changes neither the next bar's nor the expression's.
func TestSecurityArray(t *testing.T) {
	p := plots(t, `//@version=6
indicator("a")
f() =>
    var kept = array.new<float>()
    kept.push(close)
    out = array.new<float>()
    out.push(close)
    out.push(kept.size())
    [close, out]
[c, a] = request.security(syminfo.tickerid, "240", f(), lookahead=barmerge.lookahead_on)
plot(c)
plot(a.get(0))
plot(a.get(1))
a.set(0, -1)`, alone(hour(12)))
	for i := range 12 {
		if *p[0][i] != *p[1][i] || *p[2][i] != float64(i/4+1) || *p[0][i] != float64(i/4*4+3) {
			t.Fatal(i, *p[0][i], *p[1][i], *p[2][i])
		}
	}
}

// Gold's day opens at 17:00 in New York: 22:00 UTC in winter, 21:00 in summer.
func TestSessionDay(t *testing.T) {
	q := hour(0)
	q.Zone = "America/New_York"
	for _, h := range []float64{1793008800, 1795730400, 1795744800} { // 26 Oct 10:00, 26 Nov 22:00, 27 Nov 02:00 UTC
		q.Bars = append(q.Bars, []float64{h * 1000, 1, 1, 1, 1, 1})
	}
	got := plots(t, `//@version=6
indicator("a")
plot(time("240") / 1000)
plot(time("D") / 1000)
plot(time("W") / 1000)
plot(time("M") / 1000)
plot(hour)`, q)
	for i, w := range [][]float64{
		{1793005200, 1795730400, 1795744800}, // the 4h bars TradingView shows for OANDA:XAUUSD
		{1792962000, 1795730400, 1795730400}, // 25 Oct 21:00, 26 Nov 22:00
		{1792962000, 1795384800, 1795384800}, // Sundays, 25 Oct 21:00 and 22 Nov 22:00
		{1790802000, 1793480400, 1793480400}, // 30 Sep and 31 Oct, 21:00
		{6, 17, 21},
	} {
		for j, v := range w {
			if *got[i][j] != v {
				t.Errorf("plot %d, bar %d: %v, want %v", i, j, *got[i][j], v)
			}
		}
	}
}

// request.security has the bars before the chart's first, and a function's
// argument is worked out on the longer bars, one inside another too.
func TestSecurityHistory(t *testing.T) {
	q := hour(12)
	for i := range q.Bars { // the chart starts in the middle of a longer bar
		q.Bars[i][0] += 6 * 3_600_000
	}
	q.Feeds = map[string]bars{}
	for i := range 5 {
		c := float64(100 + i)
		q.Feeds["X 240"] = append(q.Feeds["X 240"], []float64{float64(i) * 4 * 3_600_000, c, c, c, c, 1})
	}
	src := `//@version=5
indicator("a")
get(_v, _tf) => _tf == "" ? _v : request.security(syminfo.tickerid, _tf, _v)
swap(a, b) => request.security(syminfo.tickerid, "240", b * 1000 + a)
f(x, a) => swap(a, x)
one = get(ta.sma(close, 2), "240")
two = get(ta.sma(one, 1), "240")
plot(request.security(syminfo.tickerid, "240", close))
plot(one)
plot(two)
plot(swap(close, open))
plot(f(high, close * 2))
plot(chart.left_visible_bar_time / 3600000)
plot(chart.right_visible_bar_time / 3600000)`
	q.Left, q.Right = 8*3_600_000, 10*3_600_000
	p := plots(t, src, q)
	if *p[0][0] != 100 || p[1][0] != nil || *p[0][1] != 101 || *p[1][1] != 100.5 || *p[2][1] != 100.5 || *p[3][1] != 101101 || *p[4][1] != 101202 {
		t.Fatal(*p[0][0], p[1][0], *p[0][1], *p[1][1], *p[2][1], *p[3][1], *p[4][1])
	}
	if *p[5][11] != 8 || *p[6][11] != 10 {
		t.Fatal(*p[5][11], *p[6][11])
	}
	old := plots(t, `//@version=4
study("a")
string s = na
plot(max(close, 5) + min(close, 3))
plot(na(s) ? 1 : 0)`, hour(8))
	if *old[0][7] != 10 || *old[0][1] != 6 || *old[1][3] != 1 {
		t.Fatal(*old[0][7], *old[0][1], *old[1][3])
	}
}
