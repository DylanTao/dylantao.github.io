// From the repository root, with the Docker preview on localhost:8080.
// These are browser times, not calibration measurements for physical drinks.
const out = process.env.OUT || ".jekyll-cache/visual-qa/first-pour";
const labelName = process.argv[2] || "motion";
const { chromium } = require("playwright"),
  fs = require("node:fs");
const { preparePage } = require(process.cwd() + "/test/visual/helpers");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    for (const w of [1440, 390]) {
      const p = await b.newPage({ viewport: { width: w, height: 1000 }, deviceScaleFactor: 2, isMobile: w < 500, hasTouch: w < 500 });
      await preparePage(p, "light");
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (e) => {
        if (/THREE.WebGLProgram|Shader Error/.test(e.text())) errors.push(e.text());
      });
      await p.route(/\/livereload.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
      await p.goto("http://127.0.0.1:8080/", { waitUntil: "load" });
      const opener = p.locator("[data-home-record-open]");
      await opener.click();
      if (await p.locator("[data-home-record-console]").isHidden()) await opener.click();
      await p.waitForFunction(() => window.homeDesk?.evidence().shown, null, { timeout: 9000 });
      await p.evaluate(async () => {
        const mug = await window.homeDesk.ensureMug();
        if (!mug) throw Error("missing");
        mug.setMinute(450);
        window.cup = mug;
        document.querySelector("[data-home-artifact-stage]").scrollIntoView({ block: "center", behavior: "instant" });
      });
      await p.waitForTimeout(610);
      const stage = p.locator("[data-home-artifact-stage]");
      for (const id of ["americano", "matcha", "mango"]) {
        await p.evaluate(async (id) => {
          cup.setStill(true);
          cup.setDrink(id);
          cup.setStill(false);
          window.trace = [];
          const start = performance.now();
          cup.peek();
          function sample() {
            const e = cup.evidence(),
              ms = performance.now() - start;
            trace.push({
              ms: Math.round(ms),
              vol: e.volume,
              area: e.wetArea,
              paper: e.soaked,
              desk: e.onDesk,
              lost: e.spilled - e.onDesk - e.fallen - e.evaporated,
              air: e.drops,
              draw: e.cost.draw,
              step: e.cost.step,
            });
            if (ms < 2360) requestAnimationFrame(sample);
          }
          sample();
        }, id);
        const label = out + "/" + labelName + "-" + w + "-" + id;
        await p.waitForTimeout(490);
        await stage.screenshot({ path: label + "-fall.png" });
        await p.waitForFunction(() => trace.at(-1).ms >= 2360);
        const a = await p.evaluate(() => trace);
        const end = a.at(-1);
        fs.writeFileSync(label + ".json", JSON.stringify(a));
        console.log(
          id,
          w,
          "half cup",
          a.find((f) => f.vol < 0.44)?.ms,
          "first wet",
          a.find((f) => f.area > 0)?.ms,
          "empty",
          a.find((f) => f.vol < 0.001)?.ms,
          "frames",
          a.length,
          "end",
          JSON.stringify(end)
        );
        if (Math.abs(end.lost) > 0.00005 || !end.paper || end.air > 0 || !end.desk) process.exitCode = 1;
        await p.evaluate(() => cup.setStill(true));
      }
      console.log("issues", errors);
      if (errors.length) process.exitCode = 1;
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
