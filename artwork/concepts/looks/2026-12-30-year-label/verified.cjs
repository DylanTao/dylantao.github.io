const fs = require("node:fs");
const { chromium } = require("node:module").createRequire((process.env.SITE_ROOT || process.cwd()) + "/package.json")("playwright");
(async () => {
  const b = await chromium.launch({
    args: ["--disable-gpu", "--disable-webgl"],
  });
  const out = [];
  try {
    for (const theme of ["dark", "light"]) {
      const page = await b.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
        colorScheme: theme,
      });
      const c = await page.context().newCDPSession(page);
      await c.send("Network.enable");
      await c.send("Network.setBlockedURLs", {
        urls: ["https:*", "http://www.*"],
      });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto("http://127.0.0.1:8080/publications/", {
        waitUntil: "domcontentloaded",
      });
      await page.evaluate(async () => await document.fonts.ready);
      await page.waitForTimeout(400);
      for (const w of [1280, 992, 1199, 1360, 1396, 1400, 1440, 1466, 1600]) {
        if (w !== 1280) await page.setViewportSize({ width: w, height: 800 });
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.waitForTimeout(65);
        for (const y of w === 1280 ? [0, 15, 65, 200, 800, 1600] : [15, 1400]) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
          await page.waitForTimeout(w === 1280 ? 215 : 70);
          const row = await page.evaluate(() => {
            const btn = document.querySelector("#back-to-top"),
              bar = document.querySelector("[data-scholar-year-bar]:last-child");
            const rect = (el) => {
              const r = el.getBoundingClientRect();
              return [r.left, r.top, r.right, r.bottom].map(Math.round);
            };
            const bb = rect(btn),
              yr = rect(bar),
              card = rect(bar.closest(".scholar-lens-card"));
            const [l, t, r, d] = yr,
              cy = Math.round((bb[1] + bb[3]) / 2);
            const hit = (x, y) =>
              document.elementFromPoint(x, y)?.closest("#back-to-top,[data-scholar-year-bar],.duh-companion")?.id ||
              document.elementFromPoint(x, y)?.closest("[data-scholar-year-bar]")?.dataset?.year ||
              "-";
            return {
              theme: document.documentElement.dataset.theme,
              w: innerWidth,
              y: scrollY,
              bb,
              yr,
              card,
              cls: btn.className,
              overlap: [Math.max(0, Math.min(r, bb[2]) - Math.max(l, bb[0])), Math.max(0, Math.min(d, bb[3]) - Math.max(t, bb[1]))],
              hits: [hit((l + r) / 2, cy), hit((l + r) / 2, d - 10), hit((l + r) / 2, (t + d) / 2)],
            };
          });
          out.push(row);
          if (w === 1280 || row.overlap.every(Boolean))
            console.log(row.theme, w, row.y, row.bb.join(","), row.yr.join(","), row.overlap.join(","), row.hits.join(","), row.cls);
          if (w === 1280 && y === 15)
            await page.screenshot({
              path: "served-" + theme + "-" + y + ".png",
              clip: { x: 900, y: 430, width: 380, height: 370 },
            });
        }
        fs.writeFileSync("served-results.json", JSON.stringify(out, null, 2));
      }
      await page.close();
    }
  } finally {
    await b.close();
  }
})();
