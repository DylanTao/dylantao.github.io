const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { preparePage, collectRuntimeErrors, screenshotMetrics, SCENE_CANVAS } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const { pauseSceneClock, useSoftwareSceneCadence } = require("./scene-clock");
const { pathToFileURL } = require("node:url");

const readyTimeout = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1" ? 120000 : 90000;
const sceneEvidence = (scene) => scene.page().evaluate(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence());

test("house film: the first view from the entrance includes the planted coast", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440");
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  test.setTimeout(software ? 900000 : 360000);
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  // This dry November afternoon has a marine morning in the retained seasonal model.
  await page.clock.setFixedTime(new Date("2025-11-14T14:25:00-08:00"));
  let releaseFlora;
  const held = new Promise((resolve) => (releaseFlora = resolve));
  let requested = false;
  await page.route("**/assets/models/home/flora.glb*", async (route) => {
    requested = true;
    await held;
    await route.continue();
  });
  const host = page.locator("[data-home-desk-scene]");
  let nearSeabed;
  try {
    await page.goto(publicRouteUrl("/?scene-lab=1"), { waitUntil: "domcontentloaded" });
    const appearance = page.locator(".theme-mode-control-nav");
    await appearance.locator("[data-theme-toggle]").click();
    await appearance.getByRole("slider", { name: "Style" }).press("End");
    await appearance.getByRole("slider", { name: "Style" }).press("Escape");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await expect(host).toHaveAttribute("data-scene-state", "ready", { timeout: readyTimeout });
    // End is the last look on the Style slider: Silkscreen since it became the seventh (December 8).
    await expect(host).toHaveAttribute("data-drawing", "silkscreen");
    await page.locator("[data-world-fullscreen]").click();
    const dock = page.locator("[data-world-media-dock]");
    await dock.locator("[data-theme-toggle]").click();
    const style = dock.getByRole("slider", { name: "Style" });
    await style.press("Home");
    // The slider applies the look 300 ms after the key, and on a GPU the scene shows it at once. On a
    // software renderer (CI's llvmpipe) the page itself can be held for tens of seconds while the
    // full-screen frames are drawn (on SwiftShader it stopped answering for 40 to 230 s at a time, with
    // or without a look change, and showed Photoreal as soon as it answered), so there the check waits
    // as long as the scene's own software budget. On a GPU it keeps the default window, and the look
    // must still become Photoreal.
    await expect(host).toHaveAttribute("data-drawing", "realistic", software ? { timeout: readyTimeout } : {});
    await style.press("Escape");
    await expect(dock.locator("[data-theme-toggle]")).toBeFocused();
    await page.locator("[data-world-places] summary").click();
    nearSeabed = (await sceneEvidence(host)).ecology.water.optics.seabed;
    await page.locator('[data-world-visit-start="film"]').click({ timeout: readyTimeout });
    await expect.poll(() => requested, { timeout: readyTimeout }).toBe(true);
    expect((await sceneEvidence(host)).visitorRail).toBeNull();
    const choice = page.locator('[data-world-visit-start="film"]');
    await expect(choice).toBeFocused();
    await expect(choice).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("[data-world-places-note]")).toHaveText("Opening the coast…");
    const heldFrames = await host.evaluate(async (el) => {
      const before = el.getSceneEvidence().frames;
      el.labScene.requestFrame();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [before, el.getSceneEvidence().frames];
    });
    expect(heldFrames[1]).toBe(heldFrames[0]);
    await page.locator("[data-world-visit-cancel]").click();
    await expect(choice).toBeFocused();
    await expect(choice).not.toHaveAttribute("aria-disabled", "true");
    await choice.click();
    await expect(page.locator("[data-world-visit-cancel]")).toBeVisible();
  } finally {
    releaseFlora();
  }
  // The first view of the whole coast builds every shader it needs while it draws when there is no graphics
  // card, which prepares them beforehand (program-warmup.mjs). GitHub's runner then answers nothing for more
  // than two minutes.
  await expect.poll(async () => (await sceneEvidence(host)).visitorRail?.shot, { timeout: software ? 300000 : readyTimeout }).toBe("coast-dawn");
  if (nearSeabed.captured) expect((await sceneEvidence(host)).ecology.water.optics.seabed.meshes).toBeGreaterThan(nearSeabed.meshes);
  expect(
    await host.evaluate((el) => ["clifftop-flora", "coastal-hinterland"].every((name) => el.labScene.scene.getObjectByName(name)?.visible))
  ).toBe(true);
  expect((await sceneEvidence(host)).ecology.atmosphere.weather).toMatchObject({ source: "house-film", marineNow: 0, rain: 0, cloudCover: 0 });
  const sky = () =>
    page.evaluate(() => ({
      caption: document.querySelector("[data-world-visit-caption]").textContent,
      gliderVisible: document.querySelector("[data-home-desk-scene]").labScene.scene.getObjectByName("hinterland_glider_0")?.visible,
    }));
  expect(await sky()).toEqual({ caption: "The coast at dawn", gliderVisible: true });
  const scrub = page.locator("[data-world-visit-scrub]");
  const { shotCount, nextShot } = (await sceneEvidence(host)).visitorRail;
  expect(shotCount).toBeGreaterThan(1);
  await expect(scrub).toHaveAttribute("aria-valuetext", `View 1 of ${shotCount}. The coast at dawn`);
  await scrub.press("ArrowRight");
  await expect
    .poll(async () => (await sceneEvidence(host)).visitorRail, { timeout: readyTimeout })
    .toMatchObject({
      paused: true,
      reduced: true,
      shotIndex: 1,
      shot: nextShot,
    });
  await expect(scrub).toHaveValue("2");
  await expect(scrub).toHaveAttribute("aria-valuetext", `View 2 of ${shotCount}. ${(await sky()).caption}`);
  await scrub.press("Home");
  await expect.poll(sky, { timeout: readyTimeout }).toEqual({ caption: "The coast at dawn", gliderVisible: true });
  await scrub.press("End");
  // The first software night draw can hold the browser before either the caption or the glider changes.
  await expect.poll(sky, { timeout: readyTimeout }).toEqual({ caption: "Night on the coast", gliderVisible: false });
  await expect(scrub).toHaveValue(String(shotCount));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(scrub).toHaveAttribute("step", "0.05", { timeout: readyTimeout });
  await expect(scrub).not.toHaveAttribute("aria-valuetext", /./);
  await expect(page.locator("[data-world-visit-play]")).toHaveText("Play");
  await scrub.press("ArrowRight");
  await expect.poll(async () => (await sceneEvidence(host)).visitorRail.shotSeconds, { timeout: readyTimeout }).toBeCloseTo(0.05);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scrub).toHaveAttribute("step", "1", { timeout: readyTimeout });
  await expect(scrub).toHaveValue(String(shotCount));
  await page.locator("[data-world-visit-return]").click({ timeout: readyTimeout });
  await expect(page.locator("[data-world-visit-controls]")).toBeHidden({ timeout: readyTimeout });
  const restored = await host.evaluate(async (el) => {
    const { ecology, daylight } = el.getSceneEvidence();
    const { weatherAt } = await import(new URL("./assets/js/home-scene/coastal-weather.mjs", location.href).href);
    return { actual: ecology.atmosphere.weather, expected: weatherAt(daylight.dateKey, daylight.minute) };
  });
  expect(restored.actual).toMatchObject({ source: restored.expected.source, cloudCover: restored.expected.cloudCover, rain: restored.expected.rain });
  expect(errors).toEqual([]);
});

