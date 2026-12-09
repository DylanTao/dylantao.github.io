// Where duh jumps: every frame's drawn position (evidence.drawn) through six cases, at 390 and 1440, and
// the largest single-frame move outside a throw's own flight (AIRBORNE, HELD). Real time, no fake clock.
// node jumps.cjs <label> [--src] [--root=<dir>] [--w=390,1440] [--cases=throw,cover,scroll,resize,reset,page,peek] [--shots] [--reduced]
// (peek, added in round three, is not in the default list: run it with --cases=peek.)
// Writes jumps-<label>.json/.md; with --shots every frame of each case in tracks/<label>/.
// --src serves the companion scripts from --root (default the worktree; before-src/ holds the branch's
// starting point, 939197c6d). Round three (December 9): frames before duh's first frame of its own (the
// canvas still blank) and frames in a hold (HANG, SIT) are left out as well as a throw's flight and a hand.
const { chromium } = require("playwright");
const fs = require("fs"),
  path = require("path");
const label = process.argv[2] || "now";
const opt = Object.fromEntries(
  process.argv
    .slice(3)
    .map((a) => a.match(/^--([^=]+)(?:=(.*))?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2] ?? true])
);
const BASE = "http://127.0.0.1:4311/al-folio";
const ROOT = opt.root || "C:/dev/site-takeover-worktrees/duh-life-20261208";
const widths = String(opt.w || "390,1440")
  .split(",")
  .map(Number);
const CASES = String(opt.cases || "throw,cover,scroll,resize,reset,page").split(",");

