package main

import (
	"encoding/json"
	"fmt"
	"math"
	"strconv"
	"time"

	"candle/market"
	"candle/pine"
)

// nums is a series, NaN and infinities as null.
type nums []float64

func (n nums) MarshalJSON() ([]byte, error) {
	b := append(make([]byte, 0, len(n)*8+2), '[')
	for i, v := range n {
		if i > 0 {
			b = append(b, ',')
		}
		b = appendNum(b, v)
	}
	return append(b, ']'), nil
}

func appendNum(b []byte, v float64) []byte {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return append(b, "null"...)
	}
	return strconv.AppendFloat(b, v, 'g', 12, 64)
}

type num float64

func (n num) MarshalJSON() ([]byte, error) { return appendNum(nil, float64(n)), nil }

// col is a packed color as "#rrggbbaa", "" for none.
func col(v float64) string {
	r, g, b, a, ok := pine.Unpack(v)
	if !ok || math.IsNaN(v) {
		return ""
	}
	return fmt.Sprintf("#%02x%02x%02x%02x", r, g, b, a)
}

func cols(v []float64) []string {
	if len(v) == 0 {
		return nil
	}
	seen := map[float64]string{}
	out := make([]string, len(v))
	for i, x := range v {
		if math.IsNaN(x) {
			continue
		}
		s, ok := seen[x]
		if !ok {
			s = col(x)
			seen[x] = s
		}
		out[i] = s
	}
	return out
}

type bars [][]float64 // [t, o, h, l, c, v]

func (b bars) market() []market.Bar {
	out := make([]market.Bar, len(b))
	for i, x := range b {
		out[i] = market.Bar{T: int64(x[0]), O: x[1], H: x[2], L: x[3], C: x[4]}
		if len(x) > 5 {
			out[i].V = x[5]
		}
	}
	return out
}

type request struct {
	Zone        string
	Bars        bars
	Ticker      string
	Period      string // as Pine writes it
	IntervalMs  int64
	Tick        float64
	Inputs      map[string]float64 // by place in Inputs
	Feeds       map[string]bars    // "SYMBOL TF", what request.security may ask for
	Missing     map[string]bool    // feeds that could not be had
	Left, Right int64              // times of the bars on screen
}

type answer struct {
	Error, Kind string `json:",omitempty"` // Kind "compile" or "run"
	Line, Bar   int
	Need        []string // feeds to send and run again
	Title       string
	Overlay     bool
	Strategy    bool
	Precision   int
	Inputs      []map[string]any
	Plots       []map[string]any
	Hlines      []map[string]any
	Fills       []map[string]any
	Bgs         []map[string]any
	Barcolors   []map[string]any
	Shapes      []map[string]any
	Labels      []map[string]any
	Lines       []map[string]any
	Boxes       []map[string]any
	LineFills   []map[string]any
	Polylines   []map[string]any
	Tables      []map[string]any
	Logs        []pine.LogEntry
	Warnings    []string
	Result      map[string]any
}

func runJSON(src string, req []byte) []byte {
	out := run(src, req)
	b, err := json.Marshal(out)
	if err != nil {
		b, _ = json.Marshal(answer{Error: err.Error(), Kind: "run"})
	}
	return b
}

