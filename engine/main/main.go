//go:build js && wasm

// Command main runs Pine scripts for the page: pineRun(code, request) gives a
// JSON answer. See run.go for both.
package main

import (
	"encoding/json"
	"fmt"
	"runtime/debug"
	"syscall/js"
	_ "time/tzdata" // múi giờ theo tên, trình duyệt không có sẵn

	"candle/lang"
)

func main() {
	lang.Set("en")
	debug.SetGCPercent(400) // một luồng: đổi bộ nhớ lấy tốc độ
	js.Global().Set("pineRun", js.FuncOf(func(_ js.Value, a []js.Value) (out any) {
		defer func() {
			if e := recover(); e != nil {
				b, _ := json.Marshal(answer{Error: fmt.Sprint("Engine: ", e)})
				out = string(b)
			}
		}()
		return string(runJSON(a[0].String(), []byte(a[1].String())))
	}))
	js.Global().Call("pineReady")
	select {}
}
