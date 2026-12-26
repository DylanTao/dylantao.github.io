// Compare the water solver in Chromium without animation or rendering in the timed interval.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const dir = path.resolve(".jekyll-cache/visual-qa/water-clock");
fs.mkdirSync(dir, { recursive: true });
async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const before = require("node:child_process").execFileSync("git", ["show", "ad2799a10:assets/js/home-scene/heightfield-water.mjs"], {
      encoding: "utf8",
    });
    await page.route(base + "/__bath__", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Bath solver</title>" }));
    await page.route("**/bath-original.mjs", (r) => r.fulfill({ contentType: "text/javascript", body: before }));
    await page.route("**/bath-current.mjs", (r) =>
      r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.argv[2] || "assets/js/home-scene/heightfield-water.mjs", "utf8") })
    );
    await page.goto(base + "/__bath__");
    const result = await page.evaluate(async () => {
      const methods = await Promise.all(["original", "current"].map(async (n) => (await import("/bath-" + n + ".mjs")).createHeightfieldWater));
      const contact = { x: 0.22, z: -0.2, vx: -0.13, vz: 0, submergence: 0.026, spread: 0.1 };
      const settings = { depth: 0.12747, obstacle: { x: 0, z: -0.1, radius: 0.17 } };
      function step(w, i, stroke) {
        if (i % 84 === 0) w.disturb({ x: -0.4, z: 0.3, amplitude: 0.0015, spread: 0.1 });
        w.advance(1 / 60, { contacts: stroke && i % 240 < 120 ? [contact] : [] });
      }
      function identical(a, b, label) {
        const x = new Uint32Array(a.buffer),
          y = new Uint32Array(b.buffer);
        if (x.length !== y.length) throw Error(label);
        for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) throw Error(label + " word " + j + " differs");
      }
      let frames = 0,
        maxHeightChange = 0;
      for (const [nx, nz, radius] of [
        [40, 40, 0.86],
        [35, 44, 0.86],
        [64, 64, 0.86],
        [40, 40, null],
      ]) {
        const [a, b] = methods.map((fn) => fn({ ...settings, nx, nz, radius }));
        const still = methods[0]({ ...settings, nx, nz, radius });
        for (let i = 0; i < 270; i++) {
          if (i === 134) for (const w of [a, b, still]) w.setObstacle(null);
          step(a, i, true);
          step(b, i, true);
          step(still, i, false);
          for (const key of ["u", "v", "h"]) identical(a.state[key], b.state[key], nx + " " + nz + " " + key + " " + i);
          identical(a.writeSurface(), b.writeSurface(), "texture " + i);
          if (nx === 40 && radius !== null && i < 120)
            for (let j = 0; j < a.state.h.length; j++) maxHeightChange = Math.max(maxHeightChange, Math.abs(a.state.h[j] - still.state.h[j]));
          frames++;
        }
      }
      const samples = [];
      for (const stroke of [false, true])
        for (let r = 0; r < 12; r++) {
          const t = [];
          for (const k of r % 2 ? [1, 0] : [0, 1]) {
            const w = methods[k](settings);
            const start = performance.now();
            for (let i = 0; i < 150; i++) step(w, i, stroke);
            t[k] = (performance.now() - start) / 150;
          }
          samples.push({ stroke, old: t[0], current: t[1] });
        }
      return { frames, maxHeightChange, samples };
    });
    assert.equal(result.frames, 1080);
    assert.ok(result.maxHeightChange > 0);
    fs.writeFileSync(path.join(dir, "browser.json"), JSON.stringify(result, null, 2));
    console.log(result.frames, "matched frames, peak hand difference mm", result.maxHeightChange * 1000);
    for (const m of [false, true]) {
      const s = result.samples.filter((r) => r.stroke === m);
      const median = (key) => {
        const t = s.map((r) => r[key]).sort((a, b) => a - b);
        return (t[5] + t[6]) / 2;
      };
      console.log(m, median("old"), median("current"), s.filter((r) => r.current < r.old).length, "faster pairs");
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
