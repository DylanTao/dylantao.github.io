// Compare both cascades on the very same DOM. No second navigation, clocks or live analytics.
const fs = require("node:fs"),
  path = require("node:path"),
  zlib = require("node:zlib");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const routes = {
  "/": "h1",
  "/projects/designweaver/": "h1",
  "/projects/what-happened-and-why/": "h1",
  "/blog/": ".blog-index",
  "/cv/": ".cv-heading-row",
  "/github-activity/": ".github-activity-page",
  "/roadmap/": ".roadmap",
  "/projects/": ".graphics-lab-where",
  "/projects/graphics-lab/": ".graphics-lab-experiment",
  "/projects/graphics-performance/": ".performance-evidence",
  "/projects/light-paths/": ".light-lab",
  "/projects/homepage-desk-scene/": ".build-diary",
  "/projects/house-in-the-cliff/": ".build-diary",
};
const out = process.env.OUTPUT;
const styles = ["before", "finishes", "page-tools"].map((file) => fs.readFileSync(path.join(out, file + ".css"), "utf8"));
const [base, shared, tools] = styles;
const sizes = styles.map((s) => [Buffer.byteLength(s), zlib.gzipSync(s, { level: 8 }).length]);
const control = process.argv.includes("--control");
const label = control ? "control" : "final";
const result = [];
async function check(browser, route, selector, width) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: "reduce" });
  try {
    await page.route("**/*", (r) => {
      const req = r.request(),
        u = new URL(req.url());
      if (u.host !== "127.0.0.1:8080" || req.resourceType() === "script") return r.abort();
      if (u.pathname === "/assets/css/page-tools.css") return r.fulfill({ contentType: "text/css", body: "" });
      if (u.pathname === "/assets/css/finishes.css") return r.fulfill({ contentType: "text/css", body: base });
      return r.continue();
    });
    await page.goto("http://127.0.0.1:8080" + route, { waitUntil: "domcontentloaded" });
    const optIn = ["/cv/", "/github-activity/", "/roadmap/", "/projects/light-paths/"].includes(route);
    await page.evaluate(
      ({ shared, tools, optIn, width }) => {
        document.documentElement.setAttribute("data-theme", width === 390 ? "dark" : "light");
        document.documentElement.setAttribute("data-theme-mode", width === 390 ? "evening" : "noon");
        const node = document.querySelector('link[href*="/assets/css/finishes.css"]');
        window.ref = node;
        window.next = [...(optIn ? [tools] : []), shared].map((txt) => {
          const el = document.createElement("style");
          el.textContent = txt.replaceAll('url("../', 'url("/assets/');
          node.before(el);
          el.disabled = true;
          return el;
        });
        const freeze = document.createElement("style");
        freeze.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}";
        document.head.append(freeze);
      },
      { shared: control ? base : shared, tools, optIn: !control && optIn, width }
    );
    const target = page.locator(selector).first();
    await target.evaluate((el) => {
      for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor.matches("details")) ancestor.open = true;
        if (ancestor.hidden) ancestor.hidden = false;
      }
      el.scrollIntoView({ block: "center" });
    });
    await page.waitForLoadState("load");
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((el) => el.complete && el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight)
          .map((img) => img.decode().catch(() => {}))
      );
    });
    const key = label + route.replaceAll("/", "-") + width;
    const snapshots = [];
    for (const changed of [false, true]) {
      const state = await page.evaluate(async (changed) => {
        window.next.forEach((el) => (el.disabled = !changed));
        window.ref.disabled = changed;
        document.body.offsetHeight;
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return [document.documentElement.scrollWidth, document.documentElement.scrollHeight, scrollY];
      }, changed);
      const png = await page.screenshot({
        path: path.join(out, key + (changed ? "-after" : "-before") + ".png"),
        animations: "disabled",
        caret: "hide",
      });
      snapshots.push({ state, pixels: PNG.sync.read(png).data });
    }
    const [a, b] = snapshots;
    let changed = 0;
    for (let i = 0; i < a.pixels.length; i += 4) if (a.pixels.readUInt32LE(i) !== b.pixels.readUInt32LE(i)) changed++;
    const row = { route, width, optIn, changed, before: a.state, after: b.state };
    console.log(route, width, changed);
    result.push(row);
    fs.writeFileSync(path.join(out, label + ".json"), JSON.stringify({ sizes, result }, null, 2));
    if (String(a.state) !== String(b.state)) process.exitCode = 1;
  } finally {
    await page.close();
  }
}
(async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1440, 390])
      for (const [route, selector] of Object.entries(routes)) if (!control || selector === ".build-diary") await check(b, route, selector, width);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