func run(src string, req []byte) (out answer) {
	var q request
	if err := json.Unmarshal(req, &q); err != nil {
		return answer{Error: err.Error(), Kind: "run"}
	}
	s, err := pine.Compile(src)
	if err != nil {
		out = answer{Error: err.Error(), Kind: "compile"}
		if e, ok := err.(*pine.Error); ok {
			out.Line = pine.Line(src, e.Start)
		}
		return out
	}
	out = answer{Title: s.Title, Overlay: s.Overlay, Strategy: s.IsStrategy, Precision: s.Precision}
	for _, w := range s.Warnings {
		out.Warnings = append(out.Warnings, fmt.Sprintf("%d: %s", pine.Line(src, w.Start), w.Msg))
	}
	inputs := make([]float64, len(s.Inputs))
	for i, in := range s.Inputs {
		inputs[i] = in.Def
		if v, ok := q.Inputs[strconv.Itoa(i)]; ok {
			inputs[i] = v
		}
		m := map[string]any{"kind": in.Kind, "title": in.Title, "def": num(in.Def), "val": num(inputs[i]), "min": num(in.Min), "max": num(in.Max),
			"step": num(in.Step), "options": in.Options, "numOptions": nums(in.NumOptions), "fixed": in.Fixed, "tooltip": in.Tooltip, "group": in.Group, "inline": in.Inline}
		if in.Kind == "source" {
			m["options"] = pine.Sources
		}
		if in.Kind == "color" {
			m["color"] = col(inputs[i])
		}
		out.Inputs = append(out.Inputs, m)
	}
	asked := map[string]bool{}
	feeds := map[string][]market.Bar{}
	env := pine.Env{Tick: q.Tick, Ticker: q.Ticker, IntervalMs: q.IntervalMs, Period: q.Period, Loc: time.UTC, LastClosed: true,
		ChartBG: pine.Pack(255, 255, 255, 255), ChartFG: pine.Pack(19, 23, 34, 255),
		Security: func(sym, tf string) ([]market.Bar, error) {
			k := sym + " " + tf
			if b, ok := feeds[k]; ok {
				return b, nil
			}
			if b, ok := q.Feeds[k]; ok {
				feeds[k] = b.market()
				return feeds[k], nil
			}
			if q.Missing[k] {
				return nil, fmt.Errorf("không có nến %s khung %s", sym, tf)
			}
			if !asked[k] {
				asked[k] = true
				out.Need = append(out.Need, k)
			}
			return nil, pine.ErrSecurityPending
		}}
	env.ViewLeft, env.ViewRight = q.Left, q.Right
	env.Longer = func(tf string) ([]market.Bar, error) { return env.Security(q.Ticker, tf) }
	if q.Zone != "" { // ngày giao dịch bắt đầu lúc 17:00 ở múi giờ này
		loc, err := time.LoadLocation(q.Zone)
		if err != nil {
			return answer{Error: err.Error(), Kind: "run"}
		}
		env.Loc, env.DayOf = loc, func(t int64) int64 { return pine.SessionDay(t, loc) }
	}
	m := s.Run(nil, q.Bars.market(), inputs, 0, env)
	if len(out.Need) > 0 {
		return out
	}
	if m.Err != nil {
		out.Error, out.Kind = m.Err.Error(), "run"
		if e, ok := m.Err.(*pine.RunError); ok {
			out.Bar = e.Bar
		}
	}
	fill(&out, s, m)
	return out
}

func at[T any](a []T, i int) (v T) {
	if i < len(a) {
		v = a[i]
	}
	return v
}

func u32(c uint32) string {
	return fmt.Sprintf("#%08x", c)
}

