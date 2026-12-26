const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const folder = path.resolve(".jekyll-cache/visual-qa/horizon");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
fs.mkdirSync(folder, { recursive: true });
const body = require("node:child_process").execFileSync("git", ["show", "516e79278:assets/js/home-scene/haze.mjs"], { encoding: "utf8" });
async function run(flag, walk) {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 730 }, timezoneId: "America/Los_Angeles", reducedMotion: "reduce" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", {
      urls: ["*://*:35729/livereload.js*", "*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"],
    });
    await page.clock.setFixedTime(new Date("2026-12-06T15:42:00-08:00"));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error" && /shader|webgl|uncaught/.test(e.text().toLowerCase())) errors.push(e.text().slice(0, 140));
    });
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route("**/home-scene/routine.mjs*", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: pinArrivalAvatar(await res.text(), "lizard") });
    });
    if (flag === "original")
      await page.route("**/home-scene/haze.mjs*", async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, body });
      });
    await page.goto(base + "/?scene-lab=1&sound=0&" + flag, { waitUntil: "load" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 95000 });
    await host.scrollIntoViewIfNeeded();
    await page.locator("[data-world-fullscreen]").click();
    await page.waitForFunction(() => Boolean(document.querySelector("[data-home-desk-scene]").getSceneEvidence().fullscreen));
    const canvas = host.locator("canvas.home-desk-corner-canvas");
    if (walk) {
      await canvas.press("v");
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk?.placed, null, { timeout: 40000 });
    }
    const views = walk
      ? [0.07, -0.09, 0.0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12].map((yaw) => ({ position: [0.25, 2.6, 12.7], yaw: Math.PI + yaw, pitch: -0.15 }))
      : [
          { target: [-0.35, 2.95, -4.5], yaw: 0.073, pitch: 0.15, radius: 8.3, fov: 56 },
          { target: [0.3, 3.65, -4.5], yaw: 0, pitch: 0.08, radius: 9.9, fov: 47 },
        ];
    for (const [index, view] of views.entries()) {
      if (walk) {
        await page.waitForFunction((v) => document.querySelector("[data-home-desk-scene]").setLabWalk(v), view, { timeout: 50000, polling: 250 });
        await page.waitForTimeout(index === 0 ? 5000 : 700);
      } else {
        await host.evaluate((e, v) => e.setLabCamera(v), view);
        await page.waitForTimeout(1200);
      }
      const profile = await host.evaluate((e) => {
        const s = e.getSceneEvidence(),
          gl = e.querySelector("canvas").getContext("webgl2"),
          g = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          view: s.currentRoom,
          camera: s.camera,
          gl: g && gl.getParameter(g.UNMASKED_RENDERER_WEBGL),
          draws: s.drawCalls,
          frames: s.frames,
          width: s.canvasWidth,
          height: s.canvasHeight,
          cache: s.loading.lightCache?.state,
          quality: s.quality,
          haze: s.rendering.haze,
        };
      });
      const name = (walk ? "arch-" : "close-") + flag + "-" + index;
      if (index === 0) console.log(name, profile.view, profile.width, profile.height, profile.draws, profile.cache, errors.length);
      fs.writeFileSync(path.join(folder, name + ".json"), JSON.stringify({ view, profile, errors }, null, 2));
      await canvas.screenshot({ path: path.join(folder, name + ".png") });
      assert.deepEqual(errors, []);
      assert.ok(profile.draws > 0 && profile.haze.volume.plan.dust && profile.cache === "restored");
    }
  } finally {
    await browser.close();
  }
}

const { PNG } = require("pngjs");
function read(file) {
  const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(folder, file + ".png")));
  return {
    width,
    height,
    data,
    value: (x, y) => {
      let k = 4 * (x + y * width);
      return data[k] * 0.2126 + data[k + 1] * 0.7152 + data[k + 2] * 0.0722;
    },
  };
}
const q = (v, f) => v.sort((a, b) => a - b)[Math.floor(f * (v.length - 1))];
function stats(image, x0, y0, x1, y1) {
  let h = [],
    v = [],
    mean = 0;
  const at = image.value;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const p = at(x, y);
      mean += p;
      h.push(Math.abs(p - 0.5 * (at(x - 4, y) + at(x + 4, y))));
      v.push(Math.abs(p - 0.5 * (at(x, y - 4) + at(x, y + 4))));
    }
  return [mean / h.length, q(h, 0.9), q(v, 0.9)].map((x) => x.toFixed(2)).join(" ");
}

(async () => {
  for (const flag of ["original", "current"]) {
    for (const walk of [false, true]) await run(flag, walk);
    const frame = read("close-" + flag + "-0");
    console.log(flag, "sky", stats(frame, 540, 220, 1010, 263), "sea", stats(frame, 540, 328, 1010, 372));
  }
  for (const [prefix, count] of [
    ["arch-", 9],
    ["close-", 2],
  ])
    for (let i = 0; i < count; i++) {
      const records = ["original", "current"].map(
        (flag) => JSON.parse(fs.readFileSync(path.join(folder, prefix + flag + "-" + i + ".json"), "utf8")).profile
      );
      for (const key of ["view", "camera", "width", "height"]) assert.deepEqual(records[0][key], records[1][key]);
    }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
