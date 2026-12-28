// Run from the repository root against the Docker preview. Each visit gets a fresh browser.
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const out = path.resolve(process.env.OUT || ".jekyll-cache/visual-qa/crown-check");
fs.mkdirSync(out, { recursive: true });
const weather = process.argv[2] || "clear";
assert(["clear", "rain", "marine"].includes(weather));
const cameraEye = [-11.8569, 1.9, -44.6136];
const pose = () => {
  const eye = cameraEye,
    target = [3, 2.7, -2.4];
  const [x, y, z] = eye.map((n, i) => n - target[i]);
  return { target, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: 38, free: true };
};
async function capture(browser, width) {
  const height = (width * 9) / 16;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.clock.setFixedTime(new Date("2026-06-21T19:40:00-07:00"));
  await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));

  let requests = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.endsWith("/palm-crown.mjs")) requests++;
  });
  await page.goto(base + "/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed&weather=" + weather, {
    waitUntil: "domcontentloaded",
  });
  await page.locator("[data-home-desk-scene]").evaluate((e) => {
    e.dataset.avatar = "lizard";
  });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
  console.log("Home ready.", width);
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.labScene?.collisionGrid()?.ready, null, { timeout: 120000 });
  await page
    .locator('[data-world-room="outside"]')
    .first()
    .evaluate((b) => b.click());
  await page.waitForTimeout(1800);
  await scene.evaluate((e, v) => e.setLabCamera(v), pose());
  await page.waitForTimeout(3600);

  const state = () =>
    scene.evaluate((e) => {
      const s = e.getSceneEvidence();
      const gl = e.querySelector("canvas").getContext("webgl2");
      return {
        draws: s.drawCalls,
        triangles: s.triangles,
        frames: s.frames,
        room: s.currentRoom,
        avatar: s.avatarId,
        coverage: s.rendering.haze.crown,
        msaa: s.rendering.msaaSamples,
        rain: s.simulation.rain.intensity,
        drops: s.simulation.rain.drops,
        wind: s.simulation.wind.coast.seconds,
        bytes: s.quality.memoryBytes,
        mirror: s.ecology.water.reflection.active,
        camera: s.camera,
        size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        renderer: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
        gl: gl.getError(),
      };
    });
  const inspect = async (label) => {
    const result = await state();
    console.log(label, JSON.stringify(result));
    assert.equal(result.gl, 0);
    assert(result.draws > 0 && result.triangles > 100000);
    fs.writeFileSync(path.join(out, weather + "-" + label + ".json"), JSON.stringify(result, null, 2));
    return result;
  };
  const wide = pose();
  // The coast arrives with a transparent fade. Start the paired wind
  // samples after the opaque mesh replaces it, even on a cold visit.
  if (weather !== "rain") {
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().rendering.haze.crown?.coverage > 0.9, null, {
      timeout: 45000,
    });
  }
  const far = await inspect("far");
  assert.deepEqual(far.size, [width, height]);
  assert(/nvidia/i.test(far.renderer) && far.msaa === 0 && far.mirror && far.room === "outside" && far.avatar === "lizard");
  const shot = (name) => page.screenshot({ path: path.join(out, weather + "-" + name + ".png") });
  await shot("opening");
  await page.waitForFunction((n) => document.querySelector("[data-home-desk-scene]").getSceneEvidence().frames >= n + 8, far.frames, {
    timeout: 45000,
  });
  const later = await inspect("later");
  await shot("later");
  assert(later.wind > far.wind);
  if (weather === "rain") {
    assert(later.rain > 0 && later.drops > 0 && !requests && !later.coverage);
  } else {
    assert(requests === 1 && far.coverage?.coverage > 0.9 && later.coverage.draws > far.coverage.draws && !later.coverage.disabled);
    await scene.evaluate((e, p) => e.setLabCamera({ ...p, radius: p.radius * 0.66 }), wide);
    await page.waitForTimeout(1600);
    assert.equal((await inspect("near")).coverage.coverage, 0);
    await scene.evaluate((e, v) => e.setLabCamera(v), wide);
    await page.waitForTimeout(1600);
    assert((await inspect("return")).coverage.coverage > 0.9);
  }
  await page.getByRole("button", { name: "Back to the site", exact: true }).click();
  await page.waitForFunction(() => !document.querySelector("[data-home-artifact-stage]").classList.contains("is-world-immersive"));
  await page.waitForTimeout(1850);
  const small = await inspect("embed");
  assert.equal(small.coverage?.size ?? 0, 0);
  assert.equal(small.msaa, 4);
  assert.deepEqual(errors, []);
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    await capture(browser, 3840);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
