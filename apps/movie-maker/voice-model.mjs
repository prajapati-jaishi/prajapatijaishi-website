// Downloads a voice model once, keeps it in the browser, and opens it with ONNX Runtime Web (MIT).
// The voices run on the visitor's own device, so they use none of the site's daily AI allowance.
export async function model(url, size, progress, opts = {}) {
  const ort = await import('./ort/ort.wasm.min.mjs');
  ort.env.wasm.numThreads = 1; if (!opts.node) ort.env.wasm.wasmPaths = new URL('./ort/', import.meta.url).href;
  let bytes = opts.model; // tests hand the file over
  if (!bytes) {
    const box = await caches.open('pj-voice').catch(() => null);
    const kept = box && await box.match(url);
    if (kept) bytes = await kept.arrayBuffer();
    else {
      const res = await fetch(url); if (!res.ok) throw new Error('voice ' + res.status);
      const list = []; let got = 0;
      for (const r = res.body.getReader(); ;) { const { done, value } = await r.read(); if (done) break; list.push(value); got += value.length; progress && progress(Math.min(1, got / size)); }
      const blob = new Blob(list); bytes = await blob.arrayBuffer();
      if (box) await box.put(url, new Response(blob)).catch(() => {});
    }
  }
  return { ort, session: await ort.InferenceSession.create(new Uint8Array(bytes)) };
}
