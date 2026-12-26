const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const out = path.resolve(".jekyll-cache/visual-qa/stair-light"),
  prefix = process.argv[2] || "control";
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const source = (name) => fs.readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const man = JSON.parse(source("assets/models/home/manifest.json")),
  route = man.walk.mainEntryRoute;
const pin = JSON.parse(source("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json"))[0];
const original = ["level", "orbit", "linen", "control", "steam"].includes(prefix);
assert(
  original || ["metered", "clearance", "reveal", "zoom"].includes(prefix),
  "Choose level/metered, linen/reveal, orbit/clearance, steam/zoom or control."
);
const replace = (s, k, v) => {
  assert(s.includes(k), k);
  return s.replace(k, () => v);
};
async function main() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      timezoneId: "America/Los_Angeles",
    });
    const errors = [];
    page.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const url = new URL(r.request().url()),
        file = url.pathname.slice(1);
      if (url.origin !== base || !fs.existsSync(file)) return r.continue();
      let body = source(file);
      if (original && /\/(controller|camera|camera-field|walk-controls|interior-exposure|curtain-rig|sheer-fabric)\.mjs$/.test(file))
        body = require("node:child_process").execFileSync("git", ["show", "f990dc498:" + file], { encoding: "utf8" });
      if (file.endsWith("controller.mjs")) {
        body = replace(body, pin.find, pin.replace);
        body = replace(body, "container.labScene = { scene, sun,", "container.labScene = { scene, sun, change: walkRoomChanged,");
        body = replace(
          body,
          "const cameraPose = camera.matrixWorld.elements;",
          `
    if (window.grabStair) {
      const c=document.createElement('canvas'); c.width=640;c.height=400;
      const ctx=c.getContext('2d');ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(renderer.domElement,0,0,c.width,c.height);
      const objs=[...(estateDoors?.objects||[]),...(libraryLadder?.objects||[])];
      const ray=new THREE.Raycaster(),hits={},bounds=[];
      const v=new THREE.Vector2();
      if(currentRoom==="study")for(let i=0;i<31;i++)for(let j=0;j<17;j++){
        ray.setFromCamera(v.set( (i+.5)/31*2-1, (j+.5)/17*2-1),camera);ray.near=camera.near;ray.far=.4;
        const hit=ray.intersectObjects(objs,true)[0];if(hit)hits[hit.object.name]=(hits[hit.object.name]??0)+1;
      }
      for(const o of objs) {const b=new THREE.Box3().setFromObject(o);if(b.distanceToPoint(camera.position)<3)bounds.push([o.name,b.min.toArray(),b.max.toArray()]);}
      window.grabStair({hits,bounds,image:c.toDataURL('image/png').split(',')[1],currentRoom,eye:camera.position.toArray(),direction:camera.quaternion.toArray(),gain:renderer.toneMappingExposure,shadow:shadowExtent,target:sun.target.position.toArray(), bias:sun.shadow.normalBias,near:camera.near});
      window.grabStair=null;
    }
    const cameraPose = camera.matrixWorld.elements;`
        );
      }
      return r.fulfill({ body, contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&look=realistic&sound=0", { waitUntil: "domcontentloaded" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
    await page.locator("[data-world-fullscreen]").first().click();
    const ui = page.locator("[data-home-world-controls]");
    const report = [];
    if (["steam", "zoom"].includes(prefix)) {
      await ui
        .locator('[data-world-room="onsen"]')
        .first()
        .evaluate((b) => b.click());
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().cameraCollision?.ready, null, {
        timeout: 90000,
      });
      await page.waitForTimeout(800);
      const canvas = scene.locator("canvas.home-desk-corner-canvas");
      for (const [i, [yaw, pitch]] of [
        [16.724495614359174, 0.511875],
        [3.59, 0.49],
      ].entries()) {
        await scene.evaluate((e, p) => e.setLabCamera(p), { target: [3.1, 3.15, 11.15], yaw, pitch, radius: 2.08, fov: 72, free: false });
        await page.waitForTimeout(400);
        await canvas.focus();
        await canvas.hover();
        for (let tick = 0; tick < 3; tick++) {
          if (tick) await page.mouse.wheel(0, -8000);
          await page.waitForTimeout(350);
          const snap = await scene.evaluate(async (e) => {
            const shot = await new Promise((resolve) => {
              window.grabStair = resolve;
              e.labScene.requestFrame();
            });
            const info = e.getSceneEvidence();
            return { ...shot, distance: info.cameraArm.distance, flags: info.cameraCollision.cameraFlags, focus: info.orbitFocusNDC };
          });
          const at = i * 3 + tick,
            file = prefix + "-" + at + ".png";
          fs.writeFileSync(path.join(out, file), Buffer.from(snap.image, "base64"));
          delete snap.image;
          console.log(file, snap.flags, snap.distance, snap.focus);
          assert.equal(snap.currentRoom, "onsen");
          if (!original) {
            assert.equal(snap.flags, 0);
            assert(snap.distance >= 1.6);
            assert(snap.focus.every(Number.isFinite));
            if (tick === 2) assert.equal(snap.distance, report.at(-1).distance);
          }
          report.push({ at, file, ...snap });
        }
      }
      assert.equal(report[0].distance, 2.08);
      assert.equal(report[4].distance, 1.6);
    } else if (["orbit", "clearance"].includes(prefix)) {
      await ui
        .locator('[data-world-room="study"]')
        .first()
        .evaluate((b) => b.click());
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().cameraCollision?.ready, null, {
        timeout: 90000,
      });
      await page.waitForTimeout(800);
      const checks = [
        [3.16, 0],
        [3.16, 0.02],
        [3.12, 0],
        [3.18, 0],
        [3.22, 0],
        [3.24, 0],
        [5.97, -0.1],
        [5.98, -0.1],
        [5.99, -0.1],
        [6.0, -0.1],
        [6.01, -0.1],
        [3.12, 0.3],
        [2.5, 0.3],
        [1.5, 0.3],
      ];

      for (const [at, [yaw, pitch]] of checks.entries()) {
        await scene.evaluate((e, p) => e.setLabCamera(p), { target: [-10.8, 1.8, 4.8], yaw, pitch, radius: 4, fov: 55, free: false });
        await page.waitForTimeout(300);
        const snap = await scene.evaluate(async (e) => {
          const draw = () =>
            new Promise((res) => {
              window.grabStair = res;
              e.labScene.requestFrame();
            });
          await draw();
          await draw();
          const shot = await draw();
          const info = e.getSceneEvidence();
          return { ...shot, arm: info.cameraArm, collided: info.cameraCollision.cameraFlags, orbit: info.cameraOrbit };
        });
        const file = prefix + "-" + at + ".png";
        fs.writeFileSync(path.join(out, file), Buffer.from(snap.image, "base64"));
        delete snap.image;
        console.log(
          at,
          snap.currentRoom,
          snap.eye.map((x) => +x.toFixed(3)),
          +snap.arm.distance?.toFixed(3),
          snap.hits,
          snap.bounds?.length
        );
        report.push({ at, file, ...snap });
        if (!original) assert.deepEqual(snap.hits, {});
        if (at === checks.length - 1 && !original) {
          await scene.evaluate((e, p) => e.setLabCamera(p), { target: [-10.8, 1.8, 4.8], yaw: 5.99, pitch: -0.1, radius: 4, fov: 55, free: false });
          await page.waitForTimeout(400);
          const ladder = async () => scene.evaluate((e) => e.getSceneEvidence().simulation.libraryLadder);
          let prior = await ladder();
          for (let press = 0; press < 2; press++) {
            await page
              .locator("[data-world-ladder]")
              .first()
              .evaluate((b) => b.click());
            await page.waitForTimeout(500);
            const next = await ladder();
            const check = await scene.evaluate(
              (e) =>
                new Promise((resolve) => {
                  window.grabStair = resolve;
                  e.labScene.requestFrame();
                })
            );
            console.log("rail", next.position, next.target, check.hits);
            assert.equal(next.position, next.target);
            assert.deepEqual(check.hits, {});
            assert.notEqual(next.position, prior.position);
            prior = next;
          }
        }
      }
    } else {
      await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
      await ui.locator('[data-world-destination="entrance"]').first().click();
      await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
      await page.locator("[data-world-walk]").first().click();
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk?.active, null, { timeout: 60000 });
      await page.waitForTimeout(1200);
      const doors = ["linen", "reveal"].includes(prefix);
      const offset = doors ? await scene.evaluate((e) => Math.min(0.14, e.getSceneEvidence().walkPresence.opticalForwardOffset)) : 0;
      const depths = [5.3, 4.9, 4.75, 4.55, 4.4, 4.28, 4.16, 4.04, 3.965, 3.8855, 3.8, 3.72, 3.64, 3.4];
      const checks = doors
        ? [3.32, -2.6].flatMap((x, n) => depths.map((z, k) => [n * depths.length + k, [null], [x, 0, z + offset], 0]))
        : prefix === "control"
          ? [
              [26, ["outside", "library-upper", "outside"]],
              [41, ["library-upper", "bath-living", "library-upper"]],
              [47, ["bath-living", "lounge", "bath-living"]],
              [2, ["outside", "lounge"]],
            ]
          : [0, 1, 2, 5, 8, 12, 16, 20, 23, 25, 26, 27, 32, 35, 37, 38, 39, 40, 41, 42, 43, 44, 46, 48, 49, 51, 55, 60].map((i) => [i, [null]]);
      for (const [at, labels, foot = route[at], pitch = -0.073496067] of checks) {
        const ok = await scene.evaluate((e, { position, pitch }) => e.setLabWalk({ position, yaw: -Math.PI, pitch }), { position: foot, pitch });
        assert(ok, "stand " + at);
        await page.waitForTimeout(doors ? 110 : 450);
        for (const [j, room] of labels.entries()) {
          const snap = await scene.evaluate(async (e, room) => {
            const draw = () =>
              new Promise((res) => {
                window.grabStair = res;
                e.labScene.requestFrame();
              });
            const before = e.getSceneEvidence().currentRoom;
            if (room) e.labScene.change(room);
            await draw();
            await draw();
            const result = await draw();
            const ev = e.getSceneEvidence();
            return { ...result, before, foot: ev.walk.position, walk: ev.walk.room };
          }, room);
          const file = prefix + "-" + at + "-" + j + "-" + snap.currentRoom + ".png";
          fs.writeFileSync(path.join(out, file), Buffer.from(snap.image, "base64"));
          delete snap.image;
          if (room) assert.equal(snap.currentRoom, room);
          report.push({ at, file, ...snap });
          console.log(
            file,
            snap.eye.map((v) => +v.toFixed(3)),
            snap.shadow,
            snap.gain.toFixed(3)
          );
        }
      }
    }
    fs.writeFileSync(path.join(out, prefix + ".json"), JSON.stringify({ errors, report }, null, 2));
    assert.deepEqual(errors, []);
    if (prefix === "reveal") {
      const stance = async () =>
        scene.evaluate((e) => {
          const v = e.getSceneEvidence();
          return {
            room: v.currentRoom,
            position: v.walk.position,
            yaw: v.walk.yaw,
            pitch: v.walk.pitch,
            on: v.walk.active,
            hall: v.walk.arrivalHall,
            label: document.querySelector('[data-world-destination="arrival-hall"]').getAttribute("aria-pressed"),
          };
        });
      assert(await scene.evaluate((e, position) => e.setLabWalk({ position, yaw: -3.01, pitch: -0.25 }), route[30]));
      await page.waitForTimeout(800);
      const first = await stance();
      const walk = page.locator("[data-world-walk]").first();
      await walk.click();
      await page.waitForTimeout(1000);
      const orbit = await stance();
      await walk.click();
      await page.waitForTimeout(900);
      const resumed = await stance();
      fs.writeFileSync(path.join(out, prefix + "-return.json"), JSON.stringify({ first, orbit, resumed, errors }, null, 2));
      console.log("return", first, orbit, resumed);
      assert(first.on && first.hall && first.label === "true" && first.room === "lounge");
      assert(!orbit.on && orbit.room === "lounge");
      assert.deepEqual(resumed, first);
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
