const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(".jekyll-cache/visual-qa/cel-timing"),
  tag = process.argv[2] || "current";
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    let release,
      requests = 0;
    const gate = new Promise((resolve) => (release = resolve));
    const page = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.clock.setFixedTime(new Date("2026-10-01T13:30:00-07:00"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/hinterland\.glb/, async (r) => {
      requests++;
      if (requests === 1) {
        await gate;
        if (process.argv[3] === "fail") return r.abort();
      }
      return r.continue();
    });
    if (tag === "base" || process.env.WORK)
      await page.route(/\/assets\/js\/home-scene\/(far-field|controller)\.mjs(?:\?|$)/, (r) =>
        r.fulfill({
          body:
            tag === "base"
              ? require("node:child_process").execFileSync("git", ["show", "01234bedb:" + new URL(r.request().url()).pathname.slice(1)])
              : fs.readFileSync("." + new URL(r.request().url()).pathname),
          contentType: "text/javascript",
        })
      );
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&sound=0", { waitUntil: "load" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 180000 });
    const controls = page.locator("[data-world-lab]");
    if (!(await controls.evaluate((e) => e.open))) await controls.locator("summary").first().click();

    assert.equal(requests, 0);
    const choose = async (id) => {
      const btn = page.locator('[data-world-room="' + id + '"]').first();
      await btn.click();
    };
    await choose("outside");
    const canvas = scene.locator("canvas").first();
    await canvas.scrollIntoViewIfNeeded();
    const read = () =>
      scene.evaluate((e) => {
        const a = e.getSceneEvidence();
        return { near: a.ecology.farField.near, camera: a.camera, preview: a.loading?.coastPreview };
      });
    const snap = async (name) => {
      await page.waitForTimeout(850);
      const a = await read();
      if (tag !== "base") {
        assert.equal(a.preview > 0, !name.startsWith("full"));
        if (name === "low") assert.ok(a.camera[1] > 10, "camera clears the north bluff");
      }
      console.log(name, requests, JSON.stringify(a).slice(-350));
      await canvas.screenshot({ path: path.join(out, tag + "-" + name + ".png") });
    };
    const camera = async (yaw, pitch = 0.37, radius = 160) => {
      await scene.evaluate((e, p) => e.setLabCamera(p), { target: [3, -0.2, -2.4], yaw, pitch, radius });
    };
    const views = async (key) => {
      for (const [name, yaw, pitch, radius, minimum] of [
        ["inland", 0, 0, 120, 16.8],
        ["dip", 0, -0.2, 140, 16],
        ["north", Math.PI / 2, 0, 73, 11.3],
        ["offshore", Math.PI, 0, 140, -1],
      ]) {
        await scene.evaluate((e, p) => e.setLabCamera(p), { target: [3, -0.2, -2.4], yaw, pitch, radius, free: false });
        await snap(key + name);
        if (tag !== "base") {
          const { camera } = await read();
          assert.ok(camera[1] >= minimum, name + " eye " + camera[1]);
          if (name === "offshore") assert.ok(camera[1] < 1, "open water keeps its low orbit");
        }
      }
      for (const [i, params] of [[3.48], [1.3, 0.52, 115], [3.4, 0.1], [4.1, 0.67, 196], [0.22, 0.62, 200], [5.1, 0.25, 90]].entries()) {
        await camera(...params);
        await snap(key + i);
      }
    };
    await page.waitForTimeout(3500);
    await scene.evaluate((e) => e.setLabCamera({ target: [3, 0, 0], yaw: 1.42, pitch: 0.02, radius: 92, free: false }));
    await snap("low");
    await views("waiting");
    release();
    assert.equal(requests, 1);
    if (process.argv[3] === "fail") {
      await page.waitForTimeout(3000);
      await camera(3.48);
      await snap("failed");
      await choose("study");
      await choose("outside");
      await canvas.scrollIntoViewIfNeeded();
    }
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.getSceneEvidence().ecology.farField.near?.complete, null, {
      timeout: 90000,
    });
    await page.waitForTimeout(1800);
    await views("full");
    console.log(errors);
    assert.equal(requests, process.argv[3] === "fail" ? 2 : 1);
    assert.deepEqual(errors, process.argv[3] === "fail" ? ["Failed to load resource: net::ERR_FAILED"] : []);
  } finally {
    await b.close();
  }
})();
