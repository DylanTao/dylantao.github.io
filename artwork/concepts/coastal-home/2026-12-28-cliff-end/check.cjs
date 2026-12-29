const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const baseline = process.argv[2] === "before";
const base = "http://127.0.0.1:4339",
  out = process.env.OUT || ".jekyll-cache/edge-" + (baseline ? "before" : "after");
const http = require("node:http");
const proxy = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    res.end();
    return;
  }
  const prox = http.request(
    { hostname: "127.0.0.1", port: 8080, path: req.url, method: req.method, headers: { ...req.headers, host: "127.0.0.1:8080" } },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    }
  );
  prox.on("error", () => {
    res.writeHead(500);
    res.end();
  });
  prox.end();
});
(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise((res, rej) => proxy.once("error", rej).listen(4339, "127.0.0.1", res));
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    const p = await b.newPage({ viewport: { width: 2560, height: 1440 }, reducedMotion: "reduce" });
    p.on("pageerror", (e) => console.log("error", e.message));
    await p.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await p.clock.setFixedTime(new Date("2026-06-21T19:30:00-07:00"));
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    await p.route(/\/assets\/js\/home-scene\/(?:controller|north-cap)\.mjs/, (r) => {
      const file = new URL(r.request().url()).pathname.slice(1);
      return r.fulfill({
        contentType: "application/javascript",
        body: fs
          .readFileSync(file, "utf8")
          .replace("settleNorthCap(coast.scene);", "window.capChanged=settleNorthCap(coast.scene);")
          .replace(
            "window.capChanged=settleNorthCap(coast.scene);",
            baseline ? "window.capChanged=false;" : "window.capChanged=settleNorthCap(coast.scene);"
          ),
      });
    });
    await p.goto(base + "/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed", { waitUntil: "domcontentloaded" });
    const scene = p.locator("[data-home-desk-scene]");
    await scene.evaluate((e) => (e.dataset.avatar = "lizard"));
    await p.locator('[data-home-desk-mode="3d"]').first().click();
    await scene.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 130000 });
    console.log("ready");
    await p.locator("[data-world-fullscreen]").first().click();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.labScene?.collisionGrid()?.ready, null, { timeout: 120000 });
    await p
      .locator('[data-world-room="outside"]')
      .first()
      .evaluate((b) => b.click());
    await p.waitForTimeout(2700);
    if ((await p.evaluate(() => window.capChanged)) === baseline) throw Error("Cap state mismatch");
    const eyes = JSON.parse(process.env.EYES || "[[98,-1.5,-10],[112,-3,-18],[10,-2.6,-29]]");
    for (const [i, eye] of eyes.entries()) {
      const free = eye[0] === 10,
        target = free ? [26, -3.1, -17] : [3, -0.2, -2.4];
      const [x, y, z] = eye.map((n, i) => n - target[i]);
      const view = { target, free, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: free ? 37 : 38 };
      await scene.evaluate((e, v) => e.setLabCamera(v), view);
      await p.waitForTimeout(1400);
      const state = await scene.evaluate((e) => {
        const a = e.getSceneEvidence();
        return {
          eye: a.camera,
          fov: a.cameraFov,
          room: a.currentRoom,
          orbit: a.cameraOrbit,
          limits: a.cameraEnvelope,
          arm: a.cameraArm,
          triangles: a.triangles,
        };
      });
      console.log(i, state.eye, state.fov, state.room, state.triangles);
      fs.writeFileSync(path.join(out, i + ".json"), JSON.stringify({ view, state }));
      await p.screenshot({ path: path.join(out, i + ".png") });
    }
  } finally {
    await b.close();
    proxy.close();
  }
})().catch((e) => {
  console.error(e);
  proxy.close();
  process.exitCode = 1;
});
