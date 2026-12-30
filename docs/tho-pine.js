// Luồng riêng chạy Pine để trang không bị đứng.
importScripts('wasm_exec.js');

const sanSang = new Promise((ok, hong) => {
  self.pineReady = ok;
  (async () => {
    const go = new Go();
    const r = await fetch('pine.wasm.gz');
    if (!r.ok) throw new Error('Không tải được phần chạy Pine (' + r.status + ')');
    let buf = await r.arrayBuffer();
    const b = new Uint8Array(buf);
    // Có máy chủ tự giải nén .gz trước khi gửi, có máy chủ thì không.
    if (b[0] === 0x1f && b[1] === 0x8b) {
      buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    const { instance } = await WebAssembly.instantiate(buf, go.importObject);
    go.run(instance);
  })().catch(hong);
});

self.onmessage = async ({ data: { so, code, req } }) => {
  try {
    await sanSang;
    self.postMessage({ so, kq: JSON.parse(self.pineRun(code, JSON.stringify(req))) });
  } catch (e) {
    self.postMessage({ so, kq: { Error: String(e.message || e), Kind: 'run' } });
  }
};
