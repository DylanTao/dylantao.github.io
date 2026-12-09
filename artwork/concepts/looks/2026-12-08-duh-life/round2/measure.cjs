// Where Duh rests on a phone, measured: for each page, size and scroll position, Duh's drawn pixels (the
// canvas's own alpha, so props and limbs count) against the visual viewport, the words on the page,
// images of people, controls, and other fixed or sticky things.
// node measure.cjs <label> [--sizes=390x844,360x740] [--pages=home,...] [--shots]
// Writes rest-<label>.json, rest-<label>.md, and with --shots frames/<label>/<page> <size> <pos>.png.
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
const BASE = process.env.BASE || "http://127.0.0.1:4311/al-folio";
const PAGES = {
  home: "/",
  "home-3d": "/",
  portfolio: "/blog/2026/build-your-portfolio-website/",
  norman: "/blog/2026/don-norman-design-lab-talk/",
  blog: "/blog/",
  project: "/projects/light-paths/",
  publications: "/publications/",
  cv: "/cv/",
};
const sizes = (opt.sizes || "390x844,360x740").split(",").map((s) => s.split("x").map(Number));
const pages = (opt.pages || Object.keys(PAGES).join(",")).split(",");
const POSITIONS = Number(opt.positions || 8);
const OUT = __dirname;

