// node bin/lab_page.cjs <route> <outPrefix> [--w=1440] [--h=1000] [--theme=light|dark] [--base=http://127.0.0.1:4101/al-folio/]
//   [--touch] [--visitor] [--init=js] --actions='[...]'
// actions: {click:css} {hover:css} {focus:css} {key:k} {wait:ms} {eval:js} {scroll:css} {mouse:[x,y]} {down:true} {up:true}
//          {shot:name, sel?:css, clip?:[x,y,w,h], full?:true} {log:js}
// --visitor removes navigator.webdriver so the page behaves as it does for a person (motion, reveals).
const { chromium } = require("playwright");
(async () => {
  const [route, out, ...rest] = process.argv.slice(2);
  const opt = Object.fromEntries(
    rest.map((a) => {
      const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
      return [m[1], m[2] ?? true];
    })
  );
  const width = Number(opt.w || 1440),
    height = Number(opt.h || 1000);
  const base = opt.base || "http://127.0.0.1:4101/al-folio/";
  const actions = JSON.parse(opt.actions || "[]");
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: Number(opt.dpr || 1),
    colorScheme: opt.theme === "dark" ? "dark" : "light",
    hasTouch: Boolean(opt.touch),
    isMobile: Boolean(opt.touch),
  });
  if (opt.visitor)
    await ctx.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    });
  if (opt.theme)
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch (e) {}
    }, opt.theme);
  if (opt.init) await ctx.addInitScript(opt.init);
  // --css=<file>: serve a freshly compiled stylesheet in place of the built one.
  if (opt.css) await ctx.route(/\/assets\/css\/main\.css/, (route) => route.fulfill({ path: opt.css, contentType: "text/css; charset=utf-8" }));
  // --live: serve working-tree static assets over the built site (no Jekyll rebuild needed for JS, SVG, images).
  if (opt.live) {
    const fs = require("fs"),
      path = require("path");
    const types = {
      js: "text/javascript",
      mjs: "text/javascript",
      svg: "image/svg+xml",
      png: "image/png",
      webp: "image/webp",
      json: "application/json",
      mp3: "audio/mpeg",
      jpg: "image/jpeg",
    };
    await ctx.route(/\/al-folio\/assets\/.*\.(js|mjs|svg|png|webp|json|mp3|jpg)(\?.*)?$/, (route) => {
      const url = new URL(route.request().url());
      const file = path.join(process.env.SITE_ROOT || path.resolve(__dirname, ".."), decodeURIComponent(url.pathname.replace(/^\/al-folio\//, "")));
      const ext = file.split(".").pop().toLowerCase();
      if (!fs.existsSync(file)) return route.continue();
      const head = Buffer.alloc(3);
      const fd = fs.openSync(file, "r");
      fs.readSync(fd, head, 0, 3, 0);
      fs.closeSync(fd);
      if (head.toString() === "---") return route.continue();
      return route.fulfill({ path: file, contentType: types[ext] });
    });
  }
  const page = await ctx.newPage();
  // --clock=<ISO>: what Date reports (timers keep running).
  if (opt.clock) await page.clock.setFixedTime(new Date(opt.clock));
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
  });
  await page.goto(base + route, { waitUntil: "load" });
  await page.waitForTimeout(Number(opt.settle || 1200));
  for (const a of actions) {
    try {
      if (a.click) await page.click(a.click, { timeout: 8000, force: Boolean(a.force) });
      else if (a.hover) await page.hover(a.hover, { timeout: 8000, force: Boolean(a.force) });
      else if (a.focus) await page.focus(a.focus, { timeout: 8000 });
      else if (a.key) await page.keyboard.press(a.key);
      else if (a.wait) await page.waitForTimeout(a.wait);
      else if (a.eval) await page.evaluate(a.eval);
      else if (a.log) console.log("LOG", JSON.stringify(await page.evaluate(a.log)));
      else if (a.scroll) await page.locator(a.scroll).first().scrollIntoViewIfNeeded({ timeout: 8000 });
      else if (a.mouse) await page.mouse.move(a.mouse[0], a.mouse[1], { steps: a.steps || 8 });
      else if (a.down) await page.mouse.down();
      else if (a.up) await page.mouse.up();
      else if (a.shot) {
        const file = `${out}-${a.shot}.png`;
        if (a.sel) await page.locator(a.sel).first().screenshot({ path: file });
        else if (a.clip) await page.screenshot({ path: file, clip: { x: a.clip[0], y: a.clip[1], width: a.clip[2], height: a.clip[3] } });
        else await page.screenshot({ path: file, fullPage: Boolean(a.full) });
        console.log("SHOT", file);
      }
    } catch (e) {
      console.log("ACTION FAILED", JSON.stringify(a).slice(0, 120), String(e.message).split("\n")[0].slice(0, 160));
    }
  }
  if (errors.length) console.log("ERRORS", errors.slice(0, 6).join(" | "));
  await browser.close();
})();
