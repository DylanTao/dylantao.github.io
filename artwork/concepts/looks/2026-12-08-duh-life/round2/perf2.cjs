// Every act at 390 with the CPU slowed 4x: the page's longest frame and mean frame while it plays, and
// Duh's own dearest frame with where its time went. The site's modules are served from the worktree.
// node perf2.cjs <label> [--w=390] [--route=/duh/studio/] [--acts=a,b] [--look=pencil] [--rounds=1]
const { chromium } = require("playwright");
const fs = require("fs"),
  path = require("path");
const ROOT = process.env.JS_ROOT || "C:/dev/site-takeover-worktrees/duh-life-20261208";
const label = process.argv[2] || "now";
const opt = Object.fromEntries(
  process.argv
    .slice(3)
    .map((a) => a.match(/^--([^=]+)(?:=(.*))?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2] ?? true])
);
const width = Number(opt.w || 390);
const ACTS = (
  opt.acts ||
  "street-dance,ballet,workout,climb,cooking,muse,wave,lean,step-aside,glance,pat-bounce,pat-glance,stretch,music-in,music-out,music-strum,music-deck,music-sway"
).split(",");
(async () => {
  const browser = await chromium.launch();
  const out = { width, label, rounds: [] };
  for (let round = 0; round < Number(opt.rounds || 1); round++)
    for (const look of (opt.look || "realistic,pencil").split(",")) {
      const ctx = await browser.newContext({
        viewport: { width, height: 844 },
        deviceScaleFactor: Number(opt.dpr || 2),
        isMobile: width < 500,
        hasTouch: width < 500,
      });
      await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      await ctx.route(/\/al-folio\/assets\/.*\.(js|mjs)(\?.*)?$/, (r) => {
        const file = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/al-folio\//, "")));
        if (!fs.existsSync(file) || fs.readFileSync(file, "utf8").startsWith("---")) return r.continue();
        return r.fulfill({ path: file, contentType: "text/javascript" });
      });
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:4311/al-folio${opt.route || "/duh/studio/"}?look=${look}`, { waitUntil: "load" });
      await page.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.().frames > 0);
      // As in round one: duh on the studio's floor, where every piece has room.
      await page.evaluate(() => document.querySelector("[data-duh-studio-stage]")?.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        const s = document.querySelector("[data-duh-studio-stage]")?.getBoundingClientRect();
        if (s) document.querySelector(".duh-companion").duhPlace(s.left + s.width * 0.36, s.bottom - 76);
      });
      await page.waitForTimeout(3000);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.waitForTimeout(1500);
      for (const name of ACTS) {
        // The studio places Duh for the piece itself (its replay control), as Sirui would.
        await page.evaluate(() => document.querySelector(".duh-companion").getDuhEvidence());
        await page.evaluate(() => {
          window.__gaps = [];
          let last = performance.now();
          const tick = (t) => {
            window.__gaps.push(t - last);
            last = t;
            window.__raf = requestAnimationFrame(tick);
          };
          window.__raf = requestAnimationFrame(tick);
        });
        // The climb starts a step from the studio's rock, as its button there does.
        if (name === "climb") {
          await page.evaluate(() => {
            const st = document.querySelector("[data-duh-studio-stage]").getBoundingClientRect();
            const rock = document.querySelector("[data-duh-studio-rock]").getBoundingClientRect();
            document.querySelector(".duh-companion").duhPlace(rock.left - 50, st.bottom - 76);
          });
          await page.waitForTimeout(400);
        } else if (name !== "music-strum" && name !== "music-deck" && name !== "music-sway" && name !== "music-out") {
          // Every other piece from the middle of the floor (after a climb it is up on the rock).
          await page.evaluate(() => {
            const st = document.querySelector("[data-duh-studio-stage]").getBoundingClientRect();
            const e = document.querySelector(".duh-companion");
            if (Math.abs(e.getDuhEvidence().x - (st.left + st.width * 0.36)) > 20) e.duhPlace(st.left + st.width * 0.36, st.bottom - 76);
          });
          await page.waitForTimeout(400);
        }
        const played = await page.evaluate((n) => document.querySelector(".duh-companion").duhPlay(n), name);
        await page.waitForTimeout(300);
        const e0 = await page.evaluate(() => document.querySelector(".duh-companion").getDuhEvidence());
        const length = name.startsWith("music-") && !["music-in", "music-out"].includes(name) ? 4 : e0.actLength || 2;
        await page.waitForTimeout(Math.max(0, length * 1000 - 300) + 200);
        const e = await page.evaluate(() => document.querySelector(".duh-companion").getDuhEvidence());
        const gaps = await page.evaluate(() => {
          cancelAnimationFrame(window.__raf);
          return window.__gaps.slice(2);
        });
        const worst = [e0.cost.worst, e.cost.worst].sort((a, b) => b.ms - a.ms)[0];
        const sorted = [...gaps].sort((a, b) => a - b);
        const row = {
          look,
          act: name,
          played,
          seconds: +length.toFixed(2),
          frames: gaps.length,
          longest: +Math.max(...gaps).toFixed(1),
          mean: +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(2),
          p99: +sorted[Math.floor(sorted.length * 0.99)].toFixed(1),
          over33: gaps.filter((g) => g > 33.4).length,
          duhWorst: worst,
        };
        out.rounds.push(row);
        console.log(JSON.stringify(row));
        await page.evaluate(() => document.querySelector(".duh-companion").duhMusic?.(null));
        await page.waitForTimeout(800);
      }
      await ctx.close();
    }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, `perf-${label}.json`), JSON.stringify(out, null, 1));
  let md = `# Every act at ${width}px, CPU slowed 4x (${label})\n\nThe page's frame intervals while each act plays (requestAnimationFrame, headless Chromium at 60 Hz, device pixel ratio ${Number(opt.dpr || 2)}), and Duh's own dearest frame with where its time went.\n\n| look | act | longest frame ms | mean frame ms | frames over 33.4 ms | Duh's dearest frame ms (where) |\n| --- | --- | --- | --- | --- | --- |\n`;
  for (const r of out.rounds) {
    const w = r.duhWorst || {};
    const where = Object.entries(w)
      .filter(([k, v]) => !["ms", "act", "state"].includes(k) && v >= 1)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
    md += `| ${r.look} | ${r.act}${r.played ? "" : " (did not play)"} | ${r.longest} | ${r.mean} | ${r.over33} | ${w.ms ?? "?"}${where ? ` (${where})` : ""} |\n`;
  }
  fs.writeFileSync(path.join(__dirname, `perf-${label}.md`), md);
  console.log(md);
})();