// Runs in the page: what Duh's drawn pixels cover right now.
function measureNow() {
  const el = document.querySelector(".duh-companion");
  const e = el.getDuhEvidence();
  const canvas = el.querySelector("canvas");
  const vv = window.visualViewport || { width: innerWidth, height: innerHeight, offsetLeft: 0, offsetTop: 0 };
  const V = { left: vv.offsetLeft, top: vv.offsetTop, right: vv.offsetLeft + vv.width, bottom: vv.offsetTop + vv.height };
  const shown = e.visible && getComputedStyle(el).visibility !== "hidden" && parseFloat(getComputedStyle(el).opacity) > 0.5;
  const cr = canvas.getBoundingClientRect();
  const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  // The mask, one point per CSS pixel of the drawn canvas.
  const step = canvas.width / cr.width;
  const pts = [];
  for (let y = 0; y < cr.height; y++)
    for (let x = 0; x < cr.width; x++) {
      const i = (Math.floor(y * step) * canvas.width + Math.floor(x * step)) * 4 + 3;
      if (data[i] > 64) pts.push([cr.left + x + 0.5, cr.top + y + 0.5]);
    }
  let box = null;
  for (const [x, y] of pts)
    box = box
      ? {
          left: Math.min(box.left, x - 0.5),
          top: Math.min(box.top, y - 0.5),
          right: Math.max(box.right, x + 0.5),
          bottom: Math.max(box.bottom, y + 0.5),
        }
      : { left: x - 0.5, top: y - 0.5, right: x + 0.5, bottom: y + 0.5 };
  const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > V.top && r.top < V.bottom && r.right > V.left && r.left < V.right;
  const seen = (node) => {
    for (let n = node; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.05) return false;
      if (n.hidden || n.getAttribute("aria-hidden") === "true") {
        // aria-hidden decoration is still drawn: only skip if it is not painted.
      }
    }
    return true;
  };
  const mine = (n) => n.closest?.(".duh-companion");
  // Words: every text node's line boxes.
  const text = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.data.trim() || !n.parentElement || mine(n.parentElement)) continue;
    const p = n.parentElement;
    if (p.closest("script,style,noscript,template,.duh-sr-only,.sr-only,.visually-hidden")) continue;
    const pr = p.getBoundingClientRect();
    if (!inView(pr) && !(pr.width === 0 && pr.height === 0)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter(inView);
    if (!rects.length || !seen(p)) continue;
    // Clip to an ancestor that clips (a card with overflow hidden) is ignored: line boxes are what a reader sees.
    for (const r of rects) text.push({ r, what: (p.closest("a,button") ? "link " : "") + n.data.trim().slice(0, 24) });
  }
  // Images of people: photographs of a person (alt, class or file says so). The 3D home's picture is a large surface (below).
  const people = [];
  for (const img of document.querySelectorAll("img,picture,canvas,video")) {
    if (mine(img)) continue;
    const who = `${img.alt || ""} ${img.className || ""} ${img.getAttribute("src") || ""}`;
    const person = /portrait|headshot|avatar|profile|sirui_pic|photo of/i.test(who);
    if (!person) continue;
    const r = img.getBoundingClientRect();
    // A round portrait is its circle, not its square box.
    let round = false;
    for (let n = img, i = 0; n && i < 4; n = n.parentElement, i++) {
      const q = n.getBoundingClientRect();
      if (Math.abs(q.width - r.width) > 4 || Math.abs(q.height - r.height) > 4) continue;
      const radius = parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0;
      if (radius >= Math.min(q.width, q.height) * 0.4 || /%/.test(getComputedStyle(n).borderTopLeftRadius)) round = round || radius > 0;
    }
    if (inView(r) && seen(img)) people.push({ r, round, what: (img.alt || img.className || img.tagName).toString().slice(0, 24) });
  }
  // Controls, and large interactive surfaces (a scene one pans, a card that is one link).
  const controls = [],
    surfaces = [];
  for (const c of document.querySelectorAll(
    "a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=switch],[tabindex]:not([tabindex='-1'])"
  )) {
    if (mine(c)) continue;
    const r = c.getBoundingClientRect();
    if (!inView(r) || !seen(c)) continue;
    const what = (c.getAttribute("aria-label") || c.textContent || c.tagName).trim().slice(0, 24);
    // A link that wraps in a paragraph is its line boxes, not the box around them.
    for (const line of c.getClientRects()) if (inView(line)) (r.width * r.height < 40000 ? controls : surfaces).push({ r: line, what });
  }
  // Other floating things: anything fixed or sticky (the top bar, the chapter pill, back to top).
  const floating = [];
  const area = (V.right - V.left) * (V.bottom - V.top);
  for (const n of document.body.querySelectorAll("*")) {
    if (mine(n)) continue;
    const pos = getComputedStyle(n).position;
    if (pos !== "fixed" && pos !== "sticky") continue;
    const r = n.getBoundingClientRect();
    if (!inView(r) || r.width * r.height > area * 0.6 || !seen(n)) continue;
    // A sticky thing in the flow (not stuck) is page content, not floating.
    if (pos === "sticky") {
      const top = parseFloat(getComputedStyle(n).top);
      if (!(Math.abs(r.top - top) < 1.5)) continue;
    }
    floating.push({ r, what: (n.id ? "#" + n.id : "") + "." + [...n.classList].slice(0, 2).join(".") });
  }
  const over = (list) => {
    let px = 0;
    const whats = new Set();
    for (const [x, y] of pts) {
      let hit = null;
      for (const { r, what, round } of list)
        if (
          x >= r.left &&
          x < r.right &&
          y >= r.top &&
          y < r.bottom &&
          (!round || ((x - (r.left + r.right) / 2) / (r.width / 2)) ** 2 + ((y - (r.top + r.bottom) / 2) / (r.height / 2)) ** 2 <= 1)
        ) {
          hit = what;
          break;
        }
      if (hit !== null) {
        px++;
        whats.add(hit);
      }
    }
    return { px, what: [...whats].slice(0, 4) };
  };
  let outside = 0;
  if (box) outside = Math.max(0, V.left - box.left, box.right - V.right, V.top - box.top, box.bottom - V.bottom);
  let outsidePx = 0;
  for (const [x, y] of pts) if (x < V.left || x >= V.right || y < V.top || y >= V.bottom) outsidePx++;
  const r = (v) => Math.round(v);
  // For a peek: the least any place along the bottom edge could cover of people, controls and floating
  // things (the same drawing slid sideways, keeping 1 px inside the viewport), to tell a peek that could
  // have done better from one where every place along the edge crosses a control.
  let least = null;
  if (e.peek && shown && box) {
    const hard = [...people, ...controls, ...floating];
    const near = hard.filter(({ r: q }) => q.bottom > box.top && q.top < box.bottom);
    for (let dx = V.left + 1 - box.left; box.right + dx <= V.right - 1; dx += 2) {
      let px = 0;
      for (const [x, y] of pts)
        if (
          near.some(
            ({ r: q, round }) =>
              x + dx >= q.left &&
              x + dx < q.right &&
              y >= q.top &&
              y < q.bottom &&
              (!round || ((x + dx - (q.left + q.right) / 2) / (q.width / 2)) ** 2 + ((y - (q.top + q.bottom) / 2) / (q.height / 2)) ** 2 <= 1)
          )
        )
          px++;
      if (least === null || px < least) least = px;
      if (!least) break;
    }
  }
  return {
    least,
    scrollY: r(scrollY),
    x: r(e.x),
    y: r(e.y),
    shown,
    corner: Boolean(e.corner),
    peek: Boolean(e.peek),
    state: e.state,
    act: e.act,
    form: e.form,
    box: box && [r(box.left), r(box.top), r(box.right), r(box.bottom)],
    drawn: pts.length,
    outside: +outside.toFixed(1),
    outsidePx,
    text: shown ? over(text) : { px: 0, what: [] },
    people: shown ? over(people) : { px: 0, what: [] },
    controls: shown ? over(controls) : { px: 0, what: [] },
    floating: shown ? over(floating) : { px: 0, what: [] },
    surfaces: shown ? over(surfaces) : { px: 0, what: [] },
    // Without the eyes: how much of the body is above the bottom edge (for a peek).
    visibleHeight: box ? r(Math.min(box.bottom, V.bottom) - Math.max(box.top, V.top)) : 0,
  };
}