async function context(browser, width, reduced) {
  const mobile = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 1000 },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await ctx.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    // Sample every frame from the start of the page, so an arrival is seen too.
    window.__duhTrack = [];
    const tick = () => {
      const el = document.querySelector(".duh-companion");
      const e = el?.getDuhEvidence?.();
      if (e) {
        const style = getComputedStyle(el);
        window.__duhTrack.push({
          t: performance.now(),
          x: e.drawn[0],
          y: e.drawn[1],
          state: e.state,
          outing: e.outing,
          visible: e.visible,
          opacity: +style.opacity,
          peek: e.peek,
          frames: e.frames,
          journey: e.journey ?? null,
          nav: e.navigating,
          sink: e.sink,
        });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  if (opt.src)
    await ctx.route(/\/al-folio\/assets\/.*\.(js|mjs)(\?.*)?$/, (r) => {
      const file = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/al-folio\//, "")));
      if (!fs.existsSync(file) || fs.readFileSync(file, "utf8").startsWith("---")) return r.continue();
      return r.fulfill({ path: file, contentType: "text/javascript" });
    });
  return ctx;
}
const ev = (page) => page.evaluate(() => document.querySelector(".duh-companion").getDuhEvidence());
async function ready(page, route) {
  await page.goto(BASE + route, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.().frames > 0);
  await page.waitForTimeout(2500);
}
const mark = (page) => page.evaluate(() => window.__duhTrack.length);
const track = (page, from) => page.evaluate((f) => window.__duhTrack.slice(f), from);
// The largest move between two frames where neither is in a throw's flight, in a hand or in a hold, and
// duh has drawn itself at least once.
const EXEMPT = ["AIRBORNE", "HELD", "HANG", "SIT"];
function worst(frames) {
  let best = { d: 0 };
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1],
      b = frames[i];
    if (EXEMPT.includes(a.state) || EXEMPT.includes(b.state)) continue;
    if (!a.frames || !b.frames) continue;
    if (!a.visible || a.opacity < 0.05) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > best.d)
      best = {
        d: +d.toFixed(1),
        i,
        t: Math.round(b.t - frames[0].t),
        from: [a.x, a.y],
        to: [b.x, b.y],
        states: [a.state, b.state],
        outing: [a.outing, b.outing],
        journey: [a.journey, b.journey],
      };
  }
  return best;
}
async function throwOnto(page, width) {
  // A quick fling from duh toward the middle of the page's words, released in motion.
  const e = await ev(page);
  const at = { x: e.drawn[0], y: e.drawn[1] - (e.peek ? 10 : 0) };
  const to = { x: width * 0.5, y: width < 500 ? 360 : 420 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(at.x + ((to.x - at.x) * i) / 6, at.y + ((to.y - at.y) * i) / 6);
    await page.waitForTimeout(12);
  }
  await page.mouse.up();
}
const ROUTE = {
  throw: "/blog/2026/build-your-portfolio-website/",
  cover: "/blog/",
  scroll: "/blog/2026/build-your-portfolio-website/",
  resize: "/blog/",
  // A recall from where a scroll left it (under reduced motion it stays there, over words or not).
  reset: "/blog/2026/build-your-portfolio-website/",
  page: "/blog/",
  peek: "/blog/2026/build-your-portfolio-website/",
};
(async () => {
  const browser = await chromium.launch();
  const rows = [];
  for (const reduced of opt.reduced ? [false, true] : [false])
    for (const width of widths)
      for (const kind of CASES) {
        const ctx = await context(browser, width, reduced);
        const page = await ctx.newPage();
        page.on("pageerror", (e) => console.log("pageerror", kind, width, reduced, e.message));
        page.on("console", (m) => m.type() === "error" && console.log("console", kind, width, m.text().slice(0, 200)));
        await ready(page, ROUTE[kind]);
        if (kind === "scroll") (await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" })), await page.waitForTimeout(2500));
        if (kind === "reset") (await page.evaluate(() => scrollTo({ top: 420, behavior: "instant" })), await page.waitForTimeout(3500));
        const from = await mark(page);
        let frames;
        if (kind === "throw") {
          await throwOnto(page, width);
          // Until it has landed and whatever it does after landing is over (December 9: a fixed 4.5 s
          // could end mid-flight on a loaded machine), at most 15 s.
          for (let t = 0, calm = 0; t < 15000 && calm < 1500; t += 250) {
            await page.waitForTimeout(250);
            const e = await ev(page);
            calm = ["AIRBORNE", "HELD", "HANG", "SIT"].includes(e.state) || e.journey || e.outing ? 0 : calm + 250;
          }
        } else if (kind === "cover") {
          // Something opens over where it sits (a figure, a panel): its seat is gone.
          await page.evaluate(() => {
            const e = document.querySelector(".duh-companion").getDuhEvidence();
            const p = document.createElement("figure");
            p.dataset.duhProbe = "";
            p.textContent = "Something opened here. ".repeat(12);
            Object.assign(p.style, {
              position: "fixed",
              left: e.x - 150 + "px",
              top: e.y - 120 + "px",
              width: "300px",
              height: "240px",
              margin: 0,
              background: "#eee",
            });
            document.querySelector("#main").append(p);
          });
          await page.waitForTimeout(4000);
        } else if (kind === "scroll") {
          for (let i = 0; i < 4; i++) {
            await page.evaluate(() => scrollBy({ top: 260, behavior: "instant" }));
            await page.waitForTimeout(700);
          }
          await page.waitForTimeout(3000);
        } else if (kind === "resize") {
          const v = page.viewportSize();
          await page.setViewportSize({ width: v.width, height: v.height - 240 });
          await page.waitForTimeout(2500);
          await page.setViewportSize({ width: Math.round(v.width * (width < 500 ? 0.92 : 0.7)), height: v.height });
          await page.waitForTimeout(3000);
        } else if (kind === "peek") {
          // Words over the whole screen leave no clear place: into a peek. Called out by the keyboard and
          // back in; then the words go and it comes out of the peek to a seat.
          await page.evaluate(() => {
            const p = document.createElement("div");
            p.className = "caption";
            p.dataset.duhReadingProbe = "";
            p.textContent = "Words from top to bottom. ".repeat(80);
            Object.assign(p.style, { position: "fixed", inset: "60px 0 0", margin: "0", overflow: "hidden" });
            document.querySelector("#main").append(p);
          });
          await page.waitForTimeout(3500);
          await page.locator(".duh-hit").focus();
          await page.waitForTimeout(1500);
          await page.locator(".duh-hit").blur();
          await page.waitForTimeout(10000);
          await page.evaluate(() => document.querySelector("[data-duh-reading-probe]").remove());
          await page.waitForTimeout(4000);
        } else if (kind === "reset") {
          await page.locator(".duh-hit").press("r");
          await page.waitForTimeout(3500);
        } else if (kind === "page") {
          // A page change: the next page's first frames (duh arrives).
          const link = await page.evaluate(() => [...document.querySelectorAll("#main a[href*='/blog/20']")][0]?.getAttribute("href"));
          await page.evaluate(() => (window.__mark = 1));
          await page.goto(new URL(link, page.url()).href, { waitUntil: "load" });
          await page.waitForTimeout(3500);
          frames = await track(page, 0);
        }
        frames = frames || (await track(page, from));
        const w = worst(frames);
        const row = {
          width,
          reduced,
          kind,
          route: ROUTE[kind],
          frames: frames.length,
          worst: w,
          firstVisible: frames.find((f) => f.visible && f.opacity > 0.05) || null,
        };
        rows.push(row);
        console.log(JSON.stringify({ width, reduced, kind, frames: frames.length, worst: w }));
        if (opt.shots) {
          fs.mkdirSync(path.join(__dirname, "tracks", label), { recursive: true });
          fs.writeFileSync(path.join(__dirname, "tracks", label, `${kind}-${width}${reduced ? "-reduced" : ""}.json`), JSON.stringify(frames));
        }
        await ctx.close();
      }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, `jumps-${label}.json`), JSON.stringify(rows, null, 1));
  let md = `# duh's largest single-frame move outside a throw's flight (${label})\n\nEvery frame's drawn position (requestAnimationFrame, real time, device pixel ratio 1). Frames in a throw's own flight, in a hand or in a hold (AIRBORNE, HELD, HANG, SIT) are left out; so are frames where duh is not shown or has not yet drawn itself.\n\n| width | reduced motion | case | route | frames | largest move px | from -> to | states | outing | trip |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;
  for (const r of rows)
    md += `| ${r.width} | ${r.reduced ? "yes" : "no"} | ${r.kind} | ${r.route} | ${r.frames} | ${r.worst.d} | ${r.worst.from ? `${r.worst.from.map(Math.round)} -> ${r.worst.to.map(Math.round)}` : ""} | ${(r.worst.states || []).join(" -> ")} | ${(r.worst.outing || []).join(" -> ")} | ${(r.worst.journey || []).join(" -> ")} |\n`;
  fs.writeFileSync(path.join(__dirname, `jumps-${label}.md`), md);
  console.log(md);
})();
