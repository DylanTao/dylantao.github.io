// From repo root with Playwright installed: node path/to/sky-browser.cjs > sky-browser.json
// A local blank document and intercepted ES modules. No 3D renderer, network or scene startup.
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { chromium, webkit } = require(require.resolve("playwright", { paths: [process.cwd()] }));

const ref = "0e5c0ead26";
const origin = "http://localhost:8080";
const expected = "4ff3433942291ca7d7d91fa2acff169cba7233a960f7a2db8eed8ee175d79471";
const options = { expected, warmup: 4, measured: 20, batch: 32 };
const baseline = new Map(
  ["stars", "star-catalogue"].map((name) => {
    const path = "assets/js/home-scene/" + name + ".mjs";
    return [path, execFileSync("git", ["show", ref + ":" + path])];
  })
);

async function check(engine) {
  const browser = await engine.launch(
    engine === chromium
      ? { args: ["--disable-gpu", "--disable-webgl"] }
      : { env: { ...process.env, WEBKIT_DISABLE_COMPOSITING_MODE: "1", WEBKIT_DISABLE_DMABUF_RENDERER: "1" } }
  );
  try {
    const page = await browser.newPage();
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Sky decode</title>" });
      const match = url.pathname.match(/^\/(old|current)\/(assets\/js\/[\w./-]+\.m?js)$/);
      if (!match) return route.abort();
      const [, branch, path] = match;
      const body = (branch === "old" && baseline.get(path)) || readFileSync(path);
      return route.fulfill({ contentType: "text/javascript", body });
    });
    await page.goto(origin);
    const result = await page.evaluate(async ({ expected, warmup, measured, batch }) => {
      const modules = await Promise.all(["old", "current"].map((id) => import("/" + id + "/assets/js/home-scene/stars.mjs")));
      const median = (values) => {
        const sorted = values.sort((a, b) => a - b);
        return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      };
      let verified = 0;
      const pairs = [];
      // Alternate which module runs first. Retain every result until both clocks have stopped.
      for (let k = 0; k < warmup + measured; k++) {
        const outputs = new Array(2 * batch);
        const pair = [];
        for (const index of k % 2 ? [1, 0] : [0, 1]) {
          const decode = modules[index].decodeStars;
          const start = performance.now();
          for (let j = 0; j < batch; j++) outputs[batch * index + j] = decode();
          pair[index] = (performance.now() - start) / batch;
        }
        if (k >= warmup) pairs.push(pair);
        await Promise.all(
          outputs.map(async ({ count, direction, magnitude, colorIndex }) => {
            if (count !== 3249) throw new Error("Unexpected star count");
            const joined = new Float32Array(5 * count);
            joined.set(direction);
            joined.set(magnitude, 3 * count);
            joined.set(colorIndex, 4 * count);
            const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", joined));
            const hash = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
            if (hash !== expected) throw new Error("Sky hash mismatch: " + hash);
            verified++;
          })
        );
      }
      return {
        base64: Uint8Array.fromBase64 ? "native" : "atob",
        verified,
        oldMedianMs: median(pairs.map((p) => p[0])),
        currentMedianMs: median(pairs.map((p) => p[1])),
        pairedSpeedup: median(pairs.map(([a, b]) => a / b)),
        pairs,
      };
    }, options);
    return { engine: engine.name(), version: browser.version(), ...result };
  } finally {
    await browser.close();
  }
}

(async () => {
  const results = [];
  for (const engine of [chromium, webkit]) results.push(await check(engine));
  console.log(JSON.stringify({ ref, origin, ...options, results }, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