// How often the chapter pill covers words (it is not Duh's; measured for a separate decision).
function pillNow() {
  const rail = document.querySelector(".chapter-rail");
  if (!rail || rail.hidden) return null;
  const pr = rail.getBoundingClientRect();
  if (!pr.width || getComputedStyle(rail).visibility === "hidden" || parseFloat(getComputedStyle(rail).opacity) < 0.05) return { shown: false };
  const walker = document.createTreeWalker(document.querySelector("#main") || document.body, NodeFilter.SHOW_TEXT);
  let px = 0;
  const words = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.data.trim() || !n.parentElement || n.parentElement.closest(".chapter-rail,.duh-companion,script,style")) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      const w = Math.min(r.right, pr.right) - Math.max(r.left, pr.left),
        h = Math.min(r.bottom, pr.bottom) - Math.max(r.top, pr.top);
      if (w > 0 && h > 0) {
        px += w * h;
        if (words.length < 3) words.push(n.data.trim().slice(0, 20));
      }
    }
  }
  return { shown: true, px: Math.round(px), words, rect: [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) };
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const rows = [];
  const pills = [];
  for (const [w, h] of sizes)
    for (const key of pages) {
      if (key === "home-3d" && w !== 390 && !opt["all-3d"]) continue;
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        colorScheme: "light",
      });
      await ctx.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
        sessionStorage.setItem("theme", "noon");
        sessionStorage.setItem("theme-manual", "true");
        localStorage.setItem("theme", "light");
      });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      // --src serves the site's modules from the worktree, ahead of a build.
      if (opt.src)
        await ctx.route(/\/al-folio\/assets\/.*\.(js|mjs)(\?.*)?$/, (r) => {
          const file = path.join(
            "C:/dev/site-takeover-worktrees/duh-life-20261208",
            decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/al-folio\//, ""))
          );
          if (!fs.existsSync(file) || fs.readFileSync(file, "utf8").startsWith("---")) return r.continue();
          return r.fulfill({ path: file, contentType: "text/javascript" });
        });
      const page = await ctx.newPage();
      await page.goto(BASE + PAGES[key], { waitUntil: "load" });
      await page.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.().frames > 0, null, { timeout: 30000 });
      if (key === "home-3d") {
        await page.getByRole("button", { name: "3D", exact: true }).click();
        await page
          .locator("[data-home-desk-scene][data-scene-state='ready']")
          .waitFor({ state: "attached", timeout: 120000 })
          .catch(() => {});
      }
      await page.waitForTimeout(1500);
      const max = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - innerHeight));
      const n = key === "home-3d" ? 1 : POSITIONS;
      const ys = [...new Set(Array.from({ length: n }, (_, i) => Math.round((max * i) / Math.max(1, n - 1))))];
      for (let i = 0; i < ys.length; i++) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), ys[i]);
        // Settle: the scroll's dimming over, no trip under way, and still for two looks in a row.
        let prev = null;
        for (let k = 0; k < 30; k++) {
          await page.waitForTimeout(250);
          const e = await page.evaluate(() => {
            const v = document.querySelector(".duh-companion").getDuhEvidence();
            return { x: v.x, y: v.y, nav: v.navigating, outing: v.outing, state: v.state };
          });
          if (prev && !e.nav && !e.outing && Math.hypot(e.x - prev.x, e.y - prev.y) < 0.5 && k > 3) break;
          prev = e;
        }
        await page.waitForTimeout(400);
        const m = await page.evaluate(measureNow);
        const row = { page: key, size: `${w}x${h}`, pos: i, ...m };
        rows.push(row);
        const note = [
          m.outside && `out ${m.outside}`,
          m.text.px && `text ${m.text.px}`,
          m.people.px && `people ${m.people.px}`,
          m.controls.px && `ctl ${m.controls.px}`,
          m.floating.px && `float ${m.floating.px}`,
        ]
          .filter(Boolean)
          .join(" ");
        console.log(
          `${key} ${w} #${i} y=${m.scrollY} at ${m.x},${m.y} ${m.shown ? "" : "HIDDEN "}${m.corner ? "corner " : ""}${m.peek ? "peek " : ""}${note || "clear"}`
        );
        if (opt.shots && w === 390 && (i === 0 || i === Math.floor(ys.length / 2))) {
          fs.mkdirSync(path.join(OUT, "frames", label), { recursive: true });
          const file = path.join(OUT, "frames", label, `${key} ${w} ${i === 0 ? "first" : "mid"}.png`);
          try {
            await page.screenshot({ path: file, timeout: 60000 });
          } catch {
            const cdp = await ctx.newCDPSession(page);
            const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
            fs.writeFileSync(file, Buffer.from(data, "base64"));
          }
        }
      }
      // The chapter pill on the posts, at 390, over 40 positions.
      if (w === 390 && (key === "portfolio" || key === "norman")) {
        for (let i = 0; i < 40; i++) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), Math.round((max * i) / 39));
          await page.waitForTimeout(220);
          const p = await page.evaluate(pillNow);
          if (p) pills.push({ page: key, pos: i, ...p });
        }
      }
      await ctx.close();
    }
  await browser.close();
  // The table: per page and size, the worst position for each measure, and in how many positions it was not zero.
  const groups = new Map();
  for (const r of rows) {
    const k = `${r.page} ${r.size}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const fmt = (list, f) => {
    const vals = list.map(f);
    const bad = vals.filter((v) => v > 0).length;
    return bad ? `${Math.max(...vals)} (${bad}/${vals.length})` : "0";
  };
  let md = `# Duh at rest, ${label}\n\nDuh's drawn pixels (the canvas's own alpha over 25%, so limbs and forms count) at rest, per page and size over ${POSITIONS} scroll positions from top to bottom. Each cell: the worst position's value, and in brackets in how many positions it was not zero. Measured at positions where Duh sits fully out; a deliberate peek is counted on its own, on the right.\n\n- Outside: px of the drawing past the visual viewport's edge.\n- Text, people, controls, floating: px² of drawing over lines of words, photographs of a person, controls under 40,000 px² (buttons, links, switches), and fixed or sticky things (the top bar, the chapter pill, back to top).\n- Peeks: positions where Duh waits half behind the bottom edge on purpose; its strip's px² over words, and over people, controls or floating things, beside the least any place along the bottom edge could cover (where a full-width button or a wrapped link fills the whole bottom strip, no place covers nothing).\n- Large surfaces (not a rule, for reading): px² over interactive things of 40,000 px² or more (the 3D home's picture, the footer's La Jolla scene, a card that is one link).\n\n| page | size | outside px | over text px² | over people px² | over controls px² | over floating px² | hidden | peeks | peek strip over words px² | peek over people, controls, floating px² | least possible anywhere along the edge px² | large surfaces px² |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n`;
  for (const [k, list] of groups) {
    const [pg, size] = k.split(" ");
    const full = list.filter((r) => !r.peek),
      peeks = list.filter((r) => r.peek);
    const worst = (l, f) => (l.length ? Math.max(...l.map(f)) : 0);
    md += `| ${pg} | ${size} | ${fmt(full, (r) => r.outside)} | ${fmt(full, (r) => r.text.px)} | ${fmt(full, (r) => r.people.px)} | ${fmt(full, (r) => r.controls.px)} | ${fmt(full, (r) => r.floating.px)} | ${list.filter((r) => !r.shown).length} | ${peeks.length}/${list.length} | ${worst(peeks, (r) => r.text.px)} | ${worst(peeks, (r) => r.people.px + r.controls.px + r.floating.px)} | ${worst(
      peeks.filter((r) => r.people.px + r.controls.px + r.floating.px > 0),
      (r) => r.least || 0
    )} | ${fmt(list, (r) => r.surfaces?.px || 0)} |\n`;
  }
  const peeks = rows.filter((r) => r.peek);
  if (peeks.length)
    md += `\nPeeks: ${peeks.length} of ${rows.length} positions. Visible height ${Math.min(...peeks.map((r) => r.visibleHeight))} to ${Math.max(...peeks.map((r) => r.visibleHeight))} px of a body about 56 px tall; the strip covers at most ${Math.max(...peeks.map((r) => r.text.px))} px² of words.\n`;
  if (pills.length) {
    md += `\n## The chapter pill at 390 (not Duh; for a separate decision)\n\nOver 40 scroll positions on each post:\n\n| post | pill shown | covers words | worst px² | mean px² when it covers | e.g. |\n| --- | --- | --- | --- | --- | --- |\n`;
    for (const pg of ["portfolio", "norman"]) {
      const list = pills.filter((p) => p.page === pg);
      const shown = list.filter((p) => p.shown),
        covering = shown.filter((p) => p.px > 0);
      md += `| ${pg} | ${shown.length}/${list.length} | ${covering.length}/${shown.length} | ${covering.length ? Math.max(...covering.map((p) => p.px)) : 0} | ${covering.length ? Math.round(covering.reduce((a, p) => a + p.px, 0) / covering.length) : 0} | ${covering[0]?.words.join(" / ") || ""} |\n`;
    }
  }
  fs.writeFileSync(path.join(OUT, `rest-${label}.json`), JSON.stringify({ rows, pills }, null, 1));
  fs.writeFileSync(path.join(OUT, `rest-${label}.md`), md);
  console.log(md);
})();
