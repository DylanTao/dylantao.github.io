const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio, screenshotMetrics, SCENE_CANVAS, sceneWait } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const { pauseSceneClock, useSoftwareSceneCadence, useNativeSceneFrames } = require("./scene-clock");
const { PNG } = require("pngjs");
const { pathToFileURL } = require("node:url");

// Readiness verifies complete composition, not GPU speed. Software CI retains a bounded
// two-minute budget; native checks share the existing ninety-second scene helper budget.
const SOFTWARE = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
const SCENE_READY_TIMEOUT = sceneWait(90000);

const homeManifest = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/manifest.json"), "utf8"));

// The gym's training session as the scene stages it, computed from the same pure modules, so a
// test can aim at a lift or a rest from the program instead of hard-coded seconds.
async function gymSession(day, minute, options) {
  const home = path.resolve(__dirname, "../../assets/js/home-scene");
  const { trainingAt, sessionState } = await import(pathToFileURL(path.join(home, "training.mjs")).href);
  const { sessionPose } = await import(pathToFileURL(path.join(home, "gym-session.mjs")).href);
  const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/manifest.json"), "utf8"));
  const info = trainingAt(config.training, day, minute, 0, options);
  const poseAt = (seconds) => sessionPose({ ...info, state: sessionState(info.timeline, seconds) }, config.equipment.gym);
  // The first second from `from` whose pose satisfies `test` for `hold` seconds.
  const steady = (from, test, hold) => {
    for (let t = from; t < info.timeline.duration - hold; t += 0.25) {
      let ok = true;
      for (let u = t; u <= t + hold && ok; u += 0.25) ok = test(poseAt(u));
      if (ok) return t;
    }
    throw new Error("no steady moment");
  };
  return { config, info, poseAt, steady };
}

// A press on the record plays it and opens the desk. On a touch screen the first press only shows
// the record, so a second one plays it; a press before the page is listening is pressed again.
async function pressRecord(page) {
  const opener = page.locator("[data-home-record-open]");
  const player = page.locator("[data-home-record-console]");
  for (let attempt = 0; attempt < 4 && (await player.isHidden()); attempt += 1) {
    await opener.click();
    await expect(player)
      .toBeVisible({ timeout: 1500 })
      .catch(() => {});
  }
  await expect(player).toBeVisible();
}
test("coastal temporal: moving geometry history improves edges and rejects disocclusion", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one native GPU fixture covers the temporal integrator independently of page layout");
  const errors = collectRuntimeErrors(page),
    url = publicRouteUrl("/temporal-aa-fixture/"),
    moduleUrl = publicRouteUrl("/assets/js/home-scene/temporal-study-fixture.mjs");
  let rejectDepth = true;
  await page.route(publicRouteUrl("/assets/js/home-scene/temporal-aa.mjs"), (route) => {
    let source = fs.readFileSync(path.resolve(__dirname, "../../assets/js/home-scene/temporal-aa.mjs"), "utf8");
    if (!rejectDepth) {
      const gate = "valid=mismatch<max(.01,.005*mv.b);";
      if (!source.includes(gate)) throw new Error("Temporal depth negative control no longer matches its actual shader gate");
      source = source.replace(gate, "valid=true;");
    }
    return route.fulfill({ contentType: "text/javascript", body: source });
  });
  await page.route(url, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Temporal AA fixture</title>" }));
  await page.route(moduleUrl, (route) =>
    route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.resolve(__dirname, "../fixtures/temporal-study.mjs"), "utf8") })
  );
  await page.goto(url);
  const result = await page.evaluate(async (moduleUrl) => {
    const { runTemporalStudy } = await import(moduleUrl);
    return runTemporalStudy();
  }, moduleUrl);
  expect(result.temporalMSE).toBeLessThan(result.baselineMSE * 0.9);
  expect(result.temporalEdgeMSE).toBeLessThan(result.baselineEdgeMSE * 0.9);
  expect(result.temporalErrorDelta).toBeLessThan(result.baselineErrorDelta * 0.95);
  expect(result.disocclusionMSE).toBeLessThan(0.00002);
  expect(result.reactiveMSE).toBeLessThan(0.00002);
  for (const [motion, expected] of [
    [result.skinMotion, result.skinExpected],
    [result.cpuMotion, result.cpuExpected],
    [result.cameraMotion, result.cameraExpected],
  ]) {
    expect(motion[0]).toBeCloseTo(expected, 3);
    expect(motion[2]).toBeCloseTo(4, 2);
    expect(motion[3]).toBe(1);
  }
  expect(result.restored).toBe(true);
  expect(result.downstreamDepth).toBeCloseTo(result.expectedDownstreamDepth, 2);
  expect(result.finishFailureRestored).toBe(true);
  expect(result.finishTargets).toEqual([4, 4, 4, 0, 2, 4].map((samples) => ({ scene: [samples, true, true], air: [0, false, false] })));
  expect(result.retiredGeometryReleased).toBe(true);
  expect(result.retainedGeometryBytes).toBe(result.expectedGeometryBytes);
  expect(result.unsupportedCoverage.active).toBe(false);
  expect(result.unsupportedCoverage.reason).toBe("unsupported coverage");
  expect(result.unsupportedProjectionRestored).toBe(true);
  expect(result.attributesRestored).toBe(true);
  expect(result.overBudget.active).toBe(false);
  expect(result.overBudget.reason).toBe("pixel budget");
  expect(errors).toEqual([]);
  for (const key of ["finalImage", "baselineImage", "referenceImage"]) {
    await testInfo.attach(key, { body: Buffer.from(result[key].split(",")[1], "base64"), contentType: "image/png" });
    delete result[key];
  }
  await testInfo.attach("temporal-evidence", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  // The revealed-surface assertion must reject a deliberately disabled depth gate.
  rejectDepth = false;
  await page.reload();
  const negative = await page.evaluate(async (moduleUrl) => (await import(moduleUrl)).runTemporalStudy(), moduleUrl);
  expect(negative.disocclusionMSE).toBeGreaterThan(0.01);
  for (const key of ["finalImage", "baselineImage", "referenceImage"]) delete negative[key];
  await testInfo.attach("temporal-disabled-depth-negative-control", { body: JSON.stringify(negative, null, 2), contentType: "application/json" });
  expect(errors).toEqual([]);
});

test("coastal steam: native GPU extinction, opaque clipping and nearest glass segmentation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one native GPU fixture tests the integrator independently of page layout");
  const errors = collectRuntimeErrors(page),
    url = publicRouteUrl("/volume-fixture/");
  await page.route(url, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Steam transport fixture</title>" }));
  await page.goto(url);
  const result = await page.evaluate(
    async (base) => {
      const THREE = await import(base + "assets/js/three.module.min.js"),
        { createSteamDensity } = await import(base + "assets/js/home-scene/steam-density.mjs"),
        { createSteamVolume } = await import(base + "assets/js/home-scene/steam-volume.mjs"),
        { createVolumeDepth } = await import(base + "assets/js/home-scene/volume-depth.mjs"),
        renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }),
        scene = new THREE.Scene(),
        camera = new THREE.PerspectiveCamera(40, 1, 0.05, 10),
        target = new THREE.WebGLRenderTarget(96, 96),
        depth = createVolumeDepth(renderer, scene),
        field = createSteamDensity({ bounds: { min: [-1, -1, -0.5], max: [1, 1, 1] }, grid: [8, 8, 8], surfaceY: -1, center: [0, 0], radius: 1 }),
        volume = createSteamVolume(field, { extinction: 1 }),
        incident = [0.7, 0.45, 0.2],
        backing = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.3, 0.4) })),
        glass = new THREE.Mesh(
          new THREE.PlaneGeometry(4, 4),
          new THREE.MeshPhysicalMaterial({ transmission: 1, ior: 1.5, thickness: 0.01, roughness: 0, metalness: 0 })
        );
      field.state.density.fill(0.4);
      field.writeAtlas();
      volume.uniforms.steamAtlas.value.needsUpdate = true;
      volume.setLighting({ ambient: incident, directional: [0, 0, 0] });
      renderer.setSize(96, 96);
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      document.body.append(renderer.domElement);
      camera.position.set(0, 0, 3);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      backing.position.z = -0.6;
      scene.add(backing, glass, volume.object);
      depth.resize(96, 96);
      function sample({ steam = true, pane = false, opaqueZ = -0.6 } = {}) {
        glass.visible = pane;
        volume.object.visible = steam;
        backing.position.z = opaqueZ;
        scene.updateMatrixWorld(true);
        depth.render(camera, volume);
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        const pixel = new Uint8Array(4);
        renderer.readRenderTargetPixels(target, 48, 48, 1, 1, pixel);
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return [...pixel].slice(0, 3).map((c) => c / 255);
      }
      const clear = sample({ steam: false }),
        fog = sample(),
        throughGlass = sample({ pane: true }),
        opaqueInFront = sample({ opaqueZ: 1.2 }),
        // Each end's 8% support taper integrates to half its length. This
        // analytic optical depth accounts for the rendered bounded medium.
        opticalDepth = 0.4 * 1.5 * 0.92,
        expected = clear.map((c, i) => c * Math.exp(-opticalDepth) + incident[i] * 0.94 * (1 - Math.exp(-opticalDepth))),
        evidence = volume.evidence();
      // Keep the final native fixture visible for the captured acceptance image.
      sample({ pane: true });
      return { clear, fog, throughGlass, opaqueInFront, expected, evidence, depth: depth.evidence() };
    },
    publicRouteUrl("/").replace(/\/?$/, "/")
  );
  fs.writeFileSync(testInfo.outputPath("steam-native-gpu-fixture.json"), JSON.stringify(result, null, 2));
  for (let i = 0; i < 3; i++) {
    expect(Math.abs(result.fog[i] - result.expected[i])).toBeLessThan(0.012);
    expect(Math.abs(result.opaqueInFront[i] - result.clear[i])).toBeLessThan(0.008);
    // Dielectric Fresnel/refraction change the backing slightly; a whole
    // interval of missing or duplicated fog exceeds this measured tolerance.
    expect(Math.abs(result.throughGlass[i] - result.fog[i])).toBeLessThan(0.035);
  }
  expect(result.evidence.depthBound).toBe(true);
  expect(result.depth.passes).toBe(2);
  expect(errors).toEqual([]);
  await page.locator("canvas").screenshot({ path: testInfo.outputPath("steam-native-gpu-fixture.png") });
  fs.writeFileSync(testInfo.outputPath("steam-native-gpu-fixture.json"), JSON.stringify(result, null, 2));
});

test("record: a discovered card keeps its source link keyboard activation", async ({ page, context }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.route("https://open.spotify.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Record source</title>" })
  );
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const opener = page.locator("[data-home-record-open]"),
    card = page.locator("[data-home-record-card]").first();
  await opener.focus();
  await opener.press("d");
  await expect(card).toBeVisible();
  await card.focus();
  await card.press("Enter");
  await expect(card).toHaveAttribute("aria-expanded", "true");
  const source = card.getByRole("link", { name: "Listen on Spotify" });
  // Mobile WebKit's default Tab policy skips anchors; focus the same native
  // link explicitly there before exercising its actual Enter activation.
  if (testInfo.project.use.browserName === "webkit" && testInfo.project.use.isMobile) await source.focus();
  else await card.press("Tab");
  await expect(source).toBeFocused();
  const href = await source.getAttribute("href"),
    stage = page.locator("[data-home-artifact-stage]"),
    title = page.locator("[data-home-record-title]"),
    selected = await title.textContent(),
    discovered = await stage.getAttribute("data-dropped-records");
  await page.locator(".home-hero-media").screenshot({ path: testInfo.outputPath("record-source-keyboard.png") });
  const popupPromise = page.waitForEvent("popup", { timeout: 5000 });
  await source.press("Enter");
  const popup = await popupPromise;
  await expect(popup).toHaveURL(href);
  await popup.close();
  await expect(card).toHaveAttribute("aria-expanded", "true");
  await expect(title).toHaveText(selected);
  await expect(stage).toHaveAttribute("data-dropped-records", discovered);
  expect(errors).toEqual([]);
});

test("coastal transport: cold onsen arrival waits for a delayed avatar before filling its footprint", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  // The camera opens in the occupied bath, where its silhouette and water are inspected.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-02T20:10:00-07:00"));
  const details = [];
  page.on("request", (request) => {
    const file = path.basename(new URL(request.url()).pathname);
    if (/^detail-.*\.glb$/.test(file)) details.push(file);
  });
  let releaseAvatar;
  const avatarHeld = new Promise((resolve) => (releaseAvatar = resolve));
  await page.route("**/assets/models/home/sirui-*.glb", async (route) => {
    await avatarHeld;
    await route.continue();
  });
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await expect.poll(() => scene.evaluate((e) => Boolean(e.getSceneEvidence?.()?.simulation.onsen)), { timeout: SCENE_READY_TIMEOUT }).toBe(true);
    await expect(scene).toHaveAttribute("data-scene-state", "loading");
    const waiting = await evidence(scene);
    expect(waiting.activity).toBe("soak");
    expect(waiting.actorCount).toBe(0);
    // Before the avatar sets the camera the study is only a placeholder.
    // Fetch the bath surround now, without a second copy or the library.
    await expect.poll(() => details).toEqual(["detail-onsen.glb"]);
    await scene.locator(SCENE_CANVAS).screenshot({ path: testInfo.outputPath("onsen-awaiting-avatar.png") });
    expect(errors).toEqual([]);
    releaseAvatar();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    await expect.poll(async () => (await evidence(scene)).simulation.onsen.obstacle).not.toBeNull();
    const arrived = await evidence(scene);
    expect(arrived.currentRoom).toBe("onsen");
    expect(details).toEqual(["detail-onsen.glb"]);
    expect(arrived.loading.streamedDetails.ready).toContain("detail-onsen.glb");
    const surround = arrived.loading.models.find((model) => model.asset === "detail-onsen.glb");
    expect(surround.prefetched).toBe(true);
    expect(surround.parsedMilliseconds).toBeLessThan(arrived.loading.firstFrameMilliseconds);
    expect(arrived.actorCount).toBe(1);
    expect(arrived.simulation.onsen.obstacle.radius).toBe(0.17);
    expect(Math.abs(arrived.simulation.onsen.relativeMassError)).toBeLessThan(1e-10);
    expect(arrived.animationSeconds).toBe(0);
    await scene.locator(SCENE_CANVAS).screenshot({ path: testInfo.outputPath("onsen-avatar-arrived.png") });
    expect(errors).toEqual([]);
  } finally {
    releaseAvatar();
  }
});

test("record: portrait player preserves rotation and offscreen suspension", async ({ page }, testInfo) => {
  await preparePage(page, "afternoon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-09-29T12:00:00-07:00") });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const record = page.locator("[data-home-record-scene]");
  const transport = page.locator(".home-record-transport");
  const play = page.locator("[data-home-record-play]");
  await page.evaluate(() => document.fonts.ready);
  // The header measures its height after window.load. Start the transport
  // baseline after that page-wide layout change, before any player input.
  await expect.poll(() => page.locator("body").evaluate((e) => e.style.paddingTop)).not.toBe("");
  const opener = page.locator("[data-home-record-open]");
  const panel = page.getByRole("group", { name: "Now playing", includeHidden: true });
  const cover = page.locator("[data-home-record-track-cover]");
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await expect(cover).not.toHaveAttribute("src");
  const portrait = page.locator("#home-profile-image-container");
  // Hovering or focusing the portrait shows the record alone; the player stays closed.
  if (await page.evaluate(() => matchMedia("(hover: hover)").matches)) {
    await opener.hover();
    await expect(portrait).toHaveAttribute("data-record-visual", "disc");
    await expect(panel).toBeHidden();
    await page.mouse.move(1, 1);
    await expect(portrait).toHaveAttribute("data-record-visual", "portrait");
  }
  await opener.focus();
  await expect(panel).toBeHidden();
  // Enter plays the record and opens the desk with its player.
  await opener.press("Enter");
  await expect(panel).toBeVisible();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByText("Sirui, Chat & Claude", { exact: true })).toBeVisible();
  await expect(page.locator("[data-home-record-track-title]")).toHaveText("A Tugboat for Two");
  await expect(cover).toHaveAttribute("src", /\/record-sleeves\/a-tugboat-for-two\.svg$/);
  await expect.poll(() => cover.evaluate((image) => image.naturalWidth > 0 && image.naturalWidth === image.naturalHeight)).toBe(true);
  await expect(page.locator("[data-home-record-seek]")).toBeEnabled();
  await play.focus();
  await play.press("Escape");
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await opener.press("Enter");
  await expect(panel).toBeVisible();
  // Accessible clicks may scroll the controls into view. Compare their actual
  // document position rather than their position in a moving viewport.
  const transportPosition = () =>
    transport.evaluate((e) => {
      const box = e.getBoundingClientRect();
      return { x: box.left + window.scrollX, y: box.top + window.scrollY };
    });
  // The desk settles before the controls are measured.
  await expect.poll(() => page.evaluate(() => window.homeDesk?.evidence().tilt ?? 1)).toBeGreaterThan(0.99);
  await page.waitForTimeout(700);
  const controlsBefore = await transportPosition();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().loaded)).toBe(true);
  await page.waitForTimeout(500);
  await play.click();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
  const paused = await record.evaluate((e) => e.getRecordEvidence().angle);
  await page.waitForTimeout(800);
  expect(await record.evaluate((e) => e.getRecordEvidence().angle)).toBe(paused);
  // Browser IPC can add hundreds of milliseconds on software-WebGL runners.
  // Observe the exact resume boundary, then advance 100 ms of animation time.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  expect(await record.evaluate((e) => e.getRecordEvidence().angle)).toBe(paused);
  await page.clock.runFor(100);
  const resumed = await record.evaluate((e) => e.getRecordEvidence().angle);
  const change = Math.atan2(Math.sin(resumed - paused), Math.cos(resumed - paused));
  expect(change).toBeGreaterThan(0);
  expect(change).toBeLessThan(0.12);
  const titleBefore = await page.locator("[data-home-record-title]").textContent();
  await play.press("ArrowRight");
  await expect(page.locator("[data-home-record-title]")).not.toHaveText(titleBefore);
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await play.press("ArrowLeft");
  await expect(page.locator("[data-home-record-title]")).toHaveText(titleBefore);
  await page.clock.resume();
  await page.locator("[data-home-record-next]").click();
  await expect(page.locator("[data-home-record-title]")).not.toHaveText("Yellow Submarine");
  const controlsAfter = await transportPosition();
  expect(Math.abs(controlsBefore.x - controlsAfter.x)).toBeLessThan(1);
  expect(Math.abs(controlsBefore.y - controlsAfter.y)).toBeLessThan(1);
  for (const control of await transport.locator("button").all()) {
    const box = await control.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    const panelBox = await panel.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(panelBox.x);
    expect(box.x + box.width).toBeLessThanOrEqual(panelBox.x + panelBox.width);
    expect(box.y).toBeGreaterThanOrEqual(panelBox.y);
    expect(box.y + box.height).toBeLessThanOrEqual(panelBox.y + panelBox.height);
  }
  await page.locator(".home-record-player").screenshot({ path: testInfo.outputPath("record-player.png") });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
  await page.locator(".home-record-player").scrollIntoViewIfNeeded();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
});

test("a new homepage visit restores the portrait and photoreal palette with the record paused", async ({ page }) => {
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    sessionStorage.setItem("sirui-scene-mode", "3d");
    window.siteArt.set("thermal");
  });
  const songs = [];
  page.on("request", (request) => {
    if (/\.mp3(?:\?|$)/.test(request.url())) songs.push(request.url());
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-home-desk-mode="2d"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  expect(await page.locator("[data-home-record-audio]").evaluate((element) => [element.paused, element.getAttribute("src")])).toEqual([true, null]);
  expect(songs).toEqual([]);

  // Project links explicitly ask for 3D, even with a saved 2D preference. Hold
  // the controller here so the check also covers leaving while it is loading.
  await page.goto(publicRouteUrl("/projects/graphics-lab/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => sessionStorage.setItem("sirui-scene-mode", "2d"));
  const link = page.getByRole("link", { name: "Open the 3D home", exact: true });
  await expect(link).toHaveAttribute("href", /\/#home-3d$/);
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route("**/home-scene/controller.mjs*", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await link.click();
    const button = page.locator("#home-3d");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toBeInViewport();
    await page.locator('[data-home-desk-mode="2d"]').click();
    await expect(button).toHaveAttribute("aria-pressed", "false");
    expect(new URL(page.url()).hash).toBe("");
  } finally {
    release();
  }
});

test("record audio: native playback, cue replacement and keyboard seek use the original recordings", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const play = page.locator("[data-home-record-play]");
  const audio = page.locator("[data-home-record-audio]");
  const seek = page.locator("[data-home-record-seek]");
  const read = () =>
    audio.evaluate((element) => ({
      title: element.dataset.title,
      source: element.getAttribute("src"),
      time: element.currentTime,
      paused: element.paused,
      duration: element.duration,
    }));
  expect(await read()).toMatchObject({ title: "A Tugboat for Two", source: null, paused: true });
  // A click on the record plays it.
  await pressRecord(page);
  await expect.poll(async () => (await read()).time).toBeGreaterThan(0.15);
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-home-record-next]").click();
  await expect
    .poll(async () => {
      const state = await read();
      return state.title === "All the Windows Open" && state.source?.endsWith("/all-the-windows-open.mp3") && !state.paused && state.time > 0.15;
    })
    .toBe(true);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  // Since eb2f7a897 a record fades out over 220 ms before the element itself pauses.
  await expect.poll(async () => (await read()).paused).toBe(true);
  await seek.press("Home");
  await expect(page.locator("[data-home-record-elapsed]")).toHaveText("0:00");
  // Duh watches #main for child-list changes. A tick of the fixed-width
  // clock should update the existing digits without rebuilding its text nodes.
  const clock = page.locator("[data-home-record-elapsed], [data-home-record-duration]");
  const digits = await page.evaluateHandle(() =>
    [...document.querySelectorAll("[data-home-record-elapsed], [data-home-record-duration]")].map((label) => label.firstChild)
  );
  await seek.press("PageUp");
  await expect.poll(async () => (await read()).time).toBeGreaterThan(1);
  const paused = await read();
  expect(paused.paused).toBe(true);
  expect(paused.duration).toBeCloseTo(33.35, 1);
  await expect(seek).toHaveAttribute("aria-valuetext", /^0:0[1-9] of 0:33$/);
  await expect(clock).toHaveText([/^0:0[1-9]$/, "0:33"]);
  expect(await clock.evaluateAll((labels, nodes) => labels.every((label, i) => label.firstChild === nodes[i]), digits)).toBe(true);
  await digits.dispose();
  await play.click();
  await expect.poll(async () => (await read()).time).toBeGreaterThan(paused.time + 0.05);
  await play.click();
  await expect.poll(async () => (await read()).paused).toBe(true);
  await capture(testInfo, "record-seek-paused", await page.locator(".home-record-player").screenshot());
  const saved = await read();
  // The pointer is still over Play. Hiding the card must not let the portrait
  // behind that button count the resulting pointerenter as a new hover.
  await play.press("Escape");
  await expect(page.locator("[data-home-record-open]")).toBeFocused();
  await expect(page.locator("[data-home-record-console]")).toBeHidden();
  expect(await read()).toMatchObject({ time: saved.time, title: saved.title, paused: true });
  expect(errors).toEqual([]);
});

test("record physics: the needle lifts before artwork changes and rapid cues preserve phase", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-09-30T13:00:00-07:00") });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const record = page.locator("[data-home-record-scene]"),
    play = page.locator("[data-home-record-play]");
  await pressRecord(page);
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics?.phase)).toBe("tracking");
  await expect.poll(() => record.evaluate((e) => Boolean(e.getRecordEvidence().artwork))).toBe(true);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  const before = await record.evaluate((e) => e.getRecordEvidence());
  await page.locator("[data-home-record-next]").click();
  const cue = await record.evaluate((e) => e.getRecordEvidence());
  expect(cue.mechanics.angle).toBe(before.mechanics.angle);
  expect(cue.mechanics.velocity).toBe(before.mechanics.velocity);
  expect(cue.artwork).toBe(before.artwork);
  expect(cue.cuePending).toBe(true);
  await page.clock.runFor(100);
  expect((await record.evaluate((e) => e.getRecordEvidence())).artwork).toBe(before.artwork);
  await page.clock.runFor(400);
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().artwork)).not.toBe(before.artwork);
  expect((await record.evaluate((e) => e.getRecordEvidence())).recordTransfer.lift).toBeGreaterThan(0.44);
  await play.click();
  const stopped = await record.evaluate((e) => e.getRecordEvidence().mechanics);
  await play.click();
  const resumed = await record.evaluate((e) => e.getRecordEvidence().mechanics);
  expect(resumed.angle).toBe(stopped.angle);
  expect(resumed.yaw).toBe(stopped.yaw);
  expect(resumed.lift).toBe(stopped.lift);
  await page.clock.runFor(1500);
  await page.locator(".home-record-player").screenshot({ path: testInfo.outputPath("physical-record-player.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await record.evaluate((e) => e.getRecordEvidence())).running).toBe(false);
  expect((await record.evaluate((e) => e.getRecordEvidence())).running).toBe(false);
  expect(errors).toEqual([]);
});

for (const graphics of ["delayed", "unavailable"]) {
  test(`record physics: ${graphics} graphics keep the same interruptible 2D mechanics`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-09-30T13:00:00-07:00") });
    let releaseGraphics;
    const graphicsGate = new Promise((resolve) => {
      releaseGraphics = resolve;
    });
    await page.route("**/three.module.min.js", async (route) => {
      if (graphics === "delayed") {
        await graphicsGate;
        await route.continue();
      } else {
        // A handled import exception exercises the genuine fallback without
        // introducing an expected network/console error into this assertion.
        await route.fulfill({ contentType: "application/javascript", body: "throw new Error('Deliberate graphics-unavailable fixture');" });
      }
    });
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
    await expect(page.locator("#home-profile-image-container")).toBeVisible();
    const record = page.locator("[data-home-record-scene]"),
      play = page.locator("[data-home-record-play]");
    await page.locator("[data-home-record-open]").focus();
    await page.locator("[data-home-record-open]").press("Enter");
    await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanicsLoaded)).toBe(true);
    await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics.phase)).toBe("tracking");
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
    const before = await record.evaluate((e) => e.getRecordEvidence());
    const beforeBackground = await record.locator(".home-record-art").evaluate((e) => getComputedStyle(e).backgroundImage);
    expect(before.fallback).toBe(true);
    expect(before.mechanics.rpm).toBeCloseTo(33 + 1 / 3, 1);
    await page.locator("[data-home-record-next]").click();
    const first = await record.evaluate((e) => e.getRecordEvidence());
    expect(first.mechanics.angle).toBe(before.mechanics.angle);
    expect(first.mechanics.velocity).toBe(before.mechanics.velocity);
    await page.clock.runFor(100);
    expect((await record.evaluate((e) => e.getRecordEvidence())).artwork).toBe(before.artwork);
    expect(await record.locator(".home-record-art").evaluate((e) => getComputedStyle(e).backgroundImage)).toBe(beforeBackground);
    await page.locator("[data-home-record-next]").click();
    await page.clock.runFor(1300);
    const cued = await record.evaluate((e) => e.getRecordEvidence());
    expect(cued.cuePending).toBe(false);
    expect(cued.recordTransfer.lift).toBeGreaterThan(0.44);
    expect(cued.artwork).not.toBe(before.artwork);
    const selectedImage = (await page.locator("#home-profile-image-container").getAttribute("data-record-images")).split("|")[2];
    expect(new URL(cued.artwork, page.url()).pathname).toBe(new URL(selectedImage, page.url()).pathname);
    expect(cued.mechanics.phase).toBe("tracking");
    const transform = await record.locator(".home-record-art").evaluate((e) => getComputedStyle(e).transform);
    expect(transform).not.toBe("none");
    await play.focus();
    await play.press(" ");
    const stopping = await record.evaluate((e) => e.getRecordEvidence().mechanics);
    await play.press(" ");
    const restarting = await record.evaluate((e) => e.getRecordEvidence().mechanics);
    for (const key of ["angle", "velocity", "yaw", "lift"]) expect(restarting[key]).toBe(stopping[key]);
    await page.clock.runFor(1400);
    await capture(testInfo, `physical-record-${graphics}`, await page.locator(".home-record-player").screenshot());
    if (graphics === "delayed") {
      const fallbackPose = await record.evaluate((e) => e.getRecordEvidence().mechanics);
      releaseGraphics();
      await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().loaded)).toBe(true);
      expect((await record.evaluate((e) => e.getRecordEvidence())).mechanics.angle).toBe(fallbackPose.angle);
      expect((await record.evaluate((e) => e.getRecordEvidence())).mechanics.velocity).toBe(fallbackPose.velocity);
    }
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hidden = await record.evaluate((e) => e.getRecordEvidence());
    expect(hidden.running).toBe(false);
    await page.clock.runFor(500);
    expect((await record.evaluate((e) => e.getRecordEvidence())).mechanics.angle).toBe(hidden.mechanics.angle);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(100);
    expect((await record.evaluate((e) => e.getRecordEvidence())).mechanics.angle).toBeGreaterThan(hidden.mechanics.angle);
    await page.emulateMedia({ reducedMotion: "reduce" });
    // The media-query change event reaches the page as a separate task after emulation returns.
    await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
    await page.locator("[data-home-record-next]").click();
    expect((await record.evaluate((e) => e.getRecordEvidence())).cuePending).toBe(false);
    expect(errors).toEqual([]);
  });
}

for (const graphics of ["native", "unavailable"]) {
  test(`record physics: ${graphics} skip then pause retains artwork until the needle clears`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-10-01T13:00:00-07:00") });
    if (graphics === "unavailable")
      await page.route("**/three.module.min.js", (route) =>
        route.fulfill({ contentType: "application/javascript", body: "throw new Error('Deliberate graphics-unavailable fixture');" })
      );
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    const record = page.locator("[data-home-record-scene]"),
      play = page.locator("[data-home-record-play]"),
      art = record.locator(".home-record-art");
    await pressRecord(page);
    await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics?.phase)).toBe("tracking");
    if (graphics === "native") await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().loaded)).toBe(true);
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
    const before = await record.evaluate((e) => e.getRecordEvidence());
    const beforeBackground = await art.evaluate((e) => getComputedStyle(e).backgroundImage);
    await page.locator("[data-home-record-next]").click();
    expect(await art.evaluate((e) => getComputedStyle(e).backgroundImage)).toBe(beforeBackground);
    await page.clock.runFor(50);
    const lifting = await record.evaluate((e) => e.getRecordEvidence().mechanics);
    expect(lifting.lift).toBeLessThan(0.44);
    await play.click();
    const paused = await record.evaluate((e) => e.getRecordEvidence());
    expect(paused.cuePending).toBe(true);
    expect(paused.playing).toBe(false);
    for (const key of ["angle", "velocity", "yaw", "lift"]) expect(paused.mechanics[key]).toBe(lifting[key]);
    expect(paused.artwork).toBe(before.artwork);
    expect(await art.evaluate((e) => getComputedStyle(e).backgroundImage)).toBe(beforeBackground);
    // A second choice while paused replaces the queue, rather than bypassing it.
    await page.locator("[data-home-record-next]").click();
    expect(await art.evaluate((e) => getComputedStyle(e).backgroundImage)).toBe(beforeBackground);
    await page.clock.runFor(1000);
    const selected = (await page.locator("#home-profile-image-container").getAttribute("data-record-images")).split("|")[2];
    await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().artwork)).toContain(new URL(selected, page.url()).pathname);
    const final = await record.evaluate((e) => e.getRecordEvidence());
    expect(final.cuePending).toBe(false);
    expect(final.recordTransfer.lift).toBeGreaterThan(0.44);
    expect(final.playing).toBe(false);
    expect(await art.evaluate((e) => getComputedStyle(e).backgroundImage)).not.toBe(beforeBackground);
    await capture(testInfo, `pause-cue-${graphics}`, await page.locator(".home-record-player").screenshot());
    expect(errors).toEqual([]);
  });
}

test("record physics: touch transport transfers the spindle and saves the 2D recording position", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "Real Chromium touch context exercises the transport.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const record = page.locator("[data-home-record-scene]");
  // A first tap shows the record, a second plays it and opens the desk.
  await page.locator("[data-home-record-open]").tap();
  await page.locator("[data-home-record-open]").tap();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics?.phase)).toBe("tracking");
  await page.locator("[data-home-record-next]").tap();
  await page.locator("[data-home-record-prev]").tap();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics?.phase)).toBe("tracking");
  await page.locator('[data-home-desk-mode="3d"]').tap();
  const scene = page.locator("[data-home-desk-scene]");
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  await expect(scene).toHaveAttribute("data-record-spinning", "true");
  await page.locator('[data-home-desk-mode="2d"]').tap();
  expect((await record.evaluate((e) => e.getRecordEvidence())).playing).toBe(false);
  const audio = page.locator("[data-home-record-audio]");
  const saved = await audio.evaluate((e) => e.currentTime);
  expect(await audio.evaluate((e) => e.paused)).toBe(true);
  await page.locator("[data-home-record-open]").tap();
  await page.locator("[data-home-record-open]").tap();
  await expect.poll(() => audio.evaluate((e) => e.currentTime)).toBeGreaterThan(saved);
  await page.locator("[data-home-record-play]").tap();
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

test("record physics: a late old texture cannot replace the newest cue and disposal stays quiet", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-09-30T13:00:00-07:00") });
  let releaseOldTexture;
  const imageGate = new Promise((resolve) => {
    releaseOldTexture = resolve;
  });
  // Block the second meme image, including its preload, before navigation.
  const response = await page.request.get(publicRouteUrl("/"));
  const imagePaths = (await response.text()).match(/data-record-images="([^"]+)"/)[1].split("|");
  await page.route(`**${imagePaths[1]}`, async (route) => {
    await imageGate;
    await route.continue();
  });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const record = page.locator("[data-home-record-scene]");
  await pressRecord(page);
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().loaded)).toBe(true);
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanics.phase)).toBe("tracking");
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  const first = await record.evaluate((e) => e.getRecordEvidence());
  await page.locator("[data-home-record-next]").click();
  await page.clock.runFor(1000);
  const waiting = await record.evaluate((e) => e.getRecordEvidence());
  expect(waiting.artwork).toBe(first.artwork);
  expect(waiting.mechanics.lift).toBeGreaterThan(0.456);
  expect(waiting.mechanics.phase).toBe("swinging");
  await page.locator("[data-home-record-next]").click();
  await page.clock.runFor(700);
  await expect.poll(() => record.evaluate((e) => new URL(e.getRecordEvidence().artwork, location.href).pathname)).toBe(imagePaths[2]);
  releaseOldTexture();
  await expect
    .poll(() =>
      page.evaluate(
        (src) =>
          Array.from(document.images)
            .filter((i) => i.src.endsWith(src))
            .every((i) => i.complete),
        imagePaths[1]
      )
    )
    .toBe(true);
  await page.clock.runFor(1400);
  expect(new URL((await record.evaluate((e) => e.getRecordEvidence())).artwork).pathname).toBe(imagePaths[2]);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
  await page.clock.runFor(300);
  expect((await record.evaluate((e) => e.getRecordEvidence())).running).toBe(false);
  expect(errors).toEqual([]);
});

test("record physics: reduced motion composes the SVG player without requesting Three", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  let graphicsRequests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/three.module.min.js")) graphicsRequests++;
  });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const record = page.locator("[data-home-record-scene]");
  await pressRecord(page);
  await expect.poll(() => record.evaluate((e) => e.getRecordEvidence().mechanicsLoaded)).toBe(true);
  const before = await record.evaluate((e) => e.getRecordEvidence());
  expect(before.mechanics.phase).toBe("tracking");
  expect(before.running).toBe(false);
  await page.locator("[data-home-record-next]").click();
  const after = await record.evaluate((e) => e.getRecordEvidence());
  expect(after.artwork).not.toBe(before.artwork);
  expect(after.mechanics.angle).toBe(before.mechanics.angle);
  expect(after.cuePending).toBe(false);
  expect(graphicsRequests).toBe(0);
  await expect(record.locator("canvas")).toHaveCount(0);
  await capture(testInfo, "physical-record-reduced-svg", await page.locator(".home-record-player").screenshot());
  expect(errors).toEqual([]);
});

test("record: touch skip retains a visible play/pause cue with reduced motion", async ({ page, isMobile }, testInfo) => {
  test.skip(!isMobile, "touch-only playback state");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const viewport = { ...page.viewportSize(), height: 844 };
  await page.setViewportSize(viewport);
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const play = page.locator("[data-home-record-play]");
  const next = page.locator("[data-home-record-next]");
  const panel = page.locator("[data-home-record-console]");
  const scene = page.locator("[data-home-record-scene]");
  await expect(panel).toBeHidden();
  // On a short phone the top of the portrait is already tappable while the
  // new card would sit below the fold. Exercise that first tap without the
  // test driver's element auto-scroll.
  const portrait = await page.locator("[data-home-record-open]").boundingBox();
  const tapY = Math.min(portrait.y + portrait.height / 4, viewport.height - 16);
  expect(tapY).toBeGreaterThan(portrait.y + 10);
  // The first tap shows the record and plays nothing; the second plays it and opens the player.
  await page.touchscreen.tap(portrait.x + portrait.width / 2, tapY);
  await expect(page.locator("#home-profile-image-container")).toHaveAttribute("data-record-visual", "disc");
  await expect(panel).toBeHidden();
  await expect(page.locator("[data-home-record-audio]")).not.toHaveAttribute("src");
  await page.touchscreen.tap(portrait.x + portrait.width / 2, tapY);
  await expect(panel).toBeVisible();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  const card = await panel.boundingBox();
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.y + card.height).toBeLessThanOrEqual(viewport.height + 1);
  await expect.poll(() => scene.evaluate((e) => e.getRecordEvidence().mechanicsLoaded)).toBe(true);
  await next.tap();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(play.locator("[data-home-record-pause-icon]")).toBeVisible();
  await play.tap();
  await next.tap();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(play.locator("[data-home-record-play-icon]")).toBeVisible();
  const source = await page.locator("[data-home-record-source]").boundingBox();
  expect(source.height).toBeGreaterThanOrEqual(24);
  expect((await scene.evaluate((e) => e.getRecordEvidence())).running).toBe(false);
  await capture(testInfo, "touch-record-state", await page.locator(".home-record-player").screenshot());
  expect(errors).toEqual([]);
});

// A visit draws one random cup. Pin a recipe only for the material under test.
async function useRecipe(page, id) {
  expect(await page.evaluate(async (key) => (await window.homeDesk.ensureMug()).setDrink(key), id)).toBe(true);
}

test("home desk: the first swipe across the drawing cannot spill after release", async ({ page, isMobile }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "morning");
  await page.addInitScript(() => sessionStorage.setItem("site-time", "450"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  let resume;
  const pending = new Promise((resolve) => (resume = resolve));
  const model = "**/home-desk/mug.mjs*";
  await page.route(model, async (route) => {
    await pending;
    await route.continue();
  });
  const mug = page.locator("[data-home-desk-mug]");
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
    await pressRecord(page);
    await expect(mug).toBeVisible();
    await mug.scrollIntoViewIfNeeded();
    const rect = await mug.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    expect(await mug.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), { x, y })).toBe(true);
    const request = page.waitForRequest(model, { timeout: 10000 });
    if (isMobile) {
      const touch = await page.context().newCDPSession(page);
      try {
        for (const [type, dx] of [
          ["touchStart", 0],
          ["touchMove", -34],
          ["touchEnd", 0],
        ]) {
          await touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }] });
        }
      } finally {
        await touch.detach();
      }
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 34, y, { steps: 3 });
      await page.mouse.up();
    }
    await request;
    expect(await page.evaluate(() => window.homeDesk.evidence().ready)).toBe(false);
  } finally {
    resume();
  }
  await page.waitForFunction(() => window.homeDesk.evidence().ready);
  const desk = () => page.evaluate(() => window.homeDesk.evidence());
  expect(await desk()).toMatchObject({ open: true, held: false, peeking: false, spilled: 0, volume: 0.9 });
  if (isMobile) await mug.tap();
  else await mug.click();
  await expect.poll(async () => (await desk()).spilled).toBeGreaterThan(0.8);
  expect(errors).toEqual([]);
});

test("home desk: a delayed first lift cannot pour into a later visit", async ({ page, isMobile }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "morning");
  await page.addInitScript(() => sessionStorage.setItem("site-time", "450"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  let resume;
  const pending = new Promise((resolve) => (resume = resolve));
  const model = "**/home-desk/mug.mjs*";
  await page.route(model, async (route) => {
    await pending;
    await route.continue();
  });
  const mug = page.locator("[data-home-desk-mug]");
  const activate = () => (isMobile ? mug.tap() : mug.press("Enter"));
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
    await pressRecord(page);
    await expect(mug).toBeVisible();
    const requested = page.waitForRequest(model);
    await activate();
    await requested;
    await page.keyboard.press("Escape");
    await expect(mug).toBeHidden();
    // The console can still be visible while closing. Open the record
    // explicitly, using its semantic state rather than the fading panel.
    const opener = page.locator("[data-home-record-open]");
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await opener.press("Enter");
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(mug).toBeVisible();
  } finally {
    resume();
  }
  await page.waitForFunction(() => window.homeDesk.evidence().ready);
  const desk = () => page.evaluate(() => window.homeDesk.evidence());
  expect(await desk()).toMatchObject({ open: true, held: false, peeking: false, spilled: 0, volume: 0.9 });
  await expect(mug).toHaveAttribute("aria-pressed", "false");
  await activate();
  await expect.poll(async () => (await desk()).spilled).toBeGreaterThan(0.8);
  expect(errors).toEqual([]);
});

test("home desk: an interrupted pickup puts the mug down and accepts the next drag", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Exercise real mouse capture and keyboard focus.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  const mug = page.locator("[data-home-desk-mug]");
  const player = page.locator("[data-home-record-console]");
  await expect(mug).toBeVisible();
  await page.evaluate(async () => {
    await window.homeDesk.ensureMug();
  });
  const held = () => page.evaluate(() => window.homeDesk.evidence().held);
  for (const how of ["blur", "Escape"]) {
    await mug.hover();
    await page.mouse.down();
    await expect.poll(held).toBe(true);
    if (how === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else await page.keyboard.press("Escape");
    await expect.poll(held).toBe(false);
    await page.mouse.up();
    await expect(mug).toHaveAttribute("aria-pressed", "false");
    await expect(player).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(player).toBeHidden();
  expect(errors).toEqual([]);
});

test("home desk: a click on the record plays it, tips the column into a desk and sets the mug down", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  const stage = page.locator("[data-home-artifact-stage]");
  const portrait = page.locator("#home-profile-image-container");
  const opener = page.locator("[data-home-record-open]");
  const mug = page.locator("[data-home-desk-mug]");
  const desk = () => page.evaluate(() => window.homeDesk.evidence());
  await expect(stage).toHaveClass(/has-desk/);
  // At rest: the portrait and the coffee ring, no mug and nothing to tab to.
  await expect(mug).toBeHidden();
  await expect(stage).toHaveAttribute("data-record-beat", "rest");
  expect((await desk()).tilt).toBe(0);
  expect((await desk()).ready).toBe(false);

  // A click on the record plays it and tips the column back.
  await pressRecord(page);
  await expect(stage).toHaveClass(/is-desk-open/);
  await expect(stage).toHaveAttribute("data-record-beat", "open");
  await expect(page.locator("[data-home-record-play]")).toHaveAttribute("aria-pressed", "true");
  await expect(opener).toHaveAttribute("aria-label", /^Pause /);
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  await expect.poll(async () => (await desk()).tilt).toBeGreaterThan(0.98);
  await expect(mug).toBeVisible();
  await expect.poll(async () => (await desk()).shown).toBe(true);
  // The player lies beside or below the record, not across it.
  const record = await portrait.boundingBox(),
    card = await page.locator("[data-home-record-console]").boundingBox();
  const across = Math.max(0, Math.min(record.x + record.width, card.x + card.width) - Math.max(record.x, card.x)),
    down = Math.max(0, Math.min(record.y + record.height, card.y + card.height) - Math.max(record.y, card.y));
  expect((across * down) / (record.width * record.height)).toBeLessThan(0.12);
  await capture(testInfo, "desk-open", await stage.screenshot());

  // A morning mug, picked up with a key, turns its base to the visitor and pours most of itself out.
  await page.evaluate(() => window.homeDesk.ensureMug());
  await expect(stage).toHaveClass(/has-desk-mug/);
  await expect(stage.locator(".home-desk-tools, .home-desk-drink")).toHaveCount(0);
  const surprise = (await desk()).drink;
  await page.evaluate(async () => (await window.homeDesk.ensureMug()).setMinute(180));
  await expect(mug).toHaveAccessibleName("Lift the empty mug");
  await page.evaluate(async () => (await window.homeDesk.ensureMug()).setMinute(450));
  await expect(mug).toHaveAccessibleName(`Lift the mug, ${surprise}`);
  await useRecipe(page, "americano");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("siteTimeChange", { detail: { minute: 450, preview: 450 } })));
  await expect(stage).toHaveAttribute("data-mug-coffee", "0.900");
  // Read the mug before CSS compositing. A page-wide greyscale filter alone cannot pass.
  const glaze = await page.evaluate(async () => {
    const controller = await window.homeDesk.ensureMug();
    const root = document.documentElement,
      original = root.dataset.artStyle;
    const canvas = document.querySelector("[data-home-desk-mug-canvas]");
    const gl = canvas.getContext("webgl2");
    const rgba = new Uint8Array(canvas.width * canvas.height * 4);
    const blue = (style, minute) => {
      root.dataset.artStyle = style;
      controller.setMinute(minute);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      let count = 0;
      for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] > 240 && rgba[i + 2] - rgba[i] > 20) count++;
      return count;
    };
    return [blue("realistic", 460), blue("pencil", 460), blue(original, 450)];
  });
  expect(glaze[0]).toBeGreaterThan(500);
  expect(glaze[1]).toBeLessThan(glaze[0] / 10);
  expect(glaze[2]).toBeGreaterThan(500);
  await mug.focus();
  await page.keyboard.press("Enter");
  await expect(mug).toHaveAttribute("aria-pressed", "true");
  const held = await desk();
  expect(held.tip).toBeGreaterThan(1.8);
  expect(held.spilled).toBeGreaterThan(0.8);
  expect(held.volume).toBeLessThan(0.02);
  expect(held.wetArea).toBeGreaterThan(0);
  expect(held.soaked).toBeGreaterThan(0);
  expect(held.onDesk + held.fallen + held.evaporated, JSON.stringify(held)).toBeCloseTo(held.spilled, 4);
  // Changing the paper and inks should leave a paused spill exactly where it landed.
  await page.evaluate(() => {
    const previous = window.siteArt.look;
    window.siteArt.set("field-guide", false);
    window.siteArt.set(previous, false);
  });
  const reprinted = await desk();
  expect(reprinted.wetArea).toBe(held.wetArea);
  expect(reprinted.soaked).toBe(held.soaked);
  // The lifted mug follows its projected outline. Its old hit area stretched
  // back to the desk, intercepting the record controls above the handle.
  await expect.poll(() => mug.evaluate((el) => el.offsetHeight / el.offsetWidth)).toBeLessThan(1.15);
  if (testInfo.project.use.isMobile) {
    await expect
      .poll(() =>
        mug.evaluate((el) => {
          const cup = el.getBoundingClientRect();
          const boundary = el.closest(".home-page").getBoundingClientRect();
          if (cup.right > boundary.right) return false;
          const labels = document.querySelectorAll(".home-artifact-copy strong");
          return (
            labels.length === 2 &&
            [...labels].every((label) => {
              const range = document.createRange();
              range.selectNodeContents(label);
              return [...range.getClientRects()].every((r) => r.right <= cup.left || r.bottom <= cup.top || r.top >= cup.bottom);
            })
          );
        })
      )
      .toBe(true);
    const arrows = page.locator(".home-artifact-arrow");
    await expect(arrows).toHaveCount(2);
    expect(await arrows.evaluateAll((nodes) => nodes.map((el) => el.getClientRects().length))).toEqual([1, 1]);
  }
  const nextRecord = page.locator("[data-home-record-next]");
  if (await nextRecord.isVisible()) {
    await expect
      .poll(() =>
        nextRecord.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !top?.closest("[data-home-desk-mug]");
        })
      )
      .toBe(true);
  }
  await capture(testInfo, "desk-mug-held", await stage.screenshot());
  await useRecipe(page, "mango");
  await expect(mug).toHaveAttribute("aria-pressed", "false");
  await expect.poll(async () => (await desk()).drink).toBe("Mango agar boba");
  expect((await desk()).wetArea).toBe(0);
  await capture(testInfo, "desk-mug-mango", await stage.screenshot());
  await mug.focus();
  await page.keyboard.press("Enter");
  await expect(mug).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(mug).toHaveAttribute("aria-pressed", "false");
  expect((await desk()).lift).toBeLessThan(1);
  const { pearls, meltShare } = await desk();
  expect(pearls.inCup).toBe(0);
  expect(pearls.released).toBe(12);
  expect(pearls.count + pearls.fallen).toBe(pearls.released);
  expect(meltShare).toBe(0);
  await capture(testInfo, "desk-mango-pearls", await stage.screenshot());
  // Escape with the mug in hand puts it down and keeps the desk; Escape again closes the desk.
  await page.keyboard.press("Enter");
  await expect(mug).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(mug).toHaveAttribute("aria-pressed", "false");
  await expect(stage).toHaveClass(/is-desk-open/);
  await page.keyboard.press("Escape");
  await expect(stage).not.toHaveClass(/is-desk-open/);
  await expect(page.locator("[data-home-record-audio]")).toHaveJSProperty("paused", true);
  await expect(mug).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(async () => (await desk()).tilt).toBeLessThan(0.01);
  await expect(portrait).toHaveAttribute("data-record-visual", "portrait");
  if (!testInfo.project.use.isMobile) {
    // Closing can slide the portrait under a stationary pointer. A deliberate new hover still works.
    // Move to the visible centre directly. Locator.hover() can start a smooth scroll
    // that takes the portrait away before the hover-intent timer expires on tablets.
    await page.mouse.move(4, 4);
    const box = await opener.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(portrait).toHaveAttribute("data-record-visual", "disc");
  }
  expect(errors).toEqual([]);
});

test("home desk: a partial pour and a top-up keep the remaining pearls in the same cup", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  await expect.poll(() => page.evaluate(() => window.homeDesk?.evidence().shown)).toBe(true);
  const counts = await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.setStill(true, false);
    cup.setDrink("berry");
    cup.setMinute(450);
    cup.setStill(false);
    // Run the entire gesture on one clock. A shallow tilt should strand
    // some pearls. Refilling the liquid cannot create a second batch.
    const released = () => cup.evidence().pearls.released;
    function partial() {
      cup.grab();
      cup.drag(0, -42);
      cup.advance(1);
      return released();
    }
    const first = partial();
    cup.release();
    cup.advance(1);
    cup.setMinute(450);
    const second = partial();
    cup.drag(0, -88);
    cup.advance(0.5);
    const turning = released();
    cup.advance(1.5);
    const last = released();
    cup.release();
    cup.setStill(true, false);
    return { first, second, turning, last };
  });
  expect(counts.first).toBeGreaterThan(0);
  expect(counts.second).toBe(counts.first);
  expect(counts.turning).toBeGreaterThan(counts.second);
  expect(counts.turning).toBeLessThan(12);
  expect(counts.last).toBe(12);
  expect(errors).toEqual([]);
});

test("home desk: ice melts and Duh returns only the liquid picked up in reduced motion", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  await expect.poll(() => page.evaluate(() => window.homeDesk?.evidence().shown)).toBe(true);
  // Reduced motion loads the model only on demand.
  await page.locator("[data-home-desk-mug]").press("Enter");
  const duh = page.locator(".duh-hit");
  const companion = page.locator(".duh-companion");
  const desk = () => page.evaluate(() => window.homeDesk.evidence());
  await expect(duh).toBeVisible();
  await expect(page.locator(".home-desk-puppy")).toHaveCount(0);
  const play = page.locator("[data-home-record-play]");
  if ((await play.getAttribute("aria-pressed")) === "true") await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await useRecipe(page, "icedMatcha");
  await page.locator("[data-home-desk-mug]").press("Enter");
  // Each of the five cubes must remain accounted for. On the short mobile
  // desk the frontmost cube can roll over the edge on first landing.
  await expect
    .poll(async () => {
      const { count, fallen } = (await desk()).ice;
      return count + fallen;
    })
    .toBe(5);
  const before = await desk();
  expect(before.ice.moving).toBe(false);
  expect(before.ice.count).toBeGreaterThan(0);
  await duh.press("t");
  await expect(companion).toHaveAttribute("data-desk", "wet");
  await expect(companion.locator("canvas")).toBeHidden();
  await expect(duh).toBeFocused();
  const wet = await desk();
  expect(wet.coatShare).toBeGreaterThan(0);
  expect(wet.onDesk + wet.coatShare).toBeCloseTo(before.onDesk, 5);
  expect(wet.duh.wet).toBeGreaterThan(0);
  for (const style of ["cosmic", "pencil", wet.duh.look]) {
    await page.evaluate((style) => window.siteArt.set(style, false), style);
    await expect.poll(async () => (await desk()).duh?.look).toBe(style);
    const printed = await desk();
    expect(printed.coatShare).toBe(wet.coatShare);
    expect(printed.onDesk).toBeCloseTo(wet.onDesk, 5);
    expect(printed.ice.remaining).toBe(wet.ice.remaining);
  }
  await page.keyboard.press("Escape");
  await expect(companion).not.toHaveAttribute("data-desk");
  await expect(companion.locator("canvas")).toBeVisible();
  await expect(duh).toBeFocused();
  const home = await desk();
  expect(home.open).toBe(true);
  expect(home.coatShare).toBe(0);
  expect(home.onDesk).toBeCloseTo(before.onDesk, 5);
  await page.evaluate(async () => {
    (await window.homeDesk.ensureMug()).advance(245);
  });
  const dry = await desk();
  expect(dry.ice.count).toBe(0);
  expect(dry.ice.lost).toBe(before.ice.lost);
  expect(dry.ice.melted).toBeCloseTo(before.ice.released - before.ice.lost, 5);
  expect(dry.onDesk + dry.evaporated + dry.fallen).toBeCloseTo(dry.spilled + dry.meltShare, 3);
  await useRecipe(page, "latte");
  await duh.press("t");
  await expect(companion).toHaveAttribute("data-desk", "rest");
  expect((await desk()).coatShare).toBe(0);
  expect((await desk()).meltShare).toBe(0);
  await duh.click();
  await expect(companion).not.toHaveAttribute("data-desk");
  expect((await desk()).open).toBe(true);
  await duh.press("t");
  await expect(companion).toHaveAttribute("data-desk", "rest");
  await useRecipe(page, "matcha");
  await expect(companion).not.toHaveAttribute("data-desk");
  expect((await desk()).duh).toBeNull();
  expect(errors).toEqual([]);
});

test("home desk: throwing the page Duh moves ice, wets the shell and returns the same companion", async ({ page, isMobile }) => {
  test.setTimeout(45000);
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  await page.waitForFunction(() => window.homeDesk?.evidence().shown);
  await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.setMinute(450);
    document.querySelector("[data-home-artifact-stage]").scrollIntoView({ block: "center", behavior: "instant" });
  });
  await useRecipe(page, "iced");
  await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.peek();
    cup.putDown();
    cup.setStill(false);
  });
  const companion = page.locator(".duh-companion");
  const duh = companion.locator(".duh-hit");
  await duh.focus();
  await expect(duh).toBeVisible();
  // Wait for a full recall, including the layout pass that chooses the
  // perch. Music makes the body sway even at rest on touch layouts.
  const scans = await companion.evaluate((el) => el.getDuhEvidence().layoutScans);
  await duh.press("r");
  await page.waitForFunction(
    (scans) => {
      const hit = document.querySelector(".duh-hit");
      const e = hit.parentElement.getDuhEvidence();
      const box = hit.getBoundingClientRect();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      return (
        e.layoutScans > scans && !e.journey && e.state === "REST" && e.grabbable && y < innerHeight - 10 && document.elementFromPoint(x, y) === hit
      );
    },
    scans,
    { timeout: 10000 }
  );
  const from = await duh.boundingBox();
  const spot = await page.locator("[data-home-desk-mug-spot]").boundingBox();
  const x = spot.x + spot.width / 2,
    y = spot.y + spot.height / 2;
  if (isMobile) {
    const touch = await page.context().newCDPSession(page);
    const send = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: x ? [{ x, y, id: 1 }] : [] });
    await send("touchStart", from.x + from.width / 2, from.y + from.height / 2);
    await send("touchMove", x + 68, y + 43);
    await send("touchMove", x + 19, y + 55);
    await send("touchEnd");
    await touch.detach();
  } else {
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x + 68, y + 43, { steps: 12 });
    await page.mouse.move(x + 19, y + 55, { steps: 5 });
    await page.mouse.up();
  }
  await page.waitForFunction(() => window.homeDesk.evidence().coatShare > 0, null, { timeout: 6000 });
  const wet = await page.evaluate(() => window.homeDesk.evidence());
  expect(wet.duh.wet).toBeGreaterThan(0);
  // The shake lasts half a second. Sample every frame so polling backoff
  // cannot skip directly from the upright pose to the return arc.
  await page.waitForFunction(() => document.querySelector(".duh-companion").dataset.desk === "shake", null, { timeout: 6000 });
  await page.waitForFunction(() => window.homeDesk.evidence().inFlight > 0, null, { timeout: 6000 });
  await expect(companion).not.toHaveAttribute("data-desk");
  await expect(duh).toHaveAccessibleName("Pet duh");
  const back = await page.evaluate(() => window.homeDesk.evidence());
  expect(back.ice.impacts).toBeGreaterThan(0);
  expect(back.ice.remaining + back.ice.lost + back.ice.melted).toBeCloseTo(back.ice.released, 5);
  expect(back.duh).toBeNull();
  expect(back.coatShare).toBe(0);
  expect(back.onDesk + back.fallen + back.evaporated + back.inFlight).toBeCloseTo(back.spilled + back.meltShare, 3);
  expect(errors).toEqual([]);
});

test("home desk: a graphics reset restores a paused cup and both spill layers without moving them", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  await page.waitForFunction(() => window.homeDesk?.evidence().shown);
  const result = await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.setStill(true, false);
    // A reduced-motion arrival can still be finishing the desk transition.
    // Compare identical poses, including the last fraction of a degree.
    const panels = [...document.querySelectorAll("[data-home-desk-tilt]")];
    await Promise.allSettled(
      panels.flatMap((panel) =>
        panel
          .getAnimations()
          .filter((a) => a.transitionProperty === "transform")
          .map((a) => a.finished)
      )
    );
    await new Promise(requestAnimationFrame);
    const drawing = document.querySelector(".home-desk-mug-rest");
    const fallback = () => getComputedStyle(drawing).visibility === "visible";
    const check = async (names, paint) => {
      const layers = names.map((name) => {
        const canvas = document.querySelector("[data-home-desk-" + name + "]");
        const gl = canvas.getContext("webgl2");
        const read = () => {
          const pixels = new Uint8Array(canvas.width * canvas.height * 4);
          gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          return pixels;
        };
        const lost = new Promise((resolve) => canvas.addEventListener("webglcontextlost", () => resolve(), { once: true }));
        // Read before the compositor clears the backing buffer. No pointer
        // movement or second call to the simulation can repair a missed redraw.
        const restored = new Promise((resolve) => canvas.addEventListener("webglcontextrestored", () => resolve(read()), { once: true }));
        const api = gl.getExtension("WEBGL_lose_context");
        if (!api) throw new Error("Context loss unavailable on " + name);
        return { api, lost, restored, read };
      });
      paint();
      const before = layers.map((layer) => layer.read());
      const state = () => {
        const { volume, spilled, wetArea, soaked, lift, tip, view, held, peeking } = cup.evidence();
        return { volume, spilled, wetArea, soaked, lift, tip, view, held, peeking };
      };
      const initial = state();
      const visible = [fallback()];
      for (const layer of layers) layer.api.loseContext();
      await Promise.all(layers.map((layer) => layer.lost));
      await new Promise(requestAnimationFrame);
      visible.push(fallback());
      for (const layer of layers) layer.api.restoreContext();
      const pixels = await Promise.all(layers.map((layer) => layer.restored));
      visible.push(fallback());
      const comparisons = pixels.map((after, i) => {
        let ink = 0,
          different = 0;
        for (let j = 0; j < after.length; j++) {
          if (j % 4 === 3 && before[i][j] > 0) ink++;
          if (Math.abs(after[j] - before[i][j]) > 5) different++;
        }
        return { layer: names[i], ink, different };
      });
      return { initial, final: state(), comparisons, visible };
    };
    const full = await check(["mug-canvas"], () => {
      cup.setDrink("iced");
      cup.setMinute(450);
    });
    const wet = await check(["spill", "sheen", "mug-canvas"], () => {
      cup.setDrink("americano");
      cup.setMinute(450);
      cup.peek();
    });
    return { full, wet };
  });
  expect(result.full.initial.volume).toBeGreaterThan(0.8);
  expect(result.wet.initial.spilled).toBeGreaterThan(0.8);
  for (const { initial, final, comparisons, visible } of Object.values(result)) {
    expect(visible).toEqual([false, true, false]);
    expect(final).toEqual(initial);
    for (const sample of comparisons) {
      expect(sample.ink, JSON.stringify(sample)).toBeGreaterThan(100);
      expect(sample.different, JSON.stringify(result)).toBeLessThan(sample.ink * 0.01);
    }
  }
  expect(errors).toEqual([]);
});

test("home desk: remeasuring a lifted mug keeps one animation loop and pausing cancels it", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  await pressRecord(page);
  await expect.poll(() => page.evaluate(() => window.homeDesk?.evidence().shown)).toBe(true);
  const result = await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.setStill(true, false);
    cup.setDrink("americano");
    cup.setMinute(450);
    const setDesk = cup.setDesk;
    const measured = [];
    cup.setDesk = (layout) => {
      measured.push(layout);
      setDesk(layout);
    };
    // Move the sleeve between measurements. The first lift must update the spill
    // geometry through onChange, which can request a frame from inside a frame.
    const sleeve = document.querySelector("[data-home-record-console]");
    sleeve.style.translate = "8px 0";
    const raf = window.requestAnimationFrame;
    const frames = [];
    let captured;
    const wait = () => new Promise((resolve) => raf.call(window, resolve));
    try {
      // Capture only the callback requested by the cup. The record and the rest of
      // the page continue to use real browser frames.
      window.requestAnimationFrame = (fn) => {
        captured ??= fn;
        if (fn !== captured) return raf.call(window, fn);
        return raf.call(window, (time) => {
          frames.push(time);
          fn(time);
        });
      };
      cup.setStill(false);
      cup.peek();
      for (let i = 0; i < 10; i++) await wait();
      const count = frames.length,
        distinct = new Set(frames).size;
      cup.setStill(true, false);
      for (let i = 0; i < 4; i++) await wait();
      const centre = document.querySelector("[data-home-desk-mug-spot]").getBoundingClientRect();
      const expected = sleeve.getBoundingClientRect().left - centre.left - centre.width / 2;
      const edge = measured.at(-1)?.walls?.at(-1)?.left;
      return { count, distinct, paused: frames.length - count, positioned: Math.abs(edge - expected) < 0.5 };
    } finally {
      cup.setDesk = setDesk;
      window.requestAnimationFrame = raf;
    }
  });
  expect(result).toEqual({ count: 10, distinct: 10, paused: 0, positioned: true });
  // A reduced-motion spill has its own short fade. Pause must stop that callback
  // as well, including when the mug was lifted while the simulation was still.
  const fade = await page.evaluate(async () => {
    const cup = await window.homeDesk.ensureMug();
    cup.putDown();
    cup.setMinute(450);
    cup.setStill(true, true);
    const raf = window.requestAnimationFrame;
    let first,
      calls = 0;
    try {
      window.requestAnimationFrame = (fn) => {
        first ??= fn;
        return raf.call(window, (time) => {
          if (fn === first) calls++;
          fn(time);
        });
      };
      cup.peek(0.2);
      await new Promise((resolve) => raf.call(window, resolve));
      const shown = calls;
      window.siteMotion.setPaused(true);
      for (let i = 0; i < 3; i++) await new Promise((resolve) => raf.call(window, resolve));
      return { shown, paused: calls - shown };
    } finally {
      window.requestAnimationFrame = raf;
    }
  });
  expect(fade).toEqual({ shown: 1, paused: 0 });
  const mug = page.locator("[data-home-desk-mug]");
  await expect(mug).toHaveAttribute("aria-pressed", "true");
  // Once the sleeve has stopped moving, holding a paused mug should cost
  // no layout reads. A drag still has to move its button to the new position.
  const placement = await mug.evaluate(async (el) => {
    const cup = await window.homeDesk.ensureMug();
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const until = performance.now() + 1500;
    while (performance.now() < until) await frame();
    const bounds = cup.screenBounds;
    let reads = 0;
    try {
      cup.screenBounds = () => {
        reads++;
        return bounds();
      };
      for (let i = 0; i < 5; i++) await frame();
      const idle = reads;
      cup.grab();
      cup.drag(-80, 0);
      await frame();
      const left = el.getBoundingClientRect().left;
      cup.drag(120, 0);
      await frame();
      const rect = el.getBoundingClientRect();
      cup.release();
      cup.peek(0.2);
      return { idle, distance: rect.left - left, clipped: rect.right > el.closest(".home-page").getBoundingClientRect().right };
    } finally {
      cup.screenBounds = bounds;
    }
  });
  expect(placement.distance).toBeGreaterThan(12);
  expect(placement).toMatchObject({ idle: 0, clipped: false });
  await page.evaluate(async () => {
    window.siteMotion.setPaused(false);
    // Automation normally uses the still renderer, even with motion enabled.
    (await window.homeDesk.ensureMug()).setStill(false);
  });
  await expect(mug).toHaveAttribute("aria-pressed", "false", { timeout: 8000 });
  await expect.poll(() => page.evaluate(() => window.homeDesk.evidence().lift)).toBeLessThan(1);
  await expect(page.locator("[data-home-artifact-stage]")).toHaveClass(/is-desk-open/);
  expect(errors).toEqual([]);
});

test("home desk: hover shows the record alone, and the open desk keeps a playing record", async ({ page }, testInfo) => {
  test.skip(testInfo.project.use.isMobile, "a mouse pointer");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const desk3 = [];
  page.on("request", (request) => {
    if (/three\.module\.min\.js|home-desk\/mug\.mjs/.test(request.url())) desk3.push(request.url());
  });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  const stage = page.locator("[data-home-artifact-stage]");
  const portrait = page.locator("#home-profile-image-container");
  const opener = page.locator("[data-home-record-open]");
  const panel = page.locator("[data-home-record-console]");
  const play = page.locator("[data-home-record-play]");
  await page.waitForTimeout(600);
  expect(desk3.filter((url) => url.includes("mug.mjs"))).toEqual([]);

  // Beat 1: a pointer resting on the portrait turns it into the record. No player, no desk, no mug.
  await opener.hover();
  await expect(portrait).toHaveAttribute("data-record-visual", "disc");
  await expect(stage).toHaveAttribute("data-record-beat", "preview");
  await page.waitForTimeout(400);
  await expect(panel).toBeHidden();
  await expect(stage).not.toHaveClass(/is-desk-open/);
  await expect(page.locator("[data-home-desk-mug]")).toBeHidden();
  await expect(opener).toHaveAttribute("aria-label", /^Play /);
  // Leaving in the middle of the cross-fade returns to the portrait.
  await page.mouse.move(1, 1);
  await expect(portrait).toHaveAttribute("data-record-visual", "portrait");
  await expect(stage).toHaveAttribute("data-record-beat", "rest");

  // Beat 2: a click plays and opens; a pointer leaving keeps the desk.
  await opener.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(stage).toHaveClass(/is-desk-open/);
  await page.mouse.move(1, 1);
  await page.waitForTimeout(300);
  await expect(stage).toHaveClass(/is-desk-open/);
  // A click elsewhere while it plays changes nothing.
  await page.locator("h1").first().click();
  await expect(stage).toHaveClass(/is-desk-open/);
  await expect(play).toHaveAttribute("aria-pressed", "true");
  // A click on the record pauses it; then a click elsewhere closes the desk.
  await opener.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(opener).toHaveAttribute("aria-label", /^Play /);
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  await page.locator("h1").first().click();
  await expect(stage).not.toHaveClass(/is-desk-open/);
  await expect(panel).toBeHidden();
  await expect(portrait).toHaveAttribute("data-record-visual", "portrait");

  // Escape in the middle of the opening closes it again, quietly.
  await opener.click();
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await expect(stage).not.toHaveClass(/is-desk-open/);
  await expect(page.locator("[data-home-record-audio]")).toHaveJSProperty("paused", true);
  await expect.poll(() => page.evaluate(() => window.homeDesk.evidence().tilt)).toBe(0);
  expect(errors).toEqual([]);
});

test("home desk: on a touch screen the first tap shows the record and the second plays it", async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    baseURL: testInfo.project.use.baseURL,
  });
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  const stage = page.locator("[data-home-artifact-stage]");
  const portrait = page.locator("#home-profile-image-container");
  const opener = page.locator("[data-home-record-open]");
  await opener.tap();
  await expect(portrait).toHaveAttribute("data-record-visual", "disc");
  await expect(page.locator("[data-home-record-console]")).toBeHidden();
  await expect(page.locator("[data-home-record-audio]")).not.toHaveAttribute("src");
  await capture(testInfo, "touch-preview", await stage.screenshot());
  await opener.tap();
  await expect(page.locator("[data-home-record-play]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-home-record-console]")).toBeVisible();
  await expect(stage).toHaveClass(/is-desk-open/);
  await expect(page.locator("[data-home-desk-mug]")).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

async function capture(testInfo, name, buffer) {
  const file = testInfo.outputPath(name + ".png");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buffer);
  await testInfo.attach(name, { path: file, contentType: "image/png" });
}
function seaRegion(buffer) {
  const source = PNG.sync.read(buffer),
    x = Math.floor(source.width * 0.33),
    y = Math.floor(source.height * 0.41),
    width = Math.floor(source.width * 0.34),
    height = Math.floor(source.height * 0.18),
    crop = new PNG({ width, height });
  for (let row = 0; row < height; row++)
    source.data.copy(crop.data, row * width * 4, ((y + row) * source.width + x) * 4, ((y + row) * source.width + x + width) * 4);
  return PNG.sync.write(crop);
}
test("coastal loading: a delayed module shows status, cancels in 2D and retries one complete world", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  let releaseModule, heldModuleUrl;
  let heldModuleRequests = 0;
  const gate = new Promise((resolve) => (releaseModule = resolve));
  const modelRequests = [];
  const manifests = [];
  page.on("request", (request) => {
    if (/\/assets\/models\/home\/manifest\.json(?:\?|$)/.test(request.url())) manifests.push(request.url());
    if (/\/assets\/models\/home\/.*\.glb(?:\?|$)/.test(request.url())) modelRequests.push(request.url());
  });
  await page.route(/\/home-scene\/controller\.mjs(?:\?.*)?$/, async (route) => {
    heldModuleUrl = route.request().url();
    heldModuleRequests++;
    await gate;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    expect(manifests).toEqual([]);
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute("data-loading-stage", "modules");
    await expect.poll(() => manifests.length).toBe(1);
    await expect.poll(() => heldModuleRequests).toBe(1);
    const version = new URL(heldModuleUrl).searchParams.get("v");
    expect(version).toBeTruthy();
    expect(new URL(manifests[0]).searchParams.get("v")).toBe(version);
    expect(modelRequests).toEqual([]);
    await expect(scene).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("[data-world-status]")).toBeVisible();
    await expect(page.locator("[data-world-status]")).toHaveText("Opening the 3D scene.");
    const coast = scene.locator(".home-coast-opening");
    await expect(coast).toBeVisible();
    await expect(coast).toHaveCSS("opacity", "1");
    await expect(coast).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("[data-world-progress]")).toHaveAttribute("aria-valuenow", "0");
    await expect(page.locator("[data-world-fullscreen]")).toBeDisabled();
    await expect(page.locator("[data-world-places]")).toHaveJSProperty("inert", true);
    await expect(page.locator("[data-world-view]")).toBeDisabled();
    await capture(testInfo, "coastal-module-loading", await page.locator(".home-hero-media").screenshot());
    await page.locator('[data-home-desk-mode="2d"]').click();
    await expect(scene).toHaveAttribute("aria-hidden", "true");
    await expect(coast).toBeHidden();
    await expect(scene).not.toHaveAttribute("aria-busy", "true");
    expect(heldModuleRequests).toBe(1);
    expect(heldModuleUrl).toBeTruthy();
    releaseModule();
    // Await actual evaluation of the same import, so the canceled activation's
    // completion has run before checking that it constructed no hidden world.
    await page.evaluate(async (url) => {
      await import(url);
    }, heldModuleUrl);
    await expect(scene.locator("canvas")).toHaveCount(0);
    expect(await scene.evaluate((element) => typeof element.getSceneEvidence)).toBe("undefined");
    expect(modelRequests).toEqual([]);
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    await expect(coast).toBeHidden();
    await expect(page.locator("[data-world-fullscreen]")).toBeEnabled();
    await expect(page.locator("[data-world-places]")).toHaveJSProperty("inert", false);
    const ready = await evidence(scene);
    // Playwright routing disables HTTP caching. Each activation gets one index,
    // even when the import and the controller both see the same opening.
    expect(manifests).toEqual([manifests[0], manifests[0]]);
    expect(modelRequests.filter((url) => /\/home-shell\.glb(?:\?|$)/.test(url))).toHaveLength(1);
    expect(ready.actorCount).toBe(1);
    expect(ready.roomCount).toBe(homeManifest().rooms.length);
    expect(ready.frames).toBeGreaterThan(0);
    await expect(page.locator("[data-world-view]")).toBeEnabled();
    const frame = await scene.locator(SCENE_CANVAS).screenshot();
    expect(screenshotMetrics(frame).uniqueColors).toBeGreaterThan(60);
    expect(screenshotMetrics(frame).luminanceVariance).toBeGreaterThan(80);
    await capture(testInfo, "coastal-module-retry-ready", frame);
    expect(errors).toEqual([]);
  } finally {
    releaseModule();
  }
});

test("coastal loading: returning to 2D during the index request holds all models until re-entry", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const models = [];
  let indexes = 0;
  page.on("request", (request) => {
    if (/\/assets\/models\/home\/.*\.glb(?:\?|$)/.test(request.url())) models.push(request.url());
  });
  await page.route("**/assets/models/home/manifest.json*", async (route) => {
    indexes++;
    await gate;
    await route.continue();
  });
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    const scene = page.locator("[data-home-desk-scene]");
    const enter = page.locator('[data-home-desk-mode="3d"]');
    await enter.click();
    await expect(scene).toHaveAttribute("data-loading-stage", "home", { timeout: SCENE_READY_TIMEOUT });
    await page.locator('[data-home-desk-mode="2d"]').click();
    release();
    await expect.poll(async () => (await evidence(scene)).loading.waitingForReturn).toBe(true);
    expect(models).toEqual([]);
    await expect(scene.locator(SCENE_CANVAS)).toHaveCount(0);
    await enter.click();
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    const ready = await evidence(scene);
    expect(ready.loading.waitingForReturn).toBe(false);
    expect(indexes).toBe(1);
    expect(models.filter((url) => /\/home-shell\.glb(?:\?|$)/.test(url))).toHaveLength(1);
    expect(ready.actorCount).toBe(1);
    expect(ready.roomCount).toBe(homeManifest().rooms.length);
    expect(errors).toEqual([]);
  } finally {
    release();
  }
});

test("coastal loading: a change of activity during the download opens the new room furnished", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-09-12T16:10:00-07:00"));
  // Hold the avatar while the bath is requested, then cross into lounge time.
  const bath = page.waitForRequest("**/detail-onsen.glb", { timeout: SCENE_READY_TIMEOUT });
  await page.route("**/sirui-*.glb", async (route) => {
    await bath;
    await page.clock.setFixedTime(new Date("2026-09-12T20:45:00-07:00"));
    await route.continue();
  });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  await bath;
  const scene = page.locator("[data-home-desk-scene]");
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  const ready = await evidence(scene);
  expect(ready.currentRoom).toBe("lounge");
  expect(ready.loading.streamedDetails.ready).toEqual(expect.arrayContaining(["detail-firewood.glb", "detail-library.glb"]));
  expect(ready.loading.streamedDetails.ready).not.toContain("detail-onsen.glb");
  expect(errors).toEqual([]);
});

for (const failure of ["missing", "stalled"]) {
  test(`coastal loading: a ${failure} bloom module leaves a usable house`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(new Date("2026-12-07T17:12:00-08:00"));
    const moduleURL = /\/postprocessing\/UnrealBloomPass\.js(?:\?|$)/;
    let release;
    const held = new Promise((resolve) => (release = resolve));
    let attempts = 0;
    await page.route(moduleURL, async (route) => {
      attempts++;
      if (failure === "missing") return route.fulfill({ status: 503, contentType: "text/javascript", body: "" });
      await held;
      await route.continue();
    });
    try {
      await page.goto(publicRouteUrl("/") + "?quality=standard&bloom=1", { waitUntil: "domcontentloaded" });
      await page.locator('[data-home-desk-mode="3d"]').click();
      const scene = page.locator("[data-home-desk-scene]");
      await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
      expect(attempts).toBe(1);
      const ready = await evidence(scene);
      expect(ready.rendering.bloom).toBeNull();
      expect(ready.simulation.lightField.ready).toBe(true);
      await expect(page.locator("[data-world-view]")).toBeEnabled();
      if (failure === "stalled") {
        const arrival = page.waitForResponse(moduleURL);
        release();
        expect((await arrival).ok()).toBe(true);
      }
      const frame = screenshotMetrics(await scene.locator(SCENE_CANVAS).screenshot());
      expect(frame.uniqueColors).toBeGreaterThan(60);
      expect(frame.luminanceVariance).toBeGreaterThan(80);
      expect((await evidence(scene)).rendering.bloom).toBeNull();
      expect(errors).toEqual([]);
    } finally {
      release();
    }
  });
}

test("coastal loading: the occupied room and avatar precede the first ready frame", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const fitters = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/deferred/keycap-light.mjs")) fitters.push(request.url());
  });
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  // A truncated early response must leave the normal loading path available.
  const indexes = [];
  await page.route("**/assets/models/home/manifest.json*", async (route) => {
    indexes.push(route.request().url());
    if (indexes.length === 1) return route.fulfill({ contentType: "application/json", body: '{"shell":' });
    await route.continue();
  });
  let releaseAvatar;
  const avatarGate = new Promise((resolve) => {
    releaseAvatar = resolve;
  });
  await page.route("**/sirui-*.glb", async (route) => {
    await avatarGate;
    await route.continue();
  });
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await expect(scene).toHaveAttribute("data-loading-stage", "room", { timeout: SCENE_READY_TIMEOUT });
    expect(indexes).toHaveLength(2);
    expect(indexes[1]).toBe(indexes[0]);
    await expect(scene).toHaveAttribute("data-scene-state", "loading");
    await expect(scene).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("[data-world-status]")).toHaveText("Furnishing the home.");
    await expect(page.locator("[data-world-view]")).toBeDisabled();
    await expect(page.locator('[data-home-desk-mode="2d"]')).toBeEnabled();
    await page.waitForTimeout(100);
    const waiting = await evidence(scene);
    expect(waiting.frames).toBe(0);
    expect(waiting.actorCount).toBe(0);
    expect(waiting.loading.firstFrameMilliseconds).toBeNull();
    // The loading bar reports only finished work: the house and coast are in, Sirui is held back.
    const bar = page.locator("[data-world-progress]");
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute("role", "progressbar");
    const held = Number(await bar.getAttribute("aria-valuenow"));
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(100);
    expect(waiting.loading.progress.house).toBe(1);
    expect(waiting.loading.progress.coast).toBe(1);
    expect(waiting.loading.progress.sirui).toBeLessThan(1);
    expect(waiting.loading.progress.view).toBe(0);
    await bar.evaluate((element) => {
      const scene = document.querySelector("[data-home-desk-scene]");
      const observer = new MutationObserver(() => {
        if (element.getAttribute("aria-valuenow") !== "100") return;
        element.dataset.stateAtCompletion = scene.dataset.sceneState;
        observer.disconnect();
      });
      observer.observe(element, { attributes: true, attributeFilter: ["aria-valuenow"] });
    });
    await capture(testInfo, "coastal-loading-status", await page.locator(".home-hero-media").screenshot());
    releaseAvatar();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    const ready = await evidence(scene);
    expect(ready.actorCount).toBe(1);
    expect(ready.rendering.bloom).toEqual({ strength: 0.28, radius: 0.42, threshold: 1.6 });
    expect(ready.frames).toBeGreaterThan(0);
    // A first visit opens on Sirui where he is (December 7): at 13:20 on this Friday he is reading in
    // the study. The clifftop entrance is a destination now, not a forced first stop, so nothing has
    // chosen it for Walk; the study's own first-frame details are in, and the status says what he does.
    expect(ready.currentRoom).toBe("study");
    expect(ready.activity).toBe("reading");
    expect(ready.following).toBe(true);
    expect(ready.walk.destination).toBeNull();
    const studyDetails = homeManifest()
      .streamedDetails.filter((entry) => entry.firstFrame?.includes("study"))
      .map((entry) => entry.file);
    expect(studyDetails.length).toBeGreaterThan(0);
    for (const file of studyDetails) {
      expect(ready.loading.streamedDetails.ready).toContain(file);
      expect(ready.loading.models.filter((model) => model.asset === file)).toEqual([expect.objectContaining({ prefetched: true })]);
    }
    await expect(page.locator("[data-world-status]")).toHaveText("Reading & research");
    // The room he occupies and his figure are parsed before the first frame that shows them.
    for (const name of ["room-study.glb", `sirui-${ready.avatarId}.glb`]) {
      const model = ready.loading.models.find((model) => model.asset === name);
      expect(model.bytes).toBeGreaterThan(0);
      expect(model.parsedMilliseconds).toBeLessThan(ready.loading.firstFrameMilliseconds);
    }
    expect(ready.loading.stages.map((entry) => entry.stage)).toEqual(["home", "coast", "room", "lighting", "first-frame", "ready"]);
    expect(ready.roomCount).toBe(homeManifest().rooms.length);
    expect(ready.simulation.lightField.ready).toBe(true);
    expect(ready.simulation.lightField.cacheHit).toBe(true);
    expect(fitters).toEqual([]);
    expect(new URL(ready.loading.lightCache.url).searchParams.get("v")).toBe(homeManifest().staticLightFieldCache.sha256);
    expect(ready.furniture.placed.length).toBeGreaterThan(10);
    expect(Object.values(ready.loading.progress)).toEqual([1, 1, 1, 1, 1]);
    await expect(bar).toHaveAttribute("data-state-at-completion", "ready");
    await expect(page.locator("[data-world-progress]")).toBeHidden();
    await expect(scene).not.toHaveAttribute("aria-busy", "true");
    await expect(page.locator("[data-world-view]")).toBeEnabled();
    const frame = await scene.locator(SCENE_CANVAS).screenshot();
    expect(screenshotMetrics(frame).uniqueColors).toBeGreaterThan(60);
    expect(screenshotMetrics(frame).luminanceVariance).toBeGreaterThan(80);
    await capture(testInfo, "coastal-first-complete-frame", frame);
    fs.writeFileSync(testInfo.outputPath("coastal-loading-evidence.json"), JSON.stringify({ waiting, ready }, null, 2));
    expect(errors).toEqual([]);
  } finally {
    releaseAvatar();
  }
});
test("coastal loading: a stalled optional light cache falls back before the first complete view", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one native timeout/fallback path is independent of viewport layout");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(/\/static-light-field\.json(?:\?|$)/, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: sceneWait(120000) });
    const ready = await evidence(scene);
    expect(ready.loading.lightCache.state).toBe("miss");
    expect(ready.simulation.lightField.ready).toBe(true);
    expect(ready.simulation.lightField.error).toBeNull();
    expect(ready.simulation.lightField.bakeMs).toBeGreaterThan(0);
    expect(ready.roomCount).toBe(homeManifest().rooms.length);
    expect(ready.actorCount).toBe(1);
    fs.writeFileSync(testInfo.outputPath("stalled-light-cache-fallback.json"), JSON.stringify(ready, null, 2));
    expect(errors).toEqual([]);
  } finally {
    release();
  }
});

test("coastal loading sketch: pen strokes fill the empty scene until the first frame takes over", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  // The pre-avatar camera defaults to the study. A Sunday lounge arrival catches a sketch
  // chosen from that placeholder even if the eventual 3D view is correct.
  await page.clock.setFixedTime(new Date("2026-12-06T15:40:00-08:00"));
  const roomsDrawn = [];
  page.on("request", (request) => {
    const room = /\/models\/home\/loading-sketch\/([^/]+)\.json/.exec(request.url())?.[1];
    if (room) roomsDrawn.push(room);
  });
  let releaseAvatar;
  const avatarGate = new Promise((resolve) => {
    releaseAvatar = resolve;
  });
  await page.route("**/sirui-*.glb", async (route) => {
    await avatarGate;
    await route.continue();
  });
  try {
    // Automation keeps the plain loading state unless the URL asks for the live layer.
    await page.goto(publicRouteUrl("/") + "?cinematic=live", { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await expect(scene).toHaveAttribute("data-loading-stage", "room", { timeout: SCENE_READY_TIMEOUT });
    const sketch = scene.locator(".home-world-sketch");
    await expect(sketch).toHaveCount(1);
    await expect(sketch).toHaveAttribute("aria-hidden", "true");
    // The render waits, transparent, beneath the drawing.
    expect(await scene.locator(SCENE_CANVAS).evaluate((c) => getComputedStyle(c).opacity)).toBe("0");
    await page.waitForTimeout(1600);
    await expect(scene.locator(".home-coast-opening")).toBeHidden();
    const drawing = PNG.sync.read(await sketch.screenshot());
    let ink = 0;
    for (let i = 0; i < drawing.data.length; i += 4) {
      if (0.299 * drawing.data[i] + 0.587 * drawing.data[i + 1] + 0.114 * drawing.data[i + 2] < 170) ink++;
    }
    // The house drawing, not an empty canvas: strokes darken at least half a percent of the scene.
    expect(ink / (drawing.width * drawing.height)).toBeGreaterThan(0.005);
    await capture(testInfo, "coastal-loading-sketch", await page.locator(".home-hero-media").screenshot());
    releaseAvatar();
    await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    expect((await evidence(scene)).currentRoom).toBe("lounge");
    expect(roomsDrawn).toEqual(["lounge"]);
    // The strokes hand over within their 1.4 s bound plus the fade, leaving the scene's one canvas.
    // The bound is page time: Linux CI's software renderer holds the page for seconds per frame,
    // which delays the hand-over's timers to about 20 s there.
    await expect(sketch).toHaveCount(0, { timeout: sceneWait(45000) });
    await expect(scene.locator("canvas:not(.home-world-dissolve)")).toHaveCount(1);
    await expect.poll(() => scene.locator(SCENE_CANVAS).evaluate((c) => getComputedStyle(c).opacity), { timeout: 15000 }).toBe("1");
    expect(errors).toEqual([]);
  } finally {
    releaseAvatar();
  }
});
test("coastal loading sketch: the pen draws only what finished work allows, densest before the first frame", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  let releaseAvatar;
  const avatarGate = new Promise((resolve) => {
    releaseAvatar = resolve;
  });
  await page.route("**/sirui-*.glb", async (route) => {
    await avatarGate;
    await route.continue();
  });
  // The drawings the load fetches (the sketch's worker requests them on the page's behalf).
  const sketchFiles = [];
  page.on("request", (request) => {
    const file = /\/models\/home\/(loading-sketch[^?]*)/.exec(request.url())?.[1];
    if (file) sketchFiles.push(file);
  });
  try {
    await page.goto(publicRouteUrl("/") + "?cinematic=live", { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]"),
      sketch = scene.locator(".home-world-sketch");
    // The sketch starts once the scene's modules have loaded, which a busy host can take longer than
    // the default assertion timeout to do.
    await expect(sketch).toHaveAttribute("data-sketch-version", "2", { timeout: SCENE_READY_TIMEOUT });
    // The pen's own account (loading-sketch.mjs): its drawing, the share finished work allows, the share drawn.
    const samples = [];
    const sample = async () => {
      // Ready removes the sketch between polls. Query through the persistent scene so an already
      // removed canvas returns null instead of waiting for it to be attached for the whole test.
      const state = await scene
        .evaluate((host) => {
          const canvas = host.querySelector(".home-world-sketch");
          return canvas
            ? {
                drawing: canvas.dataset.sketchDrawing || "",
                allowed: Number(canvas.dataset.sketchAllowed),
                drawn: Number(canvas.dataset.sketchDrawn),
                resting: canvas.dataset.sketchResting === "true",
                pending: canvas.dataset.sketchPending || "",
                stage: host.dataset.loadingStage,
              }
            : null;
        })
        .catch(() => null);
      if (state && Number.isFinite(state.drawn)) samples.push(state);
      return state;
    };
    const roomsIn = () => scene.evaluate((host) => host.getSceneEvidence?.()?.loading?.progress?.room ?? 0).catch(() => 0);
    await expect(scene).toHaveAttribute("data-loading-stage", "room", { timeout: SCENE_READY_TIMEOUT });
    // Sirui is held back. Once every room is in and the pen has the drawings it asked for, it draws
    // what that finished work allows, then rests without adding ink. The rest must outlast two of the
    // worker's 250 ms reports, so a report sent before the last rooms arrived cannot pass for it.
    const holding = async () => {
      const state = await sample();
      return Boolean(state?.resting && !state.pending && (await roomsIn()) >= 1);
    };
    await expect
      .poll(
        async () => {
          if (!(await holding())) return false;
          await page.waitForTimeout(600);
          return holding();
        },
        { timeout: SCENE_READY_TIMEOUT }
      )
      .toBe(true);
    const held = samples.at(-1);
    await page.waitForTimeout(1500);
    await sample();
    expect(samples.at(-1).drawing).toBe(held.drawing);
    expect(samples.at(-1).drawn).toBe(held.drawn);
    await capture(testInfo, "coastal-loading-sketch-held", await page.locator(".home-hero-media").screenshot());
    releaseAvatar();
    await expect
      .poll(
        async () => {
          await sample();
          return scene.getAttribute("data-scene-state");
        },
        { timeout: SCENE_READY_TIMEOUT, intervals: [150] }
      )
      .toBe("ready");
    const ready = await evidence(scene);
    for (const [k, state] of samples.entries()) {
      expect(state.drawn, `sample ${k} ${JSON.stringify(state)}`).toBeLessThanOrEqual(state.allowed + 1e-4);
      const previous = samples[k - 1];
      if (previous?.drawing === state.drawing) expect(state.drawn).toBeGreaterThanOrEqual(previous.drawn);
    }
    // The final drawing meets the first visitor where the scene opens: on Sirui, reading in the study
    // at 13:20 on this Friday (December 7: a first visit no longer starts at the entrance).
    const last = samples.at(-1),
      room = samples.filter((state) => state.drawing === last.drawing);
    expect(ready.currentRoom).toBe("study");
    expect(ready.following).toBe(true);
    expect(ready.walk.destination).toBeNull();
    expect(last.drawing).toBe("study");
    expect(last.drawn).toBe(Math.max(...room.map((state) => state.drawn)));
    // Of the room drawings, only the opening room's was fetched, after the index with the coast view.
    expect(sketchFiles).toEqual(["loading-sketch.json", "loading-sketch/study.json"]);
    fs.writeFileSync(
      testInfo.outputPath("coastal-loading-sketch-progress.json"),
      JSON.stringify({ samples, sketchFiles, stages: ready.loading.stages }, null, 2)
    );
    await expect(sketch).toHaveCount(0, { timeout: sceneWait(45000) });
    expect(errors).toEqual([]);
  } finally {
    releaseAvatar();
  }
});
async function openHome(
  page,
  {
    motion = "reduce",
    theme = "light",
    time = "2026-09-11T17:45:00-07:00",
    nativeFrames = false,
    nativeStartup = false,
    cinematic = false,
    retainedP = false,
    lab = true,
    autoQuality = false,
    look = null,
    beforeOpen = null,
  } = {}
) {
  await preparePage(page, theme);
  // Install targeted stalls after the catch-all route in preparePage.
  await beforeOpen?.();
  if (retainedP) await useRetainedPFixture(page);
  await page.emulateMedia({ reducedMotion: motion });
  // History restoration relies on the native PerformanceNavigationTiming
  // entry. Both Playwright clock modes replace it, including setFixedTime.
  if (time !== null) {
    if (nativeStartup) await page.clock.setFixedTime(new Date(time));
    else await page.clock.install({ time: new Date(time) });
  }
  const url = new URL(publicRouteUrl("/"));
  if (lab) url.searchParams.set("scene-lab", "1");
  if (autoQuality) url.searchParams.set("quality", "auto");
  if (cinematic) url.searchParams.set("cinematic", "live");
  if (look) url.searchParams.set("look", look);
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  const stage = page.locator("[data-home-artifact-stage]");
  await expect(stage).toHaveAttribute("data-desk-mode", "2d");
  if (nativeFrames) await useNativeSceneFrames(page);
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  const canvas = scene.locator(SCENE_CANVAS);
  await canvas.scrollIntoViewIfNeeded();
  return { stage, scene, canvas, ui: page.locator("[data-home-world-controls]") };
}
// The scene is attached before these observations. Read its actual state in
// the page without repeating the locator's utility-world/RAF adoption wait.
const evidence = (scene) => scene.page().evaluate(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence());
async function settleRoomModels(scene) {
  // Readiness now includes all interior base rooms; keep this assertion for callers that switch
  // models or enter through an alternate loading fixture before measuring pause/orbit behavior.
  await expect.poll(async () => (await evidence(scene)).roomCount, { timeout: sceneWait(60000) }).toBe(homeManifest().rooms.length);
}
async function settleAvatarLoad(ui, clockedPage = null) {
  // The public loading state covers model parsing behind software GPU work.
  // Keep the subsequent strict avatar, frame and resource assertions intact.
  if (clockedPage) {
    await expect
      .poll(
        async () => {
          // Native parallel shader linking polls with timers too. A frozen
          // fixture must service those tasks while waiting for the public state.
          await clockedPage.clock.runFor(100);
          return ui.getAttribute("aria-busy");
        },
        { timeout: sceneWait(60000) }
      )
      .not.toBe("true");
    return;
  }
  await expect(ui).not.toHaveAttribute("aria-busy", "true", { timeout: sceneWait(60000) });
}
async function openClockedHome(page, options = {}) {
  const view = await openHome(page, { ...options, motion: "reduce" });
  // Keep secondary model loading from consuming the independent page-P
  // excursion schedule. Functional samples then advance only explicit time.
  await pauseSceneClock(page);
  await page.clock.runFor(2000);
  await settleRoomModels(view.scene);
  await useSoftwareSceneCadence(page);
  return view;
}
async function beginClockedMotion(page, canvas) {
  await canvas.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // CDP acknowledges emulation before the page's real media-change listener.
  // Settle that listener before advancing the independent virtual clock.
  await expect(page.locator("[data-world-pause]")).toBeEnabled();
  await page.clock.runFor(1400);
}
// The first house a browser opens builds every shader while it draws when there is no graphics card. GitHub's
// machines can answer nothing for more than two minutes then, whichever test happens to run first in its group.
const FRAME_TIMEOUT = sceneWait(60000);
async function sceneInputFrame(page, { scene, canvas }, input, { clockStep = 200, frameTimeout = FRAME_TIMEOUT, acceptFrame } = {}) {
  const frames = (await evidence(scene)).frames;
  await input();
  await canvas.scrollIntoViewIfNeeded();
  // The default includes an input draw and the next 10Hz software sample.
  // Fullscreen transitions use smaller steps so one poll cannot queue several
  // expensive full-viewport draws before checking its frame predicate.
  // Visibility observers and late model callbacks can queue the input's draw
  // after the first step. Keep advancing virtual time until a qualifying draw occurs.
  let state;
  await expect
    .poll(
      async () => {
        await page.clock.runFor(clockStep);
        state = await evidence(scene);
        return acceptFrame && !acceptFrame(state) ? frames : state.frames;
      },
      { timeout: frameTimeout }
    )
    .toBeGreaterThan(frames);
  return state;
}
async function explore(ui) {
  const details = ui.locator("[data-world-lab]");
  if (!(await details.getAttribute("open"))) {
    if (!(await details.evaluate((e) => e.open))) await details.locator("summary").first().click();
  }
}
async function settle(page) {
  await page.waitForTimeout(200);
}

test("coastal quality: tier switches keep a complete home and compose full-screen pixels at each budget", async ({ page }, testInfo) => {
  if (process.platform === "linux") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, {
    motion: "reduce",
    time: "2026-10-01T13:20:00-07:00",
    nativeStartup: true,
  });
  await settleRoomModels(scene);
  await ui.locator("[data-world-fullscreen]").click();
  await expect(page.locator("[data-home-artifact-stage]")).toHaveClass(/is-world-immersive/);
  const rows = [];
  for (const tier of ["low", "high", "standard"]) {
    const before = (await evidence(scene)).frames;
    expect(await scene.evaluate((host, tier) => host.setQualityTier(tier), tier)).toBe(true);
    await expect.poll(async () => (await evidence(scene)).frames, { timeout: sceneWait(60000) }).toBeGreaterThan(before);
    await expect.poll(async () => (await evidence(scene)).quality.tier).toBe(tier);
    const state = await evidence(scene);
    expect(state.ready).toBe(true);
    expect(state.roomCount).toBe(homeManifest().rooms.length);
    expect(state.actorCount).toBe(1);
    expect(state.resolution.profile).toBe("fullscreen");
    expect(state.resolution.factor).toBe(1);
    const dimensions = await canvas.evaluate((element) => ({ width: element.width, height: element.height }));
    const [cssWidth, cssHeight] = state.resolution.css;
    const density = state.resolution.density;
    const expected = Math.min(state.resolution.budget, cssWidth * cssHeight * density ** 2);
    expect(Math.abs(dimensions.width * dimensions.height - expected) / expected).toBeLessThan(0.01);
    const picture = await canvas.screenshot();
    expect(screenshotMetrics(picture).uniqueColors).toBeGreaterThan(60);
    expect(screenshotMetrics(picture).luminanceVariance).toBeGreaterThan(80);
    await capture(testInfo, `coastal-quality-${tier}`, picture);
    rows.push({ tier, dimensions, expectedPixels: expected, quality: state.quality, resolution: state.resolution });
  }
  fs.writeFileSync(testInfo.outputPath("coastal-quality-tiers.json"), JSON.stringify(rows, null, 2));
  await page.getByRole("button", { name: "Back to the site", exact: true }).click();
  await expect(page.locator("[data-home-artifact-stage]")).not.toHaveClass(/is-world-immersive/);
  expect(errors).toEqual([]);
});

// Project a clear front-side patch of the native onsen into its actual camera.
// It excludes the bather and foliage. Volume compositing can affect this patch;
// conserved water state and measured palm coupling supply the independent proof.
function onsenRegion(buffer, info) {
  const source = PNG.sync.read(buffer),
    sub = (a, b) => a.map((v, i) => v - b[i]),
    dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0),
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit = (v) => v.map((a) => a / Math.hypot(...v)),
    forward = unit(sub(info.target, info.camera)),
    right = unit(cross(forward, [0, 1, 0])),
    up = cross(right, forward),
    pool = info.simulation.onsen,
    offset = sub([pool.center[0] + 0.3, pool.surfaceY, pool.center[1] + 0.35], info.camera),
    scale = Math.tan((info.cameraFov * Math.PI) / 360) * dot(offset, forward),
    x = Math.round(source.width * (0.5 + dot(offset, right) / scale / (source.width / source.height) / 2)),
    y = Math.round(source.height * (0.5 - dot(offset, up) / scale / 2)),
    width = Math.max(12, Math.floor(source.width * 0.09)),
    height = Math.max(10, Math.floor(source.height * 0.05)),
    crop = new PNG({ width, height });
  for (let row = 0; row < height; row++) {
    const start = ((y - Math.floor(height / 2) + row) * source.width + x - Math.floor(width / 2)) * 4;
    source.data.copy(crop.data, row * width * 4, start, start + width * 4);
  }
  return PNG.sync.write(crop);
}

test("coastal transport: native skin, rooted wind and conserved onsen waves survive pause and recovery", async ({ page }, testInfo) => {
  // CI renders the full-volume water pixel proof on a software GPU.
  if (process.platform === "linux") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  // Let native field preparation finish without continuous software-rendered
  // frames competing for CI's CPU. Restore motion before all simulation proof.
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce", time: "2026-10-02T13:20:00-07:00", nativeStartup: true });
  await settleRoomModels(scene);
  await page.waitForFunction(
    () => {
      const sim = document.querySelector("[data-home-desk-scene]")?.getSceneEvidence?.()?.simulation;
      return sim?.steam?.ready && sim?.lightField?.ready;
    },
    null,
    { timeout: sceneWait(60000) }
  );
  // Finish this fixture's cold character preparation before freezing timers.
  // Its native shader-link polling uses real asynchronous tasks.
  await explore(ui);
  await ui.locator("[data-world-avatar]").selectOption("ghibli");
  await settleAvatarLoad(ui);
  await expect(scene).toHaveAttribute("data-avatar", "ghibli");
  // Freeze wall time while the pause command crosses browser IPC. Software
  // WebGL can take longer than a future one-second deadline to receive it.
  // Restore an advancing Date before runFor so routine and simulation clocks
  // still advance together; no animation time is skipped to acquire the pause.
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await explore(ui);
  await ui.locator("[data-world-pause]").click();
  await ui.locator("[data-world-activity]").selectOption("soak");
  await ui.locator("[data-world-lab]>summary").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  const still = await evidence(scene);
  expect(still.simulation.lightField.error).toBeNull();
  expect(still.simulation.lightField.triangles).toBeGreaterThan(100000);
  expect(still.simulation.lightField.acceleratorRetainedBytes).toBe(0);
  expect(still.simulation.lightField.practicalEnergy.every((light) => light.unitDC > 0)).toBe(true);
  expect(still.simulation.steam.scalar.finite).toBe(true);
  expect(still.simulation.steam.scalar.grid).toEqual([18, 18, 18]);
  expect(still.simulation.steam.depthBound).toBe(true);
  expect(still.projection).toBe("perspective");
  expect(still.simulation.skin.incompatibleMaterials).toBe(0);
  expect(still.simulation.skin.compiledMaterials).toBeGreaterThanOrEqual(2);
  expect(still.simulation.skin.extraPasses).toBe(0);
  expect(still.garment.kind).toBe("opaque spa textile");
  expect(still.garment.design).toBe(0);
  expect(still.garment.materials.length).toBeGreaterThan(0);
  for (const garment of still.garment.materials) {
    expect(garment.color).toBe(0x5d8078);
    expect(garment.opacity).toBe(1);
    expect(garment.transparent).toBe(false);
    expect(garment.roughness).toBeGreaterThan(0.9);
    expect(garment.skinDiffusion).toBe(false);
  }
  expect(still.simulation.onsen.obstacle).not.toBeNull();
  expect(still.simulation.onsen.depthSource).toBe("five native basin ray hits");
  expect(still.simulation.onsen.depth).toBeCloseTo(0.127465, 5);
  expect(still.simulation.onsen.surfaceY - still.simulation.onsen.bottomY).toBe(still.simulation.onsen.depth);
  expect(still.simulation.onsen.optics.thicknessMeters).toBe(still.simulation.onsen.depth);
  expect(still.simulation.onsen.stroke.available).toBe(true);
  expect(still.simulation.onsen.stroke.seconds).toBe(0);
  expect(still.simulation.onsen.coupling.velocityChange).toBe(0);
  expect(still.simulation.onsen.drip.bound).toBe(true);
  expect(still.simulation.onsen.drip.drops).toBe(0);
  expect(still.simulation.onsen.energy).toBeLessThan(1e-12);
  expect(still.simulation.onsen.caustics.overheadFloorGain.minimum).toBeCloseTo(1, 4);
  expect(still.simulation.onsen.caustics.overheadFloorGain.maximum).toBeCloseTo(1, 4);
  expect(still.simulation.onsen.optics.opaqueShadow).toBe(false);
  expect(still.simulation.onsen.optics.normalDepthOccluder).toBe(false);
  // The garden olive carries six leaves on each of 56 twigs. Check it alongside
  // the existing 22 core, 40 kitchen, 11 onsen, seven lounge and 11 sleep groups.
  const plants = still.simulation.wind.plants;
  const olive = plants.find((plant) => plant.name === "core_workout_garden_olive_crown__olive_leaf");
  expect(olive).toMatchObject({ components: 336, enabled: 336, disabled: 0 });
  expect(plants.filter((plant) => plant !== olive).reduce((sum, p) => sum + p.enabled, 0)).toBe(91);
  expect(plants.reduce((sum, p) => sum + p.disabled, 0)).toBe(0);
  const before = await canvas.screenshot();
  await explore(ui);
  await ui.locator("[data-world-pause]").click();
  await ui.locator("[data-world-lab]>summary").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(900);
  const resting = await evidence(scene);
  expect(resting.simulation.onsen.stroke.phase).toBe("rest");
  expect(resting.simulation.onsen.coupling.velocityChange).toBe(0);
  // The hand rests, while the real bamboo inlet now supplies conservative surface impulses.
  expect(resting.simulation.onsen.drip.drops).toBeGreaterThan(0);
  expect(resting.simulation.onsen.energy).toBeGreaterThan(1e-12);
  expect(resting.simulation.onsen.finite).toBe(true);
  expect(Math.abs(resting.simulation.onsen.relativeMassError)).toBeLessThan(1e-10);
  expect(resting.simulation.onsen.caustics.receivers).toBeGreaterThan(0);
  await page.clock.runFor(2400);
  const moving = await evidence(scene),
    after = await canvas.screenshot();
  expect(moving.simulation.onsen.energy).toBeGreaterThan(1e-7);
  expect(moving.simulation.steam.scalar.simulationTime).toBeGreaterThan(still.simulation.steam.scalar.simulationTime + 3);
  expect(moving.simulation.steam.scalar.finite).toBe(true);
  expect(moving.simulation.steam.scalar.maximumDensity).toBeGreaterThan(0);
  expect(moving.simulation.steam.uploads).toBeGreaterThan(still.simulation.steam.uploads);
  expect(Math.abs(moving.simulation.onsen.relativeMassError)).toBeLessThan(1e-10);
  expect(moving.simulation.onsen.boundarySpeed).toBe(0);
  expect(moving.simulation.onsen.finite).toBe(true);
  expect(moving.simulation.onsen.maximumDepth - moving.simulation.onsen.minimumDepth).toBeGreaterThan(0.0001);
  expect(moving.simulation.onsen.stroke.phase).toBe("skim");
  expect(moving.simulation.onsen.stroke.sampledContacts).toBeGreaterThan(0);
  expect(moving.simulation.onsen.stroke.maximumSpeed).toBeLessThan(0.4);
  expect(moving.simulation.onsen.stroke.wristError).toBeLessThan(0.001);
  expect(moving.simulation.onsen.coupling.velocityChange).toBeGreaterThan(0);
  // The hand's waves and the inlet share the same surface and refocus its basin light.
  const floorGain = moving.simulation.onsen.caustics.overheadFloorGain;
  expect(floorGain.maximum - floorGain.minimum).toBeGreaterThan(0.01);
  expect(Math.hypot(...moving.joints.HandL.map((v, i) => v - still.joints.HandL[i]))).toBeGreaterThan(0.03);
  const waterDiff = screenshotDiffRatio(onsenRegion(before, still), onsenRegion(after, moving));
  expect(waterDiff).toBeGreaterThan(0.0001);
  await capture(testInfo, "simulated-onsen-water-patch", onsenRegion(after, moving));
  await capture(testInfo, "simulated-onsen", after);
  await explore(ui);
  await ui.locator("[data-world-pause]").click();
  await ui.locator("[data-world-lab]>summary").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  const paused = await evidence(scene);
  await page.clock.runFor(2000);
  const frozen = await evidence(scene);
  expect(frozen.simulation.onsen).toEqual(paused.simulation.onsen);
  expect(frozen.simulation.steam.scalar).toEqual(paused.simulation.steam.scalar);
  expect(frozen.simulation.steam.uploads).toBe(paused.simulation.steam.uploads);
  expect(frozen.simulation.wind.seconds).toBe(paused.simulation.wind.seconds);
  expect(frozen.ecology.particleMotion).toEqual(paused.ecology.particleMotion);
  await explore(ui);
  await ui.locator("[data-world-pause]").click();
  await ui.locator("[data-world-lab]>summary").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(200);
  // Leave the scene through the next reading section. Going to the footer
  // would start a second WebGL renderer during this suspension-only check.
  await scene.evaluate((element) => window.scrollTo({ top: scrollY + element.getBoundingClientRect().bottom + 64, behavior: "instant" }));
  await page.clock.runFor(100);
  await expect.poll(() => scene.evaluate((element) => element.getBoundingClientRect().bottom)).toBeLessThan(0);
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  const hidden = await evidence(scene);
  await page.clock.runFor(5000);
  expect((await evidence(scene)).simulation.onsen.simulationTime).toBe(hidden.simulation.onsen.simulationTime);
  expect((await evidence(scene)).simulation.steam.scalar).toEqual(hidden.simulation.steam.scalar);
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  const recovered = await evidence(scene);
  expect(recovered.simulation.onsen.simulationTime - hidden.simulation.onsen.simulationTime).toBeLessThan(0.2);
  expect(recovered.simulation.steam.scalar.simulationTime - hidden.simulation.steam.scalar.simulationTime).toBeLessThan(0.2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(ui.locator("[data-world-pause]")).toBeDisabled();
  await page.clock.runFor(100);
  const reduced = await evidence(scene);
  expect(reduced.simulation.wind.enabled).toBe(false);
  await page.clock.runFor(1000);
  expect((await evidence(scene)).simulation.onsen).toEqual(reduced.simulation.onsen);
  expect((await evidence(scene)).simulation.steam.scalar).toEqual(reduced.simulation.steam.scalar);
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("reading");
  await page.clock.runFor(100);
  const departed = await evidence(scene);
  expect(departed.simulation.skin.activeMaterials).toBe(reduced.simulation.skin.activeMaterials);
  expect(departed.garment.kind).toBe("authored shirt");
  expect(departed.garment.materials.every((m) => m.color !== 0x5d8078)).toBe(true);
  expect(departed.simulation.onsen.obstacle).toBeNull();
  expect(departed.simulation.steam.visible).toBe(false);
  expect(departed.simulation.lightField.trace).toEqual(still.simulation.lightField.trace);
  expect(Math.abs(departed.simulation.onsen.relativeMassError)).toBeLessThan(1e-10);
  expect(errors).toEqual([]);
  fs.writeFileSync(
    testInfo.outputPath("coastal-transport-evidence.json"),
    JSON.stringify(
      {
        still,
        resting,
        moving,
        paused,
        hidden,
        recovered,
        reduced,
        departed,
        waterDiff,
        sampling: await canvas.evaluate((element) => {
          const gl = element.getContext("webgl2"),
            debug = gl?.getExtension("WEBGL_debug_renderer_info");
          return {
            cadence: window.coastalProofCadence || { virtualHz: 60, timestamps: [] },
            renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
            performanceBenchmark: false,
          };
        }),
      },
      null,
      2
    )
  );
});

test("coastal physics: dispersive water changes visible pixels, shares La Jolla light, and suspends cleanly", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce" });
  await settleRoomModels(scene);
  await page.waitForFunction(
    () => {
      const sim = document.querySelector("[data-home-desk-scene]")?.getSceneEvidence?.()?.simulation;
      return sim?.steam?.ready && sim?.lightField?.ready;
    },
    null,
    { timeout: sceneWait(60000) }
  );
  await pauseSceneClock(page);
  // This time-sampled ocean proof needs two real frames 500 ms apart. The
  // complete renderer remains active; transport retains its separate 10 Hz.
  await useSoftwareSceneCadence(page, { continuousHz: 2 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await explore(ui);
  await ui.locator("[data-world-time]").fill("800");
  await ui.locator('[data-world-room="outside"]').click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(1400);
  const info = await evidence(scene);
  expect(info.ecology.water.waves).toBe(10);
  expect(info.ecology.water.sample.jacobian).toBeGreaterThan(0.6);
  expect(info.ecology.water.reflection.linear).toBe(true);
  expect(info.ecology.water.reflection.fresnelIOR).toBe(1.333);
  // The seabed is read from the coast's own sand and rock, then extended offshore (bathymetry.mjs).
  const seabed = info.ecology.water.optics.seabed;
  expect(seabed.captured).toBe(true);
  expect(seabed.capturedCells).toBeGreaterThan(5000);
  expect(seabed.dryCells).toBeGreaterThan(1000);
  expect(seabed.deepestMeters).toBeCloseTo(14, 1);
  // Red is absorbed most, so shallow water over sand turns turquoise (Pope and Fry; Lee et al.).
  const [red, green, blue] = info.ecology.water.optics.absorption;
  expect(red).toBeGreaterThan(green);
  expect(red).toBeGreaterThan(blue);
  expect(info.daylight.location.latitude).toBe(32.83);
  expect(info.daylight.sunlight).toBe(1);
  await expect(ui.locator("[data-world-clock]")).toContainText("La Jolla");
  const before = await canvas.screenshot();
  await page.clock.runFor(500);
  const after = await canvas.screenshot();
  expect(screenshotDiffRatio(before, after)).toBeGreaterThan(0.001);
  await capture(testInfo, "physical-pacific", after);
  // The outside composition now ends at the beach. Look down offshore so
  // gulls crossing the sand cannot satisfy the water motion assertion.
  await scene.evaluate((el) => el.setLabCamera({ target: [-12, -7.35, -60], yaw: 0.13, pitch: 0.75, radius: 12, fov: 56 }));
  await page.clock.runFor(1000);
  const seaBefore = seaRegion(await canvas.screenshot());
  await page.clock.runFor(500);
  const offshore = await canvas.screenshot();
  const seaAfter = seaRegion(offshore);
  const seaDiff = screenshotDiffRatio(seaBefore, seaAfter);
  await capture(testInfo, "offshore", offshore);
  await capture(testInfo, "moving-water-region", seaAfter);
  expect(seaDiff).toBeGreaterThan(0.002);
  await ui.locator("[data-world-pause]").click();
  // A late model or visibility callback may queue the final paused draw after
  // a clock step. Service the frozen clock while waiting for the queue to drain.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(500);
        return (await evidence(scene)).framePending;
      },
      { timeout: sceneWait(60000) }
    )
    .toBe(false);
  const frozen = (await evidence(scene)).ecology.water.seconds;
  await page.clock.runFor(250);
  expect((await evidence(scene)).ecology.water.seconds).toBe(frozen);
  await ui.locator("[data-world-pause]").click();
  await canvas.scrollIntoViewIfNeeded();
  await expect
    .poll(
      async () => {
        await page.clock.runFor(100);
        return (await evidence(scene)).ecology.water.seconds;
      },
      { timeout: sceneWait(60000) }
    )
    .toBeGreaterThan(frozen);
  // At golden hour the water's sun is the scene's key light, which the atmosphere already turns gold
  // through the coast's air (atmosphere.mjs), so its hue is one; its mirror lobe stays apart for the
  // glitter (environment.mjs). 18:30 on the test's September 11: the sun 5.9 degrees up, 32 minutes
  // before it sets at 19:02.
  await ui.locator("[data-world-time]").fill("1110");
  // Setting the time scrolls to its control below the picture. At 1280x800 that leaves the canvas
  // above the viewport, where the scene rightly stops drawing, so look at the picture again first.
  await canvas.scrollIntoViewIfNeeded();
  // The scene clock is the test's: frames (and the sea's light sync) come as it runs.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(500);
        const light = (await evidence(scene)).ecology.water.optics.sun.light;
        return light[2] / Math.max(light[0], 1e-6);
      },
      { timeout: sceneWait(20000) }
    )
    .toBeLessThan(0.5);
  const golden = await evidence(scene),
    waterSun = golden.ecology.water.optics.sun;
  expect(golden.daylight.altitude).toBeGreaterThan(1);
  expect(golden.daylight.altitude).toBeLessThan(10);
  expect(waterSun.apart).toBe(true);
  expect(waterSun.altitude).toBeCloseTo(golden.daylight.altitude, 6);
  expect(waterSun.tint).toEqual([1, 1, 1]);
  expect(waterSun.light[0]).toBeGreaterThan(waterSun.light[1]);
  expect(waterSun.light[1]).toBeGreaterThan(waterSun.light[2]);
  const final = await evidence(scene);
  const proofFile = testInfo.outputPath("physical-rendering-evidence.json");
  fs.writeFileSync(
    proofFile,
    JSON.stringify(
      {
        water: final.ecology.water,
        daylight: final.daylight,
        frameTiming: final.frameTiming,
        drawCalls: final.drawCalls,
        triangles: final.triangles,
        resources: final.resources,
        seaPixelDiff: seaDiff,
        sampling: await canvas.evaluate((element) => {
          const gl = element.getContext("webgl2"),
            debug = gl?.getExtension("WEBGL_debug_renderer_info");
          return {
            cadence: window.coastalProofCadence || { virtualHz: 60, timestamps: [] },
            renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
            performanceBenchmark: false,
          };
        }),
      },
      null,
      2
    )
  );
  await testInfo.attach("physical-rendering-evidence", { path: proofFile, contentType: "application/json" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(ui.locator("[data-world-pause]")).toBeDisabled();
  await page.clock.runFor(500);
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  expect(errors).toEqual([]);
});

// The night sky (stars.mjs): the Bright Star Catalogue's stars where they are at the minute, seen
// against La Jolla's suburban sky glow and tonight's moon. A few hundred, round, steady under reduced
// motion and asleep by day, instead of a dense field of procedural dots.
test("coastal sky: catalogue stars are few and round at night, steady under reduced motion, and asleep by day", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  // October 21, 2026 at 21:30: the moon 82 % lit and 49 degrees up in the south-east.
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce", time: "2026-10-21T21:30:00-07:00" });
  await settleRoomModels(scene);
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page);
  await explore(ui);
  await ui.locator('[data-world-room="outside"]').click();
  await canvas.scrollIntoViewIfNeeded();
  // Up at the south-western sky, where Aquila and Capricornus stand at this hour.
  await scene.evaluate((element) => element.setLabCamera({ target: [3, 60, -60], yaw: 0.35, pitch: -0.55, radius: 30 }));
  await page.clock.runFor(1400);
  await expect.poll(async () => (await evidence(scene)).ecology.stars.awake, { timeout: sceneWait(20000) }).toBe(true);
  const night = (await evidence(scene)).ecology.stars;
  expect(night.catalogue).toBe(3249);
  // A few hundred stars over the whole sky under this moon, never thousands.
  expect(night.visibleOverhead).toBeGreaterThan(100);
  expect(night.visibleOverhead).toBeLessThan(400);
  expect(night.zenithLimit).toBeGreaterThan(4);
  expect(night.zenithLimit).toBeLessThan(5.1);
  // Reduced motion holds every star steady.
  expect(night.twinkle).toBe(0);
  const sky = await canvas.screenshot();
  await capture(testInfo, "night-sky-stars", sky);
  // Stars are sparse points on the dark sky: a handful to a few dozen in this view, not a field.
  const image = PNG.sync.read(sky),
    { width, height, data } = image,
    luminance = (i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const region = [];
  for (let y = Math.round(height * 0.2); y < Math.round(height * 0.8); y++)
    for (let x = Math.round(width * 0.2); x < Math.round(width * 0.8); x++) region.push(luminance((y * width + x) * 4));
  const sorted = [...region].sort((a, b) => a - b),
    background = sorted[Math.floor(sorted.length / 2)],
    bright = region.filter((v) => v > background + 25).length;
  expect(background).toBeLessThan(90);
  expect(bright).toBeGreaterThan(2);
  expect(bright / region.length).toBeLessThan(0.004);
  // By day the field sleeps: no star survives the daylit sky, so nothing is drawn.
  await ui.locator("[data-world-time]").fill("810");
  await expect
    .poll(
      async () => {
        await page.clock.runFor(400);
        return (await evidence(scene)).ecology.stars.awake;
      },
      { timeout: sceneWait(20000) }
    )
    .toBe(false);
  expect(errors).toEqual([]);
});

// The world's edge (far-field.mjs, haze.mjs): past the modelled land and sea the dome carries the land
// on, so the coast view's top is mesa, not a flat sea-coloured wall, and the sea meets the night sky in
// a soft band instead of a line.
test("coastal horizon: the land continues past the modelled world and the sea meets the night sky without a line", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const view = await openHome(page, { motion: "reduce", time: "2026-10-21T13:30:00-07:00" });
  const { scene, canvas, ui } = view;
  await settleRoomModels(scene);
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page);
  await explore(ui);
  await ui.locator('[data-world-room="outside"]').click();
  await canvas.scrollIntoViewIfNeeded();
  // The far field's map is built in short tasks and the modelled land captured once the hinterland is in.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(500);
        const far = (await evidence(scene)).ecology.farField;
        return Boolean(far?.far?.ready && far?.near?.complete);
      },
      { timeout: sceneWait(120000) }
    )
    .toBe(true);
  const mean = (buffer, [x0, x1], [y0, y1]) => {
    const { width, height, data } = PNG.sync.read(buffer),
      sum = [0, 0, 0];
    let count = 0;
    for (let y = Math.round(height * y0); y < Math.round(height * y1); y++)
      for (let x = Math.round(width * x0); x < Math.round(width * x1); x++) {
        const i = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) sum[c] += data[i + c];
        count++;
      }
    return sum.map((v) => v / count);
  };
  // By day, low over the sea and looking inland from 160 m out: above the modelled mesa the land goes on
  // (sandy, red above blue), where the dome's open sea and haze once made a blue-grey wall.
  await sceneInputFrame(page, view, () =>
    scene.evaluate((element) => element.setLabCamera({ target: [3, 4, -6], yaw: 3.4, pitch: 0.1, radius: 160 }))
  );
  await page.clock.runFor(1400);
  const day = await canvas.screenshot();
  await capture(testInfo, "far-land-day", day);
  const above = mean(day, [0.55, 0.85], [0.3, 0.36]);
  expect(above[0]).toBeGreaterThan(above[2]);
  // At night, seaward of the expanded terrace: no row-to-row step across the ocean horizon stands out.
  // Filling the control can scroll the scene offscreen. A paused offscreen renderer correctly
  // retains its old pixels, so require a new visible frame before measuring the night horizon.
  await sceneInputFrame(page, view, async () => {
    await ui.locator("[data-world-time]").fill("1290");
    await scene.evaluate((element) => element.setLabCamera({ target: [3, 1.5, -70], yaw: 0.02, pitch: 0.06, radius: 34 }));
  });
  await page.clock.runFor(1400);
  const nightState = await evidence(scene);
  expect(nightState.clockMode).toBe("preview");
  expect(nightState.daylight.daylight).toBeLessThan(0.05);
  const night = await canvas.screenshot();
  expect(screenshotDiffRatio(day, night)).toBeGreaterThan(0.01);
  await capture(testInfo, "night-horizon", night);
  const { width, height, data } = PNG.sync.read(night),
    rows = [];
  for (let y = Math.round(height * 0.2); y < Math.round(height * 0.8); y++) {
    let sum = 0;
    for (let x = Math.round(width * 0.3); x < Math.round(width * 0.7); x++) {
      const i = (y * width + x) * 4;
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    rows.push(sum / (Math.round(width * 0.7) - Math.round(width * 0.3)));
  }
  const sharpest = Math.max(...rows.slice(1).map((v, i) => Math.abs(v - rows[i])));
  expect(sharpest).toBeLessThan(9);
  expect(errors).toEqual([]);
});

test("coastal physics: the study label transfers only above contact and keeps the newest album", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, { motion: "no-preference" });
  await settleRoomModels(scene);
  await explore(ui);
  await ui.locator('[data-world-room="study"]').first().click();
  await ui.getByText("Albums & research papers", { exact: true }).click();
  const first = ui.locator('[data-world-record="0"]');
  await first.click();
  await first.click();
  await canvas.scrollIntoViewIfNeeded();
  // The arm moves only in drawn frames. On GitHub's software renderer this case takes over two minutes, and
  // once (December 10, phone) the cue was still lifting after the usual 15 s; it still has to arrive.
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  const arrival = { timeout: sceneWait(15000) };
  await expect.poll(async () => (await evidence(scene)).recordMechanics.phase, arrival).toBe("tracking");
  await expect.poll(async () => (await evidence(scene)).displayedVinylRecord, arrival).toBe(0);
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page);
  // Preserve pauseAt's original ten-second, single-callback jump while
  // acquiring the pause without a wall/IPC race.
  await page.clock.fastForward(10000);
  const before = await evidence(scene);
  const second = ui.locator('[data-world-record="1"]');
  await second.click();
  await second.click();
  await canvas.scrollIntoViewIfNeeded();
  const interrupted = await evidence(scene);
  expect(interrupted.recordMechanics.angle).toBe(before.recordMechanics.angle);
  expect(interrupted.recordMechanics.velocity).toBe(before.recordMechanics.velocity);
  expect(interrupted.displayedVinylRecord).toBe(0);
  await page.clock.runFor(100);
  expect((await evidence(scene)).displayedVinylRecord).toBe(0);
  const third = ui.locator('[data-world-record="2"]');
  await third.click();
  await third.click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(650);
  // Texture decode uses the browser's native clock. Keep rendering while it
  // finishes; wall-clock polling alone cannot service a paused frame queue.
  await expect
    .poll(async () => {
      const displayed = (await evidence(scene)).displayedVinylRecord;
      if (displayed !== 2) await page.clock.runFor(100);
      return displayed;
    })
    .toBe(2);
  const transfer = (await evidence(scene)).vinylTransfer;
  expect(transfer.index).toBe(2);
  expect(transfer.lift).toBeGreaterThan(0.44);
  await page.clock.runFor(1400);
  expect((await evidence(scene)).recordMechanics.phase).toBe("tracking");
  await capture(testInfo, "study-physical-record", await canvas.screenshot());
  expect(errors).toEqual([]);
});

test("coastal home: quiet public controls, capybara wall art and a new arrival on refresh", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.addInitScript(() => sessionStorage.setItem("sirui-scene-style", "architectural"));
  // An hour of the home's day when Sirui is at his desk. Left to the wall clock, this case failed
  // whenever CI ran during his evening session: in the gym a third control, Training, is shown.
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  const first = (await evidence(scene)).avatarId;
  const ui = page.locator("[data-home-world-controls]");
  // A first visit opens on Sirui where he is, like every later one; the clifftop arrival is a destination.
  await expect(ui.locator("[data-world-arrival-skip]")).toBeHidden();
  await expect(scene).toHaveAttribute("data-room", "study");
  expect((await evidence(scene)).following).toBe(true);
  await expect(ui.locator("button:visible")).toHaveCount(2);
  await expect(ui.locator("[data-world-fullscreen]")).toHaveAccessibleName("Full screen");
  // The loading bar gives the status a temporary width. Once it disappears,
  // a short activity name used to let Rooms cover the end of Full screen.
  const clearance = await ui.evaluate((controls) => {
    const rect = (selector) => controls.querySelector(selector).getBoundingClientRect();
    const full = rect("[data-world-fullscreen]");
    const rooms = rect("[data-world-places] > summary");
    return Math.max(rooms.left - full.right, rooms.top - full.bottom);
  });
  expect(clearance, "Rooms clears Full screen on either row").toBeGreaterThanOrEqual(3);
  await expect(scene).toHaveAttribute("data-render-style", "realistic");
  await expect(ui.locator("select:visible")).toHaveCount(0);
  await expect.poll(async () => (await evidence(scene)).portrait).toContain("/img/home/sirui_capy.jpg");
  await ui.locator("[data-world-view]").click();
  await expect(scene).toHaveAttribute("data-room", "outside");
  await expect(ui.locator("[data-world-view]")).toHaveText(/Back inside/);
  const canvas = scene.locator(SCENE_CANVAS);
  await canvas.focus();
  await canvas.press("Escape");
  await expect(ui.locator("[data-world-view]")).toHaveText(/Look around/);
  await ui.locator("[data-world-view]").click();
  await ui.locator("[data-world-view]").click();
  expect((await evidence(scene)).following).toBe(true);
  await page.reload();
  // A new visit opens on the portrait (ab6e1ca9d, November 21); the house is one click away.
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await expect(scene).not.toHaveAttribute("data-scene-state", "ready");
  await page.locator('[data-home-desk-mode="3d"]').click();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  await expect(scene).toHaveAttribute("data-room", "study");
  expect((await evidence(scene)).avatarId).not.toBe(first);
  await expect.poll(async () => (await evidence(scene)).portrait).toContain("/img/home/sirui_capy.jpg");
  expect(errors).toEqual([]);
});

test("coastal home: the lab stays minimal and realistic with obsolete saved styles", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await page.addInitScript(() => sessionStorage.setItem("sirui-scene-style", "illustrated"));
  const { scene, ui } = await openHome(page, { time: "2026-10-01T13:20:00-07:00" });
  await explore(ui);
  const preview = ui.locator("[data-world-time]");
  await expect(preview).toBeInViewport({ ratio: 0.99 });
  await preview.focus();
  await expect(scene).toBeInViewport({ ratio: 0.99 });
  const picture = await scene.boundingBox();
  const header = await page.locator("#navbar").boundingBox();
  expect(picture.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect((await preview.boundingBox()).y).toBeGreaterThanOrEqual(picture.y + picture.height);
  await ui.locator("[data-world-avatar]").selectOption("ghibli");
  await expect(scene).toHaveAttribute("data-avatar", "ghibli");
  await ui.locator("[data-world-lab]").locator("summary").first().click();
  await expect(scene).toHaveAttribute("data-render-style", "realistic");
  await expect(ui.locator("[data-world-style]")).toHaveCount(0);
  // Look around and Full screen are the only public controls beside the closed lab menu.
  await expect(ui.locator("button:visible")).toHaveCount(2);
  await expect(ui.locator("[data-world-fullscreen]")).toBeVisible();
  await expect(ui.locator("select:visible")).toHaveCount(0);
  await expect(ui.locator("[data-world-lab]")).not.toHaveAttribute("open");
  await capture(testInfo, "minimal-realistic-controls", await page.locator(".home-hero-media").screenshot());
  await explore(ui);
  await expect(ui.locator("[data-world-avatar]")).toBeVisible();
  await ui.locator('[data-world-room="overview"]').click();
  await expect(scene).toHaveAttribute("data-room", "overview");
  await ui.locator('[data-world-room="study"]').click();
  await expect(scene).toHaveAttribute("data-room", "study");
  await ui.locator("[data-world-lab]").locator("summary").first().click();
  await expect(ui.locator("[data-world-avatar]")).toBeHidden();
  expect(errors).toEqual([]);
});

for (const theme of ["light", "dark"]) {
  test(`coastal home: ${theme} scene fades completely before every canvas edge`, async ({ page }, testInfo) => {
    const { scene, canvas, ui } = await openHome(page, { theme });
    await explore(ui);
    await ui.locator("[data-world-activity]").selectOption("workout");
    await canvas.scrollIntoViewIfNeeded();
    const sceneBox = await scene.boundingBox();
    const canvasBox = await canvas.boundingBox();
    expect(Math.abs(canvasBox.height - sceneBox.height)).toBeLessThan(1);
    const visible = PNG.sync.read(await scene.screenshot());
    await canvas.evaluate((e) => (e.style.visibility = "hidden"));
    const background = PNG.sync.read(await scene.screenshot());
    await canvas.evaluate((e) => (e.style.visibility = ""));
    let largestDifference = 0;
    for (let y = 0; y < visible.height; y++) {
      for (let x = 0; x < visible.width; x++) {
        if (x > 1 && y > 1 && x < visible.width - 2 && y < visible.height - 2) continue;
        const i = (y * visible.width + x) * 4;
        for (let c = 0; c < 3; c++) largestDifference = Math.max(largestDifference, Math.abs(visible.data[i + c] - background.data[i + c]));
      }
    }
    expect(largestDifference).toBeLessThan(5);
    await capture(testInfo, `organic-edge-${theme}`, await scene.screenshot());
  });

  test(`coastal home: ${theme} composition, connected rooms, actual orbit and zoom`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    const idleModels = [];
    page.on("request", (request) => {
      if (/\/(?:pip\/pip\.glb|pacific-underwater\.mjs|undersea\/crossing\.mjs)(?:\?|$)/.test(request.url())) idleModels.push(request.url());
    });
    const { scene, canvas, stage, ui } = await openHome(page, { theme });
    expect(idleModels, "the ordinary house opens without a spare character or the reef").toEqual([]);
    if (theme === "dark") {
      await explore(ui);
      await ui.locator("[data-world-time]").fill("1380");
      await expect(scene).toHaveAttribute("data-scene-palette", "evening");
      await canvas.scrollIntoViewIfNeeded();
      await settle(page);
    }
    await settleRoomModels(scene);
    await expect(stage.locator(".home-world-welcome")).toBeVisible();
    const before = await canvas.screenshot();
    const metrics = screenshotMetrics(before);
    expect(metrics.uniqueColors).toBeGreaterThan(60);
    expect(metrics.luminanceVariance).toBeGreaterThan(80);
    await canvas.focus();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.12);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.17, { steps: 12 });
    await page.mouse.up();
    await settle(page);
    const orbit = await canvas.screenshot();
    expect(screenshotDiffRatio(before, orbit)).toBeGreaterThan(0.02);
    await canvas.focus();
    await canvas.press("+");
    await canvas.press("+");
    await settle(page);
    expect(screenshotDiffRatio(orbit, await canvas.screenshot())).toBeGreaterThan(0.006);
    expect(await canvas.evaluate((e) => e.matches(":focus-visible"))).toBe(true);
    expect(await scene.evaluate((e) => getComputedStyle(e, "::after").borderTopWidth)).toBe("2px");
    await capture(testInfo, "keyboard-focus", await scene.screenshot());
    await explore(ui);
    await ui.locator('[data-world-room="overview"]').click();
    await canvas.scrollIntoViewIfNeeded();
    await settle(page);
    await capture(testInfo, "connected-home", await canvas.screenshot());
    await ui.locator('[data-world-room="outside"]').click();
    await expect(scene).toHaveAttribute("data-room", "outside");
    await canvas.scrollIntoViewIfNeeded();
    await settle(page);
    await capture(testInfo, "same-house-outside", await canvas.screenshot());
    await ui.locator('[data-world-room="study"]').first().click();
    await expect(scene).toHaveAttribute("data-room", "study");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("coastal home: all five avatars retain one actor, shared wall art and album state", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page);
  await settleRoomModels(scene);
  await pauseSceneClock(page);
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("workout");
  for (const avatar of ["lizard", "south-park", "simpsons", "ghibli", "rick-and-morty", "lizard"]) {
    await ui.locator("[data-world-avatar]").selectOption(avatar);
    await settleAvatarLoad(ui, page);
    await expect(scene).toHaveAttribute("data-avatar", avatar);
    await expect.poll(async () => (await evidence(scene)).portrait).toContain("/img/home/sirui_capy.jpg");
    await canvas.scrollIntoViewIfNeeded();
    await page.clock.runFor(100);
    await settle(page);
    const info = await evidence(scene);
    expect(info.actorCount).toBe(1);
    expect(info.animations).toHaveLength(14);
    expect(info.characterPerformance.eyelidMeshes).toBeGreaterThan(0);
    expect(info.characterPerformance.blink).toEqual([0, 0]);
    expect(info.joints.FootR[1]).toBeGreaterThan(0.06);
    expect(info.joints.FootR[1]).toBeLessThan(0.16);
    await capture(testInfo, avatar, await canvas.screenshot());
  }
  expect((await evidence(scene)).currentRecord).toBe(0);
  expect((await evidence(scene)).style).toBe("realistic");
  await page.locator('[data-home-desk-mode="2d"]').click();
  await page.locator('[data-home-desk-mode="3d"]').click();
  expect((await evidence(scene)).avatarId).toBe("lizard");
  expect(errors).toEqual([]);
});

test("coastal home: compiled avatar replacements release their bone textures", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Rig ownership and texture lifetime are shared across viewports.");
  const errors = collectRuntimeErrors(page);
  const { scene, ui } = await openHome(page);
  await settleRoomModels(scene);
  await pauseSceneClock(page);
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("workout");
  await page.evaluate(async () => {
    const { Skeleton } = await import(new URL("assets/js/three.module.min.js", location.href).href);
    const dispose = Skeleton.prototype.dispose;
    window.__coastalRigDisposals = [];
    Skeleton.prototype.dispose = function () {
      const hadTexture = Boolean(this.boneTexture);
      let walk = false;
      for (let node = this.bones[0]; node; node = node.parent) walk ||= Boolean(node.userData?.walkPresence);
      dispose.call(this);
      window.__coastalRigDisposals.push({ hadTexture, cleared: this.boneTexture === null, walk });
    };
  });
  const avatars = ["lizard", "south-park", "simpsons", "ghibli", "rick-and-morty"];
  const reference = new Map(),
    samples = [];
  for (let cycle = 0; cycle < 3; cycle++) {
    for (const avatar of avatars) {
      const frame = (await evidence(scene)).frames;
      await ui.locator("[data-world-avatar]").selectOption(avatar);
      await settleAvatarLoad(ui, page);
      await expect(scene).toHaveAttribute("data-avatar", avatar);
      await scene.locator(SCENE_CANVAS).scrollIntoViewIfNeeded();
      await page.clock.runFor(100);
      await expect.poll(async () => (await evidence(scene)).frames).toBeGreaterThan(frame);
      await settle(page);
      const info = await evidence(scene);
      expect(info.actorCount).toBe(1);
      samples.push({ cycle, avatar, textures: info.resources.textures, geometries: info.resources.geometries });
      if (cycle === 1) reference.set(avatar, info.resources.textures);
      if (cycle === 2) expect(info.resources.textures).toBe(reference.get(avatar));
    }
  }
  // Every compiled rig releases its bone texture once at teardown: Sirui's and each skinned
  // coastal animal's (wildlife.mjs gives every animal its own skeleton).
  const rigs = await scene.evaluate((element) => {
    const unique = new Set();
    element.labScene.scene.traverse((object) => object.isSkinnedMesh && object.skeleton && unique.add(object.skeleton));
    return unique.size;
  });
  expect(rigs).toBeGreaterThan(1);
  const beforeDisposal = await page.evaluate(() => window.__coastalRigDisposals.length);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false })));
  await expect(scene.locator("canvas")).toHaveCount(0);
  const disposals = await page.evaluate(() => window.__coastalRigDisposals);
  expect(disposals).toHaveLength(beforeDisposal + rigs);
  // Replaced avatars were drawn, so each released a real bone texture. Each style's Walk body
  // is a separate rig that is only compiled (off the main thread) until someone walks; one
  // that never drew never allocated a texture, and it must still leave none behind.
  const replaced = disposals.slice(0, beforeDisposal),
    drawn = replaced.filter((entry) => !entry.walk);
  expect(drawn.length).toBeGreaterThan(0);
  expect(drawn.every((entry) => entry.hadTexture && entry.cleared)).toBe(true);
  expect(disposals.every((entry) => entry.cleared)).toBe(true);
  const report = testInfo.outputPath("compiled-avatar-resource-cycles.json");
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, JSON.stringify({ samples, disposals }, null, 2));
  await testInfo.attach("compiled-avatar-resource-cycles", { path: report, contentType: "application/json" });
  expect(errors).toEqual([]);
});

test("character performance: attention settles and eyelids respect pause and reduced motion", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce", time: "2026-10-01T13:20:00-07:00" });
  await settleRoomModels(scene);
  await pauseSceneClock(page);
  await useSoftwareSceneCadence(page, { continuousHz: 2 });
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("work");
  await ui.locator("[data-world-avatar]").selectOption("ghibli");
  await expect(scene).toHaveAttribute("data-avatar", "ghibli");
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.eyelidMeshes).toBeGreaterThan(0);
  await canvas.scrollIntoViewIfNeeded();
  // The study's opening view is over his shoulder, and he does not look up at someone he cannot see.
  // Stand in front of the desk, where his face is in view at every moment of his typing.
  await scene.evaluate((element) => element.setLabCamera({ target: [-11.14, 1.1, 4.94], yaw: -2.5, pitch: 0.45, radius: 2, fov: 54 }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(1400);
  const start = await evidence(scene);
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.76, rect.y + rect.height * 0.3);
  // Hold the authored acknowledgement for observation, even when a full
  // software-rendered frame costs longer than the gesture's wall-clock life.
  await page.clock.runFor(500);
  await expect
    .poll(async () => ["glance", "acknowledge"].includes((await evidence(scene)).characterPerformance?.phase), { intervals: [30] })
    .toBe(true);
  const attention = (await evidence(scene)).characterPerformance;
  // Near 1 he meets the visitor's eyes; at 0 the visitor stands beside him. Here it stays above 0.85.
  expect(attention.attentionTarget.direction[2]).toBeGreaterThan(0.6);
  expect(attention.attentionTarget.worldDirection.every(Number.isFinite)).toBe(true);
  expect(Math.sign(attention.eye[0] + attention.head[0])).toBe(Math.sign(attention.attentionTarget.angles[0]));
  expect(Math.hypot(...(await evidence(scene)).camera.map((value, i) => value - start.camera[i]))).toBeLessThan(0.03);
  await page.clock.runFor(2600);
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.phase).toBe("routine");
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.blinkCount, { timeout: 10000 }).toBeGreaterThan(0);

  await ui.locator("[data-world-pause]").click();
  await page.clock.runFor(500);
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.phase).toBe("still");
  const paused = await evidence(scene);
  expect(paused.characterPerformance.blink).toEqual([0, 0]);
  expect(paused.characterPerformance.head).toEqual([0, 0, 0]);
  await page.clock.fastForward(30000);
  expect((await evidence(scene)).characterPerformance.seconds).toBe(paused.characterPerformance.seconds);

  await ui.locator("[data-world-pause]").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(ui.locator("[data-world-pause]")).toBeDisabled();
  await ui.locator("[data-world-activity]").selectOption("sleep");
  await page.clock.runFor(500);
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.blink).toEqual([1, 1]);
  await ui.locator("[data-world-activity]").selectOption("work");
  await page.clock.runFor(100);
  await expect.poll(async () => (await evidence(scene)).characterPerformance?.blink).toEqual([0, 0]);
  const still = await evidence(scene);
  expect(still.actorCount).toBe(1);
  expect(still.characterPerformance.headOnly).toBe(true);
  expect(still.animations).toHaveLength(14);
  fs.writeFileSync(
    testInfo.outputPath("character-attention-clock.json"),
    JSON.stringify({ attention, paused: paused.characterPerformance, still: still.characterPerformance, performanceBenchmark: false }, null, 2)
  );
  await capture(testInfo, "character-composed-return", await canvas.screenshot());
  expect(errors).toEqual([]);
});

// Exercise the retained world adapter explicitly. Production now mounts duh;
// this fixture preserves regression coverage for P without restoring it there.
async function useRetainedPFixture(page) {
  await page.route("**/assets/js/companion/duh-page.mjs*", (route) =>
    route.fulfill({ contentType: "text/javascript", body: 'import "./page.mjs";' })
  );
}

test("character performance: P acknowledges a visitor without changing the room or camera", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce", time: "2026-10-01T13:20:00-07:00", retainedP: true });
  // Acquire the clock before secondary-room loading can consume the page
  // companion's separate 35-60 second excursion schedule.
  await pauseSceneClock(page);
  await page.clock.runFor(2000);
  await settleRoomModels(scene);
  await useSoftwareSceneCadence(page, { continuousHz: 2 });
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("work");
  await canvas.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.runFor(1400);
  await expect.poll(async () => (await evidence(scene)).companion?.visible).toBe(true);
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.phase).toBe("task");
  const start = await evidence(scene);
  const point = start.companion.projected;
  if (testInfo.project.name === "mobile-390") await page.touchscreen.tap(point.x + 32, point.y);
  else await page.mouse.move(point.x, point.y);
  // Notice (0.28 s), hello (2.6 s), then listen: observe the authored beat
  // before the bounded touch invitation or mouse proximity expires.
  await page.clock.runFor(3500);
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.greetings).toBeGreaterThan(start.companion.attention.greetings);
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.phase).toBe("listen");
  const listen = await evidence(scene);
  expect(listen.currentRoom).toBe(start.currentRoom);
  expect(listen.currentRecord).toBe(start.currentRecord);
  expect(Math.hypot(...listen.camera.map((value, i) => value - start.camera[i]))).toBeLessThan(0.03);
  expect(listen.companion.eyes.every(Number.isFinite)).toBe(true);
  await capture(testInfo, "P-listens-to-a-visitor", await canvas.screenshot());
  await page.clock.runFor(5000);
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.phase).toBe("task");
  const greetings = (await evidence(scene)).companion.attention.greetings;
  await page.clock.runFor(600);
  expect((await evidence(scene)).companion.attention.greetings).toBe(greetings);
  // Observe the streamed turntable during the active encounter, before the
  // deliberate 30-second pause crosses the separate page-excursion schedule.
  // The authored record glance occurs at active seconds 24.5 through 28.
  await page.clock.fastForward(Math.max(0, (25 - (await evidence(scene)).companion.activeSeconds) * 1000));
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.target, { timeout: sceneWait(27000) }).toBe("record");

  await ui.locator("[data-world-pause]").click();
  await page.clock.runFor(500);
  await expect.poll(async () => (await evidence(scene)).companion?.attention?.phase).toBe("still");
  const paused = await evidence(scene);
  await page.clock.fastForward(30000);
  expect((await evidence(scene)).companion.activeSeconds).toBe(paused.companion.activeSeconds);
  expect((await evidence(scene)).companion.position).toEqual(paused.companion.position);
  fs.writeFileSync(
    testInfo.outputPath("P-listening-clock.json"),
    JSON.stringify({ start: start.companion, listen: listen.companion, paused: paused.companion, performanceBenchmark: false }, null, 2)
  );
  expect(await page.locator(".pip-companion").evaluate((element) => element.getCompanionEvidence().visible)).toBe(false);
  await page.locator('[data-home-desk-mode="2d"]').click();
  await expect(page.locator(".pip-companion")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("character performance: rapid room changes preserve P's airborne floor and queue the latest destination", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-10-02T13:20:00-07:00", retainedP: true });
  const { scene, canvas, ui } = view;
  await explore(ui);
  await beginClockedMotion(page, canvas);
  expect(await page.locator(".pip-companion").evaluate((element) => element.getCompanionEvidence().owner)).toBe("world");
  await expect.poll(async () => (await evidence(scene)).companion?.visible).toBe(true);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="kitchen"]').click());
  await expect.poll(async () => (await evidence(scene)).companion?.destinationRoom).toBe("kitchen");
  await page.clock.fastForward(4000);
  const before = (await evidence(scene)).companion;
  expect(before.traveling).toBe(true);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="onsen"]').click());
  await expect.poll(async () => (await evidence(scene)).companion?.pendingRoom).toBe("onsen");
  const changed = await evidence(scene);
  expect(changed.currentRoom).toBe("onsen");
  expect(changed.companion.destinationRoom).toBe("kitchen");
  expect(Math.abs(changed.companion.position[1] - before.position[1])).toBeLessThan(0.5);
  await capture(testInfo, "P-retains-airborne-floor", await canvas.screenshot());
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="gym"]').click());
  await expect.poll(async () => (await evidence(scene)).companion?.pendingRoom).toBe("gym");
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="kitchen"]').click());
  await expect.poll(async () => (await evidence(scene)).companion?.pendingRoom).toBe(null);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
  const paused = (await evidence(scene)).companion;
  await page.clock.fastForward(3000);
  expect((await evidence(scene)).companion.position).toEqual(paused.position);
  fs.writeFileSync(
    testInfo.outputPath("P-flight-queue-clock.json"),
    JSON.stringify({ before, changed: changed.companion, paused, performanceBenchmark: false }, null, 2)
  );
  expect(errors).toEqual([]);
});

test("character performance: P finishes a wave without listening to a departed visitor", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Pointer departure; bounded touch invitations retain their separate expiry contract.");
  // Full software-rendered gesture samples need wall time independently of
  // their authored virtual duration. Keep the existing native budget.
  if (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const { scene, canvas } = await openClockedHome(page, { time: "2026-10-02T13:20:00-07:00", retainedP: true });
  await beginClockedMotion(page, canvas);
  await expect.poll(async () => (await evidence(scene)).companion?.visible).toBe(true);
  const start = await evidence(scene);
  const point = start.companion.projected;
  await page.mouse.move(point.x + 32, point.y);
  await page.clock.runFor(500);
  const wave = await evidence(scene);
  expect(wave.companion.attention.phase).toBe("greet");
  await page.mouse.move(0, 0);
  await page.clock.runFor(2700);
  const returning = await evidence(scene);
  await canvas.screenshot({ path: testInfo.outputPath("departed-visitor-return.png") });
  fs.writeFileSync(testInfo.outputPath("departed-visitor.json"), JSON.stringify({ start, wave, returning, errors }, null, 2));
  expect(returning.companion.attention.phase).toBe("return");
  expect(returning.companion.gesture).toBe("rest");
  await page.clock.runFor(1300);
  const quiet = await evidence(scene);
  const cadence = await page.evaluate(() => window.coastalProofCadence ?? null);
  fs.writeFileSync(
    testInfo.outputPath("departed-visitor.json"),
    JSON.stringify({ start, wave, returning, quiet, cadence, errors, performanceBenchmark: false }, null, 2)
  );
  expect(quiet.companion.attention.phase).toBe("task");
  expect(quiet.companion.gesture).toBe("rest");
  expect(quiet.companion.attention.greetings).toBe(start.companion.attention.greetings + 1);
  expect(quiet.currentRoom).toBe(start.currentRoom);
  expect(quiet.currentRecord).toBe(start.currentRecord);
  expect(errors).toEqual([]);
});

test("coastal home: turning a phone retires old orbit and pinch contacts", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "One Chromium mobile viewport exercises the touch handlers.");
  const portrait = { width: 390, height: 844 };
  const context = await browser.newContext({ viewport: portrait, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    const errors = collectRuntimeErrors(page);
    const view = await openClockedHome(page);
    const { scene, canvas } = view;
    const orbit = async () => (await evidence(scene)).cameraOrbit;
    const touch = (type, id, x, y) =>
      canvas.evaluate(
        (el, { type, id, x, y }) => {
          // Synthetic contacts survive the turn without a UA pointercancel. Only
          // skip native capture for these IDs, which Chromium does not own.
          const capture = el.setPointerCapture;
          el.setPointerCapture = (pointerId) => {
            if (pointerId !== id) capture.call(el, pointerId);
          };
          try {
            el.dispatchEvent(
              new PointerEvent("pointer" + type, {
                pointerType: "touch",
                pointerId: id,
                clientX: x,
                clientY: y,
                button: 0,
                buttons: type === "up" ? 0 : 1,
                bubbles: true,
                cancelable: true,
              })
            );
          } finally {
            delete el.setPointerCapture;
          }
        },
        { type, id, x, y }
      );
    const resize = async (size) => {
      await page.setViewportSize(size);
      await canvas.scrollIntoViewIfNeeded();
      await page.clock.runFor(300);
      expect(await page.evaluate(() => innerWidth > innerHeight)).toBe(size.width > size.height);
    };
    await sceneInputFrame(page, view, () => scene.evaluate((el) => el.setLabCamera({ target: [3, 4, -6], yaw: 3.4, pitch: 0.1, radius: 160 })));
    // A browser bar resize in the same orientation must keep an active drag.
    await touch("down", 101, 260, 610);
    await resize({ width: 390, height: 801 });
    const initial = await orbit();
    await touch("move", 101, 280, 610);
    await page.clock.runFor(200);
    expect(Math.abs((await orbit()).yaw - initial.yaw)).toBeGreaterThan(0.01);
    await resize({ width: 844, height: 390 });
    const landscape = await orbit();
    await touch("move", 101, 610, 110);
    await touch("up", 101, 610, 110);
    await page.clock.runFor(200);
    expect(await orbit()).toEqual(landscape);
    // Verify pinch in the reverse direction. A stale pair would zoom and pan.
    await touch("down", 102, 300, 180);
    await touch("down", 103, 420, 180);
    await touch("move", 103, 460, 180);
    await page.clock.runFor(200);
    expect((await orbit()).radius).toBeLessThan(landscape.radius);
    await resize(portrait);
    const restored = await orbit();
    await touch("move", 103, 180, 384);
    await touch("up", 103, 180, 384);
    await touch("up", 102, 180, 544);
    await page.clock.runFor(200);
    expect(await orbit()).toEqual(restored);
    await touch("down", 104, 175, 315);
    await touch("move", 104, 205, 315);
    await touch("up", 104, 205, 315);
    await page.clock.runFor(200);
    expect(Math.abs((await orbit()).yaw - restored.yaw)).toBeGreaterThan(0.01);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("coastal neighbours: a failed script and a broken perch survey recover on the next visit", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the module cache belongs to the document");
  test.setTimeout(SOFTWARE ? 600000 : 240000);
  const errors = collectRuntimeErrors(page);
  const scripts = [];
  let surveys = 0;
  const models = [];
  const view = await openClockedHome(page, {
    time: "2026-10-01T13:20:00-07:00",
    beforeOpen: async () => {
      await page.route(/\/wildlife\.mjs(?:\?|$)/, (route) => {
        scripts.push(route.request().url());
        if (scripts.length > 1) return route.continue();
        return route.fulfill({ contentType: "text/javascript", body: 'throw new Error("Interrupted wildlife download")' });
      });
      await page.route(/\/wildlife-perch-support\.json(?:\?|$)/, (route) => {
        if (++surveys > 1) return route.continue();
        return route.fulfill({ contentType: "application/json", body: "{" });
      });
      page.on("request", (request) => {
        const name = new URL(request.url()).pathname.split("/").at(-1);
        if (/^(BrushRabbit|CaliforniaSeaLion|HarborSeal|Raccoon|WesternGull|Sandpiper|BrownPelican|BrandtsCormorant)\.glb$/.test(name))
          models.push(name);
      });
    },
  });
  const { scene, canvas, ui } = view;
  expect(scripts).toHaveLength(1);
  expect(surveys).toBe(0);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-view]").click(), {
    clockStep: 8,
    frameTimeout: SCENE_READY_TIMEOUT,
    acceptFrame: (state) => state.currentRoom === "outside",
  });
  expect(scripts).toHaveLength(2);
  expect(scripts[1]).not.toBe(scripts[0]);
  expect(surveys).toBe(1);
  expect(new Set(models).size).toBe(8);
  expect((await evidence(scene)).neighbours).toHaveLength(0);
  const recovered = await sceneInputFrame(page, view, () => canvas.press("n"), {
    clockStep: 8,
    frameTimeout: SCENE_READY_TIMEOUT,
    acceptFrame: (state) => state.inspection?.id === "rabbit-0",
  });
  expect(recovered.neighbours).toHaveLength(28);
  expect(recovered.inspection.arrival.visibleBody).toBe(true);
  await capture(testInfo, "recovered-rabbit", await canvas.screenshot());
  await sceneInputFrame(page, view, () => canvas.press("n"));
  await expect(scene).toHaveAttribute("data-coastal-neighbour", "rabbit-1");
  expect(models).toHaveLength(8);
  expect(surveys).toBe(2);
  expect(scripts).toHaveLength(2);
  expect(errors).toEqual([]);
});

test("coastal neighbours: keyboard inspection, on-animal return, zoom and Back inside preserve the room state", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  // The indoor room must still arrive if the coastal animals' code is slow.
  let release,
    requested = 0;
  const held = new Promise((resolve) => (release = resolve));
  const beforeOpen = () =>
    page.route(/\/wildlife\.mjs(\?.*)?$/, async (route) => {
      requested++;
      await held;
      await route.continue();
    });
  let view;
  try {
    view = await openClockedHome(page, { time: "2026-10-01T13:20:00-07:00", beforeOpen });
    await expect.poll(() => requested).toBe(1);
    expect((await evidence(view.scene)).ecology.wildlife.modelsReady).toBe(false);
  } finally {
    release();
  }
  const { scene, canvas, ui } = view;
  await expect.poll(async () => (await evidence(scene)).ecology.wildlife.modelsReady, { timeout: sceneWait(45000) }).toBe(true);
  expect(requested).toBe(1);
  const initial = await evidence(scene);
  // The first coast visit attaches its native detail. Pump one display callback at a time so a
  // software renderer can return its first complete outdoor frame before scheduling another.
  await sceneInputFrame(page, view, () => ui.locator("[data-world-view]").click(), { clockStep: 8, frameTimeout: SCENE_READY_TIMEOUT });
  const coastline = await evidence(scene);
  const wide = await canvas.screenshot();
  await sceneInputFrame(page, view, () => canvas.press("n"));
  await expect(scene).toHaveAttribute("data-coastal-neighbour", "rabbit-0");
  await expect.poll(async () => (await evidence(scene)).neighbours.length).toBe(28);
  const rabbitArrival = (await evidence(scene)).inspection.arrival;
  expect(rabbitArrival.visibleFaceSamples).toBe(rabbitArrival.faceSamples);
  expect(rabbitArrival.visibleBody).toBe(true);
  await expect
    .poll(async () => {
      const view = await evidence(scene),
        point = view.neighbours.find((item) => item.id === "rabbit-0").worldCenter;
      return Math.hypot(...view.target.map((value, i) => value - point[i]));
    })
    .toBeLessThan(0.01);
  await capture(testInfo, "rabbit-inspection", await canvas.screenshot());
  for (let i = 0; i < 7 && (await evidence(scene)).inspection.id !== "seaLion-0"; i++) await sceneInputFrame(page, view, () => canvas.press("n"));
  await expect(scene).toHaveAttribute("data-coastal-neighbour", "seaLion-0");
  await expect(canvas).toHaveAttribute("aria-label", /California sea lion/);
  await expect
    .poll(async () => {
      const view = await evidence(scene),
        point = view.neighbours.find((item) => item.id === "seaLion-0").worldCenter;
      return Math.hypot(...view.target.map((value, i) => value - point[i]));
    })
    .toBeLessThan(0.01);
  const near = await evidence(scene);
  expect(near.currentRoom).toBe("outside");
  expect(near.activity).toBe(initial.activity);
  expect(near.currentRecord).toBe(initial.currentRecord);
  expect(near.cameraOrbit.radius).toBeLessThan(coastline.cameraOrbit.radius * 0.5);
  expect(Math.hypot(...near.camera.map((value, i) => value - near.target[i]))).toBeLessThan(near.cameraOrbit.radius * 1.6);
  const before = await canvas.screenshot();
  expect(screenshotDiffRatio(wide, before)).toBeGreaterThan(0.05);
  await capture(testInfo, "sea-lion-inspection", before);
  await sceneInputFrame(page, view, async () => {
    await canvas.press("ArrowRight");
    await canvas.press("+");
  });
  const orbited = await canvas.screenshot();
  expect(screenshotDiffRatio(before, orbited)).toBeGreaterThan(0.015);
  await capture(testInfo, "sea-lion-orbit", orbited);
  const after = await evidence(scene);
  const point = after.neighbours.find((item) => item.id === "seaLion-0").projected;
  const rect = await canvas.boundingBox();
  await sceneInputFrame(page, view, async () => {
    if (testInfo.project.name === "mobile-390") await page.touchscreen.tap(rect.x + point.x * rect.width, rect.y + point.y * rect.height);
    else await page.mouse.click(rect.x + point.x * rect.width, rect.y + point.y * rect.height);
  });
  await expect(scene).not.toHaveAttribute("data-coastal-neighbour", /.+/);
  expect((await evidence(scene)).currentRoom).toBe("outside");
  await sceneInputFrame(page, view, async () => {
    await canvas.press("n");
    await ui.locator("[data-world-view]").click();
  });
  await expect(scene).toHaveAttribute("data-room", "study");
  expect((await evidence(scene)).inspection).toBeNull();
  expect((await evidence(scene)).currentRecord).toBe(initial.currentRecord);
  await expect(canvas).toHaveAttribute("aria-label", /Sirui’s coastal home/);
  expect(errors).toEqual([]);
});

test("coastal home: modified and composing canvas shortcuts preserve the view", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  const { scene, canvas } = view;
  await settleRoomModels(scene);
  await sceneInputFrame(page, view, () => page.locator("[data-world-view]").click());
  const before = await evidence(scene);
  const delivered = await canvas.evaluate((element) => {
    const samples = [];
    for (const modifier of ["ctrlKey", "metaKey", "altKey", "isComposing"]) {
      for (const key of ["ArrowLeft", "n", "d", "+", "-", "f"]) {
        const event = new KeyboardEvent("keydown", { key, [modifier]: true, bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        samples.push({ modifier, key, prevented: event.defaultPrevented });
      }
    }
    return samples;
  });
  expect(delivered.every((sample) => !sample.prevented)).toBe(true);
  const after = await evidence(scene);
  fs.writeFileSync(testInfo.outputPath("canvas-shortcuts.json"), JSON.stringify({ before, after, delivered, errors }, null, 2));
  expect(after.currentRoom).toBe(before.currentRoom);
  expect(after.inspection).toEqual(before.inspection);
  expect(after.cameraOrbit).toEqual(before.cameraOrbit);
  expect(after.dropped).toEqual(before.dropped);
  await sceneInputFrame(page, view, () => canvas.press("N"));
  await expect.poll(async () => (await evidence(scene)).inspection?.id).toBe("rabbit-0");
  await sceneInputFrame(page, view, () => canvas.press("Enter"));
  expect((await evidence(scene)).inspection).toBe(null);
  expect(errors).toEqual([]);
});

test("coastal home: full screen fills the screen, keeps its controls and returns to the page", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  const { stage, scene, canvas, ui } = view;
  // Software fullscreen paints can outlast the ordinary frame helper's limit.
  // Admit one RAF callback per poll and retain the existing whole-test budget.
  const inputFrame = (input) => sceneInputFrame(page, view, input, { clockStep: 8, frameTimeout: test.info().timeout });
  const viewport = page.viewportSize();
  const enter = ui.locator("[data-world-fullscreen]");
  const exit = page.locator("[data-world-exit]");
  await expect(enter).toBeVisible();
  await expect(exit).toBeHidden();
  // Outside first, so Escape is seen to leave full screen without also returning inside.
  await inputFrame(() => ui.locator("[data-world-view]").click());
  await expect(scene).toHaveAttribute("data-room", "outside");
  const scrollBefore = await page.evaluate(() => scrollY);
  await inputFrame(() => enter.click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  expect(["native", "popover"]).toContain((await evidence(scene)).fullscreen);
  await expect(stage).toHaveAttribute("role", "dialog");
  await expect(canvas).toBeFocused();
  const box = await canvas.boundingBox();
  expect(Math.abs(box.width - viewport.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.height - viewport.height)).toBeLessThanOrEqual(1);
  await expect(exit).toBeVisible();
  await expect(exit).toHaveAccessibleName(/Back to the site/);
  await expect(ui.locator("[data-world-view]")).toBeVisible();
  await expect(enter).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("fullscreen-outside.png") });
  await inputFrame(() => canvas.press("Escape"));
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  expect((await evidence(scene)).fullscreen).toBe(null);
  await expect(scene).toHaveAttribute("data-room", "outside");
  await expect(enter).toBeFocused();
  await expect(stage).not.toHaveAttribute("role", "dialog");
  await expect(stage).toHaveAttribute("aria-label", "Portrait and research artifacts");
  expect(Math.abs((await page.evaluate(() => scrollY)) - scrollBefore)).toBeLessThanOrEqual(1);
  // F on the scene opens it again, and Back to the site closes it.
  await canvas.focus();
  await inputFrame(() => page.keyboard.down("f"));
  await expect(stage).toHaveClass(/is-world-immersive/);
  await page.keyboard.down("f");
  await page.keyboard.up("f");
  await page.clock.runFor(100);
  await expect(stage).toHaveClass(/is-world-immersive/);
  const rooms = ui.locator("[data-world-places]");
  await rooms.locator("summary").click();
  await expect(rooms).toHaveAttribute("open");
  await page.keyboard.down("Escape");
  await expect(rooms).not.toHaveAttribute("open");
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await page.clock.runFor(100);
  await expect(stage).toHaveClass(/is-world-immersive/);
  await inputFrame(() => exit.click());
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  expect(await page.evaluate(() => document.fullscreenElement)).toBe(null);
  // Leaving 3D while full screen also restores the page.
  await inputFrame(() => enter.click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  await scene.evaluate((element) => element.dispatchEvent(new CustomEvent("home-scene-unavailable", { bubbles: true })));
  await expect(stage).toHaveAttribute("data-desk-mode", "2d");
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  expect(await page.evaluate(() => document.documentElement.classList.contains("is-world-immersive"))).toBe(false);
  expect(errors).toEqual([]);
});

async function expectMapBelowPicture(page, places) {
  await expect(places).toHaveAttribute("data-placement", "below");
  await expect
    .poll(() =>
      places.evaluate((node) => {
        const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
        const desk = rect("[data-home-desk-scene]");
        const sheet = node.querySelector("nav").getBoundingClientRect();
        const copy = rect(".home-hero-copy");
        const header = rect("#navbar");
        const bounds = {
          clearance: desk.top - Math.max(0, header.bottom),
          gap: sheet.top - Math.max(desk.bottom, copy.bottom),
          foot: innerHeight - sheet.bottom,
          right: innerWidth - sheet.right,
          left: sheet.left,
        };
        return Object.entries(bounds).filter(([, gap]) => gap < -1);
      })
    )
    .toEqual([]);
  await expect(page.locator(".duh-companion")).toBeHidden();
  await expect(page.locator("#back-to-top")).toBeHidden();
}

async function everyRoomsDestination(page, testInfo, mode) {
  // Keep the full 2K desktop and every destination on software WebGL too. The
  // original 10-minute CI trace completes 22 selections before its total budget
  // expires; this is functional input proof, not a frame-rate measurement.
  // Hosted runners differ by a factor of two or more: the same 26 selections took 6.7 minutes
  // on November 8, and over 20 and then 12.3 minutes on two runners for one commit on
  // November 13, while the other three widths ran that commit faster than before. On December 31
  // the page took 3 minutes and full screen 27, so each has its own test.
  test.setTimeout(mode === "fullscreen" && process.env.VISUAL_SCENE_BACKEND === "llvmpipe" ? 2700000 : 600000);
  if (testInfo.project.name === "desktop-1440") await page.setViewportSize({ width: 2560, height: 1440 });
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const touch = Boolean(testInfo.project.use.isMobile),
    activate = (locator) => (touch ? locator.tap() : locator.click());
  await activate(page.locator('[data-home-desk-mode="3d"]'));
  const scene = page.locator("[data-home-desk-scene]"),
    stage = page.locator("[data-home-artifact-stage]"),
    ui = page.locator("[data-home-world-controls]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  const places = ui.locator("[data-world-places]"),
    summary = places.locator("summary"),
    rows = [];
  const manifest = homeManifest();
  const destinations = new Set(["overview", "outside", "entrance", ...Object.keys(manifest.walk.places), ...manifest.rooms.map((room) => room.id)]);
  if (mode === "fullscreen") {
    // Open the sheet on the page first: full screen has to place it afresh, not where it last stood.
    await activate(summary);
    await expect(places).toHaveAttribute("open", "");
    await summary.press("Escape");
    await activate(ui.locator("[data-world-fullscreen]"));
    await expect(stage).toHaveClass(/is-world-immersive/);
  }
  for (const id of destinations) {
    // The sheet is placed in the same step that opens it, so the hit test below needs no wait. It used to
    // follow a task later, and a busy page drew it where it last stood (off the bottom of a phone's screen).
    await activate(summary);
    if (touch && id === "overview") {
      const gaps = await places.locator(".home-world-map-level").evaluateAll((levels) =>
        levels.slice(1).map((level) => {
          const title = level.querySelector(".home-world-map-level-name");
          return title.getBoundingClientRect().top - level.previousElementSibling.getBoundingClientRect().bottom;
        })
      );
      expect(gaps.length).toBeGreaterThan(0);
      expect(Math.min(...gaps), `${mode}: each floor clears the preceding focus ring`).toBeGreaterThanOrEqual(8);
    }
    const button = places.locator(`[data-world-destination="${id}"]`);
    // The trusted click/tap below already waits for a stable target. Scroll
    // first without a second pair of driver RAF waits per destination, then
    // retain the independent actual hit test before that real input.
    await button.evaluate((element) => element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" }));
    const hit = await button.evaluate((element) => {
      const r = element.getBoundingClientRect(),
        top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {
        id: element.dataset.worldDestination,
        top: top?.outerHTML.slice(0, 200),
        receives: element === top || element.contains(top),
        rect: r.toJSON(),
      };
    });
    expect(hit.receives, `${mode}/${id}: ${hit.top}`).toBe(true);
    await activate(button);
    await expect(places).not.toHaveAttribute("open");
    await expect(scene).toHaveAttribute("data-room", manifest.walk.places[id]?.room || (id === "entrance" ? "outside" : id), {
      timeout: SCENE_READY_TIMEOUT,
    });
    await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: SCENE_READY_TIMEOUT });
    rows.push({ mode, ...hit });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const viewport = page.viewportSize();
  const shortPhone = mode === "embed" && testInfo.project.name === "mobile-390";
  if (shortPhone) await page.setViewportSize({ width: 320, height: 600 });
  await activate(summary);
  if (mode === "embed") await expectMapBelowPicture(page, places);
  else await expect(places).toHaveAttribute("data-placement", "above");
  await capture(testInfo, `rooms-pointer-${mode}`, await page.screenshot());
  await summary.press("Escape");
  await expect(summary).toBeFocused();
  if (shortPhone) await page.setViewportSize(viewport);
  await testInfo.attach("rooms-pointer-hits", { body: JSON.stringify({ rows, errors }, null, 2), contentType: "application/json" });
  if (mode === "fullscreen") {
    await page.locator("[data-world-exit]").click();
    // Native fullscreen can wait behind a complete software-rendered frame on
    // exit too. Keep the normal bounded scene-readiness allowance for that step.
    await expect(stage).not.toHaveClass(/is-world-immersive/, { timeout: SCENE_READY_TIMEOUT });
  }
  expect(errors).toEqual([]);
}

test("coastal home: every Rooms destination receives pointer input above following content", async ({ page }, testInfo) => {
  await everyRoomsDestination(page, testInfo, "embed");
});

test("coastal home: every Rooms destination receives pointer input in full screen", async ({ page }, testInfo) => {
  await everyRoomsDestination(page, testInfo, "fullscreen");
});

async function selectClockedRoom(page, view, room) {
  const destination = view.ui.locator(`[data-world-destination="${room}"]`);
  await sceneInputFrame(page, view, () => destination.click(), { clockStep: 32 });
  await expect
    .poll(
      async () => {
        await page.clock.runFor(32);
        const { currentRoom, walk } = await evidence(view.scene);
        return { currentRoom, destination: walk.destination };
      },
      { timeout: SCENE_READY_TIMEOUT }
    )
    .toEqual({ currentRoom: room, destination: room });
}

async function enterClockedRoomWalk(page, view, destination, { waitForEyeMeter = false } = {}) {
  await sceneInputFrame(page, view, () => page.locator("[data-world-walk]").click(), { clockStep: 32 });
  // Collision placement can finish before the frame that updates the eye meter.
  let state;
  await expect
    .poll(
      async () => {
        await page.clock.runFor(32);
        state = await evidence(view.scene);
        return { walk: state.walk, meter: state.simulation.interiorExposure.meter };
      },
      { timeout: SCENE_READY_TIMEOUT }
    )
    .toMatchObject({
      walk: { active: true, ready: true, placed: true, provisional: false, destination },
      ...(waitForEyeMeter ? { meter: { mode: "eye" } } : {}),
    });
  return state;
}

test("coastal home: public room navigation works in the embed and starts a safe walk from the chosen room", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { lab: false, time: "2026-10-23T14:45:00-07:00" });
  const { stage, scene, canvas, ui } = view;
  const places = ui.locator("[data-world-places]"),
    summary = places.locator("summary");
  await expect(ui.locator("[data-world-lab]")).toBeHidden();
  await expect(places).not.toHaveAttribute("inert");
  await summary.click();
  // The map (bin/build_home_map.mjs) carries one cell for every room, place and view of the manifest.
  const manifest = homeManifest();
  const destinations = [...manifest.rooms.map((room) => room.id), ...Object.keys(manifest.walk.places), ...Object.keys(manifest.views)];
  expect(
    new Set(
      await places.locator("[data-world-map] [data-world-destination]").evaluateAll((cells) => cells.map((cell) => cell.dataset.worldDestination))
    )
  ).toEqual(new Set(destinations));
  await expect(places.locator("[data-world-unmapped]")).toHaveCount(0);
  await expectMapBelowPicture(page, places);
  const locator = places.locator("[data-world-locations]");
  const study = places.locator('[data-world-destination="study"]');
  await expect(study).toHaveAccessibleName("Cave study, Sirui is here");
  if (testInfo.project.name === "mobile-390") {
    await expect(locator.locator("[data-map-view-label]")).toHaveText("With Sirui");
    await expect(locator.locator("[data-map-view]")).toBeInViewport();
    await expect(locator.locator("[data-map-occupied]")).toBeHidden();
    await study.focus();
    await study.press("ArrowUp");
    // The last two rows of the phone map are bath / tea garden and library / study.
    const garden = places.locator('[data-world-destination="tea-garden"]');
    const bath = places.locator('[data-world-destination="bath-living"]');
    const library = places.locator('[data-world-destination="library"]');
    await expect(garden).toBeFocused();
    await expect(garden).toBeInViewport({ ratio: 0.99 });
    const header = await locator.boundingBox();
    expect((await garden.boundingBox()).y).toBeGreaterThanOrEqual(header.y + header.height);
    await garden.press("ArrowLeft");
    await expect(bath).toBeFocused();
    await expect(bath).toBeInViewport({ ratio: 0.99 });
    expect((await bath.boundingBox()).y).toBeGreaterThanOrEqual(header.y + header.height);
    await bath.press("ArrowDown");
    await expect(library).toBeFocused();
    await library.press("ArrowRight");
    await expect(study).toBeFocused();
    await study.press("ArrowUp");
    await expect(garden).toBeFocused();
    await garden.press("ArrowDown");
    await expect(study).toBeFocused();
  }
  // 44 px targets on touch; a mouse gets 36 px map cells, never under 24 px.
  const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  for (const button of await places.locator("button:visible").all()) {
    const box = await button.boundingBox();
    const cell = await button.evaluate((element) => element.matches("[data-world-map] [data-world-destination]"));
    expect(box.height).toBeGreaterThanOrEqual(coarse || !cell ? 44 : 24);
    expect(box.width).toBeGreaterThanOrEqual(24);
  }
  await capture(testInfo, "public-embed-rooms", await page.screenshot());
  await selectClockedRoom(page, view, "study");
  await expect(places).not.toHaveAttribute("open");
  await expect(canvas).toBeFocused();
  await expect(scene).toHaveAttribute("data-room", "study", { timeout: SCENE_READY_TIMEOUT });
  // The selected room can change after the preceding animation callback has begun.
  // Check the meter from the rendered room while servicing the frozen clock.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(32);
        return (await evidence(scene)).simulation.interiorExposure.meter;
      },
      { timeout: SCENE_READY_TIMEOUT }
    )
    .toEqual({ mode: "room-subject", point: homeManifest().rooms.find((room) => room.id === "study").target });
  await summary.click();
  await summary.press("Escape");
  await expect(places).not.toHaveAttribute("open");
  await expect(summary).toBeFocused();
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  const rows = [];
  for (const room of ["study", "onsen"]) {
    await summary.click();
    await selectClockedRoom(page, view, room);
    const state = await enterClockedRoomWalk(page, view, room, { waitForEyeMeter: true });
    rows.push(state.walk);
    for (const axis of [0, 1, 2]) expect(state.simulation.interiorExposure.meter.point[axis]).toBeCloseTo(state.camera[axis], 6);
    expect(state.walk.position[1]).toBeCloseTo(homeManifest().rooms.find((r) => r.id === room).floor, 1);
    expect(state.walk.position[1]).toBeLessThan(3, "an interior destination does not restart on the clifftop");
    await expect(canvas).toBeFocused();
  }
  await summary.click();
  if (testInfo.project.name === "mobile-390") {
    await expect(locator.locator("[data-map-view]")).toHaveText("Onsen");
    await expect(locator.locator("[data-map-occupied]")).toHaveText("Cave study");
    await study.evaluate((node) => node.scrollIntoView({ block: "nearest", behavior: "instant" }));
    await expect(locator.locator("[data-map-occupied]")).toBeInViewport({ ratio: 0.99 });
    await expect(places.locator('[data-world-destination="onsen"]')).toHaveAttribute("aria-pressed", "true");
  }
  await summary.press("Escape");
  await expect(stage).toHaveClass(/is-world-immersive/);
  await expect(places).not.toHaveAttribute("open");
  await summary.click();
  const lawn = places.locator('[data-world-destination="garden"]');
  await sceneInputFrame(page, view, () => lawn.click());
  const gardenWalk = await enterClockedRoomWalk(page, view, "garden");
  expect(gardenWalk.walk.room).toBe("outside");
  await expect(ui.locator("[data-world-status]")).toHaveText("Walking · Workout garden");
  await expect(lawn).toHaveAttribute("aria-pressed", "true");
  if (homeManifest().entrance?.straightDescent === true) {
    await summary.click();
    await sceneInputFrame(page, view, () => places.locator('[data-world-destination="entrance"]').click());
    const entry = await evidence(scene);
    const start = homeManifest().walk.places.entrance;
    expect(entry.walk.active).toBe(false);
    expect(entry.freeLook.position[0]).toBeCloseTo(start.position[0], 5);
    expect(entry.freeLook.position[1]).toBeCloseTo(start.position[1] + 1.6, 5);
    expect(entry.freeLook.position[2]).toBeCloseTo(start.position[2], 5);
    await summary.click();
    await expect(places.locator('[data-world-destination="entrance"]')).toHaveAttribute("aria-pressed", "true");
    await expect(places.locator('[data-world-destination="outside"]')).toHaveAttribute("aria-pressed", "false");
    const coast = places.locator("[data-world-look]");
    await expect(coast).toBeEnabled();
    await expect(coast).toHaveText("Coast view");
    await sceneInputFrame(page, view, () => coast.click());
    expect((await evidence(scene)).freeLook).toBeNull();
  }
  await summary.click();
  await sceneInputFrame(page, view, () => places.locator('[data-world-destination="outside"]').click());
  expect((await evidence(scene)).walk.active).toBe(false);
  await capture(testInfo, "public-fullscreen-rooms", await stage.screenshot());
  // Leaving fullscreen restores the page, where this embed can be offscreen and correctly idle.
  // Assert that transition itself; a hidden scene does not owe a new WebGL frame.
  await page.locator("[data-world-exit]").click();
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  expect((await evidence(scene)).fullscreen).toBeNull();
  fs.writeFileSync(testInfo.outputPath("public-room-starts.json"), JSON.stringify(rows, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: sleeping privacy drapes retain a usable room view and gather after waking", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { lab: false, time: "2026-10-23T10:00:00-07:00" });
  const { stage, scene, canvas, ui } = view;
  const places = ui.locator("[data-world-places]");
  const visit = async () => {
    await places.locator("summary").click();
    await selectClockedRoom(page, view, "sleep");
  };
  await visit();
  const asleep = await evidence(scene);
  expect(asleep.activity).toBe("sleep");
  expect(asleep.simulation.bedroomCurtains.target).toBe(0);
  expect(asleep.currentRoom).toBe("sleep");
  expect(asleep.camera[2]).toBeGreaterThan(3.9);
  await capture(testInfo, "sleep-privacy-embed", await canvas.screenshot());
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  const fullscreen = await evidence(scene);
  expect(fullscreen.simulation.bedroomCurtains.target).toBe(0);
  // A visit frames the bed. Only Walk should use the standing spot
  // beside the curtains, which looks straight into the closed fabric.
  expect(fullscreen.freeLook).toBeNull();
  expect(fullscreen.cameraCollision.cameraFlags & 5).toBe(0);
  expect(fullscreen.camera[2]).toBeGreaterThan(3.9);
  await capture(testInfo, "sleep-privacy-fullscreen", await canvas.screenshot());
  await enterClockedRoomWalk(page, view, "sleep");
  expect((await evidence(scene)).walk).toMatchObject({ active: true, placed: true, destination: "sleep" });
  await page.locator("[data-world-exit]").click();
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  // The ordinary site clock control changes the imagined routine too. No
  // authoring-only activity selector or visibility replacement is used.
  const theme = page.locator("[data-theme-toggle]:visible").first();
  await theme.click();
  await page.locator('[data-theme-mode-option="noon"]:visible').first().click();
  await theme.click();
  await visit();
  const awake = await evidence(scene);
  expect(awake.activity).not.toBe("sleep");
  expect(awake.simulation.bedroomCurtains.target).toBe(1);
  expect(awake.camera[2]).toBeGreaterThan(3.9);
  await capture(testInfo, "sleep-privacy-awake", await canvas.screenshot());
  fs.writeFileSync(testInfo.outputPath("bedroom-privacy.json"), JSON.stringify({ asleep, fullscreen, awake }, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: full screen opens on the hour's shot of Sirui, and keeps a view the visitor chose", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one width proves who frames full screen; both shapes are unit-tested");
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  // A Friday afternoon: he is at the desk. Reduced motion, so the way there is a cut.
  const view = await openClockedHome(page, { lab: false, time: "2026-10-23T14:45:00-07:00" });
  const { stage, scene, ui } = view;
  const status = ui.locator("[data-world-status]");
  const shown = async () => {
    await page.clock.runFor(100);
    return (await evidence(scene)).hourShot.shown;
  };
  expect((await evidence(scene)).following).toBe(true);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click(), { clockStep: 100 });
  await expect(stage).toHaveClass(/is-world-immersive/);
  await expect.poll(shown, { timeout: sceneWait(60000) }).toBe("work");
  const desk = await evidence(scene);
  expect(desk.hourShot).toMatchObject({ transition: "cut", shape: "wide", state: "settled" });
  expect(desk.currentRoom).toBe("study");
  await expect(status).toHaveText("At the desk");
  await capture(testInfo, "hour-shot-desk", await stage.screenshot());
  const thermal = await sceneInputFrame(page, view, () => page.evaluate(() => window.siteArt.set("thermal", false)), {
    acceptFrame: (state) => state.hourShot.look === "thermal",
  });
  expect(thermal.hourShot).toMatchObject({ shown: "work", state: "settled", moving: false });
  expect(thermal.camera).not.toEqual(desk.camera);
  expect(thermal.cameraFov).toBeGreaterThan(desk.cameraFov);
  await sceneInputFrame(page, view, () => page.evaluate((look) => window.siteArt.set(look, false), desk.hourShot.look), {
    acceptFrame: (state) => state.hourShot.look === desk.hourShot.look,
  });
  // Return with motion on. This leg follows the card's orbit and has no named shot.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("[data-world-pause]")).toBeEnabled();
  await page.clock.runFor(100);
  await page.locator("[data-world-exit]").click();
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  await page.clock.runFor(100);
  expect((await evidence(scene)).hourShot.moving).toBe(true);
  await page.clock.runFor(2000);
  const card = await evidence(scene);
  expect(card.hourShot.moving).toBe(false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("[data-world-pause]")).toBeDisabled();
  expect(card.freeLook).toBeNull();
  expect(card.currentRoom).toBe("study");
  // A room of the visitor's choosing is kept in full screen; Back to Sirui then brings the shot.
  await ui.locator("[data-world-places] summary").click();
  await selectClockedRoom(page, view, "kitchen");
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click(), { clockStep: 100 });
  await expect(stage).toHaveClass(/is-world-immersive/);
  await page.clock.runFor(600);
  const kept = await evidence(scene);
  expect(kept.hourShot.shown).toBeNull();
  expect(kept.currentRoom).toBe("kitchen");
  await ui.locator("[data-world-places] summary").click();
  await sceneInputFrame(page, view, () => ui.locator("[data-world-follow]").click(), { clockStep: 100 });
  await expect.poll(shown, { timeout: sceneWait(60000) }).toBe("work");
  expect((await evidence(scene)).currentRoom).toBe("study");
  expect(errors).toEqual([]);
});

test("coastal home: a fresh load under a stored preview hour opens on Sirui at that minute", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the opening's framing is the same decision at every width");
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  // December 8: the hour picked on the page panel is stored for the session; on a later load the
  // card opened on a raw default pose captioned "Cave study". It opens as if that minute were now.
  // At 10:10 on this Friday he is asleep upstairs; at the stored 8:15 pm he is in the onsen.
  await page.addInitScript(() => window.sessionStorage.setItem("site-time", "1215"));
  const view = await openClockedHome(page, { lab: false, theme: "dark", time: "2026-10-23T10:10:00-07:00" });
  const { scene, canvas, ui } = view;
  const info = await evidence(scene);
  expect(info.clockMode).toBe("preview");
  expect(info.activity).toBe("soak");
  expect(info.following).toBe(true);
  const activity = homeManifest().activities[info.activity];
  const room = homeManifest().rooms.find((entry) => entry.id === activity.room);
  expect(info.currentRoom).toBe(room.id);
  await expect(scene).toHaveAttribute("data-room", room.id);
  // The room's own framing of him, not the scene's unframed start.
  expect(Math.hypot(...info.camera.map((v, i) => v - room.target[i]))).toBeLessThan((room.camera?.radius ?? 4.4) + 1.5);
  await expect(ui.locator("[data-world-status]")).toHaveText(activity.label);
  await expect(ui.locator("[data-world-now]")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".home-world-clock")).toHaveText("Preview · 8:15 pm · La Jolla");
  const frame = await canvas.screenshot();
  expect(screenshotMetrics(frame).luminanceVariance).toBeGreaterThan(80);
  await capture(testInfo, "preview-opening", frame);
  expect(errors).toEqual([]);
});

test("coastal home: a public desktop turn continues looking safely after either orbit axis reaches furniture", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "real mouse continuation complements the four-width public navigation case");
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { lab: false, time: "2026-10-23T14:45:00-07:00" });
  const { stage, scene, canvas, ui } = view;
  await ui.locator("[data-world-places] summary").click();
  await sceneInputFrame(page, view, () => ui.locator('[data-world-destination="study"]').click());
  await expect(scene).toHaveAttribute("data-room", "study", { timeout: SCENE_READY_TIMEOUT });
  expect((await evidence(scene)).freeLook).toBeNull();
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click(), { clockStep: 100 });
  const bounds = await canvas.boundingBox(),
    rows = [];
  // Preserve every real mouse sample while composing once per completed drag.
  // Native high-resolution evidence separately measures the unclocked gesture;
  // this functional software case must not render168 redundant full-screen
  // intermediate frames before reaching its yaw/pitch and clearance assertions.
  const drag = (x0, y0, x1, y1, steps) =>
    sceneInputFrame(page, view, async () => {
      await page.mouse.move(x0, y0);
      await page.mouse.down();
      await page.mouse.move(x1, y1, { steps });
      await page.mouse.up();
    });
  for (let i = 0; i < 6; i++) {
    await drag(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.45, bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.45, 12);
    rows.push(await evidence(scene));
  }
  await expect.poll(async () => (await evidence(scene)).freeLook).not.toBeNull();
  const start = (await evidence(scene)).freeLook;
  for (let i = 0; i < 4; i++) {
    await drag(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.45, bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.45, 12);
  }
  const turn = (await evidence(scene)).freeLook;
  expect(Math.abs(turn.yaw - start.yaw)).toBeGreaterThan(Math.PI * 2);
  expect(turn.position).toEqual(start.position);
  for (const [from, to] of [
    [0.25, 0.85],
    [0.85, 0.15],
    [0.85, 0.15],
  ]) {
    await drag(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * from, bounds.x + bounds.width * 0.5, bounds.y + bounds.height * to, 16);
    rows.push(await evidence(scene));
  }
  expect(rows.at(-3).freeLook.pitch).toBeLessThan(-1.2);
  expect(rows.at(-1).freeLook.pitch).toBeGreaterThan(1.2);
  expect((await evidence(scene)).freeLook.position).toEqual(start.position);
  expect((await evidence(scene)).cameraCollision.cameraFlags & 5).toBe(0);
  await capture(testInfo, "public-free-look", await stage.screenshot());
  await canvas.press("Home");
  expect((await evidence(scene)).freeLook).toBeNull();
  expect((await evidence(scene)).currentRoom).toBe("study");
  fs.writeFileSync(testInfo.outputPath("public-free-look.json"), JSON.stringify(rows, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: one Walk press during a room opening starts from that room", async ({ page, hasTouch }, testInfo) => {
  test.setTimeout(SOFTWARE ? 600000 : 240000);
  const errors = collectRuntimeErrors(page);
  const { stage, scene, canvas, ui } = await openHome(page, { nativeStartup: true, lab: false, time: "2026-10-23T13:00:00-07:00" });
  const walk = stage.locator("[data-world-walk]");
  const places = ui.locator("[data-world-places]");
  const hint = ui.locator(".home-world-loading-label");
  const clock = ui.locator("[data-world-clock]");
  let release,
    held = false;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(/\/detail-entry-art\.glb(?:\?|$)/, async (route) => {
    held = true;
    await gate;
    await route.continue();
  });
  try {
    await ui.locator("[data-world-fullscreen]").click();
    await places.locator("summary").click();
    await places.locator('[data-world-destination="entrance"]').click();
    await expect.poll(() => held, { timeout: SCENE_READY_TIMEOUT }).toBe(true);
    await expect(canvas).toBeFocused();
    const start = () => (hasTouch ? walk.tap() : canvas.press("v"));
    // The home's clock rewrites this line every thirty seconds, and again when the tab comes back.
    // A slow place outlasts that, so neither may take its notice away.
    const clockTicks = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const dropped = (await evidence(scene)).dropped;
    await start();
    await canvas.press("w");
    await canvas.press("d");
    expect((await evidence(scene)).dropped).toEqual(dropped);
    await expect(walk).toHaveAttribute("aria-busy", "true");
    await expect(walk).toHaveAttribute("aria-pressed", "false");
    await expect(ui.locator("[data-world-status]")).toHaveText("Preparing to walk…");
    await clockTicks();
    await expect(ui.locator("[data-world-status]")).toHaveText("Preparing to walk…");
    await expect(hint).toBeVisible();
    await expect(clock).toBeHidden();
    expect(
      await hint.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const track = el.nextElementSibling.getBoundingClientRect();
        const bar = el.closest("[data-home-world-controls]").getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && r.top >= bar.top && r.bottom <= track.top && track.height >= 2 && track.bottom <= bar.bottom;
      })
    ).toBe(true);
    expect((await evidence(scene)).walk).toMatchObject({ active: false, pendingEntry: true });
    await testInfo.attach("waiting-for-entrance", { body: await page.screenshot(), contentType: "image/png" });
    await start();
    await expect(walk).not.toHaveAttribute("aria-busy", "true");
    await expect(clock).toBeVisible();
    await expect(hint).toBeHidden();
    await expect(ui.locator("[data-world-status]")).toContainText("Opening");
    await clockTicks();
    await expect(ui.locator("[data-world-status]")).toContainText("Opening");
    await start();
    await expect(walk).toHaveAttribute("aria-busy", "true");
  } finally {
    release();
  }
  await expect(stage).toHaveClass(/is-world-walking/, { timeout: SCENE_READY_TIMEOUT });
  await expect
    .poll(async () => (await evidence(scene)).walk, { timeout: SCENE_READY_TIMEOUT })
    .toMatchObject({
      active: true,
      placed: true,
      ready: true,
      provisional: false,
      destination: "entrance",
    });
  await expect(hint).toBeHidden();
  await expect(clock).toBeVisible();
  await expect(walk).not.toHaveAttribute("aria-busy", "true");
  await expect(canvas).toBeFocused();
  expect(errors).toEqual([]);
});

test("coastal home: a room shortcut supersedes a Walk still loading", async ({ page, hasTouch }, testInfo) => {
  test.setTimeout(SOFTWARE ? 600000 : 240000);
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, ui } = await openHome(page, { nativeStartup: true, lab: false, time: "2026-10-23T14:45:00-07:00" });
  let release,
    held = false;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(/\/walk-controls\.mjs(?:\?|$)/, async (route) => {
    held = true;
    await gate;
    await route.continue();
  });
  const places = ui.locator("[data-world-places]"),
    walk = page.locator("[data-world-walk]");
  const overview = async () => {
    if (!(await places.evaluate((el) => el.open))) await places.locator("summary").click();
    await places.locator('[data-world-destination="overview"]').click();
    await expect(scene).toHaveAttribute("data-room", "overview", { timeout: sceneWait(60000) });
    await expect(ui.locator("[data-world-status]")).not.toHaveText(/Opening Whole home|Loading details/);
    if (await places.evaluate((el) => el.open)) await places.locator("summary").click();
    await canvas.focus();
  };
  const first = homeManifest().rooms[0].id;
  try {
    await overview();
    await ui.locator("[data-world-fullscreen]").click();
    await expect(canvas).toBeFocused();
    await canvas.press("v");
    await expect.poll(() => held).toBe(true);
    await expect(walk).toHaveAttribute("aria-busy", "true");
    const coast = ui.locator("[data-world-view]");
    await coast.click();
    await expect(scene).toHaveAttribute("data-room", "outside");
    await expect(walk).not.toHaveAttribute("aria-busy", "true");
    expect((await evidence(scene)).walk.destination).toBe("outside");
    await coast.click();
    await expect(scene).not.toHaveAttribute("data-room", "outside");
    expect((await evidence(scene)).walk.destination).toBeNull();
    // Find a real room under the pointer, since each aspect frames a different slice of the house.
    await overview();
    if (hasTouch) await walk.tap();
    else await walk.click();
    await expect(walk).toHaveAttribute("aria-busy", "true");
    const box = await canvas.boundingBox();
    const hint = scene.locator('.home-world-hint[data-visible="true"]');
    let selected;
    for (const [u, v] of [
      [0.5, 0.5],
      [0.4, 0.45],
      [0.6, 0.55],
      [0.5, 0.6],
      [0.5, 0.4],
    ]) {
      const x = box.x + box.width * u,
        y = box.y + box.height * v;
      await page.mouse.move(x, y);
      const text = (await hint.allTextContents())[0];
      selected = homeManifest().rooms.find((room) => text === room.label + " · click to visit");
      if (!selected) continue;
      // Turning back over the same room is still an orbit. It must leave
      // both the view and the visitor's pending Walk choice alone.
      if (hasTouch) {
        const session = await page.context().newCDPSession(page);
        try {
          for (const [type, dx] of [
            ["touchStart", 0],
            ["touchMove", 32],
            ["touchMove", 0],
            ["touchEnd", 0],
          ]) {
            await session.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ id: 1, x: x + dx, y }] });
          }
        } finally {
          await session.detach();
        }
      } else {
        await page.mouse.down();
        await page.mouse.move(x + 32, y);
        await page.mouse.move(x, y);
        await page.mouse.up();
      }
      await expect(walk).toHaveAttribute("aria-busy", "true");
      await expect(scene).toHaveAttribute("data-room", "overview");
      if (hasTouch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      break;
    }
    expect(selected).toBeTruthy();
    await expect(scene).toHaveAttribute("data-room", selected.id);
    await expect(walk).not.toHaveAttribute("aria-busy", "true");
    expect((await evidence(scene)).walk.destination).toBe(selected.id);
    await overview();
    await canvas.press("v");
    await expect(walk).toHaveAttribute("aria-busy", "true");
    await canvas.press("1");
    await expect(scene).toHaveAttribute("data-room", first);
    await capture(testInfo, "room-before-walk-arrives", await page.screenshot());
    await expect(walk).not.toHaveAttribute("aria-busy", "true");
    expect((await evidence(scene)).walk).toMatchObject({ destination: first, pendingEntry: false, active: false });
  } finally {
    release();
  }
  // Wait for the real controller rather than sampling the placeholder twice.
  await expect.poll(async () => (await evidence(scene)).walk.position, { timeout: sceneWait(30000) }).toBeTruthy();
  await expect(canvas).toBeFocused();
  await expect(scene).toHaveAttribute("data-room", first);
  expect((await evidence(scene)).walk).toMatchObject({ destination: first, pendingEntry: false, active: false });
  await expect(walk).toContainText("Walk here");
  await canvas.press("v");
  await expect(walk).toHaveAttribute("aria-pressed", "true", { timeout: sceneWait(90000) });
  await expect
    .poll(async () => (await evidence(scene)).walk, { timeout: sceneWait(90000) })
    .toMatchObject({
      room: first,
      ready: true,
      placed: true,
      provisional: false,
      active: true,
    });
  await capture(testInfo, "fresh-walk-in-selected-room", await page.screenshot());
  expect(errors).toEqual([]);
});

test("coastal home: a failed reef download recovers on the same swim", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the module cache belongs to the document");
  test.setTimeout(SOFTWARE ? 600000 : 240000);
  const errors = collectRuntimeErrors(page);
  const requests = [];
  const view = await openClockedHome(page, {
    time: "2026-08-19T13:00:00-07:00",
    beforeOpen: () =>
      page.route(/\/pacific-underwater\.mjs(?:\?|$)/, async (route) => {
        requests.push(route.request().url());
        if (requests.length > 1) return route.continue();
        // A rejected module stays in the browser's module map. Fail during
        // evaluation so that unexpected network and console errors still fail.
        await route.fulfill({ contentType: "text/javascript", body: 'throw new Error("Interrupted reef download")' });
      }),
  });
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  const { scene, canvas, ui } = view;
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await sceneInputFrame(page, view, () => canvas.press("v"));
  await expect.poll(async () => (await evidence(scene)).walk?.ready, { timeout: sceneWait(90000) }).toBe(true);
  expect(requests).toHaveLength(0);
  expect(await scene.evaluate((el) => el.setLabWalk({ position: [-6, null, -22], yaw: Math.PI, pitch: -1.4 }))).toBe(true);
  await page.clock.runFor(600);
  await page.keyboard.down("w");
  const dive = page.locator("[data-world-dive]");
  for (let i = 0; i < 12 && !(await dive.isVisible()); i++) await page.clock.runFor(500);
  await page.keyboard.up("w");
  await expect(dive).toBeVisible();
  await expect.poll(() => requests.length).toBe(1);
  await canvas.press("c");
  await page.clock.runFor(2600);
  await expect
    .poll(
      async () => {
        await page.clock.runFor(600);
        return (await evidence(scene)).underwater;
      },
      { timeout: sceneWait(30000) }
    )
    .toMatchObject({ submerged: true, draws: 6, leopard: true });
  expect(requests).toHaveLength(2);
  expect(requests[1]).not.toBe(requests[0]);
  expect(errors).toEqual([]);
});

test("coastal home: Walk mode walks on the keyboard, stops against the house and returns to orbiting", async ({ page }, testInfo) => {
  if (SOFTWARE) test.setTimeout(1200000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  const { stage, scene, canvas, ui } = view;
  const walkSwitch = page.locator("[data-world-walk]");
  await expect(walkSwitch).toBeHidden();
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  await expect(walkSwitch).toBeVisible();
  await expect(walkSwitch).toHaveAttribute("aria-pressed", "false");
  await expect(walkSwitch).toHaveAccessibleName(/Walk/);
  await expect(canvas).toBeFocused();
  // First Walk arrives at the authored public entrance; the collision field is the loaded house.
  await sceneInputFrame(page, view, () => canvas.press("v"));
  await expect(walkSwitch).toHaveAttribute("aria-pressed", "true");
  await expect(stage).toHaveClass(/is-world-walking/);
  await expect.poll(async () => (await evidence(scene)).walk?.ready, { timeout: sceneWait(90000) }).toBe(true);
  await page.clock.runFor(300);
  let state = await evidence(scene);
  expect(state.walk).toMatchObject({ active: true, placed: true });
  expect(state.walk.field.meshes).toBeGreaterThan(20);
  const manifest = homeManifest(),
    entry = manifest.walk.places.entrance.position;
  expect(state.walk.room).toBe("outside");
  expect(Math.hypot(...state.walk.position.map((value, axis) => value - entry[axis]))).toBeLessThan(0.15);
  expect(state.camera[1] - state.walk.position[1]).toBeCloseTo(1.6, 1);
  expect(state.currentRoom).toBe(state.walk.room);
  // The orbit's field covers the interior, while native route tests cover clifftop headroom.
  const solidAt = (point) => scene.evaluate((element, p) => (element.labScene.collisionGrid()?.flagAt(...p) ?? 0) & 1, point);
  await capture(testInfo, "walk-start", await page.screenshot());
  // Exercise an interior wall independently of the much longer public entrance journey below.
  const nav = manifest.navigation;
  expect(
    await scene.evaluate((element, pose) => element.setLabWalk(pose), {
      position: [nav.stairX, nav.stairs.at(-1)[1], nav.upperAisleZ],
      yaw: Math.PI / 2,
      pitch: 0,
    })
  ).toBe(true);
  await page.clock.runFor(300);
  state = await evidence(scene);
  expect(await solidAt(state.camera)).toBe(0);
  // Holding W walks.
  const start = state.walk.position;
  await page.keyboard.down("KeyW");
  await page.clock.runFor(900);
  await page.keyboard.up("KeyW");
  await page.clock.runFor(200);
  state = await evidence(scene);
  expect(Math.hypot(state.camera[0] - start[0], state.camera[2] - start[2])).toBeGreaterThan(0.25);
  // Keep facing the closed end of the gallery. The old room-relative turn could aim through an open
  // facade door, where continued movement was correct and did not demonstrate wall blocking.
  await page.keyboard.down("KeyW");
  await page.clock.runFor(4500);
  const pressed = (await evidence(scene)).walk;
  await page.clock.runFor(1000);
  await page.keyboard.up("KeyW");
  await page.clock.runFor(200);
  state = await evidence(scene);
  fs.writeFileSync(testInfo.outputPath("walk-evidence.json"), JSON.stringify({ start, pressed, walk: state.walk, camera: state.camera }, null, 2));
  expect(state.walk.blockedFrames).toBeGreaterThan(0);
  // Held against the house for another second, the walker may slide along a wall it meets at an
  // angle, or give way to Sirui walking past (a moving obstacle whose place depends on how fast the
  // models loaded), but the house takes most of the step: free walking covers 2 m in that second.
  const heldDrift = Math.hypot(state.walk.position[0] - pressed.position[0], state.walk.position[2] - pressed.position[2]);
  expect(heldDrift, `drift while held against the house: ${heldDrift.toFixed(3)} m`).toBeLessThan(0.5);
  expect(await solidAt(state.camera)).toBe(0);
  await capture(testInfo, "walk-stopped", await page.screenshot());
  // V returns to orbiting the room the walker stood in.
  const stoodIn = state.walk.room;
  await sceneInputFrame(page, view, () => canvas.press("v"));
  state = await evidence(scene);
  expect(state.walk.active).toBe(false);
  expect(state.currentRoom).toBe(stoodIn);
  await expect(walkSwitch).toHaveAttribute("aria-pressed", "false");
  await expect(stage).not.toHaveClass(/is-world-walking/);
  // The switch walks again, and Escape leaves full screen and the walk together.
  await sceneInputFrame(page, view, () => walkSwitch.click());
  await expect(walkSwitch).toHaveAttribute("aria-pressed", "true");
  await expect(canvas).toBeFocused();
  if (testInfo.project.name === "desktop-1440") {
    // A controller connected to a still Walk wakes it once. Holding it at rest
    // should leave the GPU idle, and the next press must still jump.
    expect(await scene.evaluate((el, position) => el.setLabWalk({ position, yaw: Math.PI, pitch: 0 }), entry)).toBe(true);
    await page.clock.runFor(500);
    await page.evaluate(() => {
      const pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: [{ pressed: false }] };
      Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });
      window.dispatchEvent(new Event("gamepadconnected"));
    });
    const padA = (pressed) => page.evaluate((down) => (navigator.getGamepads()[0].buttons[0].pressed = down), pressed);
    await page.clock.runFor(500);
    const { walk: dry, frames: settledFrames } = await evidence(scene);
    expect(dry.gamepads).toBe(1);
    expect(dry.grounded).toBe(true);
    await page.clock.runFor(500);
    expect((await evidence(scene)).frames).toBe(settledFrames);
    await padA(true);
    await page.clock.runFor(300);
    const jumping = (await evidence(scene)).walk;
    expect(jumping.jumps).toBe(dry.jumps + 1);
    expect(jumping.swim).toBeNull();
    await padA(false);
    await page.clock.runFor(1000);
    // Start on the actual bed in the shallows and lower the eye with C.
    // Orbit may interrupt either half of the trip through the wave.
    expect(await scene.evaluate((el) => el.setLabWalk({ position: [-6, null, -22], yaw: Math.PI, pitch: -1.4 }))).toBe(true);
    await page.clock.runFor(600);
    const dive = page.locator("[data-world-dive]");
    await page.keyboard.down("w");
    for (let i = 0; i < 12 && !(await dive.isVisible()); i++) await page.clock.runFor(500);
    await page.keyboard.up("w");
    await page.clock.runFor(400);
    await expect(dive).toBeVisible();
    await expect(scene.locator(".home-world-hint")).toHaveText("Press A on the controller to dive");
    await capture(testInfo, "walk-controller-hint", await page.screenshot());
    await canvas.press("c");
    await canvas.press("Equal");
    await page.clock.runFor(2600);
    const below = (await evidence(scene)).walk;
    await expect(dive).toHaveAttribute("aria-description", "Look down and swim forward to go deeper");
    expect(below.swim.mode).toBe("dive");
    expect(below.fov).toBeLessThan(state.walk.fov);
    await page.keyboard.down("w");
    await page.clock.runFor(1100);
    const swimming = await evidence(scene);
    const kicking = swimming.walk;
    expect(swimming.walkPresence.stroke.effort).toBeGreaterThan(0);
    expect(kicking.velocity[1]).toBeLessThan(-0.15);
    expect(kicking.position[2]).toBeGreaterThan(below.position[2] - 0.35);
    await canvas.press("v");
    await page.keyboard.up("w");
    await page.clock.runFor(400);
    expect((await evidence(scene)).walk.active).toBe(false);
    await canvas.press("v");
    await page.clock.runFor(1200);
    const resumed = await evidence(scene);
    expect(resumed.walk.swim).toEqual(kicking.swim);
    expect(resumed.walk.fov).toEqual(kicking.fov);
    expect(resumed.walk.position[2]).toBeCloseTo(kicking.position[2], 5);
    expect(resumed.underwater.submerged).toBe(true);
    expect(resumed.walkPresence.stroke.effort).toBe(0);
    await expect(dive).toContainText("Surface");
    await capture(testInfo, "walk-resumed-dive", await page.screenshot());
    await canvas.press("c");
    await canvas.press("v");
    await page.clock.runFor(400);
    await canvas.press("v");
    await expect(dive).toBeDisabled();
    expect((await evidence(scene)).walk.swim.mode).toBe("surface");
    await page.clock.runFor(2800);
    const returned = await evidence(scene);
    expect(returned.walk.swim).toBeNull();
    await expect(dive).not.toHaveAttribute("aria-description", /.+/);
    expect(returned.underwater.submerged).toBe(false);
    expect(returned.walkPresence.stroke).toBeNull();
    await expect(dive).toBeEnabled();
    // One press per crossing. Holding A below water or through the ascent cannot reverse it.
    await padA(true);
    await page.clock.runFor(2200);
    const submerged = await evidence(scene);
    const help = scene.locator(".home-world-hint");
    await expect(help).toHaveAttribute("data-visible", "true");
    await expect(help).toHaveText("Look down and swim forward to go deeper · Press A to rise");
    await capture(testInfo, "walk-controller-dive", await page.screenshot());
    expect(submerged.walk.swim?.mode).toBe("dive");
    expect(submerged.underwater.submerged).toBe(true);
    await padA(false);
    await page.clock.runFor(300);
    await padA(true);
    await page.clock.runFor(300);
    expect((await evidence(scene)).walk.swim?.mode).toBe("surface");
    await page.clock.runFor(2800);
    const afloat = await evidence(scene);
    expect(afloat.walk.swim).toBeNull();
    expect(afloat.underwater.submerged).toBe(false);
    await expect(page.locator("[data-world-jump]")).toBeHidden();
    await capture(testInfo, "walk-controller-surface", await page.screenshot());
    await padA(false);

    // A pointer call must give the keyboard back to Walk before the visitor boards.
    const { center, size, stops } = manifest.cliffLift;
    const landing = [center[0], stops.beach.height, center[1] - size[1] / 2 - 0.8];
    expect(await scene.evaluate((el, position) => el.setLabWalk({ position, yaw: 0 }), landing)).toBe(true);
    await page.clock.runFor(400);
    const lift = page.locator("[data-world-cliff-lift]");
    await expect(lift).toHaveAccessibleName("Call lift");
    await sceneInputFrame(page, view, () => lift.click());
    await expect(canvas).toBeFocused();
    await expect(lift).toBeDisabled();
    await expect(lift).toHaveAccessibleName("Lift on its way");
    await expect(lift.locator("kbd")).toBeHidden();
  }
  await sceneInputFrame(page, view, () => canvas.press("Escape"));
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  state = await evidence(scene);
  expect(state.walk.active).toBe(false);
  expect(state.fullscreen).toBe(null);
  expect(errors).toEqual([]);
});

test("coastal home: public entrance reaches the living floor and returns to the clifftop with keyboard controls", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one full physical route complements all-viewport walking controls");
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  // One full llvmpipe round trip passed in 12.7m; a slower runner took 12.7m
  // just to reach the living room while still making measured return progress.
  // Bound renderer variability without shortening the route or solver cadence.
  test.setTimeout(software ? 2700000 : 360000);
  // This case proves a complete keyboard journey through the real geometry. llvmpipe needed
  // 13 real seconds per 200ms of walking at 1440px; full-size appearance has separate cases.
  // Keep every asset and solver, but disclose a smaller functional viewport on software GPUs.
  testInfo.annotations.push({ type: "functional viewport", description: software ? "480x320 software renderer" : "1440x1000 native GPU" });
  const errors = collectRuntimeErrors(page),
    view = await openClockedHome(page),
    { scene, canvas, ui } = view,
    manifest = homeManifest(),
    points = [manifest.walk.places.entrance.position, ...manifest.walk.mainEntryRoute],
    WALK = await page.evaluate(async (url) => (await import(url)).WALK, publicRouteUrl("/assets/js/home-scene/walk-controls.mjs"));
  // Load at the normal viewport first: in a 320px-tall document the offscreen scene correctly
  // suspends its first draw, while openClockedHome is still waiting for that draw to finish.
  if (software) await page.setViewportSize({ width: 480, height: 320 });
  // This is input/path proof at a disclosed cadence, not a frame-rate benchmark. Rendering every
  // virtual 60Hz frame of a minute-long round trip needlessly stalls slow host/CI GPUs.
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  // The responsive resize can move the embed below the short functional
  // viewport and queue an offscreen observation. Settle its visible draw
  // before starting the independent native fullscreen transition.
  // An already-visible native embed makes scrolling a no-op and needs no new reduced-motion
  // draw. Settle visibility itself; the next real fullscreen action must still produce a frame.
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toBeInViewport();
  await page.clock.runFor(200);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  // Walking opens on the coast. Without a graphics card, which prepares its shaders beforehand
  // (program-warmup.mjs), that first frame builds each one as it draws: 103 s here on December 31,
  // over 60 on GitHub's runner, and nothing is answered meanwhile.
  await sceneInputFrame(page, view, () => canvas.press("v"), software ? { frameTimeout: 300000 } : {});
  await expect.poll(async () => (await evidence(scene)).walk?.ready, { timeout: sceneWait(90000) }).toBe(true);
  await page.clock.runFor(300);
  const gate = (await evidence(scene)).entranceCull;
  expect(gate.faces, "the gate has opaque stair faces in front of the eye").toBeGreaterThan(0);
  expect(gate.hidden, "at least one mesh sits wholly behind stone").toBeGreaterThan(0);
  expect(gate.hidden).toBeLessThan(gate.examined);
  const pose = () => scene.evaluate((element) => element.getSceneEvidence().walk),
    wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)),
    // A full-speed arrow turn is quantized to one frame at this functional cadence. Accept half
    // that angle rather than alternating two sub-frame presses that can never converge.
    headingTolerance = (WALK.turnRate / 10) * 0.6,
    turns = points.filter((point, i) => {
      if (!i || i === points.length - 1) return true;
      const a = points[i - 1],
        b = points[i + 1];
      return Math.abs((point[0] - a[0]) * (b[2] - point[2]) - (point[2] - a[2]) * (b[0] - point[0])) > 0.001;
    }),
    samples = [],
    progress = [],
    journeyStartedAt = Date.now();
  const recordProgress = (target, step, pose, reached = false) => {
    if (pose.position[2] > 14 && pose.position[2] < 28) {
      expect(pose.arrivalHall, "the walk stays in the stairwell between floors").toBe(true);
      expect(pose.room).toBe("lounge");
    }
    progress.push({ elapsedSeconds: (Date.now() - journeyStartedAt) / 1000, target, step, pose, reached });
    fs.writeFileSync(testInfo.outputPath("main-entrance-progress.json"), JSON.stringify({ turns, samples, progress, errors }, null, 2));
  };
  async function walkTo(target) {
    for (let step = 0; step < 140; step++) {
      let state = await pose();
      if (step % 10 === 0) recordProgress(target, step, state);
      const dx = target[0] - state.position[0],
        dz = target[2] - state.position[2],
        distance = Math.hypot(dx, dz);
      if (distance < 0.13) {
        expect(Math.abs(state.position[1] - target[1]), "the capsule climbs actual treads without injected height").toBeLessThan(0.25);
        samples.push({ target, pose: state });
        recordProgress(target, step, state, true);
        return;
      }
      const angle = wrap(Math.atan2(dx, dz) - state.yaw);
      if (Math.abs(angle) > headingTolerance) {
        const key = angle > 0 ? "ArrowLeft" : "ArrowRight";
        await page.keyboard.down(key);
        await page.clock.runFor(Math.min(400, (Math.abs(angle) / WALK.turnRate) * 1000));
        await page.keyboard.up(key);
        await page.clock.runFor(17);
        continue;
      }
      await page.keyboard.down("KeyW");
      await page.clock.runFor(Math.max(17, Math.min(200, ((distance - 0.06) / WALK.walkSpeed) * 1000)));
      await page.keyboard.up("KeyW");
      await page.clock.runFor(17);
    }
    throw new Error(`Keyboard path stopped before ${JSON.stringify(target)}: ${JSON.stringify(await pose())}`);
  }
  for (const target of turns.slice(1)) await walkTo(target);
  const living = await pose();
  expect(living.position[1]).toBeCloseTo(0, 1);
  expect(living.room).toBe("lounge");
  expect((await evidence(scene)).entranceCull.hidden, "no gate culling on the living floor").toBe(0);
  const roofs = await scene.evaluate((element) => {
    const visible = [];
    element.labScene.scene.traverse((object) => {
      if (object.userData.caveRoof) visible.push(object.visible);
    });
    return visible;
  });
  expect(roofs.length).toBeGreaterThan(0);
  expect(roofs.every(Boolean), "first-person rooms retain their enclosing roof").toBe(true);
  await capture(testInfo, "main-entrance-living-arrival", await page.screenshot());
  for (const target of turns.slice(0, -1).reverse()) await walkTo(target);
  const returned = await pose();
  expect(returned.position[1]).toBeCloseTo(points[0][1], 1);
  expect(returned.room).toBe("outside");
  expect(progress.filter((p) => p.pose.arrivalHall).length).toBeGreaterThan(1);
  await capture(testInfo, "main-entrance-clifftop-return", await page.screenshot());
  fs.writeFileSync(testInfo.outputPath("main-entrance-keyboard.json"), JSON.stringify({ gate, turns, samples, living, returned, errors }, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: Walk mode on a touch screen walks and looks with twin thumb sticks", async ({ browser }, testInfo) => {
  if (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1") test.setTimeout(600000);
  test.skip(testInfo.project.name !== "mobile-390", "One Chromium touch context exercises the thumb sticks.");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  await useSoftwareSceneCadence(page, { continuousHz: 10, force: true });
  const { stage, scene, ui } = view;
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").tap());
  await expect(stage).toHaveClass(/is-world-immersive/);
  const walkSwitch = page.locator("[data-world-walk]");
  const sticks = page.locator("[data-world-sticks]");
  await expect(sticks).toBeHidden();
  await sceneInputFrame(page, view, () => walkSwitch.tap());
  await expect(walkSwitch).toHaveAttribute("aria-pressed", "true");
  await expect(sticks).toBeVisible();
  await expect(sticks.locator("[data-world-stick]")).toHaveCount(2);
  await expect(sticks).toHaveAttribute("aria-hidden", "true");
  await expect.poll(async () => (await evidence(scene)).walk?.ready, { timeout: sceneWait(90000) }).toBe(true);
  await page.clock.runFor(300);
  // Both thumbs at once: the left stick pushed up walks while the right one pushed right turns right.
  const session = await context.newCDPSession(page);
  const move = await sticks.locator('[data-world-stick="move"]').boundingBox();
  const look = await sticks.locator('[data-world-stick="look"]').boundingBox();
  const caption = await ui.boundingBox();
  expect(caption.y - Math.max(move.y + move.height, look.y + look.height)).toBeGreaterThan(20);
  const moveCentre = [move.x + move.width / 2, move.y + move.height / 2],
    lookCentre = [look.x + look.width / 2, look.y + look.height / 2];
  const before = (await evidence(scene)).walk;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: moveCentre[0], y: moveCentre[1], id: 0 },
      { x: lookCentre[0], y: lookCentre[1], id: 1 },
    ],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { x: moveCentre[0], y: moveCentre[1] - move.height * 0.4, id: 0 },
      { x: lookCentre[0] + look.width * 0.3, y: lookCentre[1], id: 1 },
    ],
  });
  await page.clock.runFor(700);
  const during = (await evidence(scene)).walk;
  await capture(testInfo, "walk-thumb-sticks", await page.screenshot());
  // A phone can lose focus without delivering pointercancel. A held thumb must not keep walking.
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.clock.runFor(200);
  expect((await evidence(scene)).walk.velocity).toEqual([0, 0]);
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.clock.runFor(200);
  const after = (await evidence(scene)).walk;
  fs.writeFileSync(testInfo.outputPath("walk-touch-evidence.json"), JSON.stringify({ before, during, after }, null, 2));
  expect(during.joysticks).toBe(true);
  expect(Math.hypot(after.position[0] - before.position[0], after.position[2] - before.position[2])).toBeGreaterThan(0.15);
  expect(after.yaw).toBeLessThan(before.yaw - 0.1);
  const { center, size, stops } = homeManifest().cliffLift;
  const landing = [center[0], stops.beach.height, center[1] - size[1] / 2 - 0.8];
  const topRow = await walkSwitch.boundingBox();
  expect(await scene.evaluate((el, position) => el.setLabWalk({ position, yaw: 0 }), landing)).toBe(true);
  await page.clock.runFor(400);
  const lift = stage.locator("[data-world-cliff-lift]");
  await expect(lift).toHaveAccessibleName("Call lift");
  await sceneInputFrame(page, view, () => lift.tap());
  await expect(lift).toHaveAccessibleName("Lift on its way");
  expect((await walkSwitch.boundingBox()).y).toBeCloseTo(topRow.y, 1);
  const waiting = await lift.boundingBox();
  expect(waiting.height).toBeGreaterThanOrEqual(44);
  expect(waiting.y + waiting.height).toBeLessThan(move.y);
  expect(waiting.x + waiting.width).toBeLessThan((await page.locator("[data-world-jump]").boundingBox()).x);
  await capture(testInfo, "walk-touch-lift", await page.screenshot());
  // Turn the same phone during Walk. The caption used to cover the lower
  // part of both pads and the top of the map could leave the screen.
  for (const width of [480, 568]) {
    // Simulate the browser retaining both contacts without cancelling them.
    await sticks.locator("[data-world-stick]").evaluateAll((pads) => {
      pads.forEach((pad, i) => {
        const r = pad.getBoundingClientRect();
        pad.dispatchEvent(
          new PointerEvent("pointerdown", {
            pointerId: 100 + i,
            pointerType: "touch",
            clientX: r.left + 0.7 * r.width,
            clientY: r.top + 0.3 * r.height,
            bubbles: true,
            cancelable: true,
          })
        );
      });
    });
    await expect(sticks.locator(".is-active")).toHaveCount(2);
    // Rotate the emulated device. Resizing the host window in native
    // fullscreen is rejected by Chromium on Windows.
    await session.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 320,
      screenWidth: width,
      screenHeight: 320,
      deviceScaleFactor: 1,
      mobile: true,
      screenOrientation: { type: "landscapePrimary", angle: 90 },
    });
    await page.clock.runFor(300);
    expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, 320]);
    await expect(sticks.locator(".is-active")).toHaveCount(0);
    expect((await evidence(scene)).walk.velocity).toEqual([0, 0]);
    const positions = await stage.evaluate((el) => {
      const box = (selector) => el.querySelector(selector).getBoundingClientRect();
      const move = box('[data-world-stick="move"]');
      const look = box('[data-world-stick="look"]');
      const bar = box("[data-home-world-controls]");
      const jump = box("[data-world-jump]");
      const lift = box("[data-world-cliff-lift]");
      const targets = [
        ...el.querySelectorAll("[data-world-stick], [data-world-walk], [data-world-jump], [data-world-places] > summary, [data-world-view]"),
      ];
      const missed = targets.filter((node) => {
        const r = node.getBoundingClientRect();
        return r.width < 44 || r.height < 44 || !node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      return {
        left: bar.left - move.right,
        right: look.left - bar.right,
        above: Math.min(look.top - jump.bottom, move.top - lift.bottom, jump.left - lift.right),
        missed: missed.map((node) => node.outerHTML.slice(0, 100)),
      };
    });
    expect(positions.missed).toEqual([]);
    expect(Math.min(positions.left, positions.right, positions.above)).toBeGreaterThan(0);
    const menu = ui.locator("[data-world-places]");
    await menu.locator("summary").tap();
    await expect(menu.locator("nav")).toBeVisible();
    await expect(menu.locator("nav")).toBeInViewport({ ratio: 0.99 });
    await expect(sticks).toBeHidden();
    await expect(lift).toBeHidden();
    await expect(stage.locator("[data-world-jump]")).toBeHidden();
    const panel = await menu.locator("nav").boundingBox();
    expect(panel.y).toBeGreaterThanOrEqual((await walkSwitch.boundingBox()).y + (await walkSwitch.boundingBox()).height);
    await menu.locator("summary").tap();
    await expect(menu.locator("nav")).toBeHidden();
    await expect(sticks).toBeVisible();
    await expect(lift).toBeVisible();
    const shot = await session.send("Page.captureScreenshot", { format: "png" });
    await capture(testInfo, `walk-landscape-${width}`, Buffer.from(shot.data, "base64"));
  }
  // Orbiting again puts the sticks away.
  await sceneInputFrame(page, view, () => walkSwitch.tap());
  await expect(sticks).toBeHidden();
  expect(errors).toEqual([]);
  await context.close();
});

test("coastal neighbours: new raccoon and birds expose real close views without extra public controls", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const home = await openClockedHome(page, { time: "2026-10-01T13:20:00-07:00" });
  const { scene, canvas, ui } = home;
  await expect.poll(async () => (await evidence(scene)).ecology.wildlife.modelsReady, { timeout: sceneWait(45000) }).toBe(true);
  await sceneInputFrame(page, home, () => ui.locator("[data-world-view]").click());
  const neighbours = (await evidence(scene)).neighbours;
  expect(neighbours).toHaveLength(28);
  expect(neighbours.every((animal) => animal.faceAnchorSource === "named acting pivots")).toBe(true);
  await settleRoomModels(scene);
  await sceneInputFrame(page, home, () => ui.locator("[data-world-view]").click());
  // Deliver the gallery selection before any exterior frame can update the
  // cutaway. A slow renderer or rapid key burst must score the final roof.
  await canvas.evaluate(
    (element, presses) => {
      for (let index = 0; index < presses; index++) element.dispatchEvent(new KeyboardEvent("keydown", { key: "n", bubbles: true }));
    },
    neighbours.findIndex((animal) => animal.id === "balcony-gull-0") + 1
  );
  await expect(scene).toHaveAttribute("data-coastal-neighbour", "balcony-gull-0");
  await page.clock.runFor(200);
  const burst = await evidence(scene);
  expect(burst.inspection.arrival.visibleFaceSamples).toBe(burst.inspection.arrival.faceSamples);
  expect(burst.inspection.arrival.visibleBody).toBe(true);
  const gallery = await canvas.screenshot(),
    image = PNG.sync.read(gallery),
    center = new PNG({ width: Math.floor(image.width * 0.4), height: Math.floor(image.height * 0.4) });
  PNG.bitblt(image, center, Math.floor(image.width * 0.3), Math.floor(image.height * 0.3), center.width, center.height, 0, 0);
  // Exclude the feathered border: a sandstone-filled frame has variance <1
  // despite a centered target, whereas the real gull/rail/ocean are distinct.
  expect(screenshotMetrics(PNG.sync.write(center)).luminanceVariance).toBeGreaterThan(80);
  await capture(testInfo, "gallery-gull-after-synchronous-cutaway-transition", gallery);
  await sceneInputFrame(page, home, () => canvas.press("Enter"));
  const expected = new Set(["raccoon-0", "gull-0", "balcony-gull-0", "sandpiper-0"]),
    visited = new Set();
  for (let i = 0; i < neighbours.length; i++) {
    await sceneInputFrame(page, home, () => canvas.press("n"));
    const view = await evidence(scene);
    expect(view.inspection.arrival.faceSamples).toBeGreaterThanOrEqual(2);
    expect(view.camera.every(Number.isFinite)).toBe(true);
    const selected = view.neighbours.find((animal) => animal.id === view.inspection.id);
    expect(Math.hypot(...view.target.map((value, axis) => value - selected.worldCenter[axis]))).toBeLessThan(0.01);
    if (expected.has(view.inspection.id)) {
      visited.add(view.inspection.id);
      // A projected target can remain centered while opaque scenery fills
      // the rendered frame. Require an actual unobstructed arrival as well.
      expect(view.inspection.arrival.visibleFaceSamples).toBe(view.inspection.arrival.faceSamples);
      expect(view.inspection.arrival.visibleBody).toBe(true);
      expect(selected.projected.x).toBeGreaterThan(0);
      expect(selected.projected.x).toBeLessThan(1);
      expect(selected.projected.y).toBeGreaterThan(0);
      expect(selected.projected.y).toBeLessThan(1);
      await canvas.evaluate((element) => element.blur());
      await capture(testInfo, `${view.inspection.id}-actual-arrival`, await canvas.screenshot());
    }
  }
  expect(visited).toEqual(expected);
  await sceneInputFrame(page, home, () => canvas.press("Enter"));
  expect((await evidence(scene)).inspection).toBeNull();
  // Back inside and full screen remain the only public controls; visiting the animals adds none.
  expect(await ui.locator("button:visible").count()).toBe(2);
  await expect(ui.locator("[data-world-fullscreen]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("coastal bathrooms: streamed mirrors follow a visitor between floors on a cached opening", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { scene, ui, canvas } = await openHome(page, { nativeStartup: true, lab: false, time: "2026-10-23T13:20:00-07:00" });
  const places = ui.locator("[data-world-places]");
  const mirrors = async () => (await evidence(scene)).simulation.interiorReflections;
  // The lab eagerly loads the entire house. Exercise the ordinary opening,
  // where a saved light field lets both bathrooms arrive after warmup.
  expect((await mirrors()).rooms).toEqual([]);
  let previous = 0;
  for (const id of ["bath-living", "bath-bedroom", "bath-living"]) {
    if (!(await places.evaluate((el) => el.open))) await places.locator("summary").click();
    await places.locator(`[data-world-destination="${id}"]`).click();
    await expect(scene).toHaveAttribute("data-room", id, { timeout: sceneWait(60000) });
    await expect.poll(async () => (await mirrors()).capturedRoom, { timeout: sceneWait(30000) }).toBe(id);
    const state = await mirrors();
    expect(state.captures).toBeGreaterThan(previous);
    expect(state.sharedTargets).toBe(1);
    previous = state.captures;
    if (await places.evaluate((el) => el.open)) await places.locator("summary").click();
    await testInfo.attach(`mirror-${id}-${previous}`, { body: await canvas.screenshot(), contentType: "image/png" });
  }
  expect((await mirrors()).rooms.sort()).toEqual(["bath-bedroom", "bath-living"]);
  expect(errors).toEqual([]);
});

test("coastal bathrooms: both floors retain clear day and night views and safe cutaways", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await page.addInitScript(() => {
    window.__coastalRoomPrograms = 0;
    for (const prototype of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype].filter(Boolean)) {
      const link = prototype.linkProgram;
      prototype.linkProgram = function (program) {
        if (this.canvas?.closest?.("[data-home-desk-scene]")) window.__coastalRoomPrograms++;
        return link.call(this, program);
      };
    }
  });
  const view = await openClockedHome(page, { time: "2026-10-23T13:20:00-07:00" });
  const { scene, canvas, ui } = view;
  await explore(ui);
  await expect.poll(async () => (await evidence(scene)).cameraCollision?.ready, { timeout: sceneWait(60000) }).toBe(true);
  const programsAtArrival = await page.evaluate(() => window.__coastalRoomPrograms);
  const views = [];
  for (const id of ["bath-living", "bath-bedroom"]) {
    const room = homeManifest().rooms.find((room) => room.id === id);
    expect(room).toBeTruthy();
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-room="${id}"]`).click());
    for (const [period, minute] of [
      ["day", 800],
      ["night", 1260],
    ]) {
      await sceneInputFrame(page, view, () =>
        ui.locator("[data-world-time]").evaluate((input, minute) => {
          input.value = minute;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, minute)
      );
      const state = await evidence(scene);
      expect(state.currentRoom).toBe(id);
      expect(state.camera.every(Number.isFinite)).toBe(true);
      expect(state.simulation.installations.levels[`room:${id}`]).toBeGreaterThanOrEqual(0.75);
      expect(state.simulation.lightField.regions).toContain(id);
      expect(state.simulation.interiorReflections).toMatchObject({
        prepared: true,
        sharedTargets: 1,
        capturedRoom: id,
        maximumHz: 15,
      });
      expect(state.simulation.interiorReflections.captures).toBeGreaterThan(0);
      const programs = await page.evaluate(() => window.__coastalRoomPrograms);
      // Retain actual link counts for matched comparisons. The baseline also
      // links a post-arrival program on the first visit, so zero later links is
      // not an existing invariant of this complete-room visual check.
      expect((await cameraCell(scene)) & 5).toBe(0);
      const frame = await canvas.screenshot();
      expect(screenshotMetrics(frame).uniqueColors).toBeGreaterThan(60);
      expect(screenshotMetrics(frame).luminanceVariance).toBeGreaterThan(80);
      await capture(testInfo, `${id}-${period}`, frame);
      views.push({ id, period, camera: state.camera, lights: state.simulation.installations.levels, programs, programsAtArrival });
    }
    const slabs = await scene.evaluate((element) => {
      const slabs = [];
      element.labScene.scene.traverse((object) => {
        if (object.userData.bathroomCeilingFor && !object.userData.caveRoof) slabs.push(object.visible);
      });
      return slabs;
    });
    expect(slabs.length).toBeGreaterThan(0);
    expect(slabs.every((visible) => visible === (id !== "bath-living"))).toBe(true);
    const before = await canvas.screenshot();
    await canvas.focus();
    await sceneInputFrame(page, view, () => canvas.press("ArrowLeft"));
    expect(screenshotDiffRatio(before, await canvas.screenshot())).toBeGreaterThan(0.002);
  }
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="overview"]').click());
  const closed = await scene.evaluate((element) => {
    const slabs = [];
    element.labScene.scene.traverse((object) => {
      if (object.userData.bathroomCeilingFor && !object.userData.caveRoof) slabs.push(object.visible);
    });
    return slabs;
  });
  expect(closed.every(Boolean)).toBe(true);
  fs.writeFileSync(testInfo.outputPath("bathroom-views.json"), JSON.stringify(views, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: desktop orbit sweeps stay proportional and cross the old vertical limits", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Fine-pointer controls; the separate touch cases retain their existing gain.");
  test.setTimeout(SOFTWARE ? 600000 : 180000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  const { scene, canvas, ui } = view;
  await explore(ui);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="outside"]').first().click());
  const controls = ui.locator("[data-world-lab]");
  await expect.poll(() => controls.evaluate((element) => element.open)).toBe(false);
  const rows = [];
  const record = async (phase) => {
    const state = await evidence(scene),
      surfaceMinimum = await page.evaluate(
        async ({ sea, camera, radius }) => {
          const [{ SEA_LEVEL }, { outsideClearance }] = await Promise.all([import(sea), import(camera)]);
          return SEA_LEVEL + outsideClearance(radius);
        },
        {
          sea: publicRouteUrl("/assets/js/home-scene/sea-optics.mjs"),
          camera: publicRouteUrl("/assets/js/home-scene/camera.mjs"),
          radius: state.cameraOrbit.radius,
        }
      );
    rows.push({ phase, orbit: state.cameraOrbit, position: state.camera, surfaceMinimum, envelope: state.cameraEnvelope, arm: state.cameraArm });
    fs.writeFileSync(testInfo.outputPath("desktop-orbit-sweeps.json"), JSON.stringify(rows, null, 2));
    expect(state.camera.every(Number.isFinite)).toBe(true);
    expect((await cameraCell(scene)) & 5).toBe(0);
    expect(state.camera[1]).toBeGreaterThanOrEqual(surfaceMinimum - 0.001);
    return state;
  };
  const drag = async (from, to) => {
    const box = await canvas.boundingBox();
    await sceneInputFrame(page, view, async () => {
      await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 8 });
      await page.mouse.up();
    });
  };
  const before = await record("outside");
  await drag([0.5, 0.75], [0.5, 0.25]);
  const offshore = await record("offshore below horizon outside the finite ground grid");
  expect(offshore.cameraOrbit.pitch).toBeLessThan(-0.3);
  await capture(testInfo, "desktop-orbit-offshore-waterline", await canvas.screenshot());
  const visible = await canvas.boundingBox(),
    pitchGain = Math.min(0.006, Math.PI / visible.height),
    restore = (before.cameraOrbit.pitch - offshore.cameraOrbit.pitch) / (pitchGain * visible.height);
  await drag([0.5, 0.25], [0.5, 0.25 + restore]);
  expect((await record("return from offshore low angle")).cameraOrbit.pitch).toBeCloseTo(before.cameraOrbit.pitch, 3);
  const pixels = await canvas.screenshot();
  for (let i = 0; i < 5; i++) {
    await drag([0.25, 0.5], [0.5, 0.5]);
    const state = await record(`quarter turn ${i + 1}`);
    expect(state.cameraOrbit.yaw).toBeCloseTo(before.cameraOrbit.yaw - ((i + 1) * Math.PI) / 2, 3);
    if (i === 0) expect(screenshotDiffRatio(pixels, await canvas.screenshot())).toBeGreaterThan(0.02);
  }
  await drag([0.5, 0.75], [0.5, 0.25]);
  expect((await record("below horizon")).cameraOrbit.pitch).toBeLessThan(-0.2);
  await capture(testInfo, "desktop-orbit-below-horizon", await canvas.screenshot());
  await drag([0.5, 0.1], [0.5, 0.9]);
  const high = await record("above old ceiling");
  expect(high.cameraOrbit.pitch).toBeGreaterThan(1.27);
  expect(high.cameraOrbit.pitch).toBeLessThan(Math.PI / 2 - 0.2);
  await capture(testInfo, "desktop-orbit-high", await canvas.screenshot());
  await drag([0.5, 0.8], [0.5, 0.5]);
  expect((await record("reverse away from ceiling")).cameraOrbit.pitch).toBeLessThan(high.cameraOrbit.pitch - 0.4);
  expect(errors).toEqual([]);
});

test("coastal home: full exterior orbit and guided interior camera boundaries", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "camera geometry is shared; touch zoom has its own mobile case");
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  if (software) test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  const { scene, canvas, ui } = view;
  if (software) {
    // Keep the full desktop aspect and every real camera/collision assertion.
    // This geometry stress loop visits ten views; appearance has its separate
    // full-size viewport cases. Resize only after the normal visible load.
    await page.setViewportSize({ width: 720, height: 500 });
    testInfo.annotations.push({
      type: "functional-render-size",
      description: "720x500 software-rendered camera geometry stress; full-size appearance is covered separately",
    });
    await canvas.scrollIntoViewIfNeeded();
    await page.clock.runFor(200);
  }
  await explore(ui);
  for (const room of ["outside", "overview", ...homeManifest().rooms.map((room) => room.id)]) {
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-room="${room}"]`).first().click());
    // Keep a real focused keyboard input, then stress the same browser handler
    // with a burst of repeat events. Hundreds of protocol round trips otherwise
    // force hundreds of software-rendered frames on Linux before any assertion.
    await sceneInputFrame(page, view, () => canvas.press("ArrowLeft"));
    // Each burst stays below half a turn. Let its frame finish so the camera's
    // shortest-angle interpolation follows the complete orbit, not a shortcut.
    for (const count of [14, 14, 13]) {
      await canvas.evaluate((node, count) => {
        for (let i = 0; i < count; i++) node.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", repeat: true, bubbles: true }));
      }, count);
      // A late field/model callback can queue another draw after a clock step.
      // Advance the frozen clock while polling so that draw can actually run.
      await expect
        .poll(
          async () => {
            await page.clock.runFor(200);
            return (await evidence(scene)).framePending;
          },
          { timeout: sceneWait(60000) }
        )
        .toBe(false);
    }
    await canvas.evaluate((node) => {
      for (let i = 0; i < 12; i++) node.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", repeat: true, bubbles: true }));
    });
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -8000);
    await page.clock.runFor(200);
    const state = await evidence(scene),
      v = state.cameraOrbit,
      e = state.cameraEnvelope;
    expect(v.radius).toBeGreaterThanOrEqual(e.radius[0] - 0.001);
    expect(v.pitch).toBeLessThanOrEqual(e.pitch[1] + 0.001);
    if (room === "outside") expect(v.yaw).toBeGreaterThan(Math.PI * 2);
    else if (e.yaw) {
      // A room keeps its authored arc until its collision field is ready.
      expect(v.yaw).toBeGreaterThanOrEqual(e.yaw[0] - 0.001);
      expect(v.yaw).toBeLessThanOrEqual(e.yaw[1] + 0.001);
    }
    expect(state.camera.every(Number.isFinite)).toBe(true);
    // Wherever the turn ended (free-yaw views stop at walls, screens and rock), the camera stands
    // neither in a blocking surface nor inside a solid, and the arm never lengthens the orbit.
    expect((await cameraCell(scene)) & 5).toBe(0);
    expect(Math.hypot(...state.camera.map((value, i) => value - state.target[i]))).toBeLessThanOrEqual(v.radius + 0.05 + state.cameraArm.lift);
    await canvas.evaluate((e) => e.blur());
    await capture(testInfo, `camera-boundary-${room}`, await canvas.screenshot());
    if (room === "outside") {
      await canvas.focus();
      await canvas.evaluate((node) => {
        for (let i = 0; i < 18; i++) node.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", repeat: true, bubbles: true }));
      });
      await expect
        .poll(
          async () => {
            await page.clock.runFor(200);
            return (await evidence(scene)).framePending;
          },
          { timeout: sceneWait(60000) }
        )
        .toBe(false);
      const low = await evidence(scene);
      expect(low.cameraArm.lift).toBeGreaterThan(1);
      expect(Math.abs(low.orbitFocusNDC[0])).toBeLessThan(0.00001);
      expect(Math.abs(low.orbitFocusNDC[1])).toBeLessThan(0.00001);
      await capture(testInfo, "camera-boundary-outside-raised-eye", await canvas.screenshot());
    }
  }
  expect(errors).toEqual([]);
});

// The live collision field's flags at the camera (BLOCKING 1, CLEARANCE 2, INSIDE 4; 0 free air,
// -1 outside the field), or 0 before the field is ready.
const cameraCell = (scene) =>
  scene.evaluate((element) => {
    const grid = element.labScene.collisionGrid();
    return grid?.ready ? Math.max(0, grid.flagAt(...element.getSceneEvidence().camera)) : 0;
  });

test("coastal home: navigation keeps the camera out of walls, screens and rock, then zooms out to the far coast", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "camera geometry is shared; touch zoom has its own mobile case");
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page);
  const { scene, canvas, ui } = view;
  await explore(ui);
  // The field is voxelized off the main thread once the rooms have streamed in.
  await expect.poll(async () => (await evidence(scene)).cameraCollision?.ready, { timeout: sceneWait(60000) }).toBe(true);
  const rows = [],
    setback = homeManifest().retreat?.setbackMetres ?? 0;
  // Delivered-mesh obstruction witnesses: the fitted library desk aisle, the lounge bay,
  // and the headland beside the cave mouth, met by a long low arm at the western end of the
  // whole-home view's seaward arc. The arm holds each camera on the visible side in open air.
  for (const [room, yaw, pitch, radius, target] of [
    ["study", 2.5, 0.3, 3.3, [-10.8, 1.4, 4.75]],
    ["lounge", 2.75, 0.12, 4.72, [3.17, 0.96, -2.5 + setback]],
    ["overview", homeManifest().views.overview.envelope.front.yaw[1], 0.05, 32, [0, 1.65, 0.2 + setback]],
  ]) {
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-room="${room}"]`).first().click());
    await sceneInputFrame(page, view, () => scene.evaluate((e, orbit) => e.setLabCamera({ ...orbit, free: false }), { target, yaw, pitch, radius }));
    const state = await evidence(scene);
    rows.push({ room, yaw, pitch, radius, arm: state.cameraArm, camera: state.camera });
    expect(state.cameraArm.limited).toBe(true);
    expect(state.cameraArm.distance).toBeLessThan(radius - 0.2);
    expect((await cameraCell(scene)) & 5).toBe(0);
    await canvas.evaluate((element) => element.blur());
    await capture(testInfo, `held-clear-${room}`, await canvas.screenshot());
  }
  // Keyboard turns in the study run until the geometry, not an arc, stops them.
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="study"]').first().click());
  await canvas.focus();
  const turns = [];
  for (let burst = 0; burst < 8; burst++) {
    await canvas.evaluate((node) => {
      for (let i = 0; i < 4; i++) node.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    await page.clock.runFor(200);
    const state = await evidence(scene);
    turns.push(state.cameraOrbit.yaw);
    expect((await cameraCell(scene)) & 5).toBe(0);
    expect(state.cameraArm.distance).toBeGreaterThanOrEqual(Math.min(state.cameraArm.minimum, state.cameraOrbit.radius) - 0.05);
  }
  // Four 0.18 rad turns. Room transitions retain an equivalent unwrapped yaw near the previous
  // view, so compare signed angles rather than raw values separated by a complete revolution.
  const signedTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  expect(signedTurn(homeManifest().rooms.find((r) => r.id === "study").camera.yaw, turns[0])).toBeLessThan(-0.5);
  expect(Math.abs(signedTurn(turns.at(-2), turns.at(-1)))).toBeLessThan(0.001);
  await capture(testInfo, "study-turned-to-the-wall", await canvas.screenshot());
  // Moving the viewpoint: the study's target starts beside the desk and the onsen's inside its
  // steam; both slide, stay within reach of their authored point, and never enter a solid.
  for (const room of ["study", "onsen"]) {
    const authored = homeManifest().rooms.find((r) => r.id === room).target;
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-room="${room}"]`).first().click());
    await canvas.focus();
    for (const key of ["ArrowLeft", "ArrowLeft", "ArrowUp", "ArrowLeft", "ArrowUp", "ArrowUp"]) await canvas.press(`Shift+${key}`);
    await page.clock.runFor(200);
    const state = await evidence(scene);
    const moved = Math.hypot(state.target[0] - authored[0], state.target[2] - authored[2]);
    expect(moved).toBeGreaterThan(0.2);
    expect(moved).toBeLessThanOrEqual(state.panReach + 0.01);
    expect((await cameraCell(scene)) & 5).toBe(0);
  }
  // Reduced motion keeps a released drag exact: nothing coasts.
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await page.clock.runFor(200);
  expect((await evidence(scene)).cameraInertia).toEqual({});
  // Zoom out from the study through the whole house to the 160 m coast.
  for (let i = 0; i < 46; i++) {
    await canvas.press("-");
    if (i % 6 === 5) await page.clock.runFor(100);
  }
  await page.clock.runFor(200);
  const far = await evidence(scene);
  expect(far.currentRoom).toBe("outside");
  expect(far.cameraOrbit.radius).toBeGreaterThan(159);
  expect(far.cameraClip.far).toBeGreaterThan(far.cameraClip.fogFar);
  expect(far.cameraClip.fogFar).toBeLessThanOrEqual(330);
  expect(far.cameraClip.near).toBeGreaterThan(0.05);
  const farImage = await canvas.screenshot();
  expect(screenshotMetrics(farImage).uniqueColors).toBeGreaterThan(60);
  await capture(testInfo, "far-coast-160m", farImage);
  // Home recentres the coast on its authored framing.
  await sceneInputFrame(page, view, () => canvas.press("Home"));
  expect((await evidence(scene)).cameraOrbit.radius).toBeCloseTo(48, 1);
  fs.writeFileSync(testInfo.outputPath("navigation.json"), JSON.stringify({ rows, turns, far, errors }, null, 2));
  expect(errors).toEqual([]);
});

test("coastal home: dinner waits at the served plate before moving dessert", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const date = "2026-10-23";
  const minute = 1230;
  const home = path.resolve(__dirname, "../../assets/js/home-scene");
  const { menuFor, courseFor } = await import(pathToFileURL(path.join(home, "dining-menu.mjs")).href);
  const { planMeal, remainingAt, hashString } = await import(pathToFileURL(path.join(home, "dining-motion.mjs")).href);
  const index = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/table-setting/index.json"), "utf8"));
  const course = courseFor(menuFor(date), "dinner");
  const plan = planMeal({
    meal: "dinner",
    seed: hashString(`${date}|dinner|${minute}`),
    progress: 0,
    bites: { main: index.dishes[course.dish.id].bites.length, dessert: index.dishes[course.dessert.id].bites.length },
    utensil: course.dish.utensil || "fork",
    dessertUtensil: course.dessert.utensil || "spoon",
    knife: course.dish.side === "knife",
    vessel: "glass",
  });
  const pause = plan.actions.find((action) => {
    const left = remainingAt(plan, (action.start + action.end) / 2);
    return action.type === "pause" && !left.main && !left.swapped && left.dessert > 0;
  });
  expect(pause).toBeTruthy();
  const target = (pause.start + pause.end) / 2;
  const view = await openClockedHome(page, { time: "2026-10-23T20:30:00-07:00" });
  const { stage, scene, canvas, ui } = view;
  await explore(ui);
  await ui.locator("[data-world-avatar]").selectOption("ghibli");
  await settleAvatarLoad(ui, page);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="kitchen"]').click());
  await expect
    .poll(
      async () => {
        await page.clock.runFor(100);
        return (await evidence(scene)).dining?.ready;
      },
      { timeout: sceneWait(120000) }
    )
    .toBe(true);
  await beginClockedMotion(page, canvas);
  const started = await evidence(scene);
  expect(started.activity).toBe("dinner");
  expect(started.dining.meal).toBe("dinner");
  expect(started.dining.planSeconds).toBeLessThan(target);
  // Compose the real meal at its retained pre-swap pause. This is a phase
  // regression, rather than a claim about intervening motion or frame cost.
  await page.clock.fastForward((target - started.dining.planSeconds) * 1000);
  await page.clock.runFor(100);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
  // Closing the menu uncovers the canvas. A paused scene owes no new frame for that.
  await ui.locator("[data-world-lab] > summary").click();
  expect(await ui.locator("[data-world-lab]").evaluate((element) => element.open)).toBe(false);
  const paused = await evidence(scene);
  expect(paused.dining.phase).toBe("a pause");
  expect(paused.dining.remaining.main).toBe(0);
  expect(paused.dining.remaining.dessert).toBeGreaterThan(0);
  expect(paused.dining.contacts.L.mode).toBe("rest");
  for (const hand of Object.values(paused.dining.contacts)) expect(hand.wristDrift).toBeLessThan(0.003);
  const embed = await canvas.screenshot();
  expect(screenshotMetrics(embed).uniqueColors).toBeGreaterThan(60);
  await capture(testInfo, "dinner-served-plate-embed", embed);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click());
  await expect(stage).toHaveClass(/is-world-immersive/);
  await expect.poll(async () => (await evidence(scene)).dining?.ready, { timeout: sceneWait(120000) }).toBe(true);
  await page.clock.runFor(100);
  const fullscreen = await evidence(scene);
  expect(fullscreen.dining.phase).toBe("a pause");
  for (const hand of Object.values(fullscreen.dining.contacts)) expect(hand.wristDrift).toBeLessThan(0.003);
  await capture(testInfo, "dinner-served-plate-fullscreen", await canvas.screenshot());
  fs.writeFileSync(testInfo.outputPath("dinner-served-plate.json"), JSON.stringify({ date, minute, target, started, paused, fullscreen }, null, 2));
  expect(errors).toEqual([]);
});

// How much colour the middle half of a frame holds: the mean spread between each pixel's strongest
// and weakest channel, 0 for a grey picture.
function colourShare(buffer) {
  const { width, height, data } = PNG.sync.read(buffer);
  let spread = 0,
    count = 0;
  for (let y = Math.floor(height * 0.25); y < Math.ceil(height * 0.75); y++)
    for (let x = Math.floor(width * 0.25); x < Math.ceil(width * 0.75); x++) {
      const o = (y * width + x) * 4;
      spread += Math.max(data[o], data[o + 1], data[o + 2]) - Math.min(data[o], data[o + 1], data[o + 2]);
      count++;
    }
  return spread / (count * 255);
}

// How much of a render's soft shading a drawing of the same frame keeps. A pixel shades softly when it
// differs from one of its four neighbours by more than 1.5 of 255 and from none of them by more than
// 12: gradients, blur and soft shadows live there. Only the middle half is read: the page embed fades
// its edges into the page, which is all gradient.
// The same pixels are read in both pictures. Counting each picture's soft pixels on its own also
// measured the room: the study's light grew brighter in December and the cartoon seemed to soften.
function softShadingKept(render, drawing) {
  const softPixels = (buffer) => {
    const { width, height, data } = PNG.sync.read(buffer);
    const soft = new Set();
    for (let y = Math.floor(height * 0.25); y < Math.ceil(height * 0.75); y++)
      for (let x = Math.floor(width * 0.25); x < Math.ceil(width * 0.75); x++) {
        const o = (y * width + x) * 4;
        let most = 0;
        for (const n of [o - 4, o + 4, o - width * 4, o + width * 4])
          most = Math.max(most, Math.abs(data[n] - data[o]), Math.abs(data[n + 1] - data[o + 1]), Math.abs(data[n + 2] - data[o + 2]));
        if (most >= 1.5 && most <= 12) soft.add(o);
      }
    return soft;
  };
  const before = softPixels(render),
    after = softPixels(drawing);
  let kept = 0;
  for (const pixel of before) if (after.has(pixel)) kept++;
  return kept / before.size;
}

// The same frame under a plain blue tint: what a look would be if it only filtered the render.
function tinted(buffer) {
  const png = PNG.sync.read(buffer);
  for (let o = 0; o < png.data.length; o += 4) {
    png.data[o] = Math.round(png.data[o] * 0.75);
    png.data[o + 1] = Math.round(png.data[o + 1] * 0.9);
    png.data[o + 2] = Math.min(255, Math.round(png.data[o + 2] * 1.1));
  }
  return PNG.sync.write(png);
}

test("coastal home: the woodblock print redraws the live frame and hands the realistic one back", async ({ page }, testInfo) => {
  if (process.platform === "linux") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  // One in the afternoon, still the noon colourway. Since the opening view frames Sirui at every stop
  // of his day (7059748cf), 12:00 opens on the wide kitchen, where white counters fill the measured
  // middle and the cartoon came out only 1.26 to 1.34 times the render's colour (measured December 8
  // at every hour and four widths). At 13:00 it is 1.56 to 2.05.
  const view = await openClockedHome(page, { time: "2026-10-23T13:00:00-07:00", look: "realistic" });
  const { scene, canvas, ui } = view;
  await explore(ui);
  const look = (name) => ui.locator(`details.home-world-objects [data-world-drawing="${name}"]`);
  await ui.locator("details.home-world-objects:has([data-world-drawing]) > summary").click();
  // The companion should stay clear of both the controls and the view
  // throughout the comparison, including the original realistic frame.
  await expect(page.locator(".duh-companion")).toBeHidden();
  await expect(look("realistic")).toHaveAttribute("aria-pressed", "true");
  // A look not yet prepared is shown only once its programs are ready: at once on software WebGL,
  // after the driver's parallel compile on a GPU, so the first frame after the click can still be
  // the old look. Wait until the chosen look is shown, then draw one frame more, so every reading
  // below is of a frame drawn in the new look.
  const chooseLook = async (name) => {
    await sceneInputFrame(page, view, () => look(name).click(), { acceptFrame: (state) => state.rendering.print.look === name });
    return sceneInputFrame(page, view, () => scene.evaluate((element) => element.labScene.requestFrame()));
  };
  await expect(look("toon")).toHaveAttribute("aria-pressed", "false");
  const before = await evidence(scene);
  expect(before.rendering.print.enabled).toBe(false);
  expect(before.rendering.print.look).toBe("realistic");
  expect(before.rendering.print.draws).toBe(0);
  const realistic = await canvas.screenshot();

  // The cartoon: the same frame in lifted flat colour with an even outline.
  await chooseLook("toon");
  await expect(look("toon")).toHaveAttribute("aria-pressed", "true");
  await expect(look("realistic")).toHaveAttribute("aria-pressed", "false");
  const drawn = await evidence(scene);
  expect(drawn.rendering.print.enabled).toBe(true);
  expect(drawn.rendering.print.look).toBe("toon");
  expect(drawn.rendering.print.colourway).toBe("noon");
  expect(drawn.rendering.print.draws).toBeGreaterThan(0);
  // The cartoon draws from the scene's structure: the scene once more, saying which object is at
  // each pixel, which way it faces, how far it is, what colour it is, whether the sun reaches it
  // and whether it lies under the open sky (asked of a map of the scene from above). A meter then
  // reads the view and sets where a room's shade begins.
  expect(drawn.rendering.print.renderTargets).toBe(3);
  expect(drawn.rendering.print.hour).toBe("noon");
  expect(drawn.rendering.print.structure.targets).toBe(2);
  expect(drawn.rendering.print.structure.sky.draws).toBeGreaterThan(0);
  expect(drawn.rendering.print.meter.readings).toBeGreaterThan(0);
  expect(drawn.rendering.print.structure.draws).toBeGreaterThan(0);
  expect(drawn.rendering.print.structure.calls).toBeGreaterThan(20);
  expect(drawn.rendering.print.structure.width).toBeGreaterThan(300);
  expect(await page.evaluate(() => sessionStorage.getItem("scene-print"))).toBe("toon");
  const cartoon = await canvas.screenshot();
  expect(screenshotMetrics(cartoon).uniqueColors).toBeGreaterThan(60);
  // Flattened colour and key lines move most of the picture; a blank or untouched frame would not.
  expect(screenshotDiffRatio(cartoon, realistic)).toBeGreaterThan(0.05);
  // Drawn, not filtered. The world is painted (soft where a room's light falls off, an edge where
  // the sun is cut off), so it keeps less of the render's soft gradient than a tint would; and its
  // colour is designed, fuller than the render's (Sirui, November 15, on the cartoon before this:
  // "color is still lame, not vivid and boring").
  // Measured December 31: a tint of this frame keeps 0.94 of its soft shading, a brighter copy 0.83
  // and a stronger contrast 0.67. The cartoon keeps about 0.4.
  const softness = { cartoon: softShadingKept(realistic, cartoon), tint: softShadingKept(realistic, tinted(realistic)) };
  const colour = { realistic: colourShare(realistic), cartoon: colourShare(cartoon) };
  await testInfo.attach("softness-and-colour", { body: JSON.stringify({ softness, colour }), contentType: "application/json" });
  expect(softness.tint, JSON.stringify(softness)).toBeGreaterThan(0.8);
  expect(softness.cartoon, JSON.stringify(softness)).toBeLessThan(0.55);
  // The cartoon's colour measures 0.155 to 0.172 at the four sizes, as when it was accepted. The realistic frame gained
  // colour on December 27 (0.084 to 0.099 before, 0.107 to 0.119 since), so the cartoon has a floor of its own as well
  // as staying fuller than the render.
  expect(colour.cartoon, JSON.stringify(colour)).toBeGreaterThan(0.145);
  expect(colour.cartoon, JSON.stringify(colour)).toBeGreaterThan(colour.realistic * 1.15);

  // The woodblock: the same pass with its own settings, a different picture again.
  await chooseLook("print");
  await expect(look("print")).toHaveAttribute("aria-pressed", "true");
  await expect(look("toon")).toHaveAttribute("aria-pressed", "false");
  const block = (await evidence(scene)).rendering.print;
  expect(block.look).toBe("print");
  // The woodblock cuts its keyblock from the frame's depth: no structure pass, no extra target.
  expect(block.structure).toBeNull();
  expect(block.renderTargets).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("scene-print"))).toBe("print");
  const print = await canvas.screenshot();
  expect(screenshotMetrics(print).uniqueColors).toBeGreaterThan(60);
  expect(screenshotDiffRatio(print, realistic)).toBeGreaterThan(0.05);
  expect(screenshotDiffRatio(print, cartoon)).toBeGreaterThan(0.02);
  await capture(testInfo, "print-realistic", realistic);
  await capture(testInfo, "print-cartoon", cartoon);
  await capture(testInfo, "print-woodblock", print);

  // Painted: the cartoon's colour as a coat, and over it brush strokes fixed to the scene's
  // surfaces, each asking the structure about its own spot, with edges drawn back in on top.
  await chooseLook("paint");
  await expect(look("paint")).toHaveAttribute("aria-pressed", "true");
  await expect(look("print")).toHaveAttribute("aria-pressed", "false");
  const painted = (await evidence(scene)).rendering.print;
  expect(painted.look).toBe("paint");
  expect(painted.renderTargets).toBe(3);
  // A view that holds still is painted in one go.
  expect(painted.paint.waiting).toBe(0);
  expect(painted.paint.strokes).toBeGreaterThan(20000);
  expect(painted.paint.meshes).toBeGreaterThan(20);
  expect(painted.paint.draws).toBeGreaterThan(5);
  expect(await page.evaluate(() => sessionStorage.getItem("scene-print"))).toBe("paint");
  const painting = await canvas.screenshot();
  expect(screenshotMetrics(painting).uniqueColors).toBeGreaterThan(60);
  expect(screenshotDiffRatio(painting, realistic)).toBeGreaterThan(0.05);
  expect(screenshotDiffRatio(painting, cartoon)).toBeGreaterThan(0.05);
  await capture(testInfo, "print-painted", painting);

  // Off again, the output pass draws the same frame it drew before.
  await chooseLook("realistic");
  await expect(look("realistic")).toHaveAttribute("aria-pressed", "true");
  expect((await evidence(scene)).rendering.print.enabled).toBe(false);
  expect(await page.evaluate(() => sessionStorage.getItem("scene-print"))).toBe(null);
  expect(screenshotDiffRatio(await canvas.screenshot(), realistic)).toBeLessThan(0.001);
  expect(errors).toEqual([]);
});

test("coastal home: the page and a settled drawing share one fade, including a reversed choice", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "One native compositor trace. The existing drawing tests cover reduced motion and touch.");
  const errors = collectRuntimeErrors(page);
  // Cancel a real code download after the keyboard pause. It may fill the
  // cache, but should neither publish the abandoned look nor send an event.
  let resume;
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  const beforeOpen = () =>
    page.route(/\/pencil-world\.mjs/, async (route) => {
      await gate;
      await route.continue();
    });
  const request = page.waitForRequest(/\/pencil-world\.mjs/, { timeout: SCENE_READY_TIMEOUT });
  const { scene, ui } = await openHome(page, { motion: "no-preference", nativeStartup: true, lab: false, cinematic: true, beforeOpen });
  await settleAvatarLoad(ui);
  const rooms = ui.locator("[data-world-places]");
  await rooms.locator("summary").click();
  await rooms.locator("[data-world-drawn-toggle]").click();
  const slider = rooms.locator('[data-world-drawn] [role="slider"]');
  await slider.focus();
  await scene.evaluate((host) => {
    const start = document.startViewTransition.bind(document);
    window.changes = [];
    window.gtag = (kind, name, data) => {
      if (kind === "event" && name === "look_change") window.changes.push(data.look);
    };
    window.pictures = [];
    const sample = () => [window.siteArt.look, host.dataset.drawing, host.querySelector(".home-world-dissolve")?.style.display];
    document.startViewTransition = (update) => {
      const before = sample();
      const transition = start(() => {
        update();
        window.pictures.push([before, sample()]);
      });
      return transition;
    };
  });
  try {
    for (let i = 0; i < 3; i++) await slider.press("ArrowRight");
    await request;
    await expect(slider).toHaveAttribute("aria-busy", "true");
    await slider.press("Home");
  } finally {
    resume();
  }
  await expect(slider).toHaveAttribute("aria-valuetext", "Photoreal");
  await expect(slider).not.toHaveAttribute("aria-busy", "true");
  await slider.press("ArrowRight");
  await expect(scene).toHaveAttribute("data-drawing", "cosmic", { timeout: SCENE_READY_TIMEOUT });
  await expect(page.locator("html")).not.toHaveClass(/look-crossfading/);
  expect(await page.evaluate(() => window.pictures)).toEqual([
    [
      ["realistic", "realistic", "block"],
      ["cosmic", "cosmic", "none"],
    ],
  ]);
  expect(await page.evaluate(() => window.changes)).toEqual(["cosmic"]);
  expect(await page.evaluate(() => sessionStorage.getItem("scene-print"))).toBe("cosmic");
  // Cancel after the preview has actually drawn, while its cover is up.
  // Restoring the old uniforms cannot expose the abandoned pixels.
  const reversal = await scene.evaluate(async (host) => {
    let current = true;
    const release = await host.stagePageLook("realistic", () => current);
    const layer = host.querySelector(".home-world-dissolve");
    current = false;
    release(() => {
      throw new Error("published a canceled preview");
    });
    return [layer.style.display, host.dataset.drawing, sessionStorage.getItem("scene-print")];
  });
  expect(reversal).toEqual(["block", "cosmic", "cosmic"]);
  await expect(scene.locator(".home-world-dissolve")).toBeHidden();
  expect(await page.evaluate(() => window.changes)).toEqual(["cosmic"]);
  expect(errors).toEqual([]);
});

for (const [medium, cold, stall] of [
  ["thermal", false],
  ["thermal", true],
  ["pencil", true],
  ["pencil", true, true],
]) {
  const thermal = medium === "thermal";
  test(`coastal home: a ${stall ? "stalled" : "slow"} ${thermal ? "thermal field" : "pencil drawing"} keeps the room until a complete drawing can replace it (${cold ? "direct link" : "style change"})`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1440", "One reduced-motion visit exercises the module cache and Style slider.");
    test.setTimeout(240000);
    const errors = [],
      requests = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    const failed = stall ? 1 : 2;
    let releaseFirst;
    const first = new Promise((resolve) => (releaseFirst = resolve));
    const beforeOpen = () =>
      page.route(thermal ? /\/deferred\/thermal-field\.mjs(\?.*)?$/ : /\/pencil-world\.mjs(\?.*)?$/, async (route) => {
        requests.push(route.request().url());
        if (stall) {
          await (requests.length === 1 ? first : gate);
          return route.continue();
        }
        if (requests.length <= 2) return route.abort();
        await gate;
        await route.continue();
      });
    // In each drawing the reader takes a break here. Photoreal stays at the keyboard.
    const time = thermal ? "2026-09-11T17:45:00-07:00" : "2026-09-11T17:00:00-07:00";
    const { scene, ui, canvas } = await openHome(page, { lab: false, nativeStartup: true, look: cold ? medium : null, beforeOpen, time });
    const rooms = ui.locator("[data-world-places]");
    const slider = rooms.locator('[data-world-drawn] [role="slider"]');
    const openSlider = async () => {
      if (!(await rooms.evaluate((el) => el.open))) await rooms.locator("summary").click();
      const toggle = rooms.locator("[data-world-drawn-toggle]");
      if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    };
    const selectDrawing = async () => {
      await openSlider();
      await slider.press("End");
      for (let i = 0; i < (thermal ? 1 : 3); i++) await slider.press("ArrowLeft");
    };
    const before = await canvas.screenshot();
    try {
      if (cold) {
        expect(await page.evaluate(() => sessionStorage.getItem("site-visit-art"))).toBe(medium);
        await openSlider();
      } else {
        expect(requests).toEqual([]);
        await selectDrawing();
      }
      await expect.poll(() => requests.length).toBe(failed);
      await expect(slider).toHaveAttribute("aria-valuenow", "0");
      await expect(slider).not.toHaveAttribute("aria-busy", "true");
      await expect(scene).toHaveAttribute("data-drawing", "realistic");
      expect(await page.evaluate(() => window.siteArt.look)).toBe("realistic");
      await expect(scene).toHaveAttribute("data-animation", "typing");
      await selectDrawing();
      await expect.poll(() => requests.length).toBe(failed + 1);
      await expect(slider).toHaveAttribute("aria-busy", "true");
      await expect(scene).toHaveAttribute("data-drawing", "realistic");
      if (stall) {
        // Finish the superseded import while the new one is still in flight.
        const done = page.waitForEvent("requestfinished", (r) => r.url() === requests[0]);
        releaseFirst();
        await done;
        await page.evaluate(() => new Promise(requestAnimationFrame));
        await expect(scene).toHaveAttribute("data-drawing", "realistic");
        await expect(slider).toHaveAttribute("aria-busy", "true");
      }
    } finally {
      releaseFirst();
      release();
    }
    if (thermal) await expect.poll(async () => Boolean((await evidence(scene)).thermal), { timeout: SCENE_READY_TIMEOUT }).toBe(true);
    await expect(scene).toHaveAttribute("data-drawing", medium, { timeout: SCENE_READY_TIMEOUT });
    await expect(slider).not.toHaveAttribute("aria-busy", "true");
    expect(await page.evaluate(() => window.siteArt.look)).toBe(medium);
    await expect(scene).toHaveAttribute("data-animation", "reading");
    if (await rooms.evaluate((el) => el.open)) await rooms.locator("summary").click();
    const after = await canvas.screenshot({ path: testInfo.outputPath(`${medium}-recovered.png`) });
    expect(screenshotDiffRatio(before, after)).toBeGreaterThan(0.02);
    expect(requests).toHaveLength(failed + 1);
    expect(new Set(requests).size).toBe(failed + 1);
    expect(errors).toEqual([]);
  });
}

test("coastal home: public drawings switch live and a seated visitor leaves a cooling thermal print", async ({ page }, testInfo) => {
  if (process.platform === "linux") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  // A returning visitor had all five earlier modules in cache. Any one of
  // these missing exports prevented a fresh controller from opening the house.
  const imports = new Map();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/\/(ocean-spectrum|room-journey|planted-feet|glazing|interior-exposure)\.mjs$/.test(url.pathname))
      imports.set(url.pathname, url.searchParams.get("v"));
  });
  const view = await openClockedHome(page, { time: "2026-10-23T19:00:00-07:00", look: "cosmic", lab: false });
  expect(imports.size).toBe(5);
  for (const version of imports.values()) expect(version).toMatch(/^[a-f0-9]{32}$/);
  const { scene, canvas, ui } = view;
  const rooms = ui.locator("[data-world-places]");
  const menu = rooms.locator("summary");
  // Drawn as is the page panel's own Style slider (W8): one detent per look, in the page's order.
  await menu.click();
  await rooms.locator("[data-world-drawn-toggle]").click();
  const slider = rooms.locator('[data-world-drawn] [role="slider"]');
  await expect(slider).toHaveAccessibleName("Drawn as");
  // Keep the probe local. A slider gesture can cross several detents.
  await page.evaluate(() => {
    window.roomChanges = [];
    window.gtag = (kind, name, data) => {
      if (kind === "event" && name === "look_change") window.roomChanges.push(data);
    };
  });
  // Seven looks since Silkscreen (December 8), so the last detent is 6.
  await expect(slider).toHaveAttribute("aria-valuemax", "6");
  expect(await page.evaluate(() => window.siteArt.worlds.map((world) => world.id))).toEqual([
    "realistic",
    "cosmic",
    "field-guide",
    "pencil",
    "paint",
    "thermal",
    "silkscreen",
  ]);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-destination="lounge"]').click());
  if (await rooms.evaluate((element) => element.open)) await menu.click();
  let prior = await canvas.screenshot();
  for (const medium of ["field-guide", "pencil", "paint", "thermal"]) {
    await menu.click();
    const detent = await page.evaluate((id) => window.siteArt.worlds.findIndex((world) => world.id === id), medium);
    if ((await rooms.locator("[data-world-drawn-toggle]").getAttribute("aria-expanded")) !== "true")
      await rooms.locator("[data-world-drawn-toggle]").click();
    await sceneInputFrame(
      page,
      view,
      async () => {
        await slider.focus();
        await slider.press("Home");
        for (let step = 0; step < detent; step++) await slider.press("ArrowRight");
        await expect(slider).toHaveAttribute("aria-valuenow", String(detent));
        // The sheet lies over the card's picture: close it before the frame that is compared.
        if (await rooms.evaluate((element) => element.open)) await menu.click();
      },
      { acceptFrame: (e) => e.rendering.print.look === medium }
    );
    expect(await page.evaluate(() => window.siteArt.look)).toBe(medium);
    expect(await scene.evaluate((element) => element.getSceneEvidence().garment.design)).toBe(
      { "field-guide": 2, pencil: 3, paint: 4, thermal: 6 }[medium]
    );
    // The slider applies a look 300 ms after the last key, so the first frame that reports it can still
    // be the old drawing: keep the clock moving until the picture has changed.
    let frame;
    await expect
      .poll(async () => {
        await page.clock.runFor(200);
        frame = await canvas.screenshot();
        return screenshotDiffRatio(frame, prior);
      })
      .toBeGreaterThan(0.06);
    expect(screenshotMetrics(frame).uniqueColors).toBeGreaterThan(40);
    prior = frame;
  }
  expect(await page.evaluate(() => window.roomChanges)).toEqual(["field-guide", "pencil", "paint", "thermal"].map((look) => ({ look })));

  const seat = ui.locator("[data-world-heat-seat]");
  await expect(seat).toBeEnabled();
  await beginClockedMotion(page, canvas);
  await sceneInputFrame(page, view, () => seat.press("Enter"), { acceptFrame: (e) => e.thermalSeat.occupied });
  const samples = () => evidence(scene).then((sample) => sample.thermalSeat);
  const seated = await samples();
  expect(seated.occupied).toBe(true);
  expect(seated.points).toHaveLength(2);
  await page.clock.runFor(2900);
  const warm = await samples();
  expect(warm.peak).toBeGreaterThan(seated.peak + 4);
  await sceneInputFrame(page, view, () => seat.press("Enter"), { acceptFrame: (e) => !e.thermalSeat.occupied });
  const standing = await samples();
  expect(standing.occupied).toBe(false);
  const hotChair = await canvas.screenshot();
  await capture(testInfo, "seat-thermal-warm", hotChair);
  await page.clock.runFor(4400);
  const cooling = await samples();
  expect(cooling.radius).toBeGreaterThan(standing.radius + 0.1);
  expect(cooling.peak).toBeLessThan(standing.peak * 0.7);
  const coolingChair = await canvas.screenshot();
  expect(screenshotDiffRatio(coolingChair, hotChair)).toBeGreaterThan(0.002);
  await capture(testInfo, "seat-thermal-cooling", coolingChair);
  await menu.click();
  await sceneInputFrame(page, view, () => rooms.locator("[data-world-heat-swing]").press("Enter"), { acceptFrame: (e) => Boolean(e.thermalSwing) });
  const swing = (await evidence(scene)).thermalSwing;
  expect(swing.anchors).toHaveLength(2);
  expect(swing.supports.every((support) => /mainland/.test(support))).toBe(true);
  await page.clock.runFor(600);
  const coast = (await evidence(scene)).thermalSwing;
  expect(coast.anchors).toEqual(swing.anchors);
  expect(Math.abs(coast.seat[2] - swing.seat[2])).toBeGreaterThan(0.08);
  await capture(testInfo, "swing-thermal", await canvas.screenshot());
  expect(errors).toEqual([]);
});

test("coastal home: the lifted roof's seats print as one cut tone, only while the section is open", async ({ page }, testInfo) => {
  if (process.platform === "linux") test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-10-23T12:00:00-07:00" });
  const { scene, canvas, ui } = view;
  const visit = async (destination) => {
    const places = ui.locator("[data-world-places]");
    if (!(await places.evaluate((element) => element.open))) await places.locator("summary").click();
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-destination="${destination}"]`).click());
    if (await places.evaluate((element) => element.open)) await places.locator("summary").click();
    await page.clock.runFor(2000);
  };
  const lab = (change) =>
    sceneInputFrame(page, view, () =>
      page.evaluate((strength) => {
        const labScene = document.querySelector("[data-home-desk-scene]").labScene;
        if (strength !== null) labScene.sectionCut.dials.strength = strength;
        labScene.requestFrame();
      }, change)
    );

  await visit("overview");
  const opened = await evidence(scene);
  expect(opened.section.open).toBe(true);
  expect(opened.section.pieces).toBeGreaterThanOrEqual(5);
  expect(opened.section.pieces).toBeLessThan(opened.roofLift.pieces);
  expect(opened.section.drawCalls).toBe(1);
  expect(opened.section.draws).toBeGreaterThan(0);
  const strength = opened.section.dials.strength;
  await lab(null);
  const cut = await canvas.screenshot();
  await lab(0);
  const bare = await canvas.screenshot();
  // The cut is measured inside its own mask: the pixels whose luma moves when the tone is switched
  // off. The tone multiplies the stone darker, so across that mask the frame must darken by a clear
  // margin. Measured December 8, 2026 on e88447195 (section-cut dials of November 21), CI clock
  // variables, UTC build: desktop-1440 5101 pixels, laptop-1280 4657, tablet-768 8098, mobile-390
  // 476; mean luma drop 0.044, 0.040, 0.054 and 0.027. The floors are about half of each count and
  // half of the smallest drop, so a cut that vanishes, shrinks by half or stops darkening fails.
  // Re-measure these after a retune of the section-cut dials or the overview camera.
  const cutFloor = { "desktop-1440": 2500, "laptop-1280": 2300, "tablet-768": 4000, "mobile-390": 240 }[testInfo.project.name] ?? 240;
  const dayCut = PNG.sync.read(cut),
    dayBare = PNG.sync.read(bare);
  let cutPixels = 0,
    darkened = 0;
  for (let i = 0; i < dayCut.data.length; i += 4) {
    const luma = (0.2126 * dayCut.data[i] + 0.7152 * dayCut.data[i + 1] + 0.0722 * dayCut.data[i + 2]) / 255,
      rock = (0.2126 * dayBare.data[i] + 0.7152 * dayBare.data[i + 1] + 0.0722 * dayBare.data[i + 2]) / 255;
    if (Math.abs(luma - rock) > 0.012) {
      cutPixels++;
      darkened += rock - luma;
    }
  }
  expect(cutPixels, "the cut covers its measured footprint").toBeGreaterThan(cutFloor);
  expect(darkened / cutPixels, "the tone darkens the cut stone").toBeGreaterThan(0.014);
  await capture(testInfo, "section-bare-rock", bare);
  await capture(testInfo, "section-cut-tone", cut);
  await lab(strength);
  expect(screenshotDiffRatio(await canvas.screenshot(), cut)).toBeLessThan(0.001);

  // At night the hour gives the cut no light. It keeps a dim tone of its own, so the section and
  // its hatch still read as sliced rock instead of holes around the lit rooms: with the tone off the
  // seats are black, with it on they are measurably lighter, and still far darker than the frame's
  // lit rooms.
  await explore(ui);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-time]").fill("1320"));
  await page.clock.runFor(1400);
  const night = await evidence(scene);
  expect(night.daylight.daylight).toBeLessThan(0.05);
  expect(night.section.open).toBe(true);
  await lab(null);
  const nightCut = PNG.sync.read(await canvas.screenshot());
  await lab(0);
  const nightBare = PNG.sync.read(await canvas.screenshot());
  await lab(strength);
  let seats = 0,
    lifted = 0,
    brightest = 0;
  for (let i = 0; i < nightCut.data.length; i += 4) {
    const luma = (0.2126 * nightCut.data[i] + 0.7152 * nightCut.data[i + 1] + 0.0722 * nightCut.data[i + 2]) / 255,
      bare = (0.2126 * nightBare.data[i] + 0.7152 * nightBare.data[i + 1] + 0.0722 * nightBare.data[i + 2]) / 255;
    brightest = Math.max(brightest, luma);
    // A seat is where the tone changes the frame.
    if (Math.abs(luma - bare) > 0.012) {
      seats++;
      lifted += luma;
    }
  }
  await capture(testInfo, "section-cut-tone-night", PNG.sync.write(nightCut));
  expect(seats / (nightCut.data.length / 4), "the cut is a visible share of the night view").toBeGreaterThan(0.01);
  expect(lifted / seats, "the cut keeps a tone at night").toBeGreaterThan(0.03);
  // Mean luma of the night cut, measured December 8, 2026 (UTC build, CI clock variables): before the
  // twilight light (d5e2e42c2) 0.206 at 1280, 0.202 at 1440, 0.194 at 768, 0.252 at 390; after it, whose night
  // exposure lifts the cut's stone, 0.245, 0.247, 0.216 and 0.307 here and 0.309 at 1280 on CI. The
  // lit rooms reach 0.996. The limit keeps the cut well under the rooms with room for the renderer.
  // The build machine read 0.064 above this PC at 1280 (0.309 against 0.245), and the 390 case (0.307 here) has not
  // run there yet because an earlier case in the same file failed first; 0.45 is still under half of the lit rooms' 0.996.
  expect(lifted / seats, "and stays darker than the lit rooms").toBeLessThan(0.45);
  expect(brightest).toBeGreaterThan(0.6);

  // Outside, the roof is on: nothing is marked and nothing extra is drawn.
  await visit("outside");
  const closed = await evidence(scene);
  expect(closed.section.open).toBe(false);
  await lab(null);
  expect((await evidence(scene)).section.draws).toBe(closed.section.draws);
  expect(errors).toEqual([]);
});

test("coastal home: the whole-home view stops at the ends of its seaward arc and turns freely only from above", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the orbit envelope is shared by every width; one real mouse proves it");
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-10-23T12:00:00-07:00" });
  const { scene, canvas, ui } = view;
  const { yaw: arc, above } = homeManifest().views.overview.envelope.front,
    middle = (arc[0] + arc[1]) / 2;
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click(), { clockStep: 100 });
  const places = ui.locator("[data-world-places]");
  if (!(await places.evaluate((element) => element.open))) await places.locator("summary").click();
  await sceneInputFrame(page, view, () => ui.locator('[data-world-destination="overview"]').click());
  if (await places.evaluate((element) => element.open)) await places.locator("summary").click();
  await page.clock.runFor(2000);
  await expect.poll(async () => (await evidence(scene)).cameraCollision?.ready, { timeout: sceneWait(60000) }).toBe(true);
  await expect.poll(async () => (await evidence(scene)).currentRoom, { timeout: sceneWait(60000) }).toBe("overview");
  await expect(ui.locator("[data-world-status]")).not.toHaveText(/Opening Whole home|Loading details/);
  const bounds = await canvas.boundingBox(),
    centre = [bounds.x + bounds.width / 2, bounds.y + bounds.height * 0.45];
  // One real drag from the middle of the canvas, as fractions of its size, composed once.
  const drag = (dx, dy) =>
    sceneInputFrame(page, view, async () => {
      await page.mouse.move(...centre);
      await page.mouse.down();
      await page.mouse.move(centre[0] + bounds.width * dx, centre[1] + bounds.height * dy, { steps: 12 });
      await page.mouse.up();
    });
  // The orbit keeps whole turns; measure it against the arc's middle.
  const orbit = async () => {
    const state = await evidence(scene);
    return {
      yaw: middle + Math.atan2(Math.sin(state.cameraOrbit.yaw - middle), Math.cos(state.cameraOrbit.yaw - middle)),
      pitch: state.cameraOrbit.pitch,
    };
  };
  const rows = [];
  const stop = async (label) => {
    const at = await orbit();
    rows.push({ label, ...at });
    // Wherever the visitor is allowed to stop, the camera stands in open air.
    expect((await cameraCell(scene)) & 5, label).toBe(0);
    return at;
  };

  const arrival = await stop("arrival");
  expect(arrival.yaw).toBeGreaterThan(arc[0]);
  expect(arrival.yaw).toBeLessThan(arc[1]);
  expect(arrival.pitch).toBeLessThan(above);

  // Low, a sweep either way ends at the arc: the sides and the back of the house are rock.
  await drag(-0.4, 0);
  await drag(-0.4, 0);
  const west = await stop("western end");
  expect(Math.abs(west.yaw - arc[1])).toBeLessThan(0.02);
  expect(west.pitch).toBeCloseTo(arrival.pitch, 3);
  await capture(testInfo, "whole-home-western-end", await canvas.screenshot());
  for (let i = 0; i < 3; i++) await drag(0.4, 0);
  const east = await stop("eastern end");
  expect(Math.abs(east.yaw - arc[0])).toBeLessThan(0.02);
  await capture(testInfo, "whole-home-eastern-end", await canvas.screenshot());

  // From above, the same sweep carries on round the back.
  await drag(0, 0.4);
  expect((await stop("raised")).pitch).toBeGreaterThan(above);
  await drag(0.4, 0);
  const behind = await stop("behind, from above");
  expect(Math.abs(behind.yaw - middle)).toBeGreaterThan((arc[1] - arc[0]) / 2 + 0.5);
  await capture(testInfo, "whole-home-behind-from-above", await canvas.screenshot());

  // Behind the house the view cannot be lowered into the cliff.
  await drag(0, -0.4);
  await drag(0, -0.4);
  const held = await stop("behind, lowered");
  expect(Math.abs(held.pitch - above)).toBeLessThan(0.02);
  expect(Math.abs(held.yaw - behind.yaw)).toBeLessThan(0.02);
  await capture(testInfo, "whole-home-behind-held", await canvas.screenshot());

  // Back on the open side it lowers all the way, and the arc holds again.
  await drag(-0.5, 0);
  const returned = await stop("returned");
  expect(returned.yaw).toBeGreaterThan(arc[0]);
  expect(returned.yaw).toBeLessThan(arc[1]);
  await drag(0, -0.4);
  expect((await stop("lowered")).pitch).toBeLessThan(above - 0.5);
  await drag(-0.4, 0);
  await drag(-0.4, 0);
  expect(Math.abs((await stop("western end again")).yaw - arc[1])).toBeLessThan(0.02);
  await testInfo.attach("whole-home-orbit", { body: JSON.stringify({ arc, above, rows }, null, 2), contentType: "application/json" });
  expect(errors).toEqual([]);
});

test("coastal home: an adaptive resolution step is drawn in the frame that makes it, never as a blank canvas", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the frame loop is shared by every width; one proves it");
  test.setTimeout(SOFTWARE ? 1200000 : 600000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-10-23T12:00:00-07:00" });
  const { scene, canvas, ui } = view;
  await sceneInputFrame(page, view, () => ui.locator("[data-world-fullscreen]").click(), { clockStep: 100 });
  await beginClockedMotion(page, canvas);
  expect((await evidence(scene)).resolution).toMatchObject({ profile: "fullscreen", adaptive: true });
  // Six frames a call under the slow clock. A step takes two: one that asks and one that resizes
  // and draws. At 1.2 s a call, the case took nine to ten minutes on a hosted runner and timed out
  // on a slow one (November 16).
  const advance = async (milliseconds = 600) => {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 200) await page.clock.runFor(200);
  };
  // The lab holds the factor from its first request. On a slow machine the governor finds slow
  // frames and steps down by itself; this case needs every step to be one it asked for.
  await scene.evaluate((element) => element.labScene.stepResolution(1));
  await advance();
  expect((await evidence(scene)).resolution.factor).toBe(1);
  // After every frame the scene draws, copy its canvas over white in the same task. Resizing a
  // canvas clears it, so a resize made after the frame's drawing reads here as pure white, which
  // is what the browser would go on to show.
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window),
      element = document.querySelector("[data-home-desk-scene]"),
      probe = (window.__blankProbe = { frames: 0, blank: 0, sizes: [] }),
      copy = document.createElement("canvas");
    copy.width = 32;
    copy.height = 18;
    const context = copy.getContext("2d", { willReadFrequently: true });
    window.requestAnimationFrame = (callback) =>
      raf((now) => {
        // Only the callback that drew the frame can read it: a WebGL canvas read from any other
        // task has already been handed to the compositor and reads as empty.
        const before = element.getSceneEvidence().frames;
        callback(now);
        if (element.getSceneEvidence().frames === before) return;
        const source = element.querySelector("canvas.home-desk-corner-canvas");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, 32, 18);
        context.drawImage(source, 0, 0, 32, 18);
        const data = context.getImageData(0, 0, 32, 18).data;
        let white = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) white++;
        probe.frames++;
        if (white === 32 * 18) probe.blank++;
        const size = `${source.width}x${source.height}`;
        if (probe.sizes.at(-1) !== size) probe.sizes.push(size);
      });
  });
  await advance();
  const full = await canvas.evaluate((element) => [element.width, element.height]);
  // Down a step and back, each asked for the way the governor asks: at the end of a moving frame.
  for (const factor of [0.8, 1, 0.8, 1]) {
    await scene.evaluate((element, value) => element.labScene.stepResolution(value), factor);
    await advance();
    const state = await evidence(scene);
    expect(state.resolution.factor).toBe(factor);
    expect(state.resolution.history.at(-1)).toMatchObject({ to: factor, reason: "lab" });
    const size = await canvas.evaluate((element) => [element.width, element.height]);
    expect(size[0]).toBeCloseTo(full[0] * factor, -1);
    expect(size[1]).toBeCloseTo(full[1] * factor, -1);
  }
  const probe = await page.evaluate(() => window.__blankProbe);
  await testInfo.attach("resolution-steps", { body: JSON.stringify(probe, null, 2), contentType: "application/json" });
  expect(probe.frames).toBeGreaterThan(8);
  expect(probe.sizes.length, `the canvas changed size four times: ${probe.sizes}`).toBe(5);
  expect(probe.blank, "frames whose canvas was cleared after it was drawn").toBe(0);
  expect(errors).toEqual([]);
});

test("coastal home: composed activities and previews survive clock changes until Now", async ({ page }, testInfo) => {
  const view = await openClockedHome(page);
  const { scene, canvas, ui } = view;
  await explore(ui);
  // These world-space contact bounds describe Lizard's authored proportions.
  // Public arrivals randomize; the animation fixture must remain deterministic.
  await ui.locator("[data-world-avatar]").selectOption("lizard");
  await settleAvatarLoad(ui, page);
  await expect(scene).toHaveAttribute("data-avatar", "lizard");
  for (const activity of ["sleep", "breakfast", "reading", "lunch", "work", "workout", "soak", "dinner", "lounge", "coding"]) {
    await sceneInputFrame(page, view, () => ui.locator("[data-world-activity]").selectOption(activity));
    await expect(scene).toHaveAttribute("data-activity", activity);
    let info = await evidence(scene);
    if (["breakfast", "lunch", "dinner", "lounge"].includes(activity)) {
      // A meal's setting (dining.mjs) streams in after the activity changes, then its first
      // composed frame puts the utensil or glass in the hand. Advance the paused clock until then.
      await expect
        .poll(
          async () => {
            await page.clock.runFor(200);
            info = await evidence(scene);
            return Boolean(info.prop);
          },
          { timeout: sceneWait(60000) }
        )
        .toBe(true);
    }
    expect(info.following).toBe(false);
    expect(info.clockMode).toBe("preview");
    if (activity === "work") {
      expect(info.joints.HandR[1] - info.activityFloor).toBeGreaterThan(0.8);
      expect(info.joints.HandR[1] - info.activityFloor).toBeLessThan(0.96);
      // At the keyboard: the hand reaches forward along Sirui's facing (he types facing the room's -x).
      const forward = [Math.sin(info.actorFacing), Math.cos(info.actorFacing)];
      expect((info.joints.HandR[0] - info.joints.Root[0]) * forward[0] + (info.joints.HandR[2] - info.joints.Root[2]) * forward[1]).toBeGreaterThan(
        0.25
      );
    }
    if (activity === "sleep") expect(info.joints.Root[1] - info.activityFloor).toBeGreaterThan(0.5);
    if (["breakfast", "reading", "lunch", "dinner", "lounge"].includes(activity)) {
      expect(info.prop.ancestorsVisible).toBe(true);
      expect(info.prop.size.every((v) => Number.isFinite(v) && v > 0.002)).toBe(true);
      const gripDistance = Math.hypot(...info.prop.position.map((v, i) => v - info.joints.HandR[i]));
      expect(gripDistance).toBeLessThan(0.18);
    }
    if (["breakfast", "lunch", "dinner"].includes(activity)) {
      expect(Math.abs(info.joints.HandR[0] - info.joints.Head[0])).toBeLessThan(0.13);
      // Keep Lizard's authored mouth-reach bound in the actor frame, including the sunken nook.
      expect(info.joints.HandR[1] - info.actorPosition[1]).toBeGreaterThan(1.03);
    }
    await capture(testInfo, `activity-${activity}`, await canvas.screenshot());
  }
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="onsen"]').click());
  const before = (await evidence(scene)).camera;
  await page.clock.fastForward(60000);
  expect((await evidence(scene)).camera).toEqual(before);
  await expect(scene).toHaveAttribute("data-activity", "coding");
  await sceneInputFrame(page, view, () => ui.locator("[data-world-now]").click());
  expect((await evidence(scene)).following).toBe(true);
  // Friday 17:47: the afternoon's work, before the 18:00 workout.
  await expect(scene).toHaveAttribute("data-activity", "work");
  await expect(scene).toHaveAttribute("data-room", "study");
});

test("coastal home: the study papers are reachable by keyboard and by touching the sheets", async ({ page, hasTouch }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { canvas, ui, scene } = await openHome(page, { time: "2026-10-02T13:20:00-07:00", lab: false, nativeStartup: true });
  const rooms = ui.locator("[data-world-places]");
  const toggle = rooms.locator("summary");
  const links = rooms.getByRole("group", { name: "Papers on the desk" }).getByRole("link");
  const open = ui.locator("[data-world-open-paper]");
  await expect(ui.locator("[data-world-lab]")).toBeHidden();
  await toggle.focus();
  await toggle.press("Enter");
  await expect(links).toHaveText(["DesignWeaver", "What Happened and Why?"]);
  expect(await rooms.locator(".home-world-places-panel").evaluate((panel) => panel.scrollWidth <= panel.clientWidth)).toBe(true);
  await capture(testInfo, "study-papers", await page.screenshot());
  for (const [index, slug] of ["designweaver", "what-happened-and-why"].entries()) {
    await page.keyboard.press("Tab");
    const link = links.nth(index);
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 0.99 });
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await link.evaluate((a) => a.href)).toBe(publicRouteUrl(`/projects/${slug}/`));
  }
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  const box = await canvas.boundingBox();
  const sheets = (await evidence(scene)).targets.filter((target) => target.type === "artifact");
  expect(sheets).toHaveLength(2);
  for (const { x, y, index } of sheets) {
    const position = { x: x * box.width, y: y * box.height };
    if (hasTouch) await canvas.tap({ position });
    else await canvas.click({ position });
    await expect(scene).toHaveAttribute("data-focused-desk-object", `artifact-${index}`);
    await expect(open).toBeVisible();
    await expect(open).toHaveText(index === 0 ? "DesignWeaver →" : "What Happened and Why? →");
    expect(await open.evaluate((a) => a.href)).toBe(publicRouteUrl(index === 0 ? "/projects/designweaver/" : "/projects/what-happened-and-why/"));
    await capture(testInfo, `study-paper-${index}`, await page.screenshot());
    // Stop just before navigation so we can check both links and still close the sheet.
    const visits = await open.evaluate((link) => {
      const results = [];
      for (const ctrlKey of [true, false]) {
        const saved = history.state;
        window.addEventListener(
          "click",
          (event) => {
            results.push(history.state?.coastalRoom ?? null);
            event.preventDefault();
          },
          { once: true }
        );
        link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey }));
        history.replaceState(saved, "");
      }
      return results;
    });
    expect(visits).toEqual([null, "study"]);
    await open.press("Escape");
    await expect(open).toBeHidden();
    await expect(canvas).toBeFocused();
  }
  await toggle.click();
  await rooms.locator('[data-world-destination="supper-gallery"]').click();
  await expect(rooms).not.toHaveAttribute("open");
  await toggle.click();
  await expect(rooms.locator("[data-world-papers]")).toBeHidden();
  expect(errors).toEqual([]);
});

for (const [destination, title, route, fullscreen] of [
  ["onsen", "Light through water", "/projects/light-paths/#light-lab"],
  ["study", "DesignWeaver", "/projects/designweaver/"],
  ["study", "DesignWeaver", "/projects/designweaver/", true],
]) {
  test(`coastal home: Back from ${title} restores its room${fullscreen ? " in full screen" : ""} only for that history entry`, async ({
    page,
    hasTouch,
  }, testInfo) => {
    // Every full-screen frame is large. GitHub's software renderer needed 291 s of the shared 300 s
    // at laptop size on December 31 and ran out at desktop size, with nothing left to go wrong.
    if (fullscreen && (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1")) test.setTimeout(600000);
    const errors = collectRuntimeErrors(page);
    if (fullscreen)
      await page.addInitScript(() => {
        Object.defineProperty(Document.prototype, "fullscreenEnabled", { configurable: true, get: () => false });
      });
    const { ui, stage } = await openHome(page, { time: null, lab: false });
    const rooms = ui.locator("[data-world-places]");
    const toggle = rooms.locator("summary");
    const room = rooms.locator(`[data-world-destination="${destination}"]`);
    const enter = (link) => (hasTouch ? link.tap() : link.click());
    if (fullscreen) {
      await enter(ui.locator("[data-world-fullscreen]"));
      await expect(stage).toHaveAttribute("data-world-fullscreen", /popover|fixed/);
    }
    await enter(toggle);
    await enter(room);
    await expect(room).toHaveAttribute("aria-pressed", "true", { timeout: sceneWait(40000) });
    await enter(toggle);
    const link = rooms.getByRole("link", { name: title });
    if (hasTouch) await link.tap();
    else await link.press("Enter");
    await expect(page).toHaveURL(publicRouteUrl(route));
    if (destination === "onsen") await expect(page.locator("#light-lab-title")).toBeInViewport();
    await page.goBack({ waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "3d");
    await expect(room).toHaveAttribute("aria-pressed", "true", { timeout: sceneWait(110000) });
    await expect(page.locator("[data-home-desk-scene]")).toHaveAttribute("data-scene-state", "ready", { timeout: sceneWait(110000) });
    await capture(testInfo, `return-${destination}`, await page.screenshot());
    expect(await page.evaluate(() => history.state?.coastalRoom)).toBeUndefined();
    if (fullscreen) {
      await expect(stage).toHaveAttribute("data-world-fullscreen", /popover|fixed/);
      const hint = stage.locator(".home-world-hint");
      const space = await hint.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const controls = document.querySelector("[data-home-world-controls]").getBoundingClientRect();
        return Math.min(controls.top - rect.bottom, rect.left, innerWidth - rect.right);
      });
      expect(space, "the ladder hint clears the wrapped controls and both edges").toBeGreaterThan(4);
      await page.goBack();
      await expect(stage).not.toHaveAttribute("data-world-fullscreen");
      await expect(stage).toHaveAttribute("data-desk-mode", "3d");
      await expect(room).toHaveAttribute("aria-pressed", "true");
    }
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
    expect(errors).toEqual([]);
  });
}

test("coastal home: Rooms follows the visitor from the shelves to the coast", async ({ page, hasTouch }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const { ui } = await openHome(page, { time: "2026-10-02T13:20:00-07:00", lab: false, nativeStartup: true });
  const rooms = ui.locator("[data-world-places]");
  const toggle = rooms.locator("summary");
  const links = rooms.locator("a[data-world-craft]:visible, [data-world-craft] a:visible");
  const press = (control) => (hasTouch ? control.tap() : control.click());
  await press(toggle);
  for (const [id, label, href] of [
    ["library", "Paper Constellation", "/publications/#paper-constellation"],
    ["onsen", "Light through water", "/projects/light-paths/#light-lab"],
    ["gym", "Build Rhythm", "/github-activity/"],
    ["outside", "A little La Jolla", "/projects/la-jolla/"],
    ["entrance", "Drive the cliff road", "/projects/not-a-good-driver/#who-can-see-the-turn-coming"],
    ["supper-gallery"],
    ["study"],
  ]) {
    const cell = rooms.locator(`[data-world-destination="${id}"]`);
    await press(cell);
    await expect(rooms).not.toHaveAttribute("open");
    await expect(cell).toHaveAttribute("aria-pressed", "true", { timeout: SCENE_READY_TIMEOUT });
    await press(toggle);
    await expect(rooms.locator("[data-world-papers]")).toBeVisible({ visible: id === "study" });
    const destinations = href ? [[label, href]] : [];
    if (id === "library") destinations.push(["Library clock", "/projects/context-aware-encoding/#what-a-summary-can-hide"]);
    await expect(links).toHaveCount(destinations.length);
    if (!destinations.length) continue;
    for (const [i, [name, path]] of destinations.entries()) {
      const link = links.nth(i);
      await expect(link).toHaveAccessibleName(name);
      expect(await link.evaluate((a) => a.href)).toBe(publicRouteUrl(path));
      // Measure before tabbing. A closed sheet can retain a previous room's scroll offset.
      await expect(link).toBeInViewport({ ratio: 0.99 });
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await toggle.focus();
    for (let i = 0; i < destinations.length; i++) {
      await page.keyboard.press("Tab");
      await expect(links.nth(i)).toBeFocused();
    }
    await capture(testInfo, `room-craft-${id}`, await page.screenshot());
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await press(toggle);
  }
  expect(errors).toEqual([]);
});

test("coastal home: album focus, playback, discovery, mode sharing, and paper navigation", async ({ page, hasTouch }, testInfo) => {
  // Linux software WebGL can spend the five-minute test window on the
  // avatar switch and the four drops alone. Keep the individual state deadlines.
  if (SOFTWARE) test.setTimeout(900000);
  const errors = collectRuntimeErrors(page);
  const { scene, canvas, stage, ui } = await openHome(page, { motion: "no-preference" });
  const player = page.locator(".home-record-player"),
    playerScene = page.locator("[data-home-record-scene]"),
    source = page.locator("[data-home-record-source]");
  await explore(ui);
  await ui.getByText("Albums & research papers", { exact: true }).click();
  const record = ui.locator('[data-world-record="0"]');
  await record.click();
  await expect(scene).toHaveAttribute("data-focused-desk-object", "record-0");
  await record.click();
  await expect(scene).toHaveAttribute("data-record-spinning", "true");
  await page.waitForTimeout(250);
  expect((await playerScene.evaluate((e) => e.getRecordEvidence())).running).toBe(false);
  expect(await player.evaluate((e) => e.inert)).toBe(true);
  await expect(source).toBeHidden();
  await source.evaluate((e) => e.focus({ preventScroll: true }));
  expect(await source.evaluate((e) => e === document.activeElement)).toBe(false);
  await capture(testInfo, "record-caption-hidden-in-3d", await page.locator(".home-hero-media").screenshot());
  await ui.locator("[data-world-avatar]").selectOption("simpsons");
  // The new figure is parsed behind the first view's deferred work, which on a software renderer can
  // outlast the default expect window. Wait on the public loading state as every other avatar choice
  // in this file does; the figure must still be the one chosen.
  await settleAvatarLoad(ui);
  await expect(scene).toHaveAttribute("data-avatar", "simpsons");
  for (let i = 0; i < 4; i++) {
    await canvas.focus();
    await page.keyboard.down("d");
    await page.keyboard.down("d");
    await page.keyboard.up("d");
    await expect(stage).toHaveAttribute("data-dropped-records", Array.from({ length: i + 1 }, (_, index) => index).join(","));
  }
  await expect(stage).toHaveAttribute("data-dropped-records", "0,1,2,3");
  await page.locator('[data-home-desk-mode="2d"]').click();
  await expect(stage.locator("[data-home-record-card]")).toHaveCount(4);
  expect(await player.evaluate((e) => e.inert)).toBe(false);
  await expect(source).toBeHidden();
  // Touch has a separate preview gesture before the desk opens.
  const opener = page.locator("[data-home-record-open]");
  if (hasTouch) {
    await opener.tap();
    await expect(stage).toHaveAttribute("data-record-beat", "preview");
    await expect(source).toBeHidden();
    await opener.tap();
  } else await opener.click();
  await expect(source).toBeVisible();
  if (hasTouch) await opener.tap();
  else await opener.click();
  await expect.poll(() => playerScene.evaluate((e) => e.getRecordEvidence().running)).toBe(false);
  await page.locator('[data-home-desk-mode="3d"]').click();
  expect((await evidence(scene)).avatarId).toBe("simpsons");
  expect((await evidence(scene)).dropped).toEqual([0, 1, 2, 3]);
  await ui.locator('[data-world-paper="0"]').click();
  await expect(scene).toHaveAttribute("data-focused-desk-object", "artifact-0");
  await page.evaluate(() => {
    window.addEventListener("pagehide", () => sessionStorage.setItem("paper-origin", history.state?.coastalRoom), { once: true });
  });
  await ui.locator('[data-world-paper="0"]').click();
  await expect(page).toHaveURL(/\/projects\/designweaver\//);
  expect(await page.evaluate(() => sessionStorage.getItem("paper-origin"))).toBe("study");
  expect(errors).toEqual([]);
});

for (const persisted of [true, false]) {
  test(`coastal home: an initial room load ${persisted ? "survives a persisted return" : "aborts quietly on teardown"}`, async ({
    page,
  }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setSystemTime(new Date("2026-10-01T13:20:00-07:00"));
    let releaseRoom, roomRequested;
    const gate = new Promise((resolve) => (releaseRoom = resolve));
    const request = new Promise((resolve) => (roomRequested = resolve));
    const failed = [];
    page.on("requestfailed", (request) => failed.push(request.url()));
    await page.route("**/models/home/room-study.glb", async (route) => {
      roomRequested();
      await gate;
      await route.continue().catch(() => {});
    });
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      window.__coastalUnavailableEvents = 0;
      document.addEventListener("home-scene-unavailable", () => window.__coastalUnavailableEvents++);
    });
    await page.locator('[data-home-desk-mode="3d"]').click();
    await request;
    const scene = page.locator("[data-home-desk-scene]"),
      stage = page.locator("[data-home-artifact-stage]");
    await expect.poll(() => evidence(scene).then((e) => e.actorCount), { timeout: SCENE_READY_TIMEOUT }).toBe(1);
    const before = await evidence(scene);
    await expect(scene).toHaveAttribute("data-scene-state", "loading");
    await page.evaluate((persisted) => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted }));
      if (persisted) window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    }, persisted);
    releaseRoom();
    if (persisted) {
      await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
      await expect(stage).toHaveAttribute("data-desk-mode", "3d");
      await expect(scene.locator("canvas:not(.home-world-dissolve)")).toHaveCount(1);
      const after = await evidence(scene);
      expect(after.actorCount).toBe(1);
      expect(after.avatarId).toBe(before.avatarId);
      expect(after.currentRecord).toBe(before.currentRecord);
      expect(failed.some((url) => url.includes("room-study.glb"))).toBe(false);
      await capture(testInfo, "initial-load-cached-return", await page.locator(".home-hero-media").screenshot());
    } else {
      await expect(scene.locator("canvas")).toHaveCount(0);
      await expect.poll(() => failed.some((url) => url.includes("room-study.glb"))).toBe(true);
      await page.waitForTimeout(250);
      expect(await scene.evaluate((e) => Boolean(e.getSceneEvidence))).toBe(false);
    }
    expect(await page.evaluate(() => window.__coastalUnavailableEvents)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("coastal home: the gym frames the face and full exercise poses, then restores the normal lens", async ({ page }, testInfo) => {
  // Four complete poses plus fourteen actual orbit frames remain one proof.
  // This allowance is software fixture capacity, not an application speedup.
  if (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1") test.setTimeout(1200000);
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-10-15T13:20:00-07:00" });
  const { scene, canvas, ui } = view;
  const gym = await gymSession("2026-10-15", 1080);
  // The workout uses the occupied room's composition, including during rest.
  const { roomArrival } = await import(pathToFileURL(path.resolve(__dirname, "../../assets/js/home-scene/hour-shots.mjs")).href);
  const gymFov = roomArrival("gym", "gym").fov;
  await explore(ui);
  await ui.locator("[data-world-avatar]").selectOption("ghibli");
  await settleAvatarLoad(ui, page);
  await expect(scene).toHaveAttribute("data-avatar", "ghibli");
  await canvas.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(ui.locator("[data-world-pause]")).toBeEnabled();
  await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
  // Every tested pose resets its sequence below. Keep the 1.4 s setup
  // advance while paused instead of rendering a discarded moving warm-up.
  await page.clock.runFor(1400);
  const rows = [];
  const first = (kind, lift) => gym.info.timeline.segments.find((segment) => segment.kind === kind && segment.lift === lift && !segment.warmup);
  const moments = [
    gym.steady(first("set", "squat").start, (pose) => pose.lift?.name === "squat" && pose.segment === "set", 1),
    gym.steady(first("superset", "pullup").start, (pose) => pose.lift?.name === "pullup" && pose.rep != null, 1),
    gym.steady(first("superset", "dip").start, (pose) => pose.lift?.name === "dip" && pose.rep != null, 1),
    gym.steady(first("set", "squat").end + 30, (pose) => pose.phase === "rest" && pose.clip === "idle", 1),
  ];
  for (const seconds of moments) {
    const phase = gym.poseAt(seconds + 0.6).phase;
    // Set the clock to the session's minute while paused, then advance the actual rig to the
    // second. The routine arrives in the gym without a journey from another room.
    const minute = 1080 + Math.floor(seconds / 60);
    await ui.locator("[data-world-time]").fill(String(minute));
    await ui.locator('[data-world-room="gym"]').click();
    const sequenceBaseline = (await evidence(scene)).animationSeconds;
    // Scrolling the controls can suspend a mobile canvas. Sample the first
    // rendered frame that advances the rig and subtract its actual advance.
    const resumed = await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click(), {
      acceptFrame: (state) => state.animationSeconds > sequenceBaseline,
    });
    const resumedAdvance = resumed.animationSeconds - sequenceBaseline;
    const targetAdvance = seconds - (minute - 1080) * 60 + 0.6;
    expect(resumedAdvance).toBeLessThan(targetAdvance);
    await page.clock.fastForward((targetAdvance - resumedAdvance) * 1000);
    await page.clock.runFor(100);
    await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
    const pose = await evidence(scene);
    expect(pose.activityPhase).toBe(phase);
    expect(pose.cameraFov).toBe(gymFov);
    const framed = await scene.evaluate(async (element, moduleUrl) => {
      const state = element.getSceneEvidence(),
        THREE = await import(moduleUrl),
        camera = new THREE.PerspectiveCamera(state.cameraFov, state.canvasWidth / state.canvasHeight, 0.05, 300);
      camera.position.fromArray(state.camera);
      camera.lookAt(new THREE.Vector3(...state.target));
      camera.updateMatrixWorld(true);
      return Object.fromEntries(
        ["Head", "HandL", "HandR", "FootL", "FootR"].map((name) => {
          const p = new THREE.Vector3(...state.joints[name]).project(camera);
          return [name, { x: (p.x + 1) / 2, y: (1 - p.y) / 2, depth: p.z }];
        })
      );
    }, publicRouteUrl("/assets/js/three.module.min.js"));
    fs.writeFileSync(
      testInfo.outputPath(`framing-${phase.replace(/[^a-z0-9]+/gi, "-")}.json`),
      JSON.stringify(
        {
          seconds,
          phase,
          sampling: { sequenceBaseline, resumedAdvance, targetAdvance, animationSeconds: pose.animationSeconds },
          camera: pose.camera,
          target: pose.target,
          fov: pose.cameraFov,
          framed,
          joints: pose.joints,
        },
        null,
        2
      )
    );
    for (const point of Object.values(framed)) {
      expect(point.x).toBeGreaterThan(0.075);
      expect(point.x).toBeLessThan(0.925);
      expect(point.y).toBeGreaterThan(0.075);
      expect(point.y).toBeLessThan(0.925);
      expect(point.depth).toBeLessThan(1);
    }
    const toCamera = [pose.camera[0] - pose.joints.Head[0], pose.camera[2] - pose.joints.Head[2]];
    const front = (Math.sin(pose.actorFacing) * toCamera[0] + Math.cos(pose.actorFacing) * toCamera[1]) / Math.hypot(...toCamera);
    expect(front).toBeGreaterThan(0.25);
    const image = await canvas.screenshot({ path: testInfo.outputPath(`gym-${phase.replace(/[^a-z0-9]+/gi, "-")}.png`) });
    const metrics = screenshotMetrics(image);
    expect(metrics.uniqueColors).toBeGreaterThan(60);
    expect(metrics.luminanceVariance).toBeGreaterThan(80);
    rows.push({ seconds, phase, pose, framed });
  }
  const beforeDrag = await canvas.screenshot();
  const orbitRows = [{ key: "arrival", state: await evidence(scene) }];
  for (const key of [
    "ArrowLeft",
    "ArrowLeft",
    "ArrowLeft",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
    "ArrowLeft",
    "ArrowLeft",
    "ArrowLeft",
    "ArrowLeft",
  ]) {
    await canvas.press(key);
    await page.clock.runFor(100);
    const state = await evidence(scene),
      previous = orbitRows.at(-1).state;
    expect(state.framePending).toBe(false);
    const displacement = Math.hypot(...state.camera.map((v, index) => v - previous.camera[index]));
    orbitRows.push({ key, displacement, state });
    fs.writeFileSync(testInfo.outputPath("gym-orbit-continuity.json"), JSON.stringify(orbitRows, null, 2));
    if (displacement >= 1.5) await canvas.screenshot({ path: testInfo.outputPath("gym-orbit-jump.png") });
    expect(displacement).toBeLessThan(1.5);
    if (orbitRows.length === 7) {
      expect(state.cameraOrbit.radius).toBeCloseTo(orbitRows[0].state.cameraOrbit.radius, 8);
      expect(state.cameraOrbit.yaw).toBeCloseTo(orbitRows[0].state.cameraOrbit.yaw, 8);
    }
  }
  await canvas.press("ArrowLeft");
  await page.clock.runFor(100);
  const afterDrag = await canvas.screenshot({ path: testInfo.outputPath("gym-orbit.png") });
  expect(screenshotDiffRatio(beforeDrag, afterDrag)).toBeGreaterThan(0.01);
  await ui.locator('[data-world-room="gym"]').click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  const beforeZoom = await canvas.screenshot();
  await canvas.press("+");
  await page.clock.runFor(100);
  const afterZoom = await canvas.screenshot({ path: testInfo.outputPath("gym-zoom.png") });
  expect(screenshotDiffRatio(beforeZoom, afterZoom)).toBeGreaterThan(0.01);
  await ui.locator('[data-world-room="study"]').click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  // Back in the study, its own authored lens.
  expect((await evidence(scene)).cameraFov).toBe(gym.config.rooms.find((r) => r.id === "study").camera.fov ?? 38);
  await page.locator("[data-world-view]").click();
  await page.clock.runFor(100);
  expect((await evidence(scene)).cameraFov).toBe(38);
  fs.writeFileSync(testInfo.outputPath("gym-framing.json"), JSON.stringify({ rows, errors }, null, 2));
  expect(errors).toEqual([]);
});

async function openTrainingScreenHome(page, testInfo) {
  const gym = await gymSession("2026-10-15", 1110, { force: true });
  const working = gym.info.timeline.segments.find((segment) => segment.kind === "set" && !segment.warmup && segment.set === 2);
  const pinned = Date.parse("2026-10-15T18:00:00-07:00") + (working.start + 0.5) * 1000;
  await preparePage(page, "light");
  // Functional fixture: pin the authored session through Date alone. RAF and
  // performance.now remain native; this case makes no frame-rate claim.
  await page.addInitScript((fixed) => {
    const NativeDate = Date;
    window.Date = new Proxy(NativeDate, {
      construct(target, args) {
        return Reflect.construct(target, args.length ? args : [fixed]);
      },
      get(target, key) {
        return key === "now" ? () => fixed : Reflect.get(target, key);
      },
    });
  }, pinned);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/") + "?scene-lab=1", { waitUntil: "domcontentloaded" });
  const touch = Boolean(testInfo.project.use.isMobile),
    activate = (locator) => (touch ? locator.tap() : locator.click());
  await activate(page.locator('[data-home-desk-mode="3d"]'));
  const scene = page.locator("[data-home-desk-scene]"),
    canvas = scene.locator(SCENE_CANVAS),
    ui = page.locator("[data-home-world-controls]"),
    stage = page.locator("[data-home-artifact-stage]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  await activate(ui.locator("[data-world-places] summary"));
  await activate(ui.locator('[data-world-destination="gym"]'));
  await expect(scene).toHaveAttribute("data-room", "gym");
  return {
    gym,
    scene,
    canvas,
    ui,
    stage,
    activate,
    touch,
    fixture: { dateKey: "2026-10-15", pinnedTimestamp: Math.trunc(pinned), sessionSeconds: working.start + 0.5 },
  };
}

async function trainingPanelFits(dialog, page) {
  const fit = await dialog.evaluate((element) => {
    const panel = element.querySelector(".home-training-panel"),
      old = panel.scrollTop;
    panel.scrollTop = panel.scrollHeight;
    const last = panel.lastElementChild.getBoundingClientRect(),
      bounds = panel.getBoundingClientRect();
    const result = {
      dialog: element.getBoundingClientRect().toJSON(),
      panel: bounds.toJSON(),
      last: last.toJSON(),
      background: getComputedStyle(element).backgroundColor.match(/\d+/g).slice(0, 3).map(Number),
    };
    panel.scrollTop = old;
    return result;
  });
  expect(fit.dialog.y).toBeGreaterThanOrEqual(0);
  expect(fit.dialog.bottom).toBeLessThanOrEqual(page.viewportSize().height + 1);
  expect(fit.last.bottom).toBeLessThanOrEqual(fit.panel.bottom + 1);
  expect(fit.last.bottom).toBeGreaterThan(fit.panel.top);
  return fit;
}

function trainingPanelPixelFit(buffer, fit, viewport) {
  const png = PNG.sync.read(buffer),
    scale = png.width / viewport.width;
  const y = Math.round((fit.dialog.y + 4) * scale),
    left = Math.round((fit.dialog.x + fit.dialog.width * 0.2) * scale),
    right = Math.round((fit.dialog.x + fit.dialog.width * 0.8) * scale);
  let matching = 0;
  for (let x = left; x < right; x++) {
    const i = (y * png.width + x) * 4;
    if (fit.background.every((v, c) => Math.abs(png.data[i + c] - v) <= 1)) matching++;
  }
  expect(matching / (right - left), "the panel must paint at its measured viewport location").toBeGreaterThan(0.8);
  return { y, left, right, matching, expected: fit.background };
}

test("coastal gym: the digital screen shows the dated training record, not a live session", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page),
    { scene, canvas, ui, stage, activate, touch, fixture } = await openTrainingScreenHome(page, testInfo);
  const beforeClock = await page.evaluate(() => ({ dateNow: Date.now(), performanceNow: performance.now() }));
  const before = await evidence(scene),
    target = before.targets.find((p) => p.type === "training-screen"),
    box = await canvas.boundingBox();
  expect(before.gym.screen).toMatchObject({ width: 2048, height: 1392, selfLit: true, emissiveOnlyAppearance: true });
  expect(before.gym.screen.diffuse.every((v) => v < 0.004)).toBe(true);
  expect(target.x).toBeGreaterThan(0);
  expect(target.x).toBeLessThan(1);
  expect(target.y).toBeGreaterThan(0);
  expect(target.y).toBeLessThan(1);
  const point = { x: box.x + target.x * box.width, y: box.y + target.y * box.height };
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  const dialog = page.locator("[data-training-dialog]");
  await expect(dialog).toBeVisible();
  const embeddedFit = await trainingPanelFits(dialog, page);
  await expect(dialog.locator("[data-training-close]")).toBeFocused();
  await expect(dialog.locator(".home-training-caption")).toHaveText("Training maxes, lb");
  await expect(dialog.locator(".home-training-maxes li")).toHaveCount(4);
  await expect(dialog.locator(".home-training-maxes li").nth(2)).toContainText("235");
  await expect(dialog.locator(".home-training-maxes svg[role=img]")).toHaveCount(4);
  await expect(dialog.locator(".home-training-note")).toContainText("Last logged Oct 15, 2026");
  await expect(dialog).not.toContainText(/house session|working set/i);
  await capture(testInfo, "training-record", await dialog.screenshot());
  // A large texture remains unchanged while real subsequent animation frames run.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const active = await evidence(scene);
  await expect.poll(async () => (await evidence(scene)).frames, { timeout: sceneWait(60000) }).toBeGreaterThan(active.frames + 5);
  const animated = await evidence(scene);
  expect(animated.gym.screen.uploads).toBe(active.gym.screen.uploads);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const contactBefore = await evidence(scene),
    contactBeforeClock = await page.evaluate(() => ({ dateNow: Date.now(), performanceNow: performance.now() }));
  await dialog.locator("[data-training-close]").focus();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(canvas).toBeFocused();
  const after = await evidence(scene);
  const afterClock = await page.evaluate(() => ({ dateNow: Date.now(), performanceNow: performance.now() }));
  expect(beforeClock.dateNow).toBe(fixture.pinnedTimestamp);
  expect(afterClock.dateNow).toBe(beforeClock.dateNow);
  expect(after.currentRoom).toBe(before.currentRoom);
  // Compare UI actions at matched paused physical/session times. The deliberate
  // live interval above also advances the authored finger clip; retain it separately.
  const contactDelta = { bars: {}, joints: {} };
  expect(after.animationSeconds).toBe(contactBefore.animationSeconds);
  for (const [station, bar] of Object.entries(contactBefore.gym.bars)) {
    const next = after.gym.bars[station];
    expect(next.weight).toBe(bar.weight);
    expect(next.held).toBe(bar.held);
    contactDelta.bars[station] = Math.hypot(...next.position.map((v, i) => v - bar.position[i]));
    expect(contactDelta.bars[station]).toBeLessThan(0.000001);
  }
  expect(after.gym.incline).toBe(contactBefore.gym.incline);
  expect(after.actorPosition).toEqual(contactBefore.actorPosition);
  for (const [joint, position] of Object.entries(contactBefore.joints)) {
    contactDelta.joints[joint] = Math.hypot(...after.joints[joint].map((v, i) => v - position[i]));
    expect(contactDelta.joints[joint]).toBeLessThan(0.000001);
  }
  // The keyboard/touch alternative works in the same full-screen stage.
  await activate(ui.locator("[data-world-fullscreen]"));
  await activate(ui.locator("[data-world-training]"));
  await expect(dialog).toBeVisible();
  const fullscreenFit = await trainingPanelFits(dialog, page);
  const fullscreenPicture = await page.screenshot(),
    fullscreenPixels = trainingPanelPixelFit(fullscreenPicture, fullscreenFit, page.viewportSize());
  await capture(testInfo, "training-fullscreen", fullscreenPicture);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(stage).toHaveClass(/is-world-immersive/);
  await expect(ui.locator("[data-world-training]")).toBeFocused();
  await page.locator("[data-world-exit]").click();
  expect(errors).toEqual([]);
  fs.writeFileSync(
    testInfo.outputPath("training-screen.json"),
    JSON.stringify(
      {
        fixture,
        beforeClock,
        contactBeforeClock,
        afterClock,
        before,
        active,
        animated,
        contactBefore,
        after,
        contactDelta,
        embeddedFit,
        fullscreenFit,
        fullscreenPixels,
        errors,
      },
      null,
      2
    )
  );
});

test("coastal gym: the training dialog releases held walk input while gravity continues", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page),
    { scene, canvas, ui, stage, activate } = await openTrainingScreenHome(page, testInfo);
  await activate(ui.locator("[data-world-fullscreen]"));
  await expect.poll(async () => (await evidence(scene)).walk?.ready, { timeout: sceneWait(90000) }).toBe(true);
  await activate(page.locator("[data-world-walk]"));
  await expect.poll(async () => (await evidence(scene)).walk?.active).toBe(true);
  await expect.poll(async () => (await evidence(scene)).walk?.transition).toBe(false);
  const dialog = page.locator("[data-training-dialog]"),
    rows = [];
  await canvas.focus();
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await evidence(scene)).walk.keys).toContain("KeyW");
  await activate(ui.locator("[data-world-training]"));
  await expect(dialog).toBeVisible();
  const held = await evidence(scene);
  rows.push({ phase: "held-key-open", walk: held.walk });
  expect(held.walk).toMatchObject({ active: true, inputSuspended: true, keys: [], velocity: [0, 0], locked: false });
  // A busy renderer can defer the native close notification. Keep that
  // notification queued while the real Escape action and fresh input run.
  await dialog.evaluate((element) => {
    element.addEventListener(
      "close",
      (event) => {
        window.__trainingPendingNativeClose = event.isTrusted;
        event.stopImmediatePropagation();
      },
      { capture: true, once: true }
    );
  });
  await page.keyboard.press("Escape");
  await expect(stage).toHaveClass(/is-world-immersive/);
  expect((await evidence(scene)).walk.inputSuspended).toBe(false);
  await canvas.focus();
  await page.keyboard.down("KeyW"); // still held: this is an actual repeat, not a fresh press
  expect((await evidence(scene)).walk.keys).toEqual([]);
  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await evidence(scene)).walk.keys).toContain("KeyW");
  await page.keyboard.up("KeyW");
  await page.waitForFunction(() => window.__trainingPendingNativeClose === true, null, { timeout: SCENE_READY_TIMEOUT });
  await canvas.focus();
  await page.keyboard.down("KeyW");
  await dialog.evaluate((element) => element.dispatchEvent(new Event("close")));
  await expect(canvas).toBeFocused();
  expect((await evidence(scene)).walk.keys).toContain("KeyW");
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(100);
  // Date is pinned, but a real Space jump still follows native RAF gravity under the dialog.
  await canvas.focus();
  // Observe the real jump in the renderer; a CDP round trip can span the whole flight.
  await scene.evaluate((element) => {
    const trigger = document.querySelector("[data-home-world-controls] [data-world-training]");
    const before = element.getSceneEvidence().walk.jumps;
    const expires = performance.now() + 30000;
    window.__trainingAirborne = null;
    function observe() {
      const current = element.getSceneEvidence();
      if (current.walk.jumps > before && !current.walk.grounded) {
        trigger.click();
        window.__trainingAirborne = { started: before, beforeOpen: current.walk, walk: element.getSceneEvidence().walk };
      } else if (performance.now() < expires) {
        requestAnimationFrame(observe);
      }
    }
    requestAnimationFrame(observe);
  });
  await page.keyboard.press("Space");
  await page.waitForFunction(() => Boolean(window.__trainingAirborne), null, { timeout: sceneWait(30000) });
  const airborne = await page.evaluate(() => window.__trainingAirborne);
  await expect(dialog).toBeVisible();
  expect(airborne.beforeOpen).toMatchObject({ grounded: false, inputSuspended: false });
  expect(airborne.walk).toMatchObject({ jumps: airborne.started + 1, grounded: false, inputSuspended: true });
  rows.push({ phase: "airborne-open", walk: airborne.walk });
  await expect.poll(async () => (await evidence(scene)).walk.grounded, { timeout: sceneWait(30000) }).toBe(true);
  const landed = await evidence(scene);
  rows.push({ phase: "landed-with-dialog", walk: landed.walk });
  expect(landed.walk.verticalVelocity).toBe(0);
  expect(landed.walk.inputSuspended).toBe(true);
  expect(landed.walk.active).toBe(true);
  await page.keyboard.press("Escape");
  // Controlled standard-gamepad input uses the real gamepad reader and frame loop.
  await page.evaluate(() => {
    window.__trainingPad = {
      axes: [0, -0.7, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      mapping: "standard",
      connected: true,
    };
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [window.__trainingPad] });
  });
  await canvas.focus();
  await page.keyboard.press("Home");
  // The software renderer may have a walk frame in flight while the pad connects.
  // Observe its input on the page without transferring the entire scene each poll.
  const waitForPadState = (field, expected) =>
    page.waitForFunction(
      ({ field, expected }) => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk[field] === expected,
      { field, expected },
      { timeout: SCENE_READY_TIMEOUT }
    );
  await waitForPadState("gamepads", 1);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await waitForPadState("padNeedsNeutral", true);
  const released = (await evidence(scene)).walk.position;
  await page.waitForTimeout(180);
  expect((await evidence(scene)).walk.position).toEqual(released);
  await page.evaluate(() => {
    window.__trainingPad.axes = [0, 0, 0, 0];
  });
  await waitForPadState("padNeedsNeutral", false);
  await page.evaluate(() => {
    window.__trainingPad.axes = [0, -0.7, 0, 0];
  });
  await page.keyboard.press("t");
  await expect(dialog).toBeVisible();
  const padOpen = await evidence(scene);
  rows.push({ phase: "held-pad-open", walk: padOpen.walk });
  expect(padOpen.walk.inputSuspended).toBe(true);
  await page.keyboard.press("Escape");
  await waitForPadState("padNeedsNeutral", true);
  const p0 = (await evidence(scene)).walk.position;
  await page.waitForTimeout(150);
  expect((await evidence(scene)).walk.position).toEqual(p0);
  await page.evaluate(() => {
    window.__trainingPad.axes = [0, 0, 0, 0];
  });
  await waitForPadState("padNeedsNeutral", false);
  await page.evaluate(() => {
    window.__trainingPad.axes = [0, 0, 0.7, 0];
  });
  const yaw = (await evidence(scene)).walk.yaw;
  const padProgress = [];
  await expect
    .poll(
      async () => {
        const state = await evidence(scene);
        padProgress.push({ at: Date.now(), frame: state.frames, framePending: state.framePending, walk: state.walk });
        fs.writeFileSync(testInfo.outputPath("training-pad-progress.json"), JSON.stringify(padProgress, null, 2));
        return state.walk.yaw;
      },
      { timeout: SCENE_READY_TIMEOUT }
    )
    .not.toBe(yaw);
  await page.evaluate(() => {
    window.__trainingPad.connected = false;
  });
  if (testInfo.project.use.isMobile && testInfo.project.use.browserName !== "webkit") {
    const cdp = await page.context().newCDPSession(page),
      stick = await page.locator('[data-world-stick="move"]').boundingBox();
    expect(stick).not.toBeNull();
    const x = stick.x + stick.width / 2,
      y = stick.y + stick.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ id: 1, x, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ id: 1, x, y: y - 30 }] });
    await canvas.focus();
    await page.keyboard.press("t");
    await expect(dialog).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect(page.locator("[data-world-sticks]")).toBeHidden();
    expect((await evidence(scene)).walk.velocity).toEqual([0, 0]);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.keyboard.press("Escape");
    await expect(page.locator(".home-world-sticks")).toBeVisible();
    await cdp.detach();
  }
  await activate(ui.locator("[data-world-training]"));
  const walkFit = await trainingPanelFits(dialog, page),
    walkPicture = await page.screenshot(),
    walkPixels = trainingPanelPixelFit(walkPicture, walkFit, page.viewportSize());
  await capture(testInfo, "training-walk-dialog", walkPicture);
  await page.keyboard.press("Escape");
  await expect(stage).toHaveClass(/is-world-walking/);
  await page.locator("[data-world-exit]").click();
  await expect(stage).not.toHaveClass(/is-world-immersive/);
  expect(errors).toEqual([]);
  fs.writeFileSync(testInfo.outputPath("training-walk-input.json"), JSON.stringify({ rows, walkFit, walkPixels, errors }, null, 2));
});

for (const activity of ["breakfast", "workout"]) {
  test(`coastal home: ${activity} choreography resumes through visibility and mode recovery`, async ({ page }, testInfo) => {
    // Linux takes 124 s for the original 2 s warm-up and 38–44 s per
    // 700 ms recovery sample. Retain all four modes and the 10 Hz frames.
    if (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1") test.setTimeout(600000);
    const errors = collectRuntimeErrors(page);
    const { scene, canvas, ui } = await openClockedHome(page, { time: "2026-10-02T11:45:00-07:00" });
    // Asking for training runs a session half an hour in; aim at a steady rest between sets.
    const gym = activity === "workout" ? await gymSession("2026-10-02", 1110, { force: true }) : null;
    const start = gym ? (gym.info.minute - gym.info.window[0]) * 60 : 0;
    const rest = gym ? gym.steady(start + 10, (pose) => pose.phase === "rest" && pose.clip === "idle", 8) : 0;
    await explore(ui);
    await ui.locator("[data-world-avatar]").selectOption("ghibli");
    await settleAvatarLoad(ui, page);
    await expect(scene).toHaveAttribute("data-avatar", "ghibli");
    await ui.locator("[data-world-activity]").selectOption(activity);
    await canvas.scrollIntoViewIfNeeded();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.runFor(2000);
    await page.clock.fastForward(activity === "breakfast" ? 43000 : Math.round((rest - start - 2.7) * 1000));
    await page.clock.runFor(700);
    const expectedPhase = activity === "breakfast" ? "coffee by the ocean" : "rest";
    await expect.poll(async () => (await evidence(scene)).activityPhase).toBe(expectedPhase);
    const before = await evidence(scene);
    await canvas.screenshot({ path: testInfo.outputPath("before-recovery.png") });
    const samples = [];
    for (const recovery of ["offscreen", "mode", "hidden", "retained"]) {
      const frozen = await evidence(scene);
      if (recovery === "offscreen") {
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
        await page.clock.runFor(1000);
        expect((await evidence(scene)).animationSeconds).toBe(frozen.animationSeconds);
        await canvas.scrollIntoViewIfNeeded();
      } else if (recovery === "mode") {
        await page.locator('[data-home-desk-mode="2d"]').click();
        await page.clock.runFor(1000);
        expect((await evidence(scene)).animationSeconds).toBe(frozen.animationSeconds);
        await page.locator('[data-home-desk-mode="3d"]').click();
        await canvas.scrollIntoViewIfNeeded();
      } else if (recovery === "hidden") {
        await page.evaluate(() => {
          Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
          document.dispatchEvent(new Event("visibilitychange"));
        });
        await page.clock.runFor(1000);
        expect((await evidence(scene)).animationSeconds).toBe(frozen.animationSeconds);
        await page.evaluate(() => {
          delete document.hidden;
          document.dispatchEvent(new Event("visibilitychange"));
        });
      } else {
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
        await page.clock.runFor(1000);
        expect((await evidence(scene)).animationSeconds).toBe(frozen.animationSeconds);
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
      }
      await page.clock.runFor(700);
      const after = await evidence(scene);
      samples.push({ recovery, before: frozen, after });
      await canvas.screenshot({ path: testInfo.outputPath(`after-${recovery}.png`) });
      fs.writeFileSync(testInfo.outputPath("activity-continuity.json"), JSON.stringify({ activity, before, samples, errors }, null, 2));
      expect(after.activityPhase).toBe(expectedPhase);
      expect(after.activity).toBe(activity);
      expect(after.traveling).toBe(false);
      expect(after.animationSeconds - frozen.animationSeconds).toBeLessThan(1);
      expect(after.cupOwner).toBe(before.cupOwner);
      expect(after.weightOwner).toBe(before.weightOwner);
      expect(after.joints.Root).toEqual(before.joints.Root);
    }
    expect(errors).toEqual([]);
  });
}

for (const activity of ["breakfast", "workout"]) {
  test(`coastal home: pausing ${activity} keeps the held object and resumes its phase`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    // Friday 2026-10-16 is a bench and press day whose second lift supersets with curls.
    const day = activity === "breakfast" ? "2026-10-02" : "2026-10-16";
    const { scene, canvas, ui } = await openClockedHome(page, { time: `${day}T11:45:00-07:00` });
    const gym = activity === "workout" ? await gymSession(day, 1080) : null;
    const curls = gym
      ? gym.steady(
          gym.info.timeline.segments.find((s) => s.kind === "superset" && s.lift === "curl").start,
          (pose) => pose.dumbbells === "hands" && pose.rep != null,
          3
        )
      : 0;
    const minute = 1080 + Math.floor(curls / 60);
    await explore(ui);
    await ui.locator("[data-world-avatar]").selectOption("ghibli");
    await settleAvatarLoad(ui, page);
    await expect(scene).toHaveAttribute("data-avatar", "ghibli");
    if (gym) await ui.locator("[data-world-time]").fill(String(minute));
    else await ui.locator("[data-world-activity]").selectOption(activity);
    await canvas.scrollIntoViewIfNeeded();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.runFor(2000);
    await page.clock.fastForward(activity === "breakfast" ? 43000 : Math.round((curls - (minute - 1080) * 60 - 2.7) * 1000));
    await page.clock.runFor(700);
    const before = await evidence(scene);
    const key = activity === "breakfast" ? "cupPosition" : "weightPosition";
    const owner = activity === "breakfast" ? "cupOwner" : "weightOwner";
    expect(before[owner]).toBe("hand");
    await canvas.screenshot({ path: testInfo.outputPath("before-pause.png") });
    await ui.locator("[data-world-pause]").click();
    await canvas.scrollIntoViewIfNeeded();
    await page.clock.runFor(500);
    const paused = await evidence(scene);
    await canvas.screenshot({ path: testInfo.outputPath("paused.png") });
    fs.writeFileSync(testInfo.outputPath("held-object-pause.json"), JSON.stringify({ activity, before, paused, errors }, null, 2));
    expect(paused.activityPhase).toBe(before.activityPhase);
    expect(paused[owner]).toBe("hand");
    expect(paused[key]).toEqual(before[key]);
    expect(paused.joints.HandR).toEqual(before.joints.HandR);
    expect(paused.animationSeconds).toBe(before.animationSeconds);
    await ui.locator("[data-world-pause]").click();
    await canvas.scrollIntoViewIfNeeded();
    await page.clock.runFor(500);
    const resumed = await evidence(scene);
    fs.writeFileSync(testInfo.outputPath("held-object-pause.json"), JSON.stringify({ activity, before, paused, resumed, errors }, null, 2));
    expect(resumed.activityPhase).toBe(before.activityPhase);
    expect(resumed[owner]).toBe("hand");
    expect(resumed.animationSeconds - before.animationSeconds).toBeLessThan(0.6);
    // The coffee cup now rides in the fingers by its handle (dining.mjs), so its centre sits a
    // hand's width from the wrist joint; a weight's grip stays at the palm.
    expect(Math.hypot(...resumed[key].map((v, i) => v - resumed.joints.HandR[i]))).toBeLessThan(activity === "breakfast" ? 0.14 : 0.07);
    await ui.locator("[data-world-pause]").click();
    await ui.locator("[data-world-activity]").selectOption("reading");
    await canvas.scrollIntoViewIfNeeded();
    await page.clock.runFor(100);
    const composed = await evidence(scene);
    const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../assets/models/home/manifest.json"), "utf8"));
    const rest = activity === "breakfast" ? config.equipment.coffee.cup : config.equipment.gym.dumbbells.pair[0];
    expect(composed.activity).toBe("reading");
    expect(composed[owner]).toBe(activity === "breakfast" ? "counter" : "rack");
    expect(composed[key]).toEqual(rest);
    fs.writeFileSync(testInfo.outputPath("held-object-pause.json"), JSON.stringify({ activity, before, paused, resumed, composed, errors }, null, 2));
    expect(errors).toEqual([]);
  });
}

test("coastal home: recovery preserves a stair journey and composes a changed clock activity", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  const view = await openClockedHome(page, { time: "2026-09-11T19:00:00-07:00" }),
    { scene, canvas, ui } = view;
  await explore(ui);
  // This Friday's live session is still in the gym at 19:00 and finishes at 19:18.
  // Now intentionally composes the current activity. Use it before the boundary;
  // only the ordinary 30-second clock refresh should begin the later stair journey.
  await sceneInputFrame(page, view, () => ui.locator("[data-world-now]").click());
  await expect(scene).toHaveAttribute("data-activity", "workout");
  await beginClockedMotion(page, canvas);
  const departure = await evidence(scene);
  expect(departure.clockMode).toBe("now");
  expect(departure.traveling).toBe(false);
  await page.clock.setSystemTime(new Date("2026-09-11T20:00:01-07:00"));
  await page.clock.fastForward(30001);
  await expect(scene).toHaveAttribute("data-animation", "walk");
  await page.clock.runFor(100);
  const boundary = await evidence(scene);
  expect(boundary.activity).toBe("soak");
  expect(boundary.clockMode).toBe("now");
  expect(boundary.traveling).toBe(true);
  let walking = await evidence(scene);
  // The supported gait now reaches this staircase after about 27 seconds.
  // Observe within the actual journey duration instead of assuming the old
  // 20-second window covers a stair. Keep the same on-stair recovery proof.
  const samples = [walking],
    journeySteps = Math.ceil(walking.navigation.duration / 0.5) + 2;
  for (let i = 0; i < journeySteps && !(walking.navigation?.position[1] > 0.45 && walking.navigation.position[1] < 2); i++) {
    await page.clock.fastForward(500);
    walking = await evidence(scene);
    samples.push(walking);
  }
  fs.writeFileSync(testInfo.outputPath("stair-approach.json"), JSON.stringify({ departure, boundary, samples }, null, 2));
  expect(walking.traveling).toBe(true);
  expect(walking.navigation.position[1]).toBeGreaterThan(0.45);
  expect(walking.navigation.position[1]).toBeLessThan(2);
  await explore(page.locator("[data-home-world-controls]"));
  await page.locator("[data-world-pause]").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(1000);
  const pausedJourney = await evidence(scene);
  expect(pausedJourney.traveling).toBe(true);
  expect(pausedJourney.navigation.position).toEqual(walking.navigation.position);
  expect(pausedJourney.animationSeconds).toBe(walking.animationSeconds);
  await page.locator("[data-world-pause]").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  walking = await evidence(scene);
  await canvas.screenshot({ path: testInfo.outputPath("before-stair-recovery.png") });
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  await page.clock.runFor(1000);
  expect((await evidence(scene)).animationSeconds).toBe(walking.animationSeconds);
  await canvas.scrollIntoViewIfNeeded();
  await page.clock.runFor(100);
  const resumed = await evidence(scene);
  fs.writeFileSync(testInfo.outputPath("journey-continuity.json"), JSON.stringify({ departure, boundary, walking, resumed }, null, 2));
  expect(resumed.traveling).toBe(true);
  expect(resumed.navigation.progress).toBeGreaterThanOrEqual(walking.navigation.progress);
  expect(resumed.navigation.progress - walking.navigation.progress).toBeLessThan(0.015);
  expect(Math.hypot(...resumed.navigation.position.map((value, i) => value - walking.navigation.position[i]))).toBeLessThan(0.3);
  await canvas.screenshot({ path: testInfo.outputPath("after-stair-recovery.png") });
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.setSystemTime(new Date("2026-09-11T20:45:01-07:00"));
  await page.clock.runFor(1000);
  expect((await evidence(scene)).animationSeconds).toBe(resumed.animationSeconds);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(100);
  const changed = await evidence(scene);
  fs.writeFileSync(
    testInfo.outputPath("journey-continuity.json"),
    JSON.stringify({ departure, boundary, walking, resumed, changed, errors }, null, 2)
  );
  expect(changed.activity).toBe("dinner");
  expect(changed.traveling).toBe(false);
  expect(changed.navigation).toBe(null);
  expect(changed.animation).toBe("eat");
  // The actor returns to its authored seat; the animated Root bone is still crossfading.
  const config = homeManifest(),
    dinnerRoom = config.rooms.find((room) => room.id === config.activities.dinner.room);
  expect(changed.actorPosition).toEqual(dinnerRoom.actor);
  expect(errors).toEqual([]);
});

test("coastal home: live animation pauses offscreen and recovers after a hidden tab", async ({ page }, testInfo) => {
  // The Linux phone trace spends 71/72 s on its two real pixel captures.
  // Retain those native frames and observation windows with a scoped budget.
  if (process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1") test.setTimeout(600000);
  // Keep genuine live observation windows without fake RAF catch-up on a
  // slow renderer. Date/timers still support the original 30-second refresh.
  const { scene, canvas, ui } = await openHome(page, { motion: "reduce", nativeFrames: true });
  // The CI trace shows the recovered sleep view drawing while a fresh
  // locator wait remains pending. Read this primitive from the known scene
  // directly, without adding another selector/RAF wait to every observation.
  const frameCount = () => page.evaluate(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().frames);
  // A newly streamed room legitimately requests one still redraw while paused.
  // Settle those loads before using frame counts to detect ongoing animation.
  await settleRoomModels(scene);
  // Open the actual controls during preparation. Software draws must not
  // compete with disclosure/layout work inside the live observation window.
  await explore(ui);
  await canvas.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(ui.locator("[data-world-pause]")).toBeEnabled();
  const before = await canvas.screenshot();
  const liveStart = await scene.evaluate((element) => {
    const state = element.getSceneEvidence(),
      media = matchMedia("(prefers-reduced-motion: reduce)");
    window.coastalLiveMediaChanges = 0;
    media.addEventListener("change", () => window.coastalLiveMediaChanges++);
    return { frames: state.frames, seconds: state.animationSeconds, reducedMotion: media.matches, frameClock: window.coastalProofFrameClock };
  });
  // The opening view is an interior where little moves (breath, curtains), and on Linux software GL
  // each canvas capture takes seconds, so one 650 ms window caught only ~150 changed pixels twice
  // (7d656809c, 024c479e1). Keep observing against the same first capture until the live animation
  // visibly changes the canvas; a frozen animation still never passes.
  let liveDiff = 0;
  for (let window = 0; window < 6 && liveDiff <= 0.0002; window++) {
    await page.waitForTimeout(650);
    liveDiff = screenshotDiffRatio(before, await canvas.screenshot());
  }
  expect(liveDiff).toBeGreaterThan(0.0002);
  const liveEnd = await scene.evaluate((element) => {
    const state = element.getSceneEvidence();
    return {
      frames: state.frames,
      seconds: state.animationSeconds,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      mediaChanges: window.coastalLiveMediaChanges,
      frameClock: window.coastalProofFrameClock,
    };
  });
  await testInfo.attach("native-live-comparison", {
    body: JSON.stringify({ liveStart, liveEnd, performanceBenchmark: false }, null, 2),
    contentType: "application/json",
  });
  expect(liveStart.reducedMotion).toBe(false);
  expect(liveEnd.reducedMotion).toBe(false);
  expect(liveEnd.mediaChanges).toBe(0);
  expect(liveEnd.frames).toBeGreaterThan(liveStart.frames);
  expect(liveEnd.seconds).toBeGreaterThan(liveStart.seconds);
  await ui.locator("[data-world-pause]").click();
  await expect(ui.locator("[data-world-pause]")).toHaveAttribute("aria-pressed", "true");
  await canvas.scrollIntoViewIfNeeded();
  // Pausing stops motion, but clock, layout, and companion updates can still
  // request a composed frame. Check the animation clock, then deliberately
  // cross the routine's 30-second refresh to prove a redraw stays still.
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  const paused = await evidence(scene);
  await page.waitForTimeout(400);
  expect((await evidence(scene)).animationSeconds).toBe(paused.animationSeconds);
  await page.clock.fastForward(30000);
  await expect.poll(async () => (await evidence(scene)).frames).toBeGreaterThan(paused.frames);
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  expect((await evidence(scene)).animationSeconds).toBe(paused.animationSeconds);
  await ui.locator("[data-world-pause]").click();
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect.poll(async () => canvas.evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  fs.writeFileSync(
    testInfo.outputPath("live-offscreen.json"),
    JSON.stringify(
      await scene.evaluate((element) => ({
        scene: element.getBoundingClientRect().toJSON(),
        canvas: element.querySelector("canvas.home-desk-corner-canvas").getBoundingClientRect().toJSON(),
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        evidence: element.getSceneEvidence(),
        frameClock: window.coastalProofFrameClock,
      })),
      null,
      2
    )
  );
  // Observe the newly scrolled viewport's actual paint before checking the
  // offscreen observer. Software headless can defer that rendering boundary.
  await page.screenshot({ path: testInfo.outputPath("live-offscreen-viewport.png") });
  await expect.poll(async () => (await evidence(scene)).framePending).toBe(false);
  const offscreen = (await evidence(scene)).frames;
  await page.waitForTimeout(350);
  expect((await evidence(scene)).frames).toBe(offscreen);
  await canvas.scrollIntoViewIfNeeded();
  // Exercise both Page Visibility branches. Headless windows do not reliably
  // become hidden when another page is brought forward.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenFrames = (await evidence(scene)).frames;
  await page.waitForTimeout(350);
  expect((await evidence(scene)).frames).toBe(hiddenFrames);
  await page.clock.setSystemTime(new Date("2026-09-12T12:00:00-07:00"));
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene).toHaveAttribute("data-activity", "sleep");
  await expect.poll(frameCount, { timeout: sceneWait(60000) }).toBeGreaterThan(hiddenFrames);
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await expect.poll(frameCount, { timeout: sceneWait(60000) }).toBeGreaterThan(hiddenFrames + 1);
});

test("coastal home: touch pinch zoom changes the projection and returns to Now", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "One Chromium touch context exercises the two-pointer path.");
  const context = await browser.newContext({ viewport: { width: 390, height: 1000 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const view = await openClockedHome(page);
  const { scene, canvas, ui } = view;
  const session = await context.newCDPSession(page);
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const before = await canvas.screenshot();
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: x - 25, y, id: 0 },
      { x: x + 25, y, id: 1 },
    ],
  });
  for (const spread of [35, 45, 60, 75]) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: x - spread, y, id: 0 },
        { x: x + spread, y, id: 1 },
      ],
    });
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.clock.runFor(200);
  expect(screenshotDiffRatio(before, await canvas.screenshot())).toBeGreaterThan(0.02);
  expect((await evidence(scene)).following).toBe(false);
  // A third contact interrupts a pinch. Hovering afterwards must leave the camera alone.
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [-55, 0, 55].map((offset, id) => ({ x: x + offset, y, id })),
  });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.clock.runFor(200);
  const released = (await evidence(scene)).camera;
  await page.mouse.move(x - 60, y);
  await page.mouse.move(x + 30, y + 20);
  await page.clock.runFor(200);
  expect((await evidence(scene)).camera).toEqual(released);
  await page.mouse.down();
  await page.mouse.move(x + 95, y);
  await page.mouse.up();
  await page.clock.runFor(200);
  expect((await evidence(scene)).camera).not.toEqual(released);
  await explore(ui);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-now]").tap());
  expect((await evidence(scene)).following).toBe(true);
  await context.close();
});

for (const [failure, asset] of [
  ["controller", "**/home-scene/controller.mjs*"],
  ["mesh", "**/models/home/home-shell.glb*"],
  ["decoder", "**/libs/draco/draco_decoder.wasm"],
]) {
  test(`coastal home: a failed ${failure} restores 2D and a retry creates one set of controls`, async ({ page }) => {
    await preparePage(page);
    await page.route(asset, (r) => r.abort());
    await page.goto(publicRouteUrl("/"));
    await page.locator('[data-home-desk-mode="3d"]').click();
    const stage = page.locator("[data-home-artifact-stage]");
    await expect(stage).toHaveAttribute("data-desk-mode", "2d");
    await expect(page.locator("#home-profile-image-container")).toBeVisible();
    await page.unroute(asset);
    const retry = page.locator('[data-home-desk-mode="3d"]');
    if (failure === "controller") {
      await expect(retry).toBeFocused();
      await page.keyboard.press("Enter");
    } else await retry.click();
    await expect(page.locator("[data-home-desk-scene]")).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
    await expect(page.locator("[data-world-avatar] option")).toHaveCount(5);
    await expect(page.locator("[data-world-room-list] button")).toHaveCount(homeManifest().rooms.length);
  });
}

test("coastal home: graphics loss while the shell is loading returns to the desk and restarts progress", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Loss of a WebGL context before the room has controls.");
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await preparePage(page);
  let release;
  const hold = new Promise((resolve) => (release = resolve));
  const holdModel = async (route) => {
    await hold;
    await route.continue();
  };
  await page.route("**/models/home/home-shell.glb*", holdModel);
  await page.goto(publicRouteUrl("/"));
  const retry = page.locator('[data-home-desk-mode="3d"]');
  const stage = page.locator("[data-home-artifact-stage]");
  const scene = page.locator("[data-home-desk-scene]");
  const canvas = scene.locator('canvas[data-engine^="three.js"]');
  const progress = page.locator("[data-world-progress]");
  try {
    await retry.press("Enter");
    await expect(canvas).toHaveCount(1, { timeout: SCENE_READY_TIMEOUT });
    await expect(scene).toHaveAttribute("data-scene-state", "loading");
    // The coast loads in parallel with the shell. Let it advance the first
    // visit, then hold both downloads to inspect the second visit at zero.
    await expect(progress).not.toHaveAttribute("aria-valuenow", "0");
    await page.route("**/models/home/coast.glb*", holdModel);
    await canvas.evaluate((el) => {
      const gl = el.getContext("webgl2");
      gl.getExtension("WEBGL_lose_context").loseContext();
    });
    await expect(stage).toHaveAttribute("data-desk-mode", "2d");
    await expect(retry).toBeFocused();
    await expect(canvas).toHaveCount(0);
    await expect(scene).not.toHaveAttribute("aria-busy", "true");
    expect(await page.evaluate(() => sessionStorage.getItem("sirui-scene-quality-cap"))).toMatch(/^(standard|low)$/);
    await retry.press("Enter");
    await expect(canvas).toHaveCount(1, { timeout: SCENE_READY_TIMEOUT });
    await expect(progress).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await expect(progress.locator("[data-progress-step][style*='--fill']")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  await expect(progress).toBeHidden();
  await expect(progress).toHaveAttribute("aria-valuenow", "100");
  await expect(canvas).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("coastal home: retry after graphics loss keeps one map marker, station list and record shelf", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Two full openings and the shared controls on one device.");
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Exercise a visitor's adaptive tier. The default screenshot harness pins standard.
  const { scene, canvas, stage, ui } = await openHome(page, { nativeStartup: true, lab: false, autoQuality: true });
  const rooms = ui.locator("[data-world-places]");
  const controls = () =>
    ui.evaluate((root) => {
      const values = (selector) => Array.from(root.querySelector(selector).options, (option) => option.value);
      return {
        records: values("[data-world-listening-record]"),
        stations: values("[data-world-station]"),
        dots: root.querySelectorAll(".home-world-map-sirui").length,
        occupants: root.querySelectorAll('[data-world-destination][aria-label$="Sirui is here"]').length,
      };
    });
  const first = await controls();
  const avatar = await scene.getAttribute("data-avatar");
  expect(avatar).toBeTruthy();
  expect(first.stations[0]).toBe("");
  expect(first.stations.length).toBeGreaterThan(1);
  expect(first.records[0]).toBe("house");
  expect(first.records.length).toBeGreaterThan(1);
  expect(first).toMatchObject({ dots: 1, occupants: 1 });
  const style = rooms.locator("[data-world-drawn-toggle]");
  const slider = rooms.locator('[data-world-drawn] [role="slider"]');
  await rooms.locator("summary").click();
  await style.click();
  await expect(slider).toBeVisible();
  // Lose the context during the keyboard pause, before the look is applied.
  await canvas.evaluate((element) => {
    document.querySelector('[data-world-drawn] [role="slider"]').dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    element.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
  });
  await expect(stage).toHaveAttribute("data-desk-mode", "2d");
  await expect(page.locator('[data-home-desk-mode="3d"]')).toBeFocused();
  expect(await controls()).toMatchObject({ dots: 0, occupants: 0 });
  await expect(slider).toHaveCount(0);
  await page.locator('[data-home-desk-mode="3d"]').click();
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: SCENE_READY_TIMEOUT });
  expect(await controls()).toEqual(first);
  const retryQuality = (await evidence(scene)).quality;
  expect(retryQuality).toMatchObject({ pinned: false, canPromote: false });
  expect(retryQuality.tier).toBe(await page.evaluate(() => sessionStorage.getItem("sirui-scene-quality-cap")));
  await expect(scene).toHaveAttribute("data-avatar", avatar);
  await expect(rooms).not.toHaveAttribute("open");
  await rooms.locator("summary").click();
  await expect(style).toHaveAttribute("aria-expanded", "false");
  await style.click();
  await expect(slider).toHaveCount(1);
  await expect(slider).toHaveAttribute("aria-valuenow", "0");
  await expect(scene).toHaveAttribute("data-drawing", "realistic");
  expect(errors).toEqual([]);
});

test("coastal home: a routine boundary walks through the home before settling into the onsen", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Representative live transition; clock boundaries are covered separately.");
  // Native video and final evidence collection are serial on software WebGL.
  // Keep the live frame clock and every behavior deadline; use the same capture
  // budget as the other software-rendered walking cases.
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  if (software) test.setTimeout(600000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    recordVideo: { dir: testInfo.outputPath("native-video"), size: { width: 1440, height: 1000 } },
  });
  const page = await context.newPage();
  try {
    // Native frames keep this representative journey live. The Date refresh
    // jump must not advance the animation by thirty seconds before observation.
    // Sunday 2026-09-13 is a rest day: the lounge from 2 pm, the onsen upstairs at 4.
    const { scene, canvas, ui } = await openHome(page, { motion: "reduce", nativeFrames: true, time: "2026-09-13T15:50:00-07:00" });
    await settleRoomModels(scene);
    // Set the actual overview camera before observing the short live journey,
    // so native walking/stair pixels include the actor as it changes floors.
    await explore(ui);
    await ui.locator('[data-world-room="overview"]').click();
    await canvas.scrollIntoViewIfNeeded();
    // Finish the real overview's initial shader/render work before the route
    // starts. Its preparation must not consume the short live walking phase.
    await canvas.screenshot({ path: testInfo.outputPath("journey-overview-ready.png") });
    // Date/timers wait for the explicit refresh; RAF/performance stay native.
    await pauseSceneClock(page, { advanceDate: false });
    // Stream all six real rooms and compose the actual overview before native
    // motion begins. Continuous software draws must not starve that setup.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(ui.locator("[data-world-pause]")).toBeEnabled();
    await scene.evaluate((element) => {
      const initial = element.getSceneEvidence(),
        proof = {
          samples: [],
          initialFrames: initial.frames,
          frameClock: window.coastalProofFrameClock,
          pixelEvidence: "Native browser video and original canvas screenshots",
          observation: { startedAt: performance.now(), stoppedAt: null, stopReason: null, sampleLimit: 2000 },
        };
      window.coastalRoutineJourneyProof = proof;
      let observedFrame = initial.frames,
        observedWalk = false;
      const observer = {
        active: true,
        raf: 0,
        stop(reason) {
          if (!this.active) return;
          this.active = false;
          cancelAnimationFrame(this.raf);
          proof.observation.stoppedAt = performance.now();
          proof.observation.stopReason = reason;
        },
      };
      window.coastalRoutineJourneyObserver = observer;
      function observe(now) {
        if (!observer.active) return;
        const state = element.getSceneEvidence();
        if (state.frames > observedFrame) {
          observedFrame = state.frames;
          const sample = {
            now,
            frames: state.frames,
            seconds: state.animationSeconds,
            animation: element.dataset.animation,
            navigation: state.navigation,
            root: state.joints.Root,
            bathDoors: state.simulation.estateDoors.doors.filter(({ id }) => id.startsWith("onsen-")).map(({ fraction }) => fraction),
          };
          proof.samples.push(sample);
          observedWalk ||= sample.animation === "walk";
          if (observedWalk && sample.animation === "soak") observer.stop("rendered-arrival");
        }
        if (proof.samples.length >= proof.observation.sampleLimit) observer.stop("sample-limit");
        if (observer.active) observer.raf = requestAnimationFrame(observe);
      }
      // Setup and screenshots can outlast a short wall-clock window on software
      // WebGL. Observe the actual route through arrival; finally always cancels
      // the recorder within the existing whole-test budget.
      observer.raf = requestAnimationFrame(observe);
    });
    try {
      await page.clock.setSystemTime(new Date("2026-09-13T16:00:01-07:00"));
      // The actual DOM waiter starts before the short route is triggered.
      const walkingObserved = (async () => {
        await expect(scene).toHaveAttribute("data-animation", "walk");
      })();
      await Promise.all([walkingObserved, page.clock.fastForward(30001)]);
      await expect
        .poll(() =>
          page.evaluate(() =>
            window.coastalRoutineJourneyProof.samples.some((sample) => sample.animation === "walk" && sample.navigation?.progress > 0)
          )
        )
        .toBe(true);
      const first = await page.evaluate(() =>
        window.coastalRoutineJourneyProof.samples.find((sample) => sample.animation === "walk" && sample.navigation?.progress > 0)
      );
      const start = first.root;
      await page.waitForTimeout(600);
      await expect
        .poll(() =>
          page.evaluate(
            (since) => window.coastalRoutineJourneyProof.samples.some((sample) => sample.now >= since.now + 600 && sample.frames > since.frames),
            first
          )
        )
        .toBe(true);
      const moved = await page.evaluate(
        (since) => window.coastalRoutineJourneyProof.samples.find((sample) => sample.now >= since.now + 600 && sample.frames > since.frames).root,
        first
      );
      expect(Math.hypot(moved[0] - start[0], moved[2] - start[2])).toBeGreaterThan(0.1);
      await explore(ui);
      await ui.locator('[data-world-room="overview"]').click();
      await canvas.scrollIntoViewIfNeeded();
      await capture(testInfo, "walking-between-rooms", await canvas.screenshot());
      // Read the climb from the in-page recorder, which samples every rendered frame. On CI's
      // software WebGL one fresh evidence call can outlast the whole wait (2026-10-26: 30 s for
      // a 25 s poll), leaving no sample although the recorded frames show the actor upstairs.
      const climbBudget = sceneWait(25000);
      let climbSamples = [];
      try {
        await expect
          .poll(
            async () => {
              climbSamples = await page.evaluate(() => window.coastalRoutineJourneyProof.samples);
              return Math.max(-Infinity, ...climbSamples.map((sample) => sample.root[1]));
            },
            { timeout: climbBudget }
          )
          // The walk to the bath takes 40.48 s. At the first 0.5 m of rise
          // there are still 20.7 s to go. Require the actual halfway point
          // within the climb budget, then check the last 17 s of the walk.
          .toBeGreaterThan(1.3);
      } finally {
        await testInfo.attach("stair-timing", { body: JSON.stringify(climbSamples, null, 2), contentType: "application/json" });
      }
      await capture(testInfo, "walking-up-the-stair", await canvas.screenshot());
      await expect(scene).toHaveAttribute("data-animation", "soak", { timeout: 18000 });
      const soaked = await evidence(scene);
      expect(soaked.joints.Root[1] - soaked.activityFloor).toBeLessThan(-0.4);
      expect(soaked.activityFloor).toBe(2.6);
      // The leaves start when he is 1.18 m away and take 0.6 s, so at his pace both stand open from half a metre before
      // the threshold to a metre past it. Every frame drawn on that stretch has to show it. A graphics card draws dozens.
      // GitHub's software renderer drew the whole walk in 12 frames on December 31 and can step over the doorway;
      // estate-doors.test.mjs and coastal-onsen-enclosure.test.mjs prove the leaves' timing there.
      const doorway = await page.evaluate(() =>
        window.coastalRoutineJourneyProof.samples.filter(
          ({ root }) => root[1] > 2.5 && Math.abs(root[0] - 3.17) < 0.5 && root[2] < 13.93 && root[2] > 12.43
        )
      );
      if (!software) expect(doorway.length).toBeGreaterThan(0);
      for (const frame of doorway) expect(frame.bathDoors).toEqual([1, 1]);
      const renderedStair = await page.evaluate(() =>
        window.coastalRoutineJourneyProof.samples.some((sample) => sample.animation === "walk" && sample.root[1] > 0.5)
      );
      expect(await page.evaluate(() => window.coastalRoutineJourneyProof.observation.stopReason)).not.toBe("sample-limit");
      expect(renderedStair).toBe(true);
    } finally {
      const proof = await page.evaluate(() => {
        window.coastalRoutineJourneyObserver.stop("journey-finalized");
        return window.coastalRoutineJourneyProof;
      });
      fs.writeFileSync(testInfo.outputPath("native-journey-frames.json"), JSON.stringify({ ...proof, performanceBenchmark: false }, null, 2));
      await testInfo.attach("native-journey-frames", {
        body: JSON.stringify({ ...proof, performanceBenchmark: false }, null, 2),
        contentType: "application/json",
      });
      const backend = await canvas.evaluate((element) => {
        const gl = element.getContext("webgl2"),
          debug = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
          frameClock: window.coastalProofFrameClock,
        };
      });
      await testInfo.attach("native-journey-backend", { body: JSON.stringify(backend, null, 2), contentType: "application/json" });
    }
  } finally {
    await context.close();
    await testInfo.attach("native-journey-video", { path: await page.video().path(), contentType: "video/webm" });
  }
});

test("entry cloth: the facade panels and the Onsen noren move in sheltered air and hold under pause and reduced motion", async ({
  page,
}, testInfo) => {
  const errors = collectRuntimeErrors(page);
  // Friday 15:30: the doors stand open in the afternoon sea breeze.
  const view = await openClockedHome(page, { time: "2026-10-16T15:30:00-07:00" });
  const { scene, canvas, ui } = view;
  await explore(ui);
  await beginClockedMotion(page, canvas);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="kitchen"]').click());
  await page.clock.runFor(1500);
  const cloth = async () => (await evidence(scene)).simulation.curtains;
  await expect.poll(async () => (await cloth())?.stepping).toBe(true);
  const kitchen = await cloth();
  // Every starting drape settled on background tasks while the page loaded.
  expect(kitchen.pendingDrapes).toBe(0);
  expect(kitchen.coverage).toBe("blend");
  expect(kitchen.hardware).toMatchObject({ rods: 2, rings: 24 });
  expect(kitchen.draws).toBe(6);
  expect(kitchen.cloth.method).toContain("isometric bending");
  expect(kitchen.draft.doors.every((door) => door.jetMetersPerSecond > 0.2)).toBe(true);
  const south = (e) => e.cloth.panels.find((p) => p.id === "kitchen-south");
  expect(south(kitchen).active).toBe(true);
  // The doorway panel keeps stepping in the jet; its weave stays within a few percent.
  await page.clock.runFor(1500);
  const later = await cloth();
  expect(south(later).steps).toBeGreaterThan(south(kitchen).steps + 10);
  expect(later.cloth.maxConstraintError).toBeLessThan(0.12);
  expect(later.noren).toMatchObject({ ready: false, draws: 0 });
  await capture(testInfo, "curtains-kitchen-1530", await canvas.screenshot());

  // The camera approaches the stone reveal from the Onsen side of the pocket door.
  const { translation, yaw, drop } = later.noren.frame;
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="onsen"]').click());
  await sceneInputFrame(page, view, () =>
    scene.evaluate((e, pose) => e.setLabCamera(pose), {
      target: [translation[0], translation[1] - drop * 0.55, translation[2]],
      yaw: yaw + Math.PI + 0.16,
      pitch: 0.06,
      radius: 1.65,
    })
  );
  await page.clock.runFor(1500);
  await expect.poll(async () => (await cloth()).noren?.stepping).toBe(true);
  const noren = (await cloth()).noren;
  expect(noren).toMatchObject({ ready: true, particles: 330, draws: 2 });
  await page.clock.runFor(1200);
  const moved = (await cloth()).noren;
  expect(moved.steps).toBeGreaterThan(noren.steps + 10);
  expect(moved.windMetersPerSecond).toBeGreaterThan(0.01);
  expect(moved.windMetersPerSecond).toBeLessThanOrEqual(0.62 + 1e-6);
  expect(moved.maxStretch).toBeLessThan(0.09);
  expect(moved.hems).not.toEqual(noren.hems);
  await capture(testInfo, "onsen-noren-1530", await canvas.screenshot());

  // Pause holds every cloth particle and the frame.
  await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
  await page.clock.runFor(200);
  const paused = await cloth();
  await page.clock.runFor(2000);
  const held = await cloth();
  expect(held.cloth.steps).toBe(paused.cloth.steps);
  expect(held.revision).toBe(paused.revision);
  expect(held.noren.steps).toBe(paused.noren.steps);
  expect(held.noren.hems).toEqual(paused.noren.hems);
  await sceneInputFrame(page, view, () => ui.locator("[data-world-pause]").click());
  await page.clock.runFor(1000);
  await expect.poll(async () => (await cloth()).noren.steps).toBeGreaterThan(held.noren.steps);

  // Reduced motion composes still drapes: settled, asleep, no kinetic energy.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(ui.locator("[data-world-pause]")).toBeDisabled();
  await page.clock.runFor(300);
  const still = await cloth();
  expect(still.cloth.reducedMotion).toBe(true);
  expect(still.cloth.sleeping).toBe(true);
  expect(still.cloth.kineticEnergy).toBe(0);
  expect(still.noren.sleeping).toBe(true);
  expect(still.noren.kineticEnergy).toBe(0);
  await page.clock.runFor(1000);
  expect((await cloth()).cloth.steps).toBe(still.cloth.steps);
  expect(errors).toEqual([]);
});

test("coastal home: whiskey evenings support feet and set the glass on the side table", async ({ page }, testInfo) => {
  test.setTimeout(900000);
  const errors = collectRuntimeErrors(page);
  const view = await openHome(page, { time: "2026-10-01T22:00:00-07:00", nativeStartup: true });
  const { stage, scene, canvas, ui } = view;
  await settleRoomModels(scene);
  await explore(ui);
  const rows = [];
  const ids = testInfo.project.name === "desktop-1440" ? homeManifest().avatars.map((a) => a.id) : ["ghibli"];
  const ready = async () => {
    await expect.poll(async () => (await evidence(scene)).dining?.ready, { timeout: sceneWait(120000) }).toBe(true);
    await expect.poll(async () => Object.keys((await evidence(scene)).dining?.feet || {}).length, { timeout: sceneWait(120000) }).toBe(2);
    return evidence(scene);
  };
  for (const id of ids) {
    await ui.locator("[data-world-avatar]").selectOption(id);
    await settleAvatarLoad(ui);
    const state = await ready();
    expect(state.activity).toBe("lounge");
    expect(state.currentRoom).toBe("library");
    expect(state.dining.station).toBe("library/study-whiskey-lounge");
    expect(state.dining.glass.holder).toBe("R");
    for (const foot of Object.values(state.dining.feet)) {
      expect(foot.drift).toBeLessThan(0.001);
      expect(foot.kneeRise).toBeGreaterThan(0.02);
      expect(foot.ankle[1] - foot.support).toBeCloseTo(0.075, 3);
    }
    for (const hand of Object.values(state.dining.contacts)) expect(hand.wristDrift).toBeLessThan(0.003);
    const picture = await canvas.screenshot();
    expect(screenshotMetrics(picture).uniqueColors).toBeGreaterThan(80);
    await capture(testInfo, `whiskey-${id}`, picture);
    rows.push({ avatar: id, dining: state.dining, actor: state.actorPosition });
  }
  // A live pause holds a supported glass and the exact two-leg pose.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(ui.locator("[data-world-pause]")).toBeEnabled();
  let rested;
  await expect
    .poll(
      async () => {
        const sample = await evidence(scene);
        if (sample.dining?.glass?.holder === "table") rested = sample;
        return sample.dining?.glass?.holder;
      },
      { timeout: sceneWait(30000) }
    )
    .toBe("table");
  // Read the placed glass and carried prop from the same frame. A slow native
  // click can pause a later sip, which must hold its supported hand pose too.
  expect(rested.prop).toBeNull();
  await ui.locator("[data-world-pause]").click();
  await expect(ui.locator("[data-world-pause]")).toHaveAttribute("aria-pressed", "true");
  const pausedState = await evidence(scene),
    paused = pausedState.dining;
  expect(["table", "R"]).toContain(paused.glass.holder);
  if (paused.glass.holder === "table") expect(pausedState.prop).toBeNull();
  else {
    expect(pausedState.prop).toMatchObject({ kind: "highball", source: "dining", ancestorsVisible: true });
    for (const hand of Object.values(paused.contacts)) expect(hand.wristDrift).toBeLessThan(0.003);
  }
  await page.waitForTimeout(250);
  const heldState = await evidence(scene),
    held = heldState.dining;
  expect(held.feet).toEqual(paused.feet);
  expect(held.glass).toEqual(paused.glass);
  expect(heldState.prop).toEqual(pausedState.prop);
  // Walking leaves the setting on its table, then the routine recovers its seat.
  await ui.locator("[data-world-fullscreen]").click({ timeout: sceneWait(30000) });
  await expect(stage).toHaveClass(/is-world-immersive/);
  await page.locator("[data-world-walk]").click({ timeout: sceneWait(120000) });
  await expect(stage).toHaveClass(/is-world-walking/);
  await expect.poll(async () => (await evidence(scene)).prop, { timeout: sceneWait(60000) }).toBeNull();
  await expect(canvas).toBeFocused();
  await page.keyboard.press("Escape");
  // The Linux software-rendered trace shows the page restored within 3 s, but
  // renderer-side assertion polling stalls during redraw past its 15 s budget.
  // Bound that response wait and require both modes to close before continuing.
  await expect(stage).not.toHaveClass(/is-world-(walking|immersive)/, { timeout: sceneWait(15000) });
  const leftWalk = await evidence(scene);
  expect(leftWalk.walk.active).toBe(false);
  expect(leftWalk.fullscreen).toBeNull();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await explore(ui);
  await ui.locator("[data-world-activity]").selectOption("coding");
  await expect.poll(async () => (await evidence(scene)).activity).toBe("coding");
  await expect.poll(async () => (await evidence(scene)).dining?.ready).toBe(false);
  await ui.locator("[data-world-now]").click();
  const returned = await ready();
  expect(returned.following).toBe(true);
  expect(returned.currentRoom).toBe("library");
  fs.writeFileSync(testInfo.outputPath("whiskey-contacts.json"), JSON.stringify({ rows, paused, returned: returned.dining }, null, 2));
  expect(errors).toEqual([]);
});

test("coastal neighbours: rabbits keep visible fixed-ground support in the house cutaway", async ({ page }, testInfo) => {
  test.setTimeout(600000);
  const errors = collectRuntimeErrors(page),
    view = await openClockedHome(page, { time: "2026-10-01T13:20:00-07:00" });
  const { scene, canvas, ui } = view;
  await expect
    .poll(
      async () => {
        await page.clock.runFor(100);
        return (await evidence(scene)).ecology?.wildlife?.modelsReady;
      },
      { timeout: sceneWait(120000) }
    )
    .toBe(true);
  expect((await evidence(scene)).loading.lightCache?.state).toBe("restored");
  await explore(ui);
  const rows = [];
  for (const destination of ["outside", "overview"]) {
    await sceneInputFrame(page, view, () => ui.locator(`[data-world-room="${destination}"]`).first().click());
    const result = await scene.evaluate(async (element) => {
      const THREE = await import(new URL("assets/js/three.module.min.js", document.baseURI)),
        { createGroundPatch, isCoastalGround } = await import(new URL("assets/js/home-scene/wildlife-ground-contact.mjs", document.baseURI)),
        config = await (await fetch(new URL("assets/models/home/manifest.json", document.baseURI))).json(),
        world = element.labScene.scene,
        state = element.getSceneEvidence(),
        visible = [];
      world.updateMatrixWorld(true);
      world.traverseVisible((mesh) => {
        if (isCoastalGround(mesh)) visible.push(mesh);
      });
      return [0, 1].map((index) => {
        // Capture actual visible triangles again. The fitter's retained support
        // flag predates cutaway changes and cannot establish visible ground.
        const patch = createGroundPatch(config.terrain.habitats[index ? "rabbitEast" : "rabbitWest"].path, 1);
        patch.capture(visible);
        const feet = Object.fromEntries(
          ["FrontPawL", "FrontPawR", "HindPawL", "HindPawR"].map((n) => [n, { vertices: 0, missing: 0, minimum: Infinity }])
        );
        let skinVertices = 0,
          missingSkin = 0,
          minimumSkin = Infinity;
        const owners = new Set(),
          point = new THREE.Vector3();
        world.traverse((mesh) => {
          if (!mesh.isSkinnedMesh || mesh.userData.action?.id !== `rabbit-${index}`) return;
          mesh.skeleton.update();
          const skin = mesh.geometry.attributes.skinIndex,
            weights = mesh.geometry.attributes.skinWeight;
          for (let i = 0; i < skin.count; i++) {
            mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
            const hit = patch.sample(point.x, point.z, point.y + 0.5),
              gap = hit ? point.y - hit.height : null;
            skinVertices++;
            if (!hit) missingSkin++;
            else {
              minimumSkin = Math.min(minimumSkin, gap);
              owners.add(hit.mesh);
            }
            for (const [name, foot] of Object.entries(feet)) {
              let own = 0;
              for (let k = 0; k < 4; k++) if (mesh.skeleton.bones[skin.getComponent(i, k)].name === name) own += weights.getComponent(i, k);
              if (own < 0.999) continue;
              foot.vertices++;
              if (!hit) foot.missing++;
              else foot.minimum = Math.min(foot.minimum, gap);
            }
          }
        });
        return { index, pose: state.ecology.wildlife.rabbitHabitats[index], skinVertices, missingSkin, minimumSkin, owners: [...owners], feet };
      });
    });
    for (const rabbit of result) {
      expect(rabbit.pose.airborne).toBe(false);
      expect(rabbit.pose.contact).toBe(true);
      expect(rabbit.skinVertices).toBeGreaterThan(7000);
      expect(rabbit.missingSkin).toBe(0);
      expect(rabbit.minimumSkin).toBeGreaterThanOrEqual(-0.00001);
      expect(rabbit.minimumSkin).toBeLessThan(0.002);
      expect(rabbit.owners.length).toBeGreaterThan(0);
      expect(rabbit.owners.some((name) => /liftaway|roof/i.test(name))).toBe(false);
      for (const foot of Object.values(rabbit.feet)) {
        expect(foot.vertices).toBeGreaterThan(100);
        expect(foot.missing).toBe(0);
        expect(foot.minimum).toBeGreaterThanOrEqual(-0.00001);
        expect(foot.minimum).toBeLessThan(0.002);
      }
    }
    rows.push({ destination, result });
  }
  await capture(testInfo, "rabbits-visible-cutaway", await canvas.screenshot());
  fs.writeFileSync(testInfo.outputPath("rabbits-visible-support.json"), JSON.stringify(rows, null, 2));
  await testInfo.attach("rabbits-visible-support", { body: JSON.stringify(rows, null, 2), contentType: "application/json" });
  expect(errors).toEqual([]);
});

test("coastal neighbours: delivered paws and gull wings keep physical contact and bounded motion", async ({ page }, testInfo) => {
  test.setTimeout(900000);
  const deliveries = new Set();
  page.on("response", (response) => {
    if (response.ok()) deliveries.add(response.url());
  });
  const errors = collectRuntimeErrors(page),
    view = await openClockedHome(page, { time: "2026-10-01T13:20:00-07:00" });
  const { scene, canvas, ui } = view;
  await expect
    .poll(
      async () => {
        await page.clock.runFor(100);
        return (await evidence(scene)).ecology?.wildlife?.modelsReady;
      },
      { timeout: sceneWait(120000) }
    )
    .toBe(true);
  expect((await evidence(scene)).neighbours).toHaveLength(28);
  await explore(ui);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="outside"]').first().click());
  const witnesses = async () =>
    scene.evaluate(async (element) => {
      const source = new URL("assets/js/home-scene/wildlife-ground-contact.mjs", document.baseURI);
      const { isCoastalGround } = await import(source.href);
      const THREE = await import(new URL("../three.module.min.js", source).href),
        world = element.labScene.scene;
      world.updateMatrixWorld(true);
      const paws = { FrontPawL: [], FrontPawR: [], HindPawL: [], HindPawR: [] },
        point = new THREE.Vector3();
      world.traverse((mesh) => {
        if (!mesh.isSkinnedMesh || mesh.userData.action?.id !== "raccoon-0") return;
        mesh.skeleton.update();
        const skin = mesh.geometry.attributes.skinIndex,
          weights = mesh.geometry.attributes.skinWeight;
        for (let i = 0; i < skin.count; i++)
          for (const name of Object.keys(paws)) {
            let weight = 0;
            for (let k = 0; k < 4; k++) if (mesh.skeleton.bones[skin.getComponent(i, k)].name === name) weight += weights.getComponent(i, k);
            if (weight >= 0.999) paws[name].push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
          }
      });
      const all = Object.values(paws).flat(),
        box = new THREE.Box3().setFromPoints(all).expandByScalar(0.1),
        vertices = [];
      const a = new THREE.Vector3(),
        b = a.clone(),
        c = a.clone();
      // Exact local query copies of visible triangles; rendered geometry and materials stay intact.
      world.traverseVisible((mesh) => {
        if (!isCoastalGround(mesh)) return;
        const positions = mesh.geometry.attributes.position,
          ix = mesh.geometry.index;
        for (let i = 0; i < (ix?.count ?? positions.count); i += 3) {
          a.fromBufferAttribute(positions, ix ? ix.getX(i) : i).applyMatrix4(mesh.matrixWorld);
          b.fromBufferAttribute(positions, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
          c.fromBufferAttribute(positions, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
          if (
            Math.max(a.x, b.x, c.x) < box.min.x ||
            Math.min(a.x, b.x, c.x) > box.max.x ||
            Math.max(a.z, b.z, c.z) < box.min.z ||
            Math.min(a.z, b.z, c.z) > box.max.z
          )
            continue;
          vertices.push(...a.toArray(), ...b.toArray(), ...c.toArray());
        }
      });
      const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
        mesh = new THREE.Mesh(geometry, material),
        ray = new THREE.Raycaster();
      mesh.updateMatrixWorld(true);
      const feet = {};
      for (const [name, points] of Object.entries(paws)) {
        let minimum = Infinity,
          missing = 0;
        for (const p of points) {
          ray.set(point.copy(p).add(new THREE.Vector3(0, 0.5, 0)), new THREE.Vector3(0, -1, 0));
          ray.far = 2;
          const hit = ray.intersectObject(mesh, false)[0];
          if (!hit) {
            missing++;
            continue;
          }
          minimum = Math.min(minimum, p.y - hit.point.y);
        }
        feet[name] = { vertices: points.length, missing, minimum };
      }
      geometry.dispose();
      material.dispose();
      return { feet, triangles: vertices.length / 9, ground: element.getSceneEvidence().ecology.wildlife.raccoon.ground };
    });
  const supported = (row) => {
    expect(row.ground.ready).toBe(true);
    expect(row.triangles).toBeGreaterThan(0);
    for (const foot of Object.values(row.feet)) {
      expect(foot.vertices).toBeGreaterThan(100);
      expect(foot.missing).toBe(0);
      expect(foot.minimum).toBeGreaterThanOrEqual(-0.002);
      expect(foot.minimum).toBeLessThan(0.002);
    }
  };
  const outside = await witnesses();
  // Check actual delivery. new URL by itself ignores an import map even
  // when its parent module has a fresh key.
  const mapped = await page.evaluate(() => {
    const { imports } = JSON.parse(document.querySelector('script[type="importmap"]').textContent);
    return Object.fromEntries(Object.entries(imports).map(([id, url]) => [id.split("/").pop(), new URL(url, document.baseURI).href]));
  });
  for (const file of ["environment.mjs", "wildlife.mjs", "hinterland.mjs", "BrandtsCormorant.glb"]) {
    expect(mapped[file], file).toMatch(/\?v=[0-9a-f]{32}$/);
    expect(deliveries.has(mapped[file]), mapped[file]).toBe(true);
    expect(deliveries.has(mapped[file].split("?")[0]), file).toBe(false);
  }
  supported(outside);
  // The habitat must remain physically visible when a visitor opens the house section.
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="overview"]').first().click());
  const raccoon = (await evidence(scene)).ecology.wildlife.raccoon.position;
  await sceneInputFrame(page, view, () =>
    scene.evaluate((e, p) => e.setLabCamera({ target: [p[0], p[1] + 0.28, p[2]], yaw: 2.7, pitch: 0.3, radius: 1.6 }), raccoon)
  );
  const cutaway = await witnesses();
  fs.writeFileSync(testInfo.outputPath("wildlife-support-witness.json"), JSON.stringify({ outside, cutaway }, null, 2));
  await capture(testInfo, "raccoon-visible-support", await canvas.screenshot());
  supported(cutaway);
  const phase = await page.evaluate(async () => {
    const { gullMotion, gullSchedule } = await import(new URL("assets/js/home-scene/wildlife-neighbor-motion.mjs", document.baseURI));
    const manifest = await (await fetch(new URL("assets/models/home/manifest.json", document.baseURI))).json();
    const rows = [];
    for (let i = 0; i < 4; i++) {
      const s = gullSchedule(270 + 1 - i * 19, i),
        t = s.perchStart - 1.95,
        h = 1e-5,
        p = manifest.terrain.perches[i % 3];
      rows.push((gullMotion(t + h, i, p).wingPhase - gullMotion(t - h, i, p).wingPhase) / (2 * h));
    }
    return rows;
  });
  for (const rate of phase) {
    expect(rate).toBeGreaterThanOrEqual(3 - 2e-5);
    expect(rate).toBeLessThanOrEqual(4.8 + 2e-5);
  }
  await beginClockedMotion(page, canvas);
  await explore(ui);
  await ui.locator("[data-world-pause]").click();
  await page.clock.runFor(100);
  const bones = () =>
    scene.evaluate((e) => {
      const out = [];
      e.labScene.scene.traverse((o) => {
        if (o.isSkinnedMesh && o.userData.action?.id === "raccoon-0")
          for (const b of o.skeleton.bones) out.push([...b.position.toArray(), ...b.quaternion.toArray()]);
      });
      return out;
    });
  const paused = await bones();
  await page.clock.runFor(600);
  expect(await bones()).toEqual(paused);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(200);
  const reduced = await bones();
  await page.clock.runFor(600);
  expect(await bones()).toEqual(reduced);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(ui.locator("[data-world-pause]")).toBeEnabled();
  await ui.locator("[data-world-pause]").click();
  const before = (await evidence(scene)).animationSeconds;
  await page.clock.runFor(400);
  expect((await evidence(scene)).animationSeconds).toBeGreaterThan(before);
  // Use the visitor's N journey too: the relocated animal needs a clear orbit above its sloping
  // mainland habitat, not merely a lab camera that can see grounded paws.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(100);
  await sceneInputFrame(page, view, () => ui.locator('[data-world-room="outside"]').first().click());
  const neighbourIndex = (await evidence(scene)).neighbours.findIndex((item) => item.id === "raccoon-0");
  expect(neighbourIndex).toBeGreaterThanOrEqual(0);
  for (let i = 0; i <= neighbourIndex; i++) await sceneInputFrame(page, view, () => canvas.press("n"));
  const publicInspection = await evidence(scene);
  expect(publicInspection.inspection.id).toBe("raccoon-0");
  expect(publicInspection.inspection.arrival.visibleFaceSamples).toBe(publicInspection.inspection.arrival.faceSamples);
  expect(publicInspection.inspection.arrival.visibleBody).toBe(true);
  expect(publicInspection.cameraOrbit.pitch).toBeGreaterThanOrEqual(0.7);
  expect(publicInspection.cameraArm.distance).toBeGreaterThan(1.8);
  const projected = publicInspection.neighbours.find((item) => item.id === "raccoon-0").projected;
  expect(projected.x).toBeGreaterThan(0.4);
  expect(projected.x).toBeLessThan(0.6);
  expect(projected.y).toBeGreaterThan(0.4);
  expect(projected.y).toBeLessThan(0.6);
  expect(projected.depth).toBeGreaterThan(0);
  expect(projected.depth).toBeLessThan(1);
  await capture(testInfo, "raccoon-public-arrival", await canvas.screenshot());
  fs.writeFileSync(testInfo.outputPath("raccoon-public-arrival.json"), JSON.stringify(publicInspection, null, 2));
  fs.writeFileSync(testInfo.outputPath("wildlife-delivered-contact.json"), JSON.stringify({ outside, cutaway, phase }, null, 2));
  expect(errors).toEqual([]);
});
