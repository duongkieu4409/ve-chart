// Package market is the part of OpenBar's market package its Pine engine needs.
package market

import "strings"

// Bar is one candle, opening at T (Unix ms).
type Bar struct {
	T          int64
	O, H, L, C float64
	V          float64
	Buy        float64
}

// FromTradingView drops the exchange: the page knows markets by code alone.
func FromTradingView(sym string) string {
	sym = strings.TrimSpace(sym)
	if _, code, ok := strings.Cut(sym, ":"); ok && code != "" {
		return code
	}
	return sym
}