test("coastal reflection: late models are excluded on the first sea mirror draw and remain in the main scene", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop-1440" && testInfo.project.use.browserName !== "webkit",
    "One desktop and an independent WebKit touch control cover composition invalidation."
  );
  // The retained Mesa trace returns a correct outside state after one40s
  // synchronous frame. Keep native waits tight, and allow real software draws.
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1",
    viewTimeout = software ? readyTimeout : 15000;
  test.setTimeout(software ? 600000 : 300000);
  const errors = collectRuntimeErrors(page),
    manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/manifest.json"), "utf8"));
  await preparePage(page);
  await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release,
    held = false;
  const barrier = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(publicRouteUrl(`/assets/models/home/${manifest.hinterland.file}`), async (route) => {
    held = true;
    await barrier;
    await route.continue();
  });
  const scene = page.locator("[data-home-desk-scene]");
  const draw = async () => {
    const frame = await scene.evaluate((element) => {
      const frame = element.getSceneEvidence().frames;
      element.labScene.requestFrame();
      return frame;
    });
    await expect.poll(async () => (await sceneEvidence(scene)).frames, { timeout: readyTimeout }).toBeGreaterThan(frame);
  };
  try {
    await page.goto(publicRouteUrl("/?scene-lab=1&quality=standard&resolution=fixed"), { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: readyTimeout });
    await scene.scrollIntoViewIfNeeded();
    const installedAt = await scene.evaluate((element) => {
      const saved = [],
        probe = (window.__lateSeaProbe = { passes: [] });
      element.labScene.scene.traverse((object) => {
        if (!object.isMesh) return;
        const before = object.onBeforeRender;
        saved.push([object, before]);
        object.onBeforeRender = function (renderer, scene, camera, ...args) {
          probe.renderer = renderer;
          probe.main = camera;
          return before.call(this, renderer, scene, camera, ...args);
        };
      });
      probe.saved = saved;
      const frame = element.getSceneEvidence().frames;
      element.labScene.requestFrame();
      return frame;
    });
    await expect.poll(async () => (await sceneEvidence(scene)).frames, { timeout: readyTimeout }).toBeGreaterThan(installedAt);
    await scene.evaluate((element) => {
      const probe = window.__lateSeaProbe;
      for (const [object, before] of probe.saved) object.onBeforeRender = before;
      probe.original = probe.renderer.render;
      probe.renderer.render = function (scene, camera) {
        const result = probe.original.call(this, scene, camera);
        if (scene === element.labScene.scene && camera !== probe.main && camera.up.y === -1)
          probe.passes.push({
            late: Boolean(scene.getObjectByName("coastal-hinterland")?.visible),
            transmission: this.renderLists.get(scene, 0).transmissive.map((item) => item.object.name),
          });
        return result;
      };
    });
    await page.locator("[data-world-view]").click();
    await expect.poll(async () => (await sceneEvidence(scene)).currentRoom, { timeout: viewTimeout }).toBe("outside");
    await draw();
    expect(held).toBe(true);
    expect(await page.evaluate(() => window.__lateSeaProbe.passes.length)).toBeGreaterThan(0);
    const coastOnlySky = await scene.evaluate((element) => element.labScene.scene.environment?.uuid);
    expect(coastOnlySky).toBeTruthy();
    release();
    await expect
      .poll(() => scene.evaluate((element) => Boolean(element.labScene.scene.getObjectByName("coastal-hinterland")?.visible)), {
        timeout: readyTimeout,
      })
      .toBe(true);
    await draw();
    // A clock parked on one afternoon used to keep the open-water reflection on all
    // the metals even after the sunlit land was visible. Wait for both terrain inputs.
    await expect
      .poll(
        () =>
          scene.evaluate((element) => {
            const terrain = element.getSceneEvidence().ecology.farField;
            return Boolean(terrain.far.ready && terrain.near.complete);
          }),
        { timeout: readyTimeout }
      )
      .toBe(true);
    const fullSky = await scene.evaluate((element) => element.labScene.scene.environment.uuid);
    expect(fullSky).not.toBe(coastOnlySky);
    await draw();
    expect(await scene.evaluate((element) => element.labScene.scene.environment.uuid)).toBe(fullSky);
    const first = await scene.evaluate((element) => {
      const root = element.labScene.scene.getObjectByName("coastal-hinterland"),
        water = [],
        gl = window.__lateSeaProbe.renderer.getContext(),
        debug = gl.getExtension("WEBGL_debug_renderer_info");
      root.traverse((object) => {
        if (/^hinterland_garden_.*_water$/.test(object.name))
          water.push({ name: object.name, visible: object.visible, transmission: object.material.transmission });
      });
      return {
        passes: window.__lateSeaProbe.passes.filter((p) => p.late),
        water,
        backend: {
          renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL || gl.RENDERER),
          maxSamples: gl.getParameter(gl.MAX_SAMPLES),
          floatColorBuffer: Boolean(gl.getExtension("EXT_color_buffer_float")),
        },
        evidence: element.getSceneEvidence(),
      };
    });
    expect(first.passes.length).toBeGreaterThan(0);
    expect(first.passes.every((p) => p.transmission.length === 0)).toBe(true);
    expect(first.water).toHaveLength(3);
    expect(first.water.every((w) => w.visible && w.transmission > 0)).toBe(true);
    expect(first.evidence.roomCount).toBe(manifest.rooms.length);
    expect(first.evidence.simulation.lightField.ready).toBe(true);
    if (process.env.VISUAL_SCENE_BACKEND === "llvmpipe" && testInfo.project.use.browserName !== "webkit") {
      expect(first.backend.renderer).toMatch(/llvmpipe/i);
      expect(first.backend.maxSamples).toBeGreaterThanOrEqual(4);
      expect(first.backend.floatColorBuffer).toBe(true);
    }

    // A new model can be prepared while the sea mirror is disabled inside.
    await page.locator("[data-world-view]").click();
    await expect.poll(async () => (await sceneEvidence(scene)).currentRoom, { timeout: viewTimeout }).not.toBe("outside");
    await page.locator("[data-world-lab] > summary").click();
    const nextAvatar = first.evidence.avatarId === "ghibli" ? "south-park" : "ghibli";
    await page.locator("[data-world-avatar]").selectOption(nextAvatar);
    await expect.poll(async () => (await sceneEvidence(scene)).avatarId, { timeout: readyTimeout }).toBe(nextAvatar);
    await page.locator("[data-world-lab] > summary").click();
    await page.locator("[data-world-view]").click();
    await expect.poll(async () => (await sceneEvidence(scene)).currentRoom, { timeout: viewTimeout }).toBe("outside");
    await scene.evaluate((element) => element.setQualityTier("low"));
    await draw();
    await draw();
    expect(await page.evaluate(() => window.__lateSeaProbe.passes.slice(-2).every((p) => p.transmission.length === 0))).toBe(true);
    const image = await scene.locator(SCENE_CANVAS).screenshot(),
      pixels = screenshotMetrics(image);
    expect(pixels.uniqueColors).toBeGreaterThan(128);
    expect(pixels.luminanceVariance).toBeGreaterThan(12);
    expect(errors).toEqual([]);
    await testInfo.attach("late-sea-reflection", {
      body: JSON.stringify({ first, after: await sceneEvidence(scene), pixels, errors }, null, 2),
      contentType: "application/json",
    });
    await testInfo.attach("late-sea-complete-main", { body: image, contentType: "image/png" });
  } finally {
    release();
    await page
      .evaluate(() => {
        const probe = window.__lateSeaProbe;
        if (probe?.original) probe.renderer.render = probe.original;
        if (probe?.saved) for (const [object, before] of probe.saved) object.onBeforeRender = before;
      })
      .catch(() => {});
  }
});