func fill(out *answer, s *pine.Script, m *pine.Machine) {
	last := func(kind string, i int) int { return m.ShowLast[kind+":"+strconv.Itoa(i)] }
	shows := func(kind string, i int) bool { return m.Shows(kind+":"+strconv.Itoa(i), pine.DisplayPane) }
	for i, p := range s.Plots {
		x := map[string]any{"title": p.Title, "color": u32(p.Color), "style": p.Style, "width": at(m.PlotWidth, i), "base": num(p.Histbase),
			"hidden": p.Hidden || !shows("plot", i), "over": p.ForceOverlay, "vals": nums(at(m.Plots, i)), "cols": cols(at(m.PlotColors, i)), "off": at(m.PlotOffset, i), "last": last("plot", i)}
		if p.OHLC() {
			c := at(m.PlotCandles, i)
			x["o"], x["h"], x["l"], x["wick"], x["border"] = nums(c.Open), nums(c.High), nums(c.Low), cols(c.Wick), cols(c.Border)
		}
		out.Plots = append(out.Plots, x)
	}
	for i, h := range s.Hlines {
		c := col(at(m.HlineColor, i))
		out.Hlines = append(out.Hlines, map[string]any{"title": h.Title, "y": num(at(m.HlinePrice, i)), "color": c, "style": h.Style, "width": h.Width, "hidden": !shows("hline", i)})
	}
	for i, f := range s.Fills {
		x := map[string]any{"a": f.A, "b": f.B, "levels": f.Levels, "hidden": f.Hidden || !shows("fill", i), "cols": cols(at(m.FillColors, i))}
		if f.Gradient {
			x["top"], x["bot"], x["topCol"], x["botCol"] = nums(at(m.FillTopVal, i)), nums(at(m.FillBotVal, i)), cols(at(m.FillTopCol, i)), cols(at(m.FillBotCol, i))
		}
		out.Fills = append(out.Fills, x)
	}
	for i, b := range s.Bgs {
		out.Bgs = append(out.Bgs, map[string]any{"cols": cols(at(m.BgColors, i)), "off": at(m.BgOff, i), "over": b.ForceOverlay, "hidden": !shows("bg", i)})
	}
	for i := range s.Barcolors {
		out.Barcolors = append(out.Barcolors, map[string]any{"cols": cols(at(m.BarColors, i)), "off": at(m.BarColorOff, i)})
	}
	for i, h := range s.Shapes {
		out.Shapes = append(out.Shapes, map[string]any{"title": h.Title, "style": h.Style, "char": h.Char, "loc": h.Location, "size": h.Size, "color": u32(h.Color),
			"text": h.Text, "textColor": u32(h.TextColor), "arrow": h.Arrow, "over": h.ForceOverlay, "vals": nums(at(m.ShapeVals, i)), "cols": cols(at(m.ShapeCols, i)),
			"textCols": cols(at(m.ShapeTextCols, i)), "off": at(m.ShapeOff, i), "hidden": !shows("shape", i)})
	}
	for _, l := range m.Labels() {
		out.Labels = append(out.Labels, map[string]any{"x": l.X, "y": num(l.Y), "loc": l.YLoc, "text": l.Text, "style": l.Style, "color": col(l.Color), "textColor": col(l.TextColor), "size": l.Size, "over": l.Overlay})
	}
	seg := func(l pine.Segment) map[string]any {
		return map[string]any{"x1": l.X1, "x2": l.X2, "y1": num(l.Y1), "y2": num(l.Y2), "ext": l.Extend, "color": col(l.Color), "style": l.Style, "width": l.Width, "over": l.Overlay}
	}
	for _, l := range m.Lines() {
		if l.HasEndpoints() {
			out.Lines = append(out.Lines, seg(l))
		}
	}
	for _, f := range m.LineFills() {
		if f.First.HasEndpoints() && f.Second.HasEndpoints() {
			out.LineFills = append(out.LineFills, map[string]any{"a": seg(f.First), "b": seg(f.Second), "color": col(f.Color)})
		}
	}
	for _, b := range m.Boxes() {
		out.Boxes = append(out.Boxes, map[string]any{"l": b.Left, "r": b.Right, "t": num(b.Top), "b": num(b.Bottom), "border": col(b.Border), "bg": col(b.Bg),
			"bw": b.BorderWidth, "bs": b.BorderStyle, "ext": b.Extend, "text": b.Text, "textColor": col(b.TextColor), "size": b.TextSize, "ha": b.HAlign, "va": b.VAlign, "over": b.Overlay})
	}
	for _, p := range m.Polylines() {
		pts := make([][2]num, len(p.Points))
		for i, x := range p.Points {
			pts[i] = [2]num{num(x.Bar), num(x.Price)}
		}
		out.Polylines = append(out.Polylines, map[string]any{"pts": pts, "closed": p.Closed, "color": col(p.LineColor), "bg": col(p.FillColor), "style": p.LineStyle, "width": p.LineWidth, "over": p.Overlay})
	}
	for _, t := range m.Tables() {
		cells := []map[string]any{}
		for i, c := range t.Cells {
			if c.Set {
				cells = append(cells, map[string]any{"c": i % t.Cols, "r": i / t.Cols, "text": c.Text, "color": col(c.TextColor), "bg": col(c.Bg), "ha": c.HAlign, "size": c.TextSize})
			}
		}
		out.Tables = append(out.Tables, map[string]any{"pos": t.Position, "bg": col(t.Bg), "frame": col(t.Frame), "border": col(t.Border), "fw": t.FrameWidth, "bw": t.BorderWidth, "cells": cells, "merges": t.Merges})
	}
	out.Logs = m.Logs
	if r := m.Strategy; r != nil {
		trades := make([]map[string]any, len(r.Trades))
		for i, t := range r.Trades {
			trades[i] = map[string]any{"id": t.EntryID, "exit": t.ExitID, "side": t.Side, "qty": num(t.Qty), "bar1": t.EntryBar, "bar2": t.ExitBar, "t1": t.EntryTime, "t2": t.ExitTime,
				"p1": num(t.Entry), "p2": num(t.Exit), "pnl": num(t.PnL), "ret": num(t.ReturnPct), "fee": num(t.Fee)}
		}
		out.Result = map[string]any{"capital": num(r.InitialCapital), "net": num(r.NetProfit), "netPct": num(r.NetProfitPct), "grossP": num(r.GrossProfit), "grossL": num(r.GrossLoss),
			"total": r.TotalTrades, "wins": r.WinningTrades, "losses": r.LosingTrades, "winRate": num(r.WinRate), "pf": num(r.ProfitFactor), "dd": num(r.MaxDrawdown), "ddPct": num(r.MaxDrawdownPct),
			"avgWin": num(r.AvgWin), "avgLoss": num(r.AvgLoss), "posSide": r.PosSide, "posSize": num(r.PosSize), "posPrice": num(r.PosAvgPrice), "posBar": r.PosEntryBar, "trades": trades, "equity": nums(r.EquityCurve), "first": r.FirstBar}
	}
}
