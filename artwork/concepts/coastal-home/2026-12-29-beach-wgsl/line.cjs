// Run from repo root against the local Jekyll preview. Only the comparison
// page gets the switch. It affects the two sand primitives, never the water.
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const beach = require(path.resolve("assets/models/home/manifest.json")).beach;
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage({
      viewport: { width: 1024, height: 640 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      timezoneId: "America/Los_Angeles",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    await p.route("**/home-scene/coastal-surf-material.mjs*", async (r) => {
      const base = fs.readFileSync("assets/js/home-scene/coastal-surf-material.mjs", "utf8");
      const body = base
        .replace(
          "Object.assign(shader.uniforms, uniforms);",
          "Object.assign(shader.uniforms, uniforms);shader.uniforms.studySwash=(window.studySwash??={value:1});"
        )
        .replace(
          'shader.fragmentShader = "varying vec2 vCoastalSand;',
          'shader.fragmentShader = "uniform float studySwash;varying vec2 vCoastalSand;'
        )
        .replace("float sandWet=sandWave.a", "sandWaveWeight*=studySwash;float sandWet=sandWave.a");
      assert.equal(body.split("studySwash").length, 5);
      await r.fulfill({ body, contentType: "application/javascript" });
    });
    await p.clock.setFixedTime(new Date("2026-12-25T15:50:00-08:00"));
    await p.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&quality=standard", { waitUntil: "domcontentloaded" });
    const host = p.locator("[data-home-desk-scene]");
    await p.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 110000 });
    await p.locator("[data-world-fullscreen]").first().click();
    await p
      .locator('[data-world-room="outside"]')
      .first()
      .evaluate((el) => el.click());
    await p.waitForFunction(
      () => {
        const e = document.querySelector("[data-home-desk-scene]");
        e.labScene.requestFrame();
        const a = e.getSceneEvidence();
        return a.fullscreen && a.currentRoom === "outside" && a.simulation.lightField?.ready && !a.traveling;
      },
      null,
      { timeout: 50000 }
    );
    await host.evaluate((e) => e.labScene.setTemporalEnabled(false));
    const frame = async (n) => {
      const start = await host.evaluate((e) => e.getSceneEvidence().frames);
      await p.waitForFunction(
        (f) => {
          const e = document.querySelector("[data-home-desk-scene]");
          e.labScene.requestFrame();
          return e.getSceneEvidence().frames >= f;
        },
        start + n,
        { timeout: 35000 }
      );
    };
    const rows = [];
    for (const [name, x, seconds] of [
      ["cove", 0, 5],
      ["edge", 12, 11],
    ]) {
      const row = beach.samples.find((s) => s[0] === x);
      const target = [x, -7.17, -row[3] + 0.55];
      const [a, h, c] = [3.5, 1.95, 2.75],
        radius = Math.hypot(a, h, c);
      await host.evaluate((e, pose) => e.setLabCamera(pose), { target, radius, fov: 49, yaw: Math.atan2(a, c), pitch: Math.asin(h / radius) });
      await frame(6);
      assert.ok(await host.evaluate((e, t) => e.labScene.captureSurfTime(t), seconds));
      await frame(5);
      const frames = [];
      for (const [label, state] of [
        ["off", 0],
        ["on", 1],
        ["repeat", 0],
      ]) {
        await p.evaluate((v) => {
          window.studySwash.value = v;
        }, state);
        await frame(3);
        frames.push(PNG.sync.read(await p.screenshot({ path: path.join(out, name + "-" + label + ".png") })).data);
      }
      const diff = (j) => {
        let changed = 0,
          peak = 0;
        for (let i = 0; i < frames[0].length; i += 4) {
          let d = 0;
          for (let k = i; k < i + 3; k++) d = Math.max(d, Math.abs(frames[0][k] - frames[j][k]));
          if (d > 2) changed++;
          peak = Math.max(peak, d);
        }
        return { changed, peak };
      };
      const rowResult = { name, seconds, target, swash: diff(1), repeat: diff(2) };
      console.log(rowResult);
      rows.push(rowResult);
    }
    fs.writeFileSync(path.join(out, "view.json"), JSON.stringify(rows, null, 2) + "\n");
    assert.deepEqual(errors, []);
    for (const row of rows) assert.ok(row.swash.changed > row.repeat.changed + 100);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