test("coastal quality: a lost graphics context returns to the desk and retries a complete lower tier", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "Graphics lifecycle is checked at desktop and phone widths.");
  test.setTimeout(300000);
  const errors = collectRuntimeErrors(page);
  const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/manifest.json"), "utf8"));
  await preparePage(page);
  // This gate exercises an allocated context and its recovery. Hold motion so
  // software WebGL can service the driver-loss input between complete frames;
  // native live-motion/offscreen recovery has its own registered case.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/?scene-lab=1&quality=auto&perf=1"), { waitUntil: "domcontentloaded" });
  // Choose a later record first, so recovery must keep it. At rest the hero shows only the
  // portrait (December 7): Left and Right on it change the record without opening the desk.
  const recordTitle = page.locator("[data-home-record-title]");
  const firstTitle = await recordTitle.textContent();
  await page.locator("[data-home-record-open]").press("ArrowRight");
  await expect(recordTitle).not.toHaveText(firstTitle);
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.scrollIntoViewIfNeeded();
  const ready = async () => {
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: readyTimeout });
    await expect.poll(async () => (await sceneEvidence(scene)).roomCount, { timeout: readyTimeout }).toBe(manifest.rooms.length);
    await expect.poll(async () => (await sceneEvidence(scene)).frames, { timeout: readyTimeout }).toBeGreaterThan(0);
  };
  await ready();
  const before = await sceneEvidence(scene);
  expect(before.currentRecord).toBeGreaterThan(0);
  await page.locator("[data-world-fullscreen]").click();
  // The first full-size allocation can occupy the software renderer longer
  // than the generic 15-second assertion budget. The retained CI trace reaches native
  // fullscreen after that deadline. Keep this a bounded readiness precondition
  // and return only its mode, rather than serializing the entire scene per poll.
  await expect.poll(() => scene.evaluate((element) => element.getSceneEvidence().fullscreen), { timeout: readyTimeout }).toBeTruthy();
  const allocationFrame = await scene.evaluate((element) => {
    element.setQualityTier("standard");
    const frame = element.getSceneEvidence().frames;
    element.labScene.requestFrame();
    return frame;
  });
  await expect.poll(async () => (await sceneEvidence(scene)).frames, { timeout: readyTimeout }).toBeGreaterThan(allocationFrame);
  const allocated = await sceneEvidence(scene);
  expect(allocated.quality.tier).toBe("standard");
  expect(allocated.quality.settings.maxSamples).toBe(4);
  // Compact full screen deliberately caps samples at two even in standard.
  expect(allocated.rendering.msaaSamples).toBe(allocated.resolution.compact ? 2 : 4);
  const loss = await scene.evaluate((element) => {
    const canvas = element.querySelector("canvas.home-desk-corner-canvas");
    const extension = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
    if (!extension) return { supported: false };
    // Use a real allocated standard tier, then lose its actual context. No synthetic frame costs,
    // governor observations or DOM events stand in for the driver loss.
    const evidence = element.getSceneEvidence();
    window.__coastalLostCanvas = canvas;
    extension.loseContext();
    return { supported: true, tier: evidence.quality.tier, pinned: evidence.quality.pinned };
  });
  expect(loss.supported, "This renderer must support the real context-loss gate").toBe(true);
  expect(loss.tier).toBe("standard");
  expect(loss.pinned).toBe(false);
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await expect(page.locator("#home-profile-image-container")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("sirui-scene-quality-cap"))).toBe("low");
  await expect(page.locator("[data-home-artifact-stage]")).not.toHaveClass(/is-world-immersive/);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await page.locator('[data-home-desk-mode="3d"]').click();
  await ready();
  const after = await sceneEvidence(scene);
  expect(after.currentRecord).toBe(before.currentRecord);
  expect(after.quality.tier).toBe("low");
  expect(after.quality.pinned).toBe(false);
  expect(after.fullscreen).toBeFalsy();
  expect(after.avatarId).toBeTruthy();
  expect(after.canvasWidth * after.canvasHeight).toBeGreaterThan(0);
  expect(await scene.evaluate((element) => element.querySelector("canvas.home-desk-corner-canvas") !== window.__coastalLostCanvas)).toBe(true);
  const screenshot = await scene.locator(SCENE_CANVAS).screenshot();
  const pixels = screenshotMetrics(screenshot);
  expect(pixels.uniqueColors).toBeGreaterThan(128);
  expect(pixels.luminanceVariance).toBeGreaterThan(12);
  await testInfo.attach("recovered-complete-home", { body: screenshot, contentType: "image/png" });
  await testInfo.attach("graphics-loss-recovery", {
    body: JSON.stringify({ loss, before, allocated, after, pixels, errors }, null, 2),
    contentType: "application/json",
  });
  expect(errors).toEqual([]);
});

