// Run at the repository root. No audio is played and no files are served to visitors.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process");
const dir = process.env.OUT || ".jekyll-cache/visual-qa/pour-sound";
fs.mkdirSync(dir, { recursive: true });
const wasm = path.join(dir, "bubbles.wasm");
cp.execFileSync("rustc", [
  path.join(__dirname, "bubbles.rs"),
  "--target",
  "wasm32-unknown-unknown",
  "--crate-type",
  "cdylib",
  "-O",
  "-C",
  "panic=abort",
  "-C",
  "strip=symbols",
  "-o",
  wasm,
]);
const file = "assets/js/sound/gesture-foley.mjs";
const old = cp.execFileSync("git", ["show", "f6c245f56:" + file], { encoding: "utf8" }).replaceAll("\r", "");
const loop = (s) => s.slice(s.indexOf("  function bubbles("), s.indexOf("  // Coffee landing")).trim();
const direct = loop(old),
  a = direct.indexOf("      let phase"),
  b = direct.indexOf("\n    }\n    let peak", a);
if (a < 0 || b < 0) throw Error("source boundary");
const js = loop(fs.readFileSync(file, "utf8").replaceAll("\r", ""));
if (js === direct || !js.includes("Math.cos(shift)")) throw Error("expected the measured rotation in the working file");
const port = (rotate) =>
  direct.slice(0, a).replace("let state = seed;", "mix.reset(data.length);let state = seed;") +
  "mix.bubble(rate,pitch,damping,rise,level,start,length,wrap," +
  rotate +
  ");" +
  direct.slice(b).replace("let peak =", "data.set(new Float32Array(mix.memory.buffer,mix.output(),data.length));let peak =");
const variants = { direct, js, rust: port(false), rotation: port(true), delivered: port(true) };
const bytes = fs.readFileSync(wasm).toString("base64");
async function bench({ order, variants, bytes }) {
  const context = new OfflineAudioContext(1, 1, 48000),
    binary = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
  const pour = ["pour", 1.37, 300, 0.42, 3.4, true, 0x51f15e];
  const rate = 48000,
    out = {},
    makers = {};
  for (const key of order) {
    const make = new Function("context", "samples", "mix", variants[key] + "\n return bubbles");
    const t0 = performance.now();
    const loaded = key === "delivered" ? await (await fetch("/bubbles.wasm")).arrayBuffer() : binary;
    const tf = performance.now();
    const mix = key === "direct" || key === "js" ? null : new WebAssembly.Instance(new WebAssembly.Module(loaded)).exports;
    const render = (ctx) => make(ctx, new Map(), mix);
    const fn = render(context);
    const t1 = performance.now();
    fn(...pour);
    const t2 = performance.now();
    makers[key] = render;
    const start = performance.now();
    for (let j = 0; j < 2000; j++) fn(...pour);
    const cache = performance.now() - start;
    out[key] = { total: t2 - t0, fetch: tf - t0, setup: t1 - tf, loop: t2 - t1, cache, warm: [] };
  }
  for (let round = 0; round < 7; round++)
    for (const key of round % 2 ? [...order].reverse() : order) {
      const fn = makers[key](context),
        t = performance.now();
      fn(...pour);
      out[key].warm.push(performance.now() - t);
    }
  const checks = [];
  if (order.length === 1) return { out, checks };
  for (const hz of [32000, 44100, 48000, 96000]) {
    const ctx = new OfflineAudioContext(1, 1, hz);
    for (const args of [pour, ...[0, 1, 2].map((i) => ["drip" + i, 0.16, 2 + i, 1.1, 2.9, false, 0x2f6e2b + i * 977])]) {
      const ref = makers
        .direct(ctx)(...args)
        .getChannelData(0);
      for (const key of ["js", "rust", "rotation", "delivered"]) {
        const cur = makers[key](ctx)(...args).getChannelData(0);
        if (cur.length !== ref.length) throw Error("length");
        let peak = 0,
          sum = 0,
          count = 0;
        for (let i = 0; i < ref.length; i++) {
          const d = Math.abs(ref[i] - cur[i]);
          peak = Math.max(d, peak);
          sum += d * d;
          if (d) count++;
        }
        if (!Number.isFinite(peak)) throw Error("nonfinite");
        checks.push({ hz, kind: args[0], key, n: cur.length, peak, rms: Math.sqrt(sum / cur.length), count });
      }
    }
  }
  return { out, checks };
}
(async () => {
  const logs = [],
    keys = Object.keys(variants);
  const gz = require("node:zlib").gzipSync(fs.readFileSync(wasm));
  const server = require("node:http").createServer((req, res) => {
    if (req.url === "/bubbles.wasm") {
      res.writeHead(200, { "Content-Type": "application/wasm", "Content-Encoding": "gzip", "Cache-Control": "no-store" });
      res.end(gz);
    } else res.end("<!doctype html><title>Cold trial</title>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    const median = (items) => {
      items.sort((a, b) => a - b);
      return +(0.5 * (items[Math.floor((items.length - 1) / 2)] + items[Math.floor(items.length / 2)])).toFixed(4);
    };
    const launch = async (order) => {
      const browser = await chromium.launch();
      try {
        const p = await browser.newPage();
        await p.goto(origin);
        return await p.evaluate(bench, { order, variants, bytes });
      } finally {
        await browser.close();
      }
    };
    for (let i = 0; i < 10; i++) {
      const order = keys.slice(i % keys.length).concat(keys.slice(0, i % keys.length));
      if (i >= 5) order.reverse();
      const row = { order, out: {} };
      for (const key of order) Object.assign(row.out, (await launch([key])).out);
      logs.push(row);
      fs.writeFileSync(path.join(dir, "runs.json"), JSON.stringify(logs));
    }
    const all = await launch(keys);
    const summary = {};
    for (const key of keys) {
      const list = logs.map((l) => l.out[key]),
        checks = all.checks.filter((c) => c.key === key);
      if (key !== "direct" && (checks.length !== 16 || checks.some((c) => c.peak > 1e-6))) {
        throw Error("Missing samples or excessive deviation in " + key);
      }
      summary[key] = {
        coldMs: median(list.map((l) => l.total)),
        fetchMs: median(list.map((l) => l.fetch)),
        firstMs: median(list.map((l) => l.loop)),
        cache2000Ms: median(list.map((l) => l.cache)),
        setupMs: median(list.map((l) => l.setup)),
        warmMs: median(list.flatMap((l) => l.warm)),
        peak: Math.max(0, ...checks.map((c) => c.peak)),
        different: checks.reduce((s, x) => s + x.count, 0),
      };
    }
    fs.writeFileSync(path.join(dir, "runs.json"), JSON.stringify(logs));
    fs.writeFileSync(
      path.join(dir, "summary.json"),
      JSON.stringify({ summary, gzip: gz.length, bytes: fs.statSync(wasm).size, checks: all.checks }, null, 2)
    );
    console.table(summary);
  } finally {
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
