const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080",
  out = path.join(process.env.OUT || ".jekyll-cache/visual-qa/gym-arch", process.argv[2] || "fitted");
const views = {
  fromBench: [[8.9, 2.1, 5.6], [8.7, 3.35, 7.1], 62],
  beam: [[10.15, 2.22, 6.62], [10.0, 3.22, 5.35], 52],
  west: [[8.13, 2.7, 6.3], [7.21, 3.33, 7.1], 56],
  south: [[10.13, 2.7, 4.2], [10.43, 3.22, 5.35], 52],
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const p = await b.newPage({
      viewport: { width: 1200, height: 810 },
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const errors = [];
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.clock.setFixedTime(new Date("2026-12-21T14:45:00-08:00"));
    await p.goto(base + "/?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = p.locator("[data-home-desk-scene]");
    await p.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 150000 });
    await p.locator("[data-world-fullscreen]").first().click();
    await p.locator("[data-world-avatar]").first().selectOption("lizard", { force: true });
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.avatar === "lizard", null, { timeout: 60000 });
    await p
      .locator('[data-world-room="gym"]')
      .first()
      .evaluate((el) => el.click());
    await p.addStyleTag({
      content:
        "button,[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair{visibility:hidden!important}",
    });
    await p.waitForFunction(
      () => {
        const el = document.querySelector("[data-home-desk-scene]");
        el.labScene.requestFrame();
        const a = el.getSceneEvidence();
        return a.fullscreen && a.currentRoom === "gym" && a.simulation.lightField?.ready && !a.traveling;
      },
      null,
      { timeout: 60000 }
    );
    await p.waitForTimeout(2200);
    const report = { errors };
    if ("before" !== "before") await p.waitForFunction(() => window.archPose !== undefined);
    for (const [pose, amount] of "before" === "before"
      ? [["", null]]
      : [
          ["open-", 1],
          ["closed-", 0],
          ["half-", 0.5],
        ]) {
      if (amount !== null) assert(await p.evaluate((amount) => window.archPose(amount), amount));
      for (const [id, [eye, target, fov]] of Object.entries(views)) {
        if (pose === "half-" && id !== "outside" && id !== "inside") continue;
        const name = pose + id;
        const [x, y, z] = eye.map((n, i) => n - target[i]),
          radius = Math.hypot(x, y, z);
        const first = await host.evaluate(
          (e, pose) => {
            e.setLabCamera(pose);
            return e.getSceneEvidence().frames;
          },
          { target, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius), radius, fov }
        );
        await p.waitForFunction(
          (f) => {
            const el = document.querySelector("[data-home-desk-scene]");
            el.labScene.requestFrame();
            return el.getSceneEvidence().frames >= f + 3;
          },
          first,
          { timeout: 40000 }
        );
        report[name] = await host.evaluate((e) => {
          let { camera, activity, triangles, drawCalls, frames, avatarId } = e.getSceneEvidence();
          return { camera, activity, triangles, drawCalls, frames, avatarId };
        });
        await p.screenshot({ path: path.join(out, name + ".png") });
        console.log(name, report[name].camera, report[name].activity);
      }
    }
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
