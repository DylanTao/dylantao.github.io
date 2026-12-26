const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { startServer } = require(path.resolve("bin/pages_like_server.cjs"));
const { preparePage, stabilizeVisuals } = require(path.resolve("test/visual/helpers.js"));
const { PNG } = require("pngjs");
const dir = ".jekyll-cache/visual-qa/paint";
const refs = {
  projects: "projects",
  publications: "publications",
  cv: "cv",
  blog: "blog",
  post: "blog/2026/specialists-generalists-ai-distributed-cognition",
};
(async () => {
  const swaps = {};
  const s = await startServer({ dir: ".jekyll-cache/paint-visit", port: 4240, plain: true, swaps });
  const b = await chromium.launch();
  const report = [];
  try {
    for (const width of [390, 1280])
      for (const look of ["noon", "evening"])
        for (const [route, href] of Object.entries(refs)) {
          const uri = "/al-folio/" + href + "/";
          const frames = [],
            layouts = [];
          const errors = [];
          for (const v of ["base", "group"]) {
            swaps[uri] = path.resolve(dir, route + "-" + v + ".html");
            const p = await b.newPage({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
            await preparePage(p, look);
            p.on("pageerror", (e) => errors.push(e.message));
            await p.goto(s.origin + uri, { waitUntil: "load" });
            await p.evaluate(() => document.fonts.ready);
            await stabilizeVisuals(p);
            await p.waitForTimeout(270);
            layouts.push(
              await p.evaluate(() => [
                document.documentElement.dataset.themeMode,
                document.querySelector("h1").offsetHeight,
                document.documentElement.scrollHeight,
                document.documentElement.scrollWidth - innerWidth,
              ])
            );
            frames.push(
              PNG.sync.read(await p.screenshot({ path: dir + "/" + route + "-" + width + "-" + look + "-" + v + ".png", animations: "disabled" }))
                .data
            );
            await p.close();
          }
          let pixels = 0;
          for (let i = 0; i < frames[0].length; i += 4) if (frames[0].readUInt32BE(i) !== frames[1].readUInt32BE(i)) pixels++;
          const entry = { route, width, look, pixels, layouts, errors };
          console.log(JSON.stringify(entry));
          report.push(entry);
          fs.writeFileSync(dir + "/parity.json", JSON.stringify(report, null, 2));
        }
  } finally {
    await b.close();
    await s.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
