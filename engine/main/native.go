//go:build !js

package main

import (
	"fmt"
	"io"
	"os"

	"candle/lang"
)

// main, off the page, runs a script file on a request from stdin: for tests.
func main() {
	lang.Set("en")
	src, err := os.ReadFile(os.Args[1])
	if err != nil {
		panic(err)
	}
	req, _ := io.ReadAll(os.Stdin)
	fmt.Println(string(runJSON(string(src), req)))
}
