const { chromium, webkit, devices } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const output = process.argv[2];
  if (!output) throw Error("Supply an output directory outside the checkout");
  fs.mkdirSync(output, { recursive: true });
  const report = [];
  for (const engine of [webkit, chromium]) {
    const b = await engine.launch();
    try {
      const p = await b.newPage({ ...devices["iPhone 13"], deviceScaleFactor: 1, viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
      p.on("pageerror", (e) => console.log("pageerror", e.message));
      for (const style of ["realistic", "pencil", "field-guide", "paint", "silkscreen", "cosmic", "thermal"]) {
        await p.goto("http://127.0.0.1:8080/cv/?look=" + style);
        for (const [width, height] of [
          [320, 640],
          [390, 844],
          [740, 355],
          [768, 1024],
        ]) {
          await p.setViewportSize({ width, height });
          await p.locator("[data-theme-toggle]:visible").first().tap();
          const panel = p.locator("[data-theme-menu]:visible").first();
          await panel.waitFor();
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(240);
          const metrics = await panel.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const over = [...el.querySelectorAll("button,[data-look-stop],.coastal-media-piece,.coastal-look-name,[role=slider]")]
              .filter((e) => {
                const a = e.getBoundingClientRect();
                return a.width > 1 && (a.left < r.left - 1 || a.right > r.right + 1);
              })
              .map((e) => e.className);
            return [
              el.scrollWidth - el.clientWidth,
              Math.round(r.x),
              Math.round(r.right),
              Math.round(r.bottom),
              getComputedStyle(el).backgroundColor,
              over,
            ];
          });
          const trouble = metrics[0] > 1 || metrics[1] < 0 || metrics[2] > width || metrics[3] > height || metrics[5].length;
          if (trouble || (style === "realistic" && width < 768) || (style === "pencil" && width === 320))
            await p.screenshot({ path: path.join(output, engine.name() + "-" + style + "-" + width + ".png") });
          if (trouble) console.log("problem", engine.name(), style, width, JSON.stringify(metrics).slice(0, 110));
          report.push([engine.name(), style, width, ...metrics]);
          await p.keyboard.press("Escape");
          await panel.waitFor({ state: "hidden" });
        }
      }
    } finally {
      await b.close();
    }
  }
  fs.writeFileSync(path.join(output, "report-panel.json"), JSON.stringify(report));
  console.log(report.length);
  if (
    report.length !== 56 ||
    report.some(
      ([, , width, extra, x, right, bottom, , over]) =>
        extra > 1 || x < 0 || right > width || bottom > { 320: 640, 390: 844, 740: 355, 768: 1024 }[width] || over.length
    )
  )
    throw Error("panel check failed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
