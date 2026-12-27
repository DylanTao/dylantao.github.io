// A simulated touch viewport, with the actual scene and its collision field.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process");
const base = "http://127.0.0.1:8080",
  label = process.argv[2] || "current",
  out = process.env.OUT || ".jekyll-cache/visual-qa/shallows";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const errors = [];
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 884 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    p.on("console", (m) => {
      if (/warning X4000/.test(m.text())) console.log("Compiler warning", m.text().split("\n")[0]);
      if (/shader error|VALIDATE_STATUS|error: 0:|failed to compile|invalid operation/i.test(m.text())) {
        console.log(m.text().slice(-760));
        errors.push("shader");
      }
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await p.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await p.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await p.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const f = new URL(r.request().url()).pathname.slice(1);
      if (!fs.existsSync(f)) return r.continue();
      let s =
        label === "before" && /walk-(controls|flight)\.mjs$/.test(f)
          ? cp.execFileSync("git", ["show", "f6c245f56:" + f], { encoding: "utf8" })
          : fs.readFileSync(f, "utf8");
      if (f.endsWith("/controller.mjs"))
        s = s.replace("walk: walkMode?.evidence() ?? null,", "walk: walkMode?.evidence() ?? null, walkBusy: walkMode?.busy,");
      return r.fulfill({ body: s, contentType: "text/javascript" });
    });
    await p.goto(base + "/?scene-lab=1&sound=0", { waitUntil: "domcontentloaded" });
    const tap = async (q) => p.locator(q).first().tap({ timeout: 9000 });
    const scene = p.locator("[data-home-desk-scene]");
    const wait = (ms) => p.waitForTimeout(ms);
    const shot = (name) => p.screenshot({ path: path.join(out, label + "-" + name + ".png") });
    const info = async (tag) => {
      const v = await scene.evaluate((e) => {
        const { walk: w, walkBusy, underwater: u } = e.getSceneEvidence();
        return [
          w.position.map((x) => +x.toFixed(3)),
          w.wet,
          w.swim,
          w.eye,
          u?.submerged,
          u?.depth,
          u?.floor,
          walkBusy,
          document.querySelector("[data-world-dive]").hidden,
        ];
      });
      console.log(tag, JSON.stringify(v));
      return v;
    };
    await tap('[data-home-desk-mode="3d"]');
    await scene.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 165000 });
    console.log("ready");
    await wait(900);
    await scene.scrollIntoViewIfNeeded();
    await shot("room");
    await tap("[data-world-fullscreen]");
    await wait(800);
    await shot("full");
    const places = p.locator("[data-world-places]").first();
    await places.evaluate((e) => (e.open = true));
    await tap('[data-world-destination="entrance"]');
    await places.evaluate((e) => (e.open = false));
    await wait(1400);
    await tap("[data-world-walk]");
    await p.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
      timeout: 69000,
    });
    await wait(1300);
    await shot("entry");
    const stand = (z) => scene.evaluate((e, z) => e.setLabWalk({ position: [-6, null, z], yaw: Math.PI, pitch: -0.24 }), z);
    for (const z of [-22]) {
      if (!(await stand(z))) continue;
      await wait(920);
      const state = await info("standing");
      if (state[1] && !state[8]) break;
    }
    await scene.locator("canvas").first().focus();
    await p.keyboard.down("KeyW");
    try {
      await p.waitForFunction(() => !document.querySelector("[data-world-dive]").hidden, null, { timeout: 20000 });
    } finally {
      await p.keyboard.up("KeyW");
    }
    await wait(1400);
    await shot("shore");
    await info("shore");
    await tap("[data-world-dive]");
    await wait(5000);
    await shot("submerged");
    console.log(
      "Surface",
      await p
        .locator("[data-world-dive]")
        .first()
        .evaluate((e) => {
          const s = getComputedStyle(e);
          return [s.color, s.backgroundColor, s.width, s.height];
        })
    );
    const below = await info("dive");
    await wait(1000);
    const hold = await info("hold");
    await tap("[data-world-dive]");
    await wait(1300);
    await shot("air");
    await wait(3700);
    await shot("back");
    const back = await info("surface");
    if (!below[4] || !hold[4] || (label !== "before" && hold[7]) || back[4] || errors.length)
      throw Error("unexpected round trip " + JSON.stringify(errors));
  } catch (e) {
    await b
      .contexts()[0]
      .pages()[0]
      .screenshot({ path: path.join(out, label + "-failure.png") });
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
