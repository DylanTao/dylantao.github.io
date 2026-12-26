// Measure the rendered site's synchronous JS calls. No method is skipped or simulated.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const { pinArrivalAvatar } = require("../../../../bin/coastal_probe_avatar.cjs");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080/";
const transitions = process.argv.includes("--transitions");
const output = ".jekyll-cache/visual-qa/duvet" + (transitions ? "-transitions" : "");
fs.mkdirSync(output, { recursive: true });
const data = { modules: {}, runs: [], errors: [] };
function rewrite(source, pattern, replacement) {
  const matches = source.match(pattern);
  assert.equal(matches?.length, 1, String(pattern));
  return source.replace(pattern, replacement);
}
function instrument(source, name) {
  if (name === "routine.mjs") return pinArrivalAvatar(source, "lizard");
  if (name === "controller.mjs") {
    source = rewrite(
      source,
      /if\(\w+\.dataset\.animation==="sleep"\|\|\w+\.size\)breatheBedding\((\w+),(\w+)\);/g,
      (call, moving, delta) => "globalThis.__cloth.begin(" + moving + "," + delta + ");" + call + "globalThis.__cloth.end('cover');"
    );
    return rewrite(
      source,
      /(\w+\?\.step\(\{delta:[^{}]*doors:[^{}]*\}\);)(\w+\?\.step\(\{delta:[^{}]*\}\);)/g,
      "globalThis.__cloth.start();$1globalThis.__cloth.end('facade');globalThis.__cloth.start();$2globalThis.__cloth.end('shades');globalThis.__cloth.finish();"
    );
  }
  source = rewrite(
    source,
    /(if\(!\w+\.advance\([^)]*\)\)return false;)(\w+\.write\(\w+\.array\);\w+\.needsUpdate=true;)(\w+\.geometry\.computeVertexNormals\(\);)/g,
    "globalThis.__cloth.start();$1globalThis.__cloth.end('advance');globalThis.__cloth.start();$2globalThis.__cloth.end('write');globalThis.__cloth.start();$3globalThis.__cloth.end('normals');"
  );
  return rewrite(
    source,
    /reset\(\)\{if\(!\w+\)return;\w+\.reset\(\);[^{}]*\.geometry\.computeVertexNormals\(\);/g,
    "$&globalThis.__cloth.row.resets++;"
  );
}
(async () => {
  const browser = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "no-preference",
      timezoneId: "America/Los_Angeles",
      deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(60000);
    page.on("pageerror", (e) => data.errors.push(e.message));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname.split("/").pop();
      if (url.origin !== new URL(base).origin) return route.abort();
      if (!["routine.mjs", "controller.mjs", "bedding-breath.mjs"].includes(name)) return route.continue();
      const response = await route.fetch(),
        original = await response.text();
      data.modules[name] = crypto.createHash("sha256").update(original).digest("hex");
      const body = instrument(original, name);
      return route.fulfill({ response, body });
    });
    await page.addInitScript(() => {
      const Native = Date,
        fixed = Native.parse("2026-10-15T05:00:00-07:00");
      window.Date = new Proxy(Native, {
        construct(t, a) {
          return new Native(...(a.length ? a : [fixed]));
        },
        get(t, key) {
          return key === "now" ? () => fixed : t[key];
        },
      });
      window.__cloth = {
        rows: [],
        begin(moving, delta) {
          this.row = { moving, delta, advance: 0, write: 0, normals: 0, updates: 0, resets: 0, facade: 0, shades: 0, cover: 0 };
          this.first = performance.now();
        },
        start() {
          this.t = performance.now();
        },
        end(field) {
          const end = performance.now();
          this.row[field] += end - (field === "cover" ? this.first : this.t);
          if (field === "normals") this.row.updates++;
        },
        finish() {
          this.rows.push(this.row);
        },
      };
    });
    await page.goto(base, { waitUntil: "load" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 120000 });
    const state = () =>
      scene.evaluate((el) => {
        const s = el.getSceneEvidence(),
          gl = el.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2");
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          room: s.currentRoom,
          activity: el.dataset.animation,
          avatar: s.avatarId,
          renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          rows: window.__cloth.rows.length,
        };
      });
    data.browser = browser.version();
    const arrival = await state();
    console.log("arrival", arrival);
    assert.equal(arrival.avatar, "lizard");
    if (arrival.activity !== "sleep") await page.locator("[data-world-activity]").selectOption("sleep", { force: true });
    await page.waitForFunction(() => window.__cloth.rows.some((r) => r.updates));
    const dump = () => fs.writeFileSync(output + "/runs.json", JSON.stringify(data, null, 2));
    async function sample(label, seconds, action) {
      const begin = await state();
      const start = await page.evaluate(() => {
        window.__cloth.rows.length = 0;
        return performance.now();
      });
      if (action) await action();
      await page.waitForTimeout(seconds * 1000);
      const measured = await page.evaluate((start) => ({ ms: performance.now() - start, rows: window.__cloth.rows }), start);
      const end = await state();
      data.runs.push({ label, begin, end, ...measured });
      dump();
      console.log(label, begin.room, end.room, end.activity, measured.rows.length, measured.rows.filter((x) => x.updates).length);
    }
    const pause = () => page.locator("[data-world-pause]").evaluate((el) => el.click());
    const room = async (id) => {
      await page.locator('[data-world-destination="' + id + '"]').evaluate((el) => el.click());
      await page.waitForFunction((id) => document.querySelector("[data-home-desk-scene]").getSceneEvidence().currentRoom === id, id);
    };
    await sample("warmup", 5);
    await scene.locator("canvas.home-desk-corner-canvas").screenshot({ path: output + "/sleep.png" });
    await sample("sleep", 9);
    const change = async (label, action) => (transitions ? sample(label, 0.6, action) : action());
    await change("pause-click", pause);
    await sample("paused", 4);
    await change("resume-click", pause);
    await sample("resumed", 9);
    await change("study-click", () => room("study"));
    await sample("study", 6);
    await change("sleep-click", () => room("sleep"));
    await sample("return", 9);
    await change("motion-change", () => page.emulateMedia({ reducedMotion: "reduce" }));
    await sample("reduced", 4);
    assert.deepEqual(data.errors, []);
  } finally {
    fs.writeFileSync(output + "/runs.json", JSON.stringify(data, null, 2));
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
