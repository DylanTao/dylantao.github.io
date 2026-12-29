const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080",
  out = path.join(process.env.OUT || ".jekyll-cache/visual-qa/gym-arch", process.argv[2] || "fitted");
const views = {
  outside: [[6.34, 1.5, -0.06], [8.5, 1.43, 3.35], 64],
  angled: [[9.9, 1.6, -0.35], [7.7, 1.52, 3.93], 69],
  jamb: [[6.92, 1.49, 3.12], [5.9, 1.52, 5.15], 68],
  inside: [[10.3, 1.5, 6.93], [8.5, 1.6, 3.35], 62],
  track: [[7.5, 0.48, 2.43], [6.31, 0.21, 4.81], 55],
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
    await p.route(/\/deferred\/gym-glazing\.mjs/, (r) =>
      r.fulfill({ body: fs.readFileSync("assets/js/home-scene/deferred/gym-glazing.mjs", "utf8"), contentType: "text/javascript" })
    );
    await p.route(/\/deferred\/workout-garden\.mjs/, async (r) => {
      // Compare both fits against the same garden from before the controller hook.
      const source = require("node:child_process").execFileSync("git", ["show", "f7cafaa65:assets/js/home-scene/deferred/workout-garden.mjs"], {
        encoding: "utf8",
      });
      if (process.argv[2] === "before") return r.fulfill({ body: source, contentType: "text/javascript" });
      assert(source.includes("dressed.add(root);"));
      const body =
        'import {fitGymGlazing as trialArch} from "./gym-glazing.mjs";\n' +
        source.replace("dressed.add(root);", "window.archPose=amount=>trialArch(shellRoot,amount); window.archPose(1);$&");
      return r.fulfill({ body, contentType: "text/javascript" });
    });
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.clock.setFixedTime(new Date("2026-12-25T16:15:00-08:00"));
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
    if (process.argv[2] !== "before") await p.waitForFunction(() => window.archPose !== undefined);
    for (const [pose, amount] of process.argv[2] === "before"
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
