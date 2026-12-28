const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { preparePage, collectRuntimeErrors, screenshotMetrics } = require(process.cwd() + "/test/visual/helpers.js");
// A live, native adapter check. Run from the project root with the local preview up.
const out = process.argv[2];
assert(out, "Pass a fresh output directory");
fs.mkdirSync(out, { recursive: true });
const luid = process.env.VISUAL_ADAPTER_LUID;
if (luid) assert.match(luid, /^-?\d+,\d+$/);
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", ...(luid ? ["--use-adapter-luid=" + luid] : [])] });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      timezoneId: "America/Los_Angeles",
      reducedMotion: "no-preference",
    });
    const errors = collectRuntimeErrors(p);
    p.on("pageerror", (e) => console.log("runtime", e.message));
    p.setDefaultTimeout(150000);
    await preparePage(p, "light");
    await p.clock.setFixedTime(new Date("2026-10-23T13:20:00-07:00"));
    await p.goto((process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080") + "/?detail-timing=1&quality=auto", { waitUntil: "load" });
    const start = p.locator('[data-home-desk-mode="3d"]'),
      menu = p.locator("[data-world-places]"),
      scene = p.locator("[data-home-desk-scene]");
    const open = async () => {
      await start.click();
      await p.waitForSelector("[data-home-desk-scene][data-scene-state=ready]");
    };
    const roof = async () => {
      await menu.locator("summary").click();
      await menu.locator('[data-world-destination="overview"]').click();
    };
    const evidence = () =>
      scene.evaluate((e) => {
        const s = e.getSceneEvidence(),
          c = e.querySelector("canvas.home-desk-corner-canvas"),
          gl = c.getContext("webgl2");
        return {
          device: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
          quality: s.quality.tier,
          pinned: s.quality.pinned,
          newCanvas: c !== window.lost,
          record: s.currentRecord,
          lift: s.roofLift.progress,
          overview: s.roofLift.overviewProgress,
          room: s.currentRoom,
          avatar: s.avatarId,
          ready: s.loading.streamedDetails.ready.length,
        };
      });
    await open();
    const before = await evidence();
    console.log("before", before);
    if (process.env.VISUAL_EXPECT_GPU) assert(before.device.includes(process.env.VISUAL_EXPECT_GPU), before.device);
    assert(!before.pinned);
    assert.equal(before.quality, "standard");
    await roof();
    // Lose the context inside the same animation turn as the roof, before the
    // browser can deliver the loss event. An already queued draw may still run.
    const lost = await (
      await p.waitForFunction(
        () => {
          const el = document.querySelector("[data-home-desk-scene]");
          if (!el.getSceneEvidence || el.dataset.sceneState === "failed") throw Error("lost early");
          const r = el.getSceneEvidence().roofLift;
          if (!(r.overviewProgress > 0 && r.overviewProgress < 1)) return false;
          const c = (window.lost = el.querySelector("canvas.home-desk-corner-canvas")),
            gl = c.getContext("webgl2");
          gl.getExtension("WEBGL_lose_context").loseContext();
          return r.overviewProgress;
        },
        null,
        { polling: "raf", timeout: 120000 }
      )
    ).jsonValue();
    console.log("loss during roof", lost);
    await p.waitForSelector('[data-home-artifact-stage][data-desk-mode="2d"]');
    await p.locator("#home-profile-image-container").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => sessionStorage.getItem("sirui-scene-quality-cap")), "low");
    await open();
    const retry = await evidence();
    console.log("retry", retry);
    assert.equal(retry.device, before.device);
    assert(retry.newCanvas);
    assert.equal(retry.quality, "low");
    assert.equal(retry.pinned, false);
    assert.equal(retry.record, before.record);
    assert.equal(retry.avatar, before.avatar);
    await roof();
    await p.waitForFunction(
      () => {
        const el = document.querySelector("[data-home-desk-scene]");
        if (!el.getSceneEvidence || el.dataset.sceneState === "failed") throw Error("retry context lost");
        const r = el.getSceneEvidence().roofLift;
        return el.dataset.room === "overview" && r.progress === 1 && r.overviewProgress === 1 && r.moving === 0;
      },
      null,
      { polling: 100, timeout: 120000 }
    );
    const after = await evidence();
    assert.equal(after.ready, 11);
    assert(after.avatar && after.avatar === before.avatar);
    assert.equal(after.quality, "low");
    assert.equal(after.room, "overview");
    const pixels = screenshotMetrics(await scene.locator("canvas.home-desk-corner-canvas").screenshot({ path: path.join(out, "restored.png") }));
    const report = { before, lost, retry, after, pixels, errors };
    console.log(report);
    fs.writeFileSync(path.join(out, "restored.json"), JSON.stringify(report, null, 2));
    assert(lost > 0 && lost < 1);
    assert(pixels.uniqueColors > 128 && pixels.luminanceVariance > 12);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
