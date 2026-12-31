// node transfer.cjs > transfer.json with binary.cjs alongside and playwright on NODE_PATH.
// CPU-only, offline. Chunked collector copied from 2026-12-30-main-cliff/main-cliff.cjs.
console.log = (...args) => console.error(...args);
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { createHash } = require("node:crypto");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:8197";
const binary = require("./binary.cjs").localCollect;
// The flight harness injects this same function into scope alongside fs and assert.
const localCollect = new Function("fs", "assert", "return (" + binary.toString() + ");")(fs, assert);
async function collect(page) {
  const pieces = {};
  await page.route(base + "/__cliff/save/*", (r) => {
    const key = new URL(r.request().url()).pathname.split("/").pop();
    assert(/^[a-z0-9-]+$/.test(key));
    (pieces[key] ??= []).push(r.request().postDataBuffer());
    return r.fulfill({ status: 204 });
  });
  return async () => {
    await page.evaluate(async () => {
      for (const [key, x] of Object.entries(window.toSave)) {
        const v = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
        for (let j = 0; j < v.length; j += 4194304) {
          const res = await fetch("/__cliff/save/" + key, { method: "POST", body: v.subarray(j, j + 4194304) });
          if (!res.ok) throw Error(key);
        }
      }
      window.toSave = null;
    });
    const output = {};
    for (const key of Object.keys(pieces)) {
      output[key] = Buffer.concat(pieces[key]);
      delete pieces[key];
    }
    return output;
  };
}
function buffers() {
  const out = {},
    pixels = 1280 * 720;
  let x = 123456789;
  for (const [key, count, type] of [
    ["gl-lit", 4, Float32Array],
    ["gl-normal", 4, Float32Array],
    ["gl-depth", 1, Float32Array],
    ["gl-id", 1, Uint8Array],
  ]) {
    const buf = new ArrayBuffer(count * pixels * type.BYTES_PER_ELEMENT + 48);
    out[key] = new type(buf, 20, pixels * count);
    for (let j = 0, a = new Uint32Array(buf); j < a.length; j++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      a[j] = x;
    }
  }
  return out;
}
const median = (list) => {
  const s = list.slice().sort((a, b) => a - b);
  return (s[s.length >> 1] + s[(s.length - 1) >> 1]) / 2;
};
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--disable-gpu", "--disable-background-networking", "--disable-webgl"] });
  try {
    const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: "block", offline: true });
    const page = await context.newPage();
    await page.route("**/*", (r) => (r.request().url() === base + "/" ? r.fulfill({ body: "<body></body>", contentType: "text/html" }) : r.abort()));
    await page.goto(base + "/");
    const run = { post: await collect(page), blob: await localCollect(page) };
    await page.evaluate(new Function("window.samples=(" + buffers.toString() + ")()"));
    const expected = buffers(),
      sha = createHash("sha256");
    let bytes = 0;
    for (const v of Object.values(expected)) {
      sha.update(v);
      bytes += v.byteLength;
    }
    const pairs = [],
      warmup = {};
    for (let i = -1; i < 6; i++) {
      const pair = {};
      for (const method of i % 2 ? ["blob", "post"] : ["post", "blob"]) {
        await page.evaluate(() => {
          window.toSave = window.samples;
        });
        const begin = performance.now();
        const received = await run[method]();
        pair[method] = +(performance.now() - begin).toFixed(2);
        assert.deepEqual(Object.keys(received), Object.keys(expected));
        for (const [key, v] of Object.entries(expected)) {
          assert(received[key].equals(Buffer.from(v.buffer, v.byteOffset, v.byteLength)), key);
        }
      }
      if (i < 0) Object.assign(warmup, pair);
      else pairs.push(pair);
    }
    const med = (key) => median(pairs.map((p) => p[key]));
    const post = med("post"),
      blob = med("blob");
    const result = {
      browser: browser.version(),
      node: process.version,
      platform: process.platform,
      playwright: require("playwright/package.json").version,
      payloadBytes: bytes,
      payloadSHA256: sha.digest("hex"),
      verifiedTransfers: 14,
      fields: Object.keys(expected),
      warmupMs: warmup,
      pairsMs: pairs,
      medianMs: { post, blob },
      medianRatio: +(post / blob).toFixed(2),
    };
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
