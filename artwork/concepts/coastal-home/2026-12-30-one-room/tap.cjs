const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:8080/";
const out = process.env.OUT || ".jekyll-cache/visual-qa/one-room";
const label = process.argv[2] || "final";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem("coastal-home-visited", "1");
      Object.defineProperty(document, "fullscreenEnabled", { value: false });
      window.activations = [];
      window.arrivals = 0;
    });
    await p.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    let release,
      releaseIndex,
      imports = 0,
      models = 0;
    const gate = new Promise((r) => (release = r)),
      index = new Promise((r) => (releaseIndex = r));
    await p.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await p.route("**/assets/js/home.js*", (r) => r.fulfill({ path: "assets/js/home.js", contentType: "text/javascript" }));
    await p.route("**/assets/js/home-scene/controller.mjs*", async (r) => {
      imports++;
      await gate;
      const code = fs
        .readFileSync("assets/js/home-scene/controller.mjs", "utf8")
        .replace("async setVisible(value) {", "async setVisible(value) { window.activations.push(value);")
        .replace(/(await initialize\(\);[\s\S]*?)(resize\(\);\s*resumeRoutine\(\);)/, "$1window.arrivals++;$2");
      return r.fulfill({ body: code, contentType: "text/javascript" });
    });
    await p.route("**/assets/models/home/manifest.json*", async (r) => {
      await index;
      await r.continue().catch(() => {});
    });
    p.on("request", (r) => {
      if (r.url().includes("/home-shell.glb")) models++;
    });
    await p.goto(base + "?sound=0", { waitUntil: "domcontentloaded" });
    const tap = async (m) =>
      p
        .locator('[data-home-desk-mode="' + m + '"]')
        .first()
        .tap({ timeout: 10000 });
    const scene = p.locator("[data-home-desk-scene]").first();
    await tap("3d");
    await tap("2d");
    await tap("3d");
    await tap("3d");
    release();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.loadingStage === "home", null, { timeout: 45000 });
    await tap("2d");
    releaseIndex();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().loading.waitingForReturn, null, {
      timeout: 20000,
    });
    assert.equal(models, 0);
    await tap("3d");
    await scene.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 135000 });
    await p.waitForTimeout(850);
    const result = {
      imports,
      models,
      errors,
      ...(await p.evaluate(() => ({
        activations,
        arrivals,
        actors: document.querySelector("[data-home-desk-scene]").getSceneEvidence().actorCount,
      }))),
    };
    console.log(JSON.stringify(result));
    await p.screenshot({ path: path.join(out, label + "-opened.png") });
    await p.locator("[data-world-fullscreen]").first().tap();
    await p.waitForTimeout(330);
    await p.screenshot({ path: path.join(out, label + "-room.png") });
    await p.goBack({ waitUntil: "commit", timeout: 4000 }).catch(() => {});
    await p.waitForFunction(() => !document.querySelector("[data-home-artifact-stage]").classList.contains("is-world-immersive"), null, {
      timeout: 3000,
    });
    if (label !== "before") assert.deepEqual(result, { imports: 1, models: 1, errors: [], activations: [true, false, true], arrivals: 1, actors: 1 });
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
