const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const { pinArrivalAvatar } = require("../../../../bin/coastal_probe_avatar.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  zlib = require("node:zlib"),
  assert = require("node:assert/strict");
const [variant, kind = "desktop"] = process.argv.slice(2);
const root = path.resolve(".jekyll-cache/visual-qa/walk", variant);
const outputs = path.join(root, kind + (process.env.SUFFIX || ""));
const cold = fs.readdirSync(root).filter((name) => name.endsWith(".mjs"));
const url = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080/";
const mobile = kind === "touch",
  hold = variant === "after" && (["delayed", "room"].includes(kind) || mobile);
const size = mobile ? [390, 1000] : kind === "tablet" ? [768, 1024] : kind === "laptop" ? [1280, 800] : [1440, 1000];
const info = { variant, kind, size, errors: [] };
const save = () => fs.writeFileSync(path.join(outputs, "result.json"), JSON.stringify(info, null, 2) + "\n");
function changed(a, b) {
  const p = PNG.sync.read(a),
    q = PNG.sync.read(b);
  assert.equal(p.width, q.width);
  assert.equal(p.height, q.height);
  let count = 0;
  for (let i = 0; i < p.data.length; i += 4)
    if (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]) > 36) count++;
  return +(count / p.height / p.width).toFixed(4);
}
(async () => {
  fs.mkdirSync(outputs, { recursive: true });
  const browser = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [] });
  try {
    const page = await browser.newPage({
      viewport: { width: size[0], height: size[1] },
      deviceScaleFactor: 1,
      hasTouch: mobile,
      isMobile: mobile,
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(90000);
    page.on("pageerror", (e) => info.errors.push(e.message));
    const requested = [];
    let release;
    const signal = new Promise((done) => (release = done));
    await page.route("**/*", async (route) => {
      const target = new URL(route.request().url());
      if (target.origin !== new URL(url).origin) return route.abort();
      const name = path.basename(target.pathname);
      if (name === "routine.mjs") {
        const response = await route.fetch();
        return route.fulfill({ response, body: pinArrivalAvatar(await response.text(), "lizard") });
      }
      if (cold.includes(name)) {
        requested.push(name);
        if (hold && name === "walk-controls.mjs") await signal;
        return route.fulfill({ body: fs.readFileSync(path.join(root, name)), contentType: "text/javascript; charset=utf-8" });
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      const Native = Date,
        fixed = Native.parse("2026-12-24T23:05:00Z");
      window.Date = new Proxy(Native, {
        apply() {
          return new Native(fixed).toString();
        },
        construct(T, args) {
          return new Native(...(args.length ? args : [fixed]));
        },
        get(T, k) {
          return k === "now" ? () => fixed : Reflect.get(T, k);
        },
      });
      performance.setResourceTimingBufferSize(2500);
      document.addEventListener(
        "click",
        (e) => {
          if (e.target.closest('[data-home-desk-mode="3d"]')) window.clickedAt = performance.now();
        },
        true
      );
      new MutationObserver(() => {
        if (!window.readyAt && document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready") window.readyAt = performance.now();
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-scene-state"] });
    });
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const scene = page.locator("[data-home-desk-scene]"),
      canvas = scene.locator("canvas.home-desk-corner-canvas"),
      fullscreen = page.locator("[data-world-fullscreen]"),
      walk = page.locator("[data-world-walk]");
    const evidence = () => scene.evaluate((el) => el.getSceneEvidence());
    const snap = async (name, loc = canvas) => {
      const bytes = await loc.screenshot();
      fs.writeFileSync(path.join(outputs, name + ".png"), bytes);
      return bytes;
    };
    info.before3d = requested.slice();
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.readyAt, null, { timeout: 150000 });
    info.first = await scene.evaluate((el) => {
      const s = el.getSceneEvidence(),
        c = el.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2"),
        ext = c.getExtension("WEBGL_debug_renderer_info");
      const requests = performance
        .getEntriesByType("resource")
        .filter((e) => e.startTime >= window.clickedAt && e.startTime <= window.readyAt && e.name.includes("/assets/js/home-scene/"));
      return {
        ready: Math.round(window.readyAt - window.clickedAt),
        js: requests.length,
        renderer: ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown",
        room: s.currentRoom,
        avatar: s.avatarId,
        dimensions: [s.canvasWidth, s.canvasHeight],
        destination: s.walk.destination,
      };
    });
    info.files = requested.slice();
    info.gzip = info.files.reduce((n, name) => n + zlib.gzipSync(fs.readFileSync(path.join(root, name)), { level: 8 }).length, 0);
    assert.equal(info.first.avatar, "lizard");
    assert.equal(info.before3d.length, 0);
    assert.equal(info.files.includes("walk-controls.mjs"), variant === "before");
    save();
    console.log(info.first, info.files, info.gzip);
    const a = await snap("arrival");
    if (["desktop", "delayed"].includes(kind)) {
      const box = await canvas.boundingBox(),
        x = box.x + box.width * 0.47,
        y = box.y + box.height * 0.57;
      const orbit = (await evidence()).cameraOrbit;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + box.width * 0.17, y + 24, { steps: 5 });
      await page.mouse.up();
      await page.waitForFunction(
        (yaw) => Math.abs(document.querySelector("[data-home-desk-scene]").getSceneEvidence().cameraOrbit.yaw - yaw) > 0.05,
        orbit.yaw
      );
      const b = await snap("drag");
      await canvas.focus();
      await page.keyboard.press("Equal");
      await page.keyboard.press("Equal");
      const z = await snap("zoom");
      info.motion = { drag: changed(a, b), zoom: changed(b, z) };
      assert(info.motion.drag > 0.02);
      assert(info.motion.zoom > 0.02);
      save();
    }
    if (!["tablet", "laptop"].includes(kind)) {
      if (kind === "room") {
        await page.locator("[data-world-places] summary").first().click();
        await page.locator('[data-world-destination="sleep"]').click();
        await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.destination === "sleep");
        assert.equal(requested.includes("walk-controls.mjs"), false);
      }
      if (mobile) await fullscreen.tap();
      else await fullscreen.click();
      await walk.waitFor({ state: "visible" });
      if (kind === "room") assert.match(await walk.innerText(), /Walk here/i);
      if (mobile) await walk.tap();
      else await page.keyboard.press("v");
      if (hold) {
        assert.equal(await walk.getAttribute("aria-busy"), "true");
        if (!mobile) {
          await page.keyboard.press("v");
          assert.equal(await walk.getAttribute("aria-busy"), null);
          await walk.click();
          assert.equal(await walk.getAttribute("aria-busy"), "true");
        }
        info.waiting = (await evidence()).walk;
        release();
      }
      await page.waitForFunction(
        () => {
          const s = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
          return s.active && s.ready && s.placed;
        },
        null,
        { timeout: 120000 }
      );
      const before = (await evidence()).walk;
      assert.equal(before.room, kind === "room" ? "sleep" : "outside");
      assert.equal(await walk.getAttribute("aria-pressed"), "true");
      await snap("walking", page);
      if (mobile) {
        const session = await page.context().newCDPSession(page);
        const input = (type, touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
        const sticks = await page.locator("[data-world-stick]").evaluateAll((nodes) =>
          nodes.map((el, id) => {
            const r = el.getBoundingClientRect();
            return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 };
          })
        );
        assert.equal(sticks.length, 2);
        await input("touchStart", sticks);
        sticks[0].y -= 36;
        sticks[1].x += 21;
        await input("touchMove", sticks);
        await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.distance > 0.15);
        await input("touchEnd", []);
      } else {
        await page.keyboard.down("w");
        await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.distance > 0.15);
        await page.keyboard.up("w");
      }
      const after = (await evidence()).walk;
      info.walk = {
        room: before.room,
        entry: before.position,
        joysticks: before.joysticks,
        meters: after.distance,
        turn: after.yaw - before.yaw,
        activeRequests: requested.slice(),
      };
      assert.equal(info.walk.activeRequests.filter((x) => x === "walk-controls.mjs").length, 1);
      if (mobile) assert(Math.abs(info.walk.turn) > 0.02);
      await page.keyboard.press("v");
      assert.equal((await evidence()).walk.active, false);
      await walk.click();
      assert.equal((await evidence()).walk.active, true);
      await page.locator("[data-world-exit]").click();
      await walk.waitFor({ state: "hidden" });
      assert.equal((await evidence()).walk.active, false);
      info.reenteredAndExited = true;
    }
    assert.deepEqual(info.errors, []);
    info.passed = true;
    console.log(info);
  } finally {
    save();
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
