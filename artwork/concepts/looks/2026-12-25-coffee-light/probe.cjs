// Chrome desk study. Run from the repository root against the Docker preview.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  cp = require("node:child_process");
const { preparePage, collectRuntimeErrors } = require(process.cwd() + "/test/visual/helpers");
const label = process.argv[2] || "after",
  folder = process.env.OUT || ".jekyll-cache/visual-qa/mug-dec25";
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
        ? cp.execFileSync("git", ["show", "70b197adc:" + file], { encoding: "utf8" })
        : fs.readFileSync(file, "utf8");
      // Collect the CPU interval already timed by the animation. GPU execution is asynchronous.
      code = code.replace(
        "const t2 = performance.now();",
        "const t2 = performance.now(); if(spill?.mode==='flowing')window.flow.push([t1-t0,t2-t1,spillMesh.scale.x*spillMesh.scale.y]);"
      );
      return r.fulfill({ body: code.replaceAll("checkShaderErrors = false", "checkShaderErrors = true"), contentType: "application/javascript" });
    });
    await page.route(/\/assets\/js\/home-desk\/spill\.mjs/, (r) => {
      const file = "assets/js/home-desk/spill.mjs";
      const body = label.startsWith("before")
        ? cp.execFileSync("git", ["show", "70b197adc:" + file], { encoding: "utf8" })
        : fs.readFileSync(file, "utf8");
      return r.fulfill({ body, contentType: "application/javascript" });
    });
    const errors = collectRuntimeErrors(page);
    await page.addInitScript(() => {
      const original = WebGL2RenderingContext.prototype.clear;
      window.cupFrames = 0;
      window.flow = [];
      WebGL2RenderingContext.prototype.clear = function (bits) {
        if (bits & this.COLOR_BUFFER_BIT && this.canvas.hasAttribute?.("data-home-desk-mug-canvas")) ++window.cupFrames;
        return original.call(this, bits);
      };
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
    await shot("rest", 700);
    await mug.hover();
    await shot("hover", 600);
    await shot("late", 850);
    if (!label.startsWith("before")) {
      await page.evaluate(() => (document.documentElement.dataset.artStyle = "pencil"));
      await shot("pencil");
      await page.evaluate(() => (document.documentElement.dataset.themeMode = "evening"));
      await shot("chalk");
      await page.evaluate(() => {
        document.documentElement.dataset.artStyle = "realistic";
        document.documentElement.dataset.themeMode = "noon";
      });
      await shot("again");
    }
    const result = await page.evaluate(async () => {
      const frames = window.cupFrames,
        start = performance.now();
      let raf = 0;
      while (performance.now() - start < 1600) {
        await new Promise(requestAnimationFrame);
        ++raf;
      }
      return { raf, draws: window.cupFrames - frames, ms: Math.round(performance.now() - start), lift: window.homeDesk.evidence().lift };
    });
    console.log("steam sample", JSON.stringify(result));
    await time(650);
    await shot("half");
    await page.evaluate(() => (document.documentElement.dataset.themeMode = "evening"));
    await time(450);
    await shot("evening");
    await time(1270);
    await shot("night");
    await page.evaluate(() => (document.documentElement.dataset.themeMode = "noon"));
    await time(450);
    await page.waitForTimeout(350);
    await mug.focus();
    await page.keyboard.press("Enter");
    await shot("turn", 340, 115);
    await shot("pour", 750, 165);
    await shot("mouth", 900, 112);
    await page.keyboard.press("Escape");
    await shot("stain", 1200, 165);
    const times = await page.evaluate(() => window.flow);
    if (times.length < 8 || result.lift < 4.9 || !result.draws) throw Error("Animation did not run");
    const summary = (cols) => {
      const ms = times.map((row) => cols.reduce((sum, i) => sum + row[i], 0)).sort((a, b) => a - b);
      return { avg: +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(3), p95: +ms[Math.floor(0.95 * ms.length)].toFixed(3) };
    };
    const { onDesk, soaked, fallen, spilled, dropsFallen } = await state();
    console.log(
      "flow",
      JSON.stringify({
        frames: times.length,
        physics: summary([0]),
        area: summary([2]),
        submit: summary([1]),
        cpu: summary([0, 1]),
        onDesk,
        soaked,
        fallen,
        spilled,
        dropsFallen,
      })
    );
    fs.writeFileSync(
      folder + "/" + label + ".csv",
      "physics_ms,submission_ms,area_fraction\n" + times.map((t) => t.map((v) => v.toFixed(3)).join(",")).join("\n") + "\n"
    );
    if (errors.length) throw Error(errors.join("\n"));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