test("coastal weather: retained natural rain clears the actual roofs, falls outside and holds when motion stops", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "One desktop and one phone view cover the actual roof/rain geometry.");
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page),
    { COASTAL_WEATHER_DATA } = await import(pathToFileURL(path.resolve(__dirname, "../../assets/js/home-scene/weather-data.mjs")).href),
    rainCase = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../fixtures/coastal-rain-nws-oct26.json"), "utf8")),
    forecast = rainCase.forecast,
    dateKey = rainCase.instant.slice(0, 10),
    minute = Number(rainCase.instant.slice(11, 13)) * 60 + Number(rainCase.instant.slice(14, 16));
  // Retain a real published wet NWS interval. Daily forecast refreshes must not
  // turn this renderer regression into a test of tomorrow's forecast.
  await preparePage(page);
  await page.route("**/home-scene/weather-data.mjs", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `export const COASTAL_WEATHER_DATA=${JSON.stringify({ ...COASTAL_WEATHER_DATA, forecast })};`,
    })
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date(rainCase.instant));
  await page.goto(publicRouteUrl("/?scene-lab=1"), { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    canvas = scene.locator(SCENE_CANVAS),
    ui = page.locator("[data-home-world-controls]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: readyTimeout });
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(400);
  const read = async () => {
    const { positionBytes, ...state } = await scene.evaluate(
      async (element, { dateKey, minute }) => {
        const e = element.getSceneEvidence(),
          root = element.labScene.scene,
          rain = root.getObjectByName("Bounded coastal rain");
        const bytes = rain.geometry.attributes.position.array;
        const { weatherAt } = await import(new URL("./assets/js/home-scene/coastal-weather.mjs", location.href).href);
        return {
          frames: e.frames,
          room: e.currentRoom,
          weather: weatherAt(dateKey, minute),
          rain: e.simulation.rain,
          positionBytes: Array.from(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)),
        };
      },
      { dateKey, minute }
    );
    return { ...state, hash: createHash("sha256").update(Uint8Array.from(positionBytes)).digest("hex") };
  };
  const wet = await read();
  expect(wet.weather.source).toBe("nws-forecast");
  expect(wet.rain.intensity).toBeCloseTo(0.28, 6);
  expect(wet.rain.extraPasses).toBe(0);
  expect(wet.rain.shadowCasters).toBe(0);
  expect(wet.rain.roofClip.built).toBeTruthy();
  expect(wet.rain.roofClip.triangles).toBeGreaterThan(0);
  const roof = await scene.evaluate(async (element) => {
    const THREE = await import(new URL("./assets/js/three.module.min.js", location.href).href),
      root = element.labScene.scene,
      roofs = [];
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      if (!object.isMesh) return;
      for (let owner = object; owner; owner = owner.parent)
        if (owner.userData.caveRoof) {
          roofs.push(object);
          break;
        }
    });
    const rain = root.getObjectByName("Bounded coastal rain"),
      a = rain.geometry.attributes.position.array,
      ray = new THREE.Raycaster(),
      witnesses = [];
    for (let i = 0; i < rain.geometry.drawRange.count / 2; i++) {
      const k = i * 6;
      ray.set(new THREE.Vector3(a[k + 3], 64, a[k + 5]), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(roofs, false)[0];
      if (hit)
        witnesses.push({ drop: i, bottom: a[k + 4], roof: hit.point.y, mesh: hit.object.name, landed: Math.abs(a[k + 1] - a[k + 4]) < 0.00001 });
    }
    return { meshCount: roofs.length, witnesses, failed: witnesses.filter((w) => w.bottom < w.roof - 0.2) };
  });
  expect(roof.meshCount).toBeGreaterThan(0);
  expect(roof.witnesses.length).toBeGreaterThan(0);
  expect(roof.failed).toEqual([]);
  const details = ui.locator("[data-world-lab]");
  if (!(await details.evaluate((e) => e.open))) await details.locator("summary").first().click();
  const pause = ui.locator("[data-world-pause]");
  await pause.click();
  await page.clock.runFor(200);
  const paused = await read();
  await page.clock.runFor(800);
  expect((await read()).hash).toBe(paused.hash);
  await pause.click();
  await page.clock.runFor(300);
  expect((await read()).hash).not.toBe(paused.hash);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(300);
  const reduced = await read();
  await page.clock.runFor(800);
  expect((await read()).hash).toBe(reduced.hash);
  await ui.locator("[data-world-view]").click();
  await page.clock.runFor(200);
  const outside = await read();
  expect(outside.room).toBe("outside");
  expect(outside.rain.drops - outside.rain.sheltered - outside.rain.nearCamera).toBeGreaterThan(0);
  const pixels = screenshotMetrics(await canvas.screenshot());
  expect(pixels.uniqueColors).toBeGreaterThan(128);
  expect(pixels.luminanceVariance).toBeGreaterThan(12);
  await testInfo.attach("retained-natural-shower", {
    body: JSON.stringify({ wet, roof, paused, reduced, outside, pixels, errors }, null, 2),
    contentType: "application/json",
  });
  expect(errors).toEqual([]);
});

