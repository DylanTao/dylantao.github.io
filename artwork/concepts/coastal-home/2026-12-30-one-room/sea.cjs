// A simulated touch viewport, with the actual scene and its collision field.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");

const base = "http://127.0.0.1:8080",
  label = process.argv[2] || "current",
  out = process.env.OUT || ".jekyll-cache/visual-qa/return";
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
    await p.addInitScript(() => Object.defineProperty(document, "fullscreenEnabled", { value: false }));
    await p.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await p.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await p.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const f = new URL(r.request().url()).pathname.slice(1);
      if (!fs.existsSync(f)) return r.continue();
      let s = fs.readFileSync(f, "utf8");
      if (f.endsWith("/controller.mjs")) s = s.replace("if (labEnabled) container.setLabWalk", "container.setLabWalk");
      return r.fulfill({ body: s, contentType: "text/javascript" });
    });
    await p.goto(base + "/?sound=0", { waitUntil: "domcontentloaded" });
    const tap = async (q) => p.locator(q).first().tap({ timeout: 9000 });
    const scene = p.locator("[data-home-desk-scene]");
    const wait = (ms) => p.waitForTimeout(ms);
    const checkSheet = async (open) => {
      const controls = ["[data-world-dive]", "[data-world-sticks]"];
      await p
        .locator("[data-world-places] nav")
        .first()
        .waitFor({ state: open ? "visible" : "hidden" });
      for (const selector of controls)
        await p
          .locator(selector)
          .first()
          .waitFor({ state: open ? "hidden" : "visible", timeout: 2500 });
    };
    const shot = (name) => p.screenshot({ path: path.join(out, label + "-" + name + ".png") });
    const info = async (tag) => {
      const v = await scene.evaluate((e) => {
        const { walk: w, underwater: u } = e.getSceneEvidence();
        return [
          w.position.map((x) => +x.toFixed(3)),
          w.wet,
          w.swim,
          w.eye,
          u?.submerged,
          u?.depth,
          u?.floor,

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
    await tap("[data-world-places] > summary");
    await tap('[data-world-destination="entrance"]');

    await wait(1400);
    await tap("[data-world-walk]");
    await p.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
      timeout: 69000,
    });
    await wait(1300);

    await p.waitForFunction(
      () => {
        const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
        return w.ready && w.placed && !w.provisional;
      },
      null,
      { timeout: 90000 }
    );
    const session = await p.context().newCDPSession(p);
    async function hold(direction, goal, timeout) {
      const r = await p.locator(".home-world-stick").first().boundingBox();
      const x = r.x + r.width * 0.5,
        y = r.y + r.height * 0.5;
      const touch = (type, dy) => session.send("Input.dispatchTouchEvent", { type, touchPoints: dy === null ? [] : [{ id: 0, x, y: y + dy }] });
      await touch("touchStart", 0);
      try {
        await touch("touchMove", direction * r.height * 0.45);
        await p.waitForFunction(goal, null, { timeout });
        return true;
      } catch (e) {
        if (e.name !== "TimeoutError") throw e;
        return false;
      } finally {
        await touch("touchEnd", null);
      }
    }
    for (const mode of ["dive"]) {
      const ok = await scene.evaluate((e) => e.setLabWalk({ position: [-6, null, -16], yaw: Math.PI, pitch: -0.35 }));
      if (!ok) throw Error("placement");
      await wait(850);
      await info(mode + " start");
      if (
        !(await hold(
          -1,
          () =>
            document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.position[2] < -28 &&
            !document.querySelector("[data-world-dive]").hidden,
          35000
        ))
      ) {
        await info("offshore");
        throw Error("failed to swim out");
      }
      await wait(400);
      await info("offshore");
      await tap("[data-world-dive]");
      await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().underwater?.submerged, null, {
        timeout: 18000,
      });
      await wait(450);
      await info(mode + " submerged");
      await shot(mode + "-submerged");
      for (const [width, height] of [
        [740, 360],
        [568, 320],
        [884, 390],
        [320, 568],
        [390, 884],
      ]) {
        await p.setViewportSize({ width, height });
        await wait(610);
        await shot("d" + width);
        console.log(width, await p.evaluate(() => [innerWidth, innerHeight]));
      }
      await tap("[data-world-places] > summary");
      await wait(510);
      await shot("sheet");
      await checkSheet(true);
      await p.setViewportSize({ width: 640, height: 320 });
      await wait(510);
      await shot("menu");
      await checkSheet(true);
      await tap("[data-world-places] > summary");
      await wait(520);
      await shot("back");
      await checkSheet(false);
      if (mode === "surface") {
        await tap("[data-world-dive]");
        await p.waitForFunction(() => !document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.swim, null, { timeout: 22000 });
        await info("surfaced");
      }
      const reached = await hold(
        1,
        () => {
          const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
          return w.position[2] > -14.4 && !w.wet && !w.swim;
        },
        41000
      );
      await wait(500);
      await info(mode + " end");
      await shot(mode + "-return");
      if (!reached && label !== "before") throw Error("still swimming at shore");
    }
    if (errors.length) throw Error(errors.join(" "));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
