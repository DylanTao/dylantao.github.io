// Reproducible local measurements; never presented as physical phone benchmarks.
// Run after Docker is serving: node bin/measure_coastal_home.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const os = require("node:os");

const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const output = path.resolve(process.env.COASTAL_EVIDENCE_DIR || ".jekyll-cache/visual-qa/measurements");
fs.mkdirSync(output, { recursive: true });
const report = {
  capturedAt: new Date().toISOString(),
  platform: `${os.platform()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0].model,
  method:
    "Serial headless Chromium, no CPU or network throttle. Three seconds of study warmup and four seconds of live animation; the gym and exterior each have 1.5 seconds of warmup and four seconds of measurement. Arrival follows the current routine with a random avatar; subsequent animation measurements use Lizard. Mobile is touch/viewport/DPR emulation on this computer, not a physical device. gzip estimates are separate from actual local HTTP transfer sizes.",
  views: [],
};
const styles = ["realistic"];
let ownedBrowser;
const graphicsArgs = process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [];
report.graphicsArgs = graphicsArgs;
const evidence = (page) => page.locator("[data-home-desk-scene]").evaluate((e) => e.getSceneEvidence());

async function sample(page, ms = 4000, measuringCompanion = false) {
  return page.evaluate(
    ([duration, measuringCompanion]) =>
      new Promise((resolve) => {
        const start = performance.now(),
          deltas = [];
        const frameCount = () =>
          measuringCompanion === "studio"
            ? document.querySelector("[data-pip-studio]").getPipEvidence().frames
            : measuringCompanion
              ? document.querySelector(".pip-companion").getCompanionEvidence().frames
              : document.querySelector("[data-home-desk-scene]").getSceneEvidence().frames;
        const frames = frameCount();
        let previous = start,
          raf;
        function tick(now) {
          deltas.push(now - previous);
          previous = now;
          raf = requestAnimationFrame(tick);
        }
        raf = requestAnimationFrame(tick);
        setTimeout(() => {
          cancelAnimationFrame(raf);
          const elapsed = performance.now() - start;
          deltas.sort((a, b) => a - b);
          const rendered = frameCount() - frames;
          resolve({
            durationMs: Math.round(elapsed),
            renderedFrames: rendered,
            sceneFps: +((rendered * 1000) / elapsed).toFixed(1),
            rafP95Ms: +(deltas[Math.floor(deltas.length * 0.95)] || 0).toFixed(1),
          });
        }, duration);
      }),
    [ms, measuringCompanion]
  );
}

(async () => {
  const browser = (ownedBrowser = await chromium.launch({ args: graphicsArgs }));
  report.browser = browser.version();
  for (const dimensions of [
    { label: "desktop", viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 },
    { label: "emulated-mobile", viewport: { width: 390, height: 1000 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ]) {
    const { label, ...options } = dimensions;
    const context = await browser.newContext(options);
    const page = await context.newPage();
    // Dev-only live reload can navigate midway through a measurement. No
    // production or visual asset is stubbed by this benchmark.
    await page.route("**/livereload.js*", (route) => route.fulfill({ contentType: "application/javascript", body: "" }));
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(base + "/?scene-lab=1", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const defaultMode = await page.locator("[data-home-artifact-stage]").getAttribute("data-desk-mode");
    const requestsBefore3D = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => /home-scene|models\/(home|pip)|three\.module/.test(r.name))
        .map((r) => r.name)
    );
    if (defaultMode !== "2d" || requestsBefore3D.length) throw new Error("The initial 2D page fetched the 3D scene.");
    await page.locator(".home-portrait-frame").scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    const twoDTiming = await sample(page, 4000, true);
    const twoD = {
      companionFps: twoDTiming.sceneFps,
      rafP95Ms: twoDTiming.rafP95Ms,
      state: await page.locator(".pip-companion").evaluate((e) => e.getCompanionEvidence()),
      resources: await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((r) => /js\/companion\//.test(r.name))
          .map((r) => ({ path: new URL(r.name).pathname, encodedBodySize: r.encodedBodySize, transferSize: r.transferSize }))
      ),
    };
    await page.screenshot({ path: path.join(output, `${label}-2d-pip-live.png`) });
    const start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready");
    const readyMs = Date.now() - start;
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().frames > 0);
    const firstFrameMs = Date.now() - start;
    const arrival = await evidence(page);
    const initialResources = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => /home-scene|models\/home|three\.module|three-r164|sirui_capy\.jpg|coastal-vignette\.svg/.test(r.name))
        .map((r) => ({ path: new URL(r.name).pathname, encodedBodySize: r.encodedBodySize, transferSize: r.transferSize }))
    );
    const canvas = page.locator("[data-home-desk-scene] canvas.home-desk-corner-canvas");
    const gpu = await canvas.evaluate((c) => {
      const gl = c.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(`${label}: ${gpu}; ready in ${readyMs} ms; first rendered frame in ${firstFrameMs} ms`);
    await page.locator(".home-world-explore > summary").click();
    await page.locator("[data-world-avatar]").selectOption("lizard");
    await page.locator("[data-world-activity]").selectOption("work");
    const view = {
      label,
      ...options,
      defaultMode,
      twoD,
      requestsBefore3D,
      readyMs,
      firstFrameMs,
      arrival: { avatar: arrival.avatarId, activity: arrival.activity, room: arrival.currentRoom },
      gpu,
      initialResources,
      styles: [],
      errors,
    };
    for (const style of styles) {
      await page.locator(`[data-world-style="${style}"]`).click();
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForTimeout(3000);
      const timing = await sample(page);
      const state = await evidence(page);
      view.styles.push({ style, ...timing, state });
      console.log(`${label} ${style}: ${timing.sceneFps} fps; ${state.drawCalls} calls; ${state.triangles} triangles`);
      await canvas.screenshot({ path: path.join(output, `${label}-${style}-live.png`) });
    }
    report.views.push(view);
    await page.locator("[data-world-activity]").selectOption("workout");
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    view.gym = { ...(await sample(page)), state: await evidence(page) };
    await canvas.screenshot({ path: path.join(output, `${label}-gym-live.png`) });
    await page.locator('[data-world-room="outside"]').click();
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    view.exterior = { ...(await sample(page)), state: await evidence(page) };
    fs.writeFileSync(path.join(output, "performance.json"), JSON.stringify(report, null, 2) + "\n");
    // Comparable composed study, onsen, and exterior views, using the same actor.
    if (label === "desktop") {
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const activity of ["work", "soak"]) {
        await page.locator("[data-world-activity]").selectOption(activity);
        for (const style of styles) {
          await page.locator(`[data-world-style="${style}"]`).click();
          await canvas.scrollIntoViewIfNeeded();
          await page.waitForTimeout(250);
          await canvas.screenshot({ path: path.join(output, `${activity}-${style}.png`) });
        }
      }
      await page.locator('[data-world-room="outside"]').click();
      for (const style of styles) {
        await page.locator(`[data-world-style="${style}"]`).click();
        await canvas.scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await canvas.screenshot({ path: path.join(output, `outside-${style}.png`) });
      }
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(base + "/projects/pip/", { waitUntil: "networkidle" });
    await page.locator("[data-pip-studio]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    view.pipPlayground = await sample(page, 4000, "studio");
    await context.close();
  }
  await browser.close();
  const manifest = JSON.parse(fs.readFileSync("assets/models/home/manifest.json", "utf8"));
  const files = [
    "assets/js/three.module.min.js",
    ...fs
      .readdirSync("assets/js/companion")
      .filter((n) => n.endsWith(".mjs"))
      .map((n) => `assets/js/companion/${n}`),
    ...fs
      .readdirSync("assets/js/home-scene")
      .filter((n) => n.endsWith(".mjs"))
      .map((n) => `assets/js/home-scene/${n}`),
    ...fs
      .readdirSync("assets/js/vendor/three-r164", { recursive: true })
      .filter((n) => /\.(js|wasm)$/.test(n))
      .map((n) => `assets/js/vendor/three-r164/${n.replaceAll("\\", "/")}`),
    "assets/models/home/manifest.json",
    "assets/models/pip/pip.glb",
    "assets/img/home/coastal-vignette.svg",
    ...fs
      .readdirSync("assets/models/home")
      .filter((n) => n.endsWith(".glb"))
      .map((n) => `assets/models/home/${n}`),
    path.posix.normalize(`assets/models/home/${manifest.wallArt.file}`),
  ];
  report.assets = files.map((file) => {
    const data = fs.readFileSync(file);
    return { file, bytes: data.length, gzipBytes: zlib.gzipSync(data).length };
  });
  report.companionScriptsGzipBytes = report.assets.filter((a) => a.file.startsWith("assets/js/companion/")).reduce((sum, a) => sum + a.gzipBytes, 0);
  report.defaultPageCompanionScriptsGzipBytes = report.assets
    .filter((a) => a.file.startsWith("assets/js/companion/") && !a.file.endsWith("studio.mjs"))
    .reduce((sum, a) => sum + a.gzipBytes, 0);
  const size = (file) => report.assets.find((a) => a.file === file).gzipBytes;
  report.largestInitialSceneGzipBytes =
    report.assets.filter((a) => !a.file.endsWith(".glb") && !a.file.endsWith(".png")).reduce((sum, a) => sum + a.gzipBytes, 0) +
    size(`assets/models/home/${manifest.shell}`) +
    size(`assets/models/home/${manifest.coast}`) +
    size("assets/models/pip/pip.glb") +
    Math.max(...manifest.rooms.map((r) => size(`assets/models/home/${r.file}`))) +
    Math.max(...manifest.avatars.map((a) => size(`assets/models/home/${a.file}`)));
  const rawSize = (file) => report.assets.find((a) => a.file === file).bytes;
  report.largestInitialSceneUncompressedHttpBytes =
    report.assets.filter((a) => !a.file.endsWith(".glb") && !a.file.endsWith(".png")).reduce((sum, a) => sum + a.bytes, 0) +
    rawSize(`assets/models/home/${manifest.shell}`) +
    rawSize(`assets/models/home/${manifest.coast}`) +
    rawSize("assets/models/pip/pip.glb") +
    Math.max(...manifest.rooms.map((r) => rawSize(`assets/models/home/${r.file}`))) +
    Math.max(...manifest.avatars.map((a) => rawSize(`assets/models/home/${a.file}`)));
  fs.writeFileSync(path.join(output, "performance.json"), JSON.stringify(report, null, 2) + "\n");
})().catch(async (error) => {
  console.error(error);
  await ownedBrowser?.close();
  process.exitCode = 1;
});
