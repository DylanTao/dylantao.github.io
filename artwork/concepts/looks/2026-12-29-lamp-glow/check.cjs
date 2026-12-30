// One cold context per failure. Do not use a slow network as a proxy for a phone.
const { chromium } = require("playwright"),
  fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = process.env.OUT;
const base = process.env.COASTAL_BASE_URL || "http://127.0.0.1:8080/";
async function check(b, mode) {
  const page = await b.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    timezoneId: "America/Los_Angeles",
    reducedMotion: "reduce",
  });
  const faults = [];
  let resolve,
    hits = 0,
    start,
    ms;
  const release = new Promise((r) => (resolve = r));
  await page.clock.setFixedTime(new Date("2026-12-07T17:12:00-08:00"));
  page.on("pageerror", (e) => faults.push(e.message));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
  await page.route(/\/postprocessing\/UnrealBloomPass\.js(?:\?|$)/, async (r) => {
    hits++;
    ms = Date.now() - start;
    if (mode === "missing" || mode === "before") return r.fulfill({ status: 503, contentType: "text/javascript", body: "" });
    if (mode === "stalled") await release;
    await r.continue().catch(() => {});
  });
  try {
    await page.goto(base + "?quality=standard&sound=0&look=realistic" + (mode === "off" ? "&bloom=0" : ""), { waitUntil: "domcontentloaded" });
    const host = page.locator("[data-home-desk-scene]");
    start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("[data-home-desk-scene]")?.dataset.sceneState), null, {
      timeout: 100000,
    });
    const elapsed = Date.now() - start;
    const state = await host.evaluate((e) => {
      const s = e.getSceneEvidence?.();
      return {
        status: e.dataset.sceneState,
        room: s?.currentRoom,
        activity: s?.activity,
        ready: s?.simulation?.lightField?.ready,
        bloom: s?.rendering?.bloom,
        cache: s?.simulation?.lightField?.cacheHit,
        frames: s?.frames,
      };
    });
    if (mode === "stalled") {
      const arrival = page.waitForResponse(/\/postprocessing\/UnrealBloomPass\.js(?:\?|$)/);
      resolve();
      assert((await arrival).ok());
      await page.waitForLoadState("networkidle");
      assert.equal(await host.evaluate((e) => e.getSceneEvidence().rendering.bloom), null);
    }
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(out, mode + ".png") });
    const result = { mode, ...state, hits, ms, elapsed, faults };
    console.log(JSON.stringify(result));
    await fs.writeFile(path.join(out, mode + ".json"), JSON.stringify(result));
    if (mode === "before") {
      assert.equal(state.status, "failed");
      return;
    }
    assert.equal(state.status, "ready");
    assert(state.ready && state.cache && state.frames);
    assert.equal(hits, mode === "off" ? 0 : 1);
    assert.equal(state.bloom?.strength ?? null, mode === "normal" ? 0.28 : null);
    assert.deepEqual(faults, []);
  } finally {
    resolve();
    await page.close();
  }
}
(async () => {
  await fs.mkdir(out, { recursive: true });
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    for (const mode of process.argv.slice(2)) await check(b, mode);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
