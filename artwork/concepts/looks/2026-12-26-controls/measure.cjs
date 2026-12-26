// Run at the checkout root. Use a running root-baseurl Jekyll server.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers.js"));
const [stage = "after", mode = "base"] = process.argv.slice(2),
  dir = path.resolve(".jekyll-cache/visual-qa/look-controls", stage);
const origin = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const routes = {
  home: "/",
  guide: "/blog/2026/build-your-portfolio-website/",
  dw: "/projects/designweaver/",
  why: "/projects/what-happened-and-why/",
  cv: "/cv/",
  pub: "/publications/",
  blog: "/blog/",
  projects: "/projects/",
  roadmap: "/roadmap/",
};
const looks = ["pencil", "cosmic", "paint", "thermal"];
const sizes = { 1440: 1000, 1280: 800, 768: 1024, 390: 844 };
const wait = (p) =>
  p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
async function measure(page) {
  return page.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetHeight > 0);
    const describe = (e) => {
      const c = getComputedStyle(e),
        r = e.getBoundingClientRect();
      return [
        e.localName + "." + e.className,
        e.innerText.slice(0, 39),
        c.fontFamily.split(",")[0],
        c.fontSize,
        Math.round(r.x),
        Math.round(r.y),
        Math.round(r.width),
        Math.round(r.height),
      ];
    };
    let items = q(
      "h1,h2,h3,.home-kicker,.home-btn,.home-desk-mode-button,.post-meta,.home-lede,.post-content>p:first-of-type,.post-tags a,.home-news-item time,figcaption:not(.sr-only),.project-case-kicker,.post-title,.home-section-heading a"
    );
    return {
      theme: document.documentElement.dataset.theme,
      art: document.documentElement.dataset.artStyle,
      main: document.querySelector("main,[role=main]")?.className,
      body: document.body.className,
      overflow: document.documentElement.scrollWidth - innerWidth,
      items: items.map(describe),
      clipped: items
        .filter(
          (e) =>
            e.clientWidth > 0 &&
            ((getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 2) ||
              (getComputedStyle(e).overflowY !== "visible" && e.scrollHeight > e.clientHeight + 2))
        )
        .map(describe),
      small: items
        .filter((e) => /Graphite Sketch|Barlow Condensed/.test(getComputedStyle(e).fontFamily) && parseFloat(getComputedStyle(e).fontSize) < 19.99)
        .map(describe),
      fonts: performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes("/fonts/"))
        .map((r) => new URL(r.name).pathname.split("/").at(-1))
        .sort(),
      shift: window.shifts.reduce((a, b) => a + b, 0),
    };
  });
}
async function visit(browser, name, width, theme, look) {
  const page = await browser.newPage({ viewport: { width, height: sizes[width] }, reducedMotion: "reduce" });
  const errors = collectRuntimeErrors(page),
    requests = [];
  page.on("request", (r) => {
    let u = new URL(r.url());
    if (u.origin === origin) requests.push(u.pathname);
  });
  await preparePage(page, theme);
  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.shifts.push(e.value);
    }).observe({ type: "layout-shift", buffered: true });
  });
  const file = path.join(dir, [name, width, theme, look].join("-"));
  const direct = mode !== "switch" && look !== "realistic";
  const response = await page.goto(origin + routes[name] + (direct ? "?look=" + look : ""), { waitUntil: "load" });
  if (!response.ok()) throw Error(response.status() + " " + name);
  await wait(page);
  if (mode === "switch") {
    await page.evaluate(async (id) => {
      window.shifts = [];
      await window.siteArt.prepareLook(id);
      window.siteArt.set(id);
      document.body.getBoundingClientRect();
    }, look);
    await wait(page);
  }
  const data = await measure(page);
  if (mode === "base" && name === "guide" && look === "pencil") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument");
    data.glyphs = {};
    for (const selector of ["h1.post-title", ".post-meta", ".post-deck"]) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
      data.glyphs[selector] = (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts;
    }
  }
  if (mode === "base" && ["home", "guide"].includes(name) && look !== "realistic") {
    await page.screenshot({ path: file + ".png", animations: "disabled" });
    if (name === "home") {
      let h = page.locator(".home-section-heading").first();
      await h.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await wait(page);
      await page.screenshot({ path: file + "-section.png", animations: "disabled" });
    }
  }
  fs.writeFileSync(file + ".json", JSON.stringify({ ...data, errors, requests: requests.sort() }, null, 2));
  if (errors.length || data.overflow || data.small.length || data.clipped.length)
    console.log(file.split(path.sep).at(-1), JSON.stringify([errors.slice(0, 1), data.overflow, data.small.length, data.clipped.slice(0, 1)]));
  await page.close();
}
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-background-timer-throttling"] });
  try {
    let jobs = [];
    for (const name of mode === "wide" ? Object.keys(routes) : ["home", "guide"])
      for (const width of mode === "wide" ? [1440, 1280, 768, 390] : [1440, 390])
        for (const theme of mode === "base" ? ["light", "dark"] : ["light"])
          for (const look of mode === "base" ? [...looks, "realistic"] : looks) jobs.push([name, width, theme, look]);
    const run = async () => {
      while (jobs.length) await visit(browser, ...jobs.shift());
    };
    await Promise.all([run(), run()]);
    console.log(stage, "done");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
