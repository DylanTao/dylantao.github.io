// Captures the real pages shown in Figure 3 of the portfolio post (/blog/2026/build-your-portfolio-website/):
// the site read three ways, each cropped to what its sentence names. The home's first screen (the home
// line and the portrait), two or three cards of selected work, and the part of the DesignWeaver case
// study that shows a problem and a choice. Written on December 8, 2026; round three crops each picture
// to its element and takes it at twice the pixels, so the post can show it large and zoom it whole.
// (Round two's whole-viewport captures and the DesignWeaver page top that Figure 1 used are archived in
// artwork/concepts/looks/2026-12-08-portfolio-post-norman/.) Run it against a local build, then re-encode:
//
//   node bin/capture_portfolio_post_figures.cjs http://127.0.0.1:4421/al-folio/ <outDir>
//   python <to_webp.py> <outDir>/<name>.png assets/img/portfolio-post/<name>.webp 1600
//
// The pictures are taken at noon in La Jolla, in the light theme and the Photoreal look, with reduced
// motion, so every capture is the same calm state. Change the date in the post's caption when they
// are retaken.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const NOON = "2026-12-08T12:00:00-08:00";
const SHOTS = [
  // name, route, and the box to crop: an element, or a heading and the height below it, padded.
  { name: "read-5-seconds", route: "", at: "section.home-hero", pad: 8 },
  { name: "read-30-seconds", route: "", heading: "Papers worth opening first.", height: 525, width: 1036, pad: 44 },
  { name: "read-5-minutes", route: "projects/designweaver/", at: "section.artifact-spread", pad: 24 },
];
const W = 1280;
const H = 800;

(async () => {
  const [base, outDir] = process.argv.slice(2);
  if (!base || !outDir) throw new Error("usage: node bin/capture_portfolio_post_figures.cjs <baseUrl/> <outDir>");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const shot of SHOTS) {
    const ctx = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 2,
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("theme", "light");
      } catch (e) {}
    });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date(NOON));
    await page.goto(base + shot.route + "?look=realistic", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    // The companion and other floating helpers are not part of the page being shown.
    await page.addStyleTag({
      content:
        ".duh-companion, .duh-loose-piece, .pip-companion, .pip-portals, .chapter-rail, #navbar, .navbar, header.site-header, .scroll-progress, [class*='back-to-top'], [class*='to-top'], [class*='progress-bar'] { visibility: hidden !important; }",
    });
    const box = await page.evaluate(
      ({ at, heading, height, width, pad }) => {
        const el = at ? document.querySelector(at) : [...document.querySelectorAll("h2, h3")].find((node) => node.textContent.trim() === heading);
        el.scrollIntoView({ block: "start" });
        // A heading crops to the width of its section; an element crops to itself.
        const r = el.getBoundingClientRect();
        const f = (at ? el : el.closest("section") || el.parentElement).getBoundingClientRect();
        const x = Math.max(0, f.left - pad);
        return {
          x,
          y: r.top + window.scrollY - pad,
          width: Math.min(width || f.width + pad * 2, document.documentElement.clientWidth - x),
          height: (height || r.height) + pad * 2,
        };
      },
      { at: shot.at, heading: shot.heading, height: shot.height, width: shot.width, pad: shot.pad || 0 }
    );
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(outDir, shot.name + ".png"), clip: box, fullPage: true });
    console.log("captured", shot.name, JSON.stringify(box));
    await ctx.close();
  }
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
