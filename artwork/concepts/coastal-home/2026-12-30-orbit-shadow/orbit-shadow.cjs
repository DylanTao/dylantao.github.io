// Run with Node at the portfolio root, against an existing loopback preview.
// Only the three requested source modules are intercepted. Both get the same
// camera and frame observers. No forced redraws or changes to the shadow fit.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const { PNG } = require(require.resolve("pngjs", { paths: [process.cwd()] }));
const root = process.cwd();
const url = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
const ref = "14c2dc13fb",
  modules = ["controller", "shadow-fit", "realism"];
const source = (name, old) => {
  const file = "assets/js/home-scene/" + name + ".mjs";
  return old && name !== "realism" ? execFileSync("git", ["show", ref + ":" + file], { encoding: "utf8" }) : fs.readFileSync(file, "utf8");
};
const hash = (str) => createHash("sha256").update(str).digest("hex");
const records = ["before", "after"].map((label, index) => {
  const sources = Object.fromEntries(modules.map((name) => [name, source(name, !index)]));
  const sha256 = Object.fromEntries(modules.map((name) => [name, hash(sources[name])]));
  // Both probes read immediately after the relevant calculation. The second
  // is still inside the original render task before restoring camera.far.
  const probes = [
    [
      "const resting = performance.now() - lastCameraMove > 600;",
      "$&\n    if (globalThis.observeOrbit) globalThis.orbitFit = { resting, force, lastCameraMove, measuredAt: performance.now() };",
    ],
    [
      "if (camera.far !== coastFar) {",
      "globalThis.observeOrbit?.({ now, frames, camera, sun, renderer, radius, target, reduced, moving, currentRoom, avatarId, coastWarmups });\n      $&",
    ],
  ];
  for (const [key, replacement] of probes) {
    assert.equal(sources.controller.split(key).length, 2, label + " controller anchor " + key);
    sources.controller = sources.controller.replace(key, replacement);
  }
  execFileSync(process.execPath, ["--input-type=module", "--check"], { input: sources.controller });
  return { label, sources, sha256 };
});
assert.equal(records[0].sha256.realism, records[1].sha256.realism);
const out = path.resolve(process.argv[2] || "");
const write = (name, raw) => fs.writeFileSync(path.join(out, name), raw, { flag: "wx" });
const json = (name, obj) => write(name, JSON.stringify(obj, null, 2) + "\n");
const viewport = { width: 1280, height: 720 };
const date = "2026-06-21T15:00:00-07:00";
const poses = [0, 0.2, 0.4].map((dx) => {
  const target = [3, -0.2, -2.4],
    eye = [-11.8569 + dx, 17.15754, -44.6136];
  const [x, y, z] = eye.map((v, i) => v - target[i]);
  return { eye, target, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: 38, free: true };
});
// All interaction goes through existing lab controls. The final pose is drawn
// once in motion, then we wait for the controller's own deferred rest frame.
// Copy pixels directly, encoding only when all timed frames have finished.
function step(scene, poses) {
  const frames = [],
    pixels = [],
    skipped = [];
  const state = (window.orbitReport = { frames, skipped });
  const pose = { ...poses[0], yaw: scene.getSceneEvidence().cameraOrbit.yaw };
  // Keep target yaw on the same revolution as the shown, settled eye.
  const winding = 2 * Math.PI * Math.round((pose.yaw - poses[0].yaw) / (2 * Math.PI));
  for (const p of poses) p.yaw += winding;
  window.orbitPixels = pixels;
  window.observeOrbit = ({ now, frames: frame, camera, sun, renderer, radius, target, reduced, moving, currentRoom, avatarId, coastWarmups }) => {
    try {
      const fit = window.orbitFit,
        gl = renderer.getContext();
      const eye = camera.position.toArray(),
        i = frames.length;
      const sameEye = eye.every((v, k) => Math.abs(v - poses[Math.min(i, 2)].eye[k]) < 1e-5);
      if (!sameEye || (i === 3 && (!fit.resting || now - frames[2].now < 600))) {
        if (skipped.length < 15) skipped.push({ i, frame, now, eye, fit });
        return;
      }
      const width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      const meta = {
        label: ["start", "nudge", "moving", "settled"][i],
        now,
        frame,
        fit,
        observedAt: performance.now(),
        eye,
        radius,
        target: target.toArray(),
        fov: camera.fov,
        view: camera.matrixWorldInverse.toArray(),
        projection: camera.projectionMatrix.toArray(),
        right: sun.shadow.camera.right,
        shadow: sun.shadow.matrix.toArray(),
        bias: sun.shadow.bias,
        normalBias: sun.shadow.normalBias,
        mapSize: sun.shadow.mapSize.toArray(),
        sun: sun.position.toArray(),
        exposure: renderer.toneMappingExposure,
        width,
        height,
        renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        reduced,
        moving,
        currentRoom,
        avatarId,
        coastWarmups,
      };
      const raw = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      if (gl.getError() || gl.isContextLost()) throw new Error("WebGL readback failed");
      meta.readDone = performance.now();
      pixels.push(raw);
      frames.push(meta);
      if (i < 2) queueMicrotask(() => scene.setLabCamera(poses[i + 1]));
      if (i === 3) {
        window.observeOrbit = null;
        state.done = true;
      }
    } catch (e) {
      window.observeOrbit = null;
      state.error = e.stack;
    }
  };
  scene.setLabCamera(poses[0]);
}
function pngData(i) {
  const { width, height } = window.orbitReport.frames[i];
  const raw = window.orbitPixels[i],
    canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d"),
    image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) image.data.set(raw.subarray(y * width * 4, (y + 1) * width * 4), (height - y - 1) * width * 4);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL().split(",")[1];
}
async function capture(browser, { label, sources, sha256 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: "reduce", timezoneId: "America/Los_Angeles" });
  const errors = [],
    intercepted = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.clock.setFixedTime(new Date(date));
  await page.addInitScript(() => {
    let seed = 7;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    localStorage.setItem("coastal-home-visited", "1");
  });
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  await page.route(/\/assets\/js\/home-scene\/(controller|realism|shadow-fit)\.mjs(?:\?|$)/, (r) => {
    const name = path.basename(new URL(r.request().url()).pathname, ".mjs");
    intercepted.push(name);
    return r.fulfill({ body: sources[name], contentType: "text/javascript" });
  });
  await page.goto(url + "/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed", { waitUntil: "domcontentloaded" });
  const scene = page.locator("[data-home-desk-scene]");
  await scene.evaluate((e) => {
    e.dataset.avatar = "lizard";
  });
  await page.locator('[data-home-desk-mode="3d"]').click();
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.labScene?.collisionGrid()?.ready, null, { timeout: 120000 });
  await page
    .locator('[data-world-room="outside"]')
    .first()
    .evaluate((b) => b.click());
  await page.waitForFunction(
    () => {
      const world = document.querySelector("[data-home-desk-scene]").labScene.scene;
      return ["coastal-hinterland", "clifftop-flora"].every((name) => world.getObjectByName(name)?.visible);
    },
    null,
    { timeout: 90000 }
  );
  await scene.evaluate((e, pose) => {
    if (!e.labScene.captureSurfTime(3.2)) throw Error("Cannot freeze surf time");
    e.setLabCamera(pose);
  }, poses[0]);
  await page.waitForTimeout(3600);
  await scene.evaluate(step, poses);
  await page.waitForFunction(() => window.orbitReport.done || window.orbitReport.error, null, { timeout: 9000 }).catch(() => {});
  const result = await scene.evaluate((e) => {
    const a = e.getSceneEvidence();
    return {
      ...window.orbitReport,
      scene: {
        room: a.currentRoom,
        avatar: a.avatarId,
        triangles: a.triangles,
        surfSeconds: e.labScene.surfEvidence(0, -20)?.seconds,
        mirror: a.ecology.water.reflection,
        shadowCache: a.shadowCache,
      },
    };
  });
  const { frames } = result;
  json(label + ".json", { ref: label === "before" ? ref : "local", sha256, intercepted, errors, viewport, date, poses, ...result });
  console.log(
    label,
    frames.map((f) => [f.label, f.right, f.fit.resting, f.now]),
    errors
  );
  for (const [i, f] of frames.entries()) write(label + "-" + f.label + ".png", Buffer.from(await page.evaluate(pngData, i), "base64"));
  await page.close();
  assert(result.done, result.error || "Missing natural rest frame. Inspect " + label + ".json");
  assert(modules.every((m) => intercepted.includes(m)) && result.scene.triangles > 100000 && result.scene.mirror.captures > 0);
  // The surf atlas advances at its own discrete upload cadence.
  assert(Math.abs(result.scene.surfSeconds - 3.2) < 0.12);
  for (const f of frames) {
    assert(f.reduced && !f.moving && f.avatarId === "lizard" && f.currentRoom === "outside" && f.fov === 38);
    assert(f.width === viewport.width && f.height === viewport.height);
  }
  const [initial, nudge, a, b] = frames;
  assert(initial.fit.resting && !a.fit.resting && b.fit.resting && b.now - a.now > 600);
  assert.equal(a.fit.lastCameraMove, nudge.now);
  assert.equal(b.fit.lastCameraMove, a.now);
  assert.deepEqual(a.view, b.view);
  assert.deepEqual(a.projection, b.projection);
  assert.equal(a.exposure, b.exposure);
  assert.deepEqual(errors, []);
  return frames;
}
function compare(first, second, output) {
  const read = (f) => PNG.sync.read(fs.readFileSync(path.join(out, f + ".png")));
  const a = read(first),
    b = read(second);
  assert(a.width === b.width && a.height === b.height);
  const diff = new PNG({ width: a.width, height: a.height });
  const total = a.width * a.height;
  let any = 0,
    over2 = 0,
    over8 = 0,
    over16 = 0,
    peak = 0,
    sum = 0,
    min = 255,
    max = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let high = 0;
    for (let k = i; k < i + 3; k++) {
      const d = Math.abs(a.data[k] - b.data[k]);
      high = Math.max(high, d);
      sum += d;
      min = Math.min(min, a.data[k]);
      max = Math.max(max, a.data[k]);
      diff.data[k] = Math.min(255, d * 8);
    }
    diff.data[i + 3] = 255;
    peak = Math.max(peak, high);
    any += high > 0;
    over2 += high > 2;
    over8 += high > 8;
    over16 += high > 16;
  }
  assert(max - min > 40, "Unexpectedly blank scene");
  write(output + "-diff-x8.png", PNG.sync.write(diff));
  return { first, second, total, any, over2, over8, over16, peak, mae: sum / (total * 3) };
}
(async () => {
  if (process.argv.includes("--check")) {
    console.log(
      "Module anchors and instrumented JS syntax OK",
      records.map((r) => r.sha256)
    );
    return;
  }
  assert(
    path.isAbsolute(process.argv[2] || "") && !out.toLowerCase().startsWith(root.toLowerCase()),
    "Supply a fresh absolute external output folder"
  );
  fs.mkdirSync(out, { recursive: true });
  assert.equal(fs.readdirSync(out).length, 0);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    const old = await capture(browser, records[0]),
      current = await capture(browser, records[1]);
    const stable = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
    const summary = { pixels: {}, fits: {} };
    for (const [label, frames] of [
      ["before", old],
      ["after", current],
    ]) {
      summary.pixels[label] = compare(label + "-moving", label + "-settled", label);
      summary.fits[label] = {
        rights: frames.map((f) => f.right),
        sameShadow: stable(frames[2].shadow, frames[3].shadow),
        pauseMs: frames[3].now - frames[2].now,
      };
    }
    for (const phase of ["moving", "settled"]) summary.pixels[phase] = compare("before-" + phase, "after-" + phase, phase);
    json("summary.json", summary);
    console.log(JSON.stringify(summary, null, 2));
    for (let i = 0; i < old.length; i++) {
      assert.deepEqual(old[i].view, current[i].view);
      assert.deepEqual(old[i].projection, current[i].projection);
      assert.equal(old[i].exposure, current[i].exposure);
    }
    assert.deepEqual(old[3].shadow, current[3].shadow, "Settled shadow changed");
    assert.deepEqual(summary.fits.before.rights.slice(2), [39, 36]);
    assert.deepEqual(summary.fits.after.rights.slice(2), [36, 36]);
    assert(summary.fits.after.sameShadow);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
