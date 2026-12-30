#!/bin/sh
# Biên dịch phần chạy Pine (engine/) thành docs/pine.wasm.gz. Cần Go 1.27 trong PATH.
set -e
cd "$(dirname "$0")/engine"
GOOS=js GOARCH=wasm go build -ldflags="-s -w" -trimpath -o ../docs/pine.wasm ./main
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" ../docs/
gzip -9 -n -f ../docs/pine.wasm
