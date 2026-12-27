// Chrome desk study. Run from the repository root against the Docker preview.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  cp = require("node:child_process");
const { preparePage, collectRuntimeErrors } = require(process.cwd() + "/test/visual/helpers");
const label = process.argv[2] || "after",
  folder = process.env.OUT || ".jekyll-cache/visual-qa/first-pour";
(async () => {
  const width = Number(process.env.WIDTH) || 1440;
  fs.mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({
    args: process.env.SOFTWARE !== "1" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: +process.env.DPR || 2 });
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    await page.route(/\/assets\/js\/home-desk\/mug\.mjs/, (r) => {
      const file = "assets/js/home-desk/mug.mjs";
      let code = label.startsWith("before")
        ? cp.execFileSync("git", ["show", "f6c245f56:" + file], { encoding: "utf8" })
        : fs.readFileSync(file, "utf8");
      code = code
        .replace("spill = createSpill({", "const start=performance.now();spill = createSpill({")
        .replace("written = coverage = null;", "window.layout=performance.now()-start;written = coverage = null;")
        .replace("      uploadSpill();", "      const begin=performance.now();uploadSpill();window.upload=performance.now()-begin;");
      // Collect the CPU interval already timed by the animation. GPU execution is asynchronous.
      code = code.replace(
        "const t2 = performance.now();",
        "const t2 = performance.now(); if(window.testing)window.flow.push([t0,t1-t0,t2-t1,spill?.mode==='flowing'?spillMesh.scale.x*spillMesh.scale.y:0,window.layout||0,window.upload||0,time,dt,frame?1:0]);window.layout=window.upload=0;"
      );
      return r.fulfill({ body: code, contentType: "application/javascript" });
    });
    await page.route(/\/assets\/js\/home-desk\/spill\.mjs/, (r) => {
      const file = "assets/js/home-desk/spill.mjs";
      const body = label.startsWith("before")
        ? cp.execFileSync("git", ["show", "f6c245f56:" + file], { encoding: "utf8" })
        : fs.readFileSync(file, "utf8");
      return r.fulfill({ body, contentType: "application/javascript" });
    });

    await page.route(/home-desk[\/]desk[.]mjs/, (r) => {
      const path = "assets/js/home-desk/desk.mjs";
      const body = label.startsWith("before")
        ? cp.execFileSync("git", ["show", "f6c245f56:" + path], { encoding: "utf8" })
        : fs.readFileSync(path, "utf8");
      return r.fulfill({ body, contentType: "application/javascript" });
    });
    // The desk comparison used the original audio. For the sound comparison
    // hold the new desk fixed and change only the synthesis loop.
    const sound = /^(oldSound|newSound)/.test(label);
    await page.route(/\/sound\/gesture-foley\.mjs/, (r) => {
      const file = "assets/js/sound/gesture-foley.mjs";
      let body = label.startsWith("newSound")
        ? fs.readFileSync(file, "utf8")
        : cp.execFileSync("git", ["show", "f6c245f56:" + file], { encoding: "utf8" });
      if (sound) {
        body = body
          .replace("for (let b = 0; b < count; b++)", "const begin = performance.now(); for (let b = 0; b < count; b++)")
          .replace(
            /(const begin = performance.now\(\); for \(let b[\s\S]*?)(let peak = 0;)/,
            '$1 if (key === "pour") window.stream = [begin,performance.now()]; $2'
          );
      }
      return r.fulfill({ body, contentType: "application/javascript" });
    });
    const errors = collectRuntimeErrors(page);
    await page.addInitScript(() => {
      window.flow = [];
    });
    page.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    page.on("console", (m) => {
      if (m.text().includes("valid digest")) return;
      if (m.type() === "error" || m.text().includes("THREE.WebGLProgram")) console.log(m.text().slice(0, 1100));
    });
    await page.goto(process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080/", { waitUntil: "load" });
    const open = page.locator("[data-home-record-open]");
    await open.click();
    if (await page.locator("[data-home-record-console]").isHidden()) await open.click();
    await page.evaluate(() => window.homeDesk.ensureMug());
    await page.waitForFunction(
      () => window.homeDesk?.evidence().shown && window.homeDesk.evidence().tilt > 0.98 && !window.homeDesk.evidence().arriving
    );
    await page.evaluate(async () => {
      (await window.homeDesk.ensureMug()).setStill(false);
    });
    const mug = page.locator("[data-home-desk-mug]");
    await mug.scrollIntoViewIfNeeded();
    await mug.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const b = await mug.boundingBox();
    console.log(b);
    const state = () => page.evaluate(() => window.homeDesk.evidence());
    const time = (minute) =>
      page.evaluate((minute) => window.dispatchEvent(new CustomEvent("siteTimeChange", { detail: { minute, preview: minute } })), minute);
    async function shot(name, delay = 450, extra = 0) {
      await page.waitForTimeout(delay);
      const { volume, lift, tip, cost, spilled, spill } = await state();
      console.log(name, { volume, lift, tip, cost, spilled, spill });
      const x = Math.max(0, b.x - 52 - extra),
        y = Math.max(0, b.y - 75 - extra);
      await page.screenshot({
        path: folder + "/" + label + "-" + name + ".png",
        clip: { x, y, width: Math.min(width - x, b.width + 104 + 2 * extra), height: Math.min(1000 - y, b.height + 142 + 2 * extra) },
      });
    }
    await time(450);

    await page.waitForTimeout(600);
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector("[data-home-desk-mug-canvas]").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
      window.testing = true;
      return gpu;
    });
    await mug.hover();
    await page.waitForTimeout(520);
    await mug.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => new Set(window.flow.filter((t) => t[3]).map((t) => t[6])).size >= 96, null, { timeout: 7500 });
    const times = await page.evaluate(() => window.flow);
    if (sound) {
      const [begin, end] = await page.evaluate(() => window.stream);
      const entry = times.find((t) => t[0] <= begin && t[0] + t[1] + t[2] >= end);
      if (!entry) throw Error("Synthesis outside measured frames");
      console.log("Stream", label, +(end - begin).toFixed(3), +(entry[1] + entry[2]).toFixed(3));
    }
    const wet = times.findIndex((t) => t[3]);
    if (wet < 0 || !times[wet][4] || !times[wet][5] || errors.length) throw Error("Missing measurements " + errors);
    const frames = [];
    for (const t of times) {
      if (frames.length && t[6] === frames.at(-1)[6]) {
        const f = frames.at(-1);
        f[1] += t[1];
        f[2] += t[2];
        f[3] = f[3] || t[3];
        f[4] += t[4];
        f[5] += t[5];
      } else frames.push([...t]);
    }
    const total = (t) => +(t[1] + t[2]).toFixed(3);
    const max = (arr) => Math.max(...arr.map(total));
    const land = frames.findIndex((t) => t[3]);
    const active = frames
      .slice(land + 1, land + 96)
      .map(total)
      .sort((a, b) => a - b);
    const row = {
      label,
      gpu,
      dry: land,
      duplicate: times.length - frames.length,
      nested: times.filter((t) => t[8]).length,
      before: max(frames.slice(0, land)),
      land: total(frames[land]),
      setup: +times[wet][4].toFixed(3),
      draw: +times[wet][2].toFixed(3),
      upload: +times[wet][5].toFixed(3),
      post: max(frames.slice(land + 1, land + 96)),
      mean: +(active.reduce((a, b) => a + b, 0) / active.length).toFixed(3),
      p95: active[90],
      area: +times[wet][3].toFixed(4),
    };
    console.log(JSON.stringify(row));
    fs.writeFileSync(folder + "/" + label + ".json", JSON.stringify({ row, times }));
    await shot("pour", 0, 165);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