test("coastal rain: first-contact ripples reach exposed sea and retain a paused frame", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "Desktop and touch cover both bounded rain histories.");
  test.setTimeout(900000);
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.clock.setFixedTime(new Date("2026-10-23T13:20:00-07:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  // This is an explicitly authored shower/contact regression. The separate retained-NWS case
  // above qualifies natural forecast plumbing; this case does not replace forecast data.
  await page.goto(publicRouteUrl("/?scene-lab=1&weather=rain"), { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    canvas = scene.locator(SCENE_CANVAS),
    ui = page.locator("[data-home-world-controls]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: readyTimeout });
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  await ui.locator("[data-world-view]").click();
  // A declared authoring eye keeps the actual rain box near exposed water. The default high
  // overview eye has a different vertical box and is not a water-contact witness.
  await scene.evaluate((element) => element.setLabCamera({ target: [0, -7.35, -32], yaw: 3.2, pitch: 0.17, radius: 24, free: true }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(1200);
  const wet = await sceneEvidence(scene),
    rain = wet.simulation.rain;
  expect(wet.currentRoom).toBe("outside");
  expect(wet.simulation.lightField.ready).toBeTruthy();
  expect(rain.contacts.impacts).toBeGreaterThan(0);
  expect(rain.ocean.total).toBeGreaterThan(0);
  expect(rain.ocean.active).toBeGreaterThan(0);
  expect(rain.ocean.active).toBeLessThanOrEqual(rain.ocean.maximum);
  expect(rain.ocean.binOverflow).toBe(0);
  expect(rain.ocean.extraPasses).toBe(0);
  expect(rain.ocean.animalWakeSlotsUsed).toBe(0);
  expect(rain.ocean.statistical.slopeVariance).toBeGreaterThan(0);
  expect(rain.ocean.statistical.calibrated).toBe(false);
  const details = ui.locator("[data-world-lab]");
  if (!(await details.evaluate((element) => element.open))) await details.locator("summary").first().click();
  await ui.locator("[data-world-pause]").click();
  await page.clock.runFor(200);
  const paused = (await sceneEvidence(scene)).simulation.rain;
  await page.clock.runFor(600);
  const held = (await sceneEvidence(scene)).simulation.rain;
  expect(held.contacts).toEqual(paused.contacts);
  expect(held.ocean).toEqual(paused.ocean);
  const pixels = screenshotMetrics(await canvas.screenshot());
  expect(pixels.uniqueColors).toBeGreaterThan(128);
  expect(pixels.luminanceVariance).toBeGreaterThan(12);
  await testInfo.attach("rain-first-contact", {
    body: JSON.stringify(
      {
        scope: "Complete product, authored shower, declared authoring eye,10Hz functional cadence. No native or phone speed claim.",
        wet,
        paused,
        held,
        pixels,
        errors,
      },
      null,
      2
    ),
    contentType: "application/json",
  });
  expect(errors).toEqual([]);
});
