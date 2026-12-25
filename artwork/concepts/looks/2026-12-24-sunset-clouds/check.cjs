// Run from the repository root against a local production build, one Chromium worker.
// Saves the raw strips and measured checks before laying them out at 1x and 4x.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { PNG } = require("pngjs");
const assert = require("node:assert/strict");
const { preparePage, collectRuntimeErrors } = require("../../../../test/visual/helpers");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:4117/al-folio";
const out = path.resolve(process.argv[2] || ".jekyll-cache/visual-qa/logo-sunset/frames");
const day = "2026-12-24";
const seconds = [0, 5, 10, 15, 20, 25];
const labels = ["Dawn", "Solar noon", "Golden hour", "Sunset", "Dusk", "Night"];
const strips = {};
fs.mkdirSync(out, { recursive: true });

const light = (rgb) =>
  rgb
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(rgb, bg) {
  const a = light(rgb),
    b = light(bg);
  return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
}
function delta(control, result) {
  const a = PNG.sync.read(control),
    b = PNG.sync.read(result);
  let total = 0,
    name = 0,
    water = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const diff = Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])));
    // Tolerate small raster differences when Chromium changes SVG compositing.
    if (diff <= 8) continue;
    if ((i / 4) % a.width >= 44) name++;
    else if (i / 4 / a.width >= 26) water++;
    else total++;
  }
  return { total, name, water };
}

async function examine(browser) {
  const { sunEvents } = await import("../../../../assets/js/la-jolla-sun.mjs");
  const events = sunEvents(day);
  const minutes = [events.civilDawn, events.solarNoon, events.goldenStart, events.sunset, events.civilDusk, 22 * 60].map(Math.round);
  const at = (m) => new Date(Date.parse(day + "T00:00:00-08:00") + m * 60000);
  const p = await browser.newPage({ timezoneId: "America/Los_Angeles", viewport: { width: 1440, height: 1000 } });
  const errors = collectRuntimeErrors(p);
  await preparePage(p, "afternoon");
  if (process.env.LOGO_BUILD_DIR) {
    const dist = process.env.LOGO_BUILD_DIR;
    const mark = /<span class="site-brand-mark brand-orange"[\s\S]*?<\/span>/;
    const [logo] = fs.readFileSync(path.join(dist, "index.html"), "utf8").match(mark);
    await p.route(base + "/", async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(mark, logo);
      await route.fulfill({ response, body });
    });
    await p.route(/\/assets\/css\/main\.css/, (r) => r.fulfill({ path: path.join(dist, "assets/css/main.css"), contentType: "text/css" }));
  }
  await p.clock.setFixedTime(at(minutes[3]));
  await p.goto(base + "/", { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.siteTime && window.siteArt);
  const looks = await p.evaluate(() => window.siteArt.worlds.map(({ id, name }) => ({ id, name })));
  const clouds = p.locator("#navbar .brand-clouds");
  const logo = p.locator("#navbar .brand-orange-svg");
  const rows = [],
    motion = [];
  async function settle() {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(650);
  }
  async function time(i) {
    await p.clock.setFixedTime(at(minutes[i]));
    await p
      .locator("[data-sun-now]")
      .first()
      .evaluate((el) => el.click());
    await settle();
    assert.equal(await p.evaluate(() => window.siteTime.minute), minutes[i]);
  }
  async function snap(id) {
    const b = await logo.boundingBox();
    const clip = { x: Math.max(0, Math.round(b.x + b.width / 2) - 22), y: Math.round(b.y + b.height / 2) - 25, width: 140, height: 50 };
    const image = await p.screenshot({ clip, path: path.join(out, id + ".png") });
    strips[id] = "data:image/png;base64," + image.toString("base64");
    return image;
  }
  async function compare(id, expected) {
    const state = await clouds.evaluate((g) => {
      const css = getComputedStyle(g),
        root = document.documentElement;
      const canvas = document.createElement("canvas").getContext("2d");
      canvas.fillStyle = getComputedStyle(document.querySelector("#navbar .site-brand-name")).color;
      canvas.fillRect(0, 0, 1, 1);
      return {
        mode: root.dataset.themeMode,
        sky: root.style.getPropertyValue("--site-sky"),
        sun: root.style.getPropertyValue("--site-sun-x"),
        alpha: css.display === "none" ? 0 : +css.opacity,
        overflow: root.scrollWidth - innerWidth,
        text: [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)],
        animations: g.getAnimations({ subtree: true }).length,
      };
    });
    assert.equal(state.overflow, 0, id);
    assert.equal(state.animations, 0, id);
    assert.equal(state.alpha > 0, expected, id);
    const water = () =>
      logo
        .locator(".brand-orange-sea, .brand-orange-glint, .brand-orange-wave-clip")
        .evaluateAll((paths) => paths.map((path) => path.getAttribute("d")));
    const original = await water();
    const after = await snap(id);
    await clouds.evaluate((g) => (g.style.opacity = "0"));
    const before = await snap(id + "-control");
    await clouds.evaluate((g) => g.style.removeProperty("opacity"));
    assert.deepEqual(await water(), original, id + " — unchanged path data");
    const diff = delta(before, after);
    assert.equal(diff.name, 0, id + " — unchanged type");
    assert.ok(diff.water <= 3, id + " — only isolated antialiasing variation at the waterline");
    assert.equal(diff.total > 0, expected, id + " — visible difference");
    const img = PNG.sync.read(after),
      bg = img.data.slice((img.width * 5 + 60) * 4, (img.width * 5 + 60) * 4 + 3);
    const ratio = contrast(state.text, Array.from(bg));
    assert.ok(ratio >= 4.5, id + " — contrast " + ratio);
    rows.push({ id, ...state, ratio, diff });
  }
  for (const [width, height] of [
    [1440, 1000],
    [1280, 800],
    [768, 1024],
    [390, 1000],
  ]) {
    await p.setViewportSize({ width, height });
    for (let i = 0; i < minutes.length; i++) {
      await time(i);
      await compare(width + "-" + i, i >= 2 && i <= 4);
    }
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  await time(3);
  for (const { id } of looks) {
    await p.evaluate((style) => window.siteArt.set(style), id);
    await settle();
    await compare(id, ["realistic", "pencil", "field-guide", "paint"].includes(id));
  }
  await p.evaluate(() => window.siteArt.set("realistic"));
  await settle();
  for (const [id, media] of [
    ["more", { contrast: "more" }],
    ["forced", { contrast: "no-preference", forcedColors: "active" }],
  ]) {
    await p.emulateMedia(media);
    await settle();
    assert.equal(await clouds.isVisible(), false);
    await snap(id);
  }
  await p.emulateMedia({ forcedColors: "none", reducedMotion: "no-preference" });
  await p.locator("#navbar [data-brand-discover]").click();
  await p.waitForTimeout(350);
  await p.evaluate(() => window.siteMotion.setPaused(true));
  await settle();
  for (const second of seconds) {
    const offsets = await clouds.evaluate((g, second) => {
      const animations = g.getAnimations({ subtree: true });
      if (animations.length !== 2 || animations.some((a) => a.playState !== "paused")) throw Error("Expected two paused paths");
      for (const a of animations) a.currentTime = second * 1000;
      return Array.from(g.children, (path) => +new DOMMatrix(getComputedStyle(path).transform).e.toFixed(3));
    }, second);
    await snap("drift-" + second);
    motion.push({ second, offsets });
  }
  assert.ok(motion.at(-1).offsets.every((x) => x > 1.5));
  await p.evaluate(() => window.siteMotion.setPaused(false));
  await p.emulateMedia({ reducedMotion: "reduce" });
  await settle();
  const reduced = await snap("reduced");
  await p.waitForTimeout(400);
  assert.deepEqual(delta(reduced, await snap("still")), { total: 0, name: 0, water: 0 });
  assert.deepEqual(errors, []);
  const audit = { day, labels, minutes, looks, rows, motion, errors };
  fs.writeFileSync(path.join(out, "audit.json"), JSON.stringify(audit, null, 2));
  await p.close();
  return audit;
}

async function sheet(browser, audit) {
  const p = await browser.newPage();
  const output = await p.evaluate(
    async ({ strips, audit }) => {
      const c = document.createElement("canvas");
      c.width = 1536;
      c.height = 1618;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const ink = "#17303b",
        rust = "#a24128",
        paper = "#f0eee8",
        muted = "#51616a";
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, c.width, c.height);
      function label(text, x, y, size = 16, color = ink, weight = 500) {
        ctx.font = weight + " " + size + "px Segoe UI, sans-serif";
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
      }
      function rule(y) {
        ctx.fillStyle = "#d6d5d0";
        ctx.fillRect(40, y, 1456, 1);
      }
      const imgs = {};
      await Promise.all(
        Object.entries(strips).map(async ([id, src]) => {
          const im = new Image();
          im.src = src;
          await im.decode();
          imgs[id] = im;
        })
      );
      const detail = (id, x, y) => ctx.drawImage(imgs[id], 2, 9, 40, 32, x, y, 160, 128);
      const strip = (id, x, y) => ctx.drawImage(imgs[id], x, y);
      label("Two clouds at sunset", 40, 53, 36, ink, 600);
      label("La Jolla    /    24 December 2026    /    Pacific time", 1048, 48, 18, muted);
      label("Every pair shows the navbar at actual size and the same pixels at 4×. The control hides only the clouds.", 40, 86, 18, muted);
      const columns = ["1440 px    /    Control", "1440 px    /    With clouds", "390 px    /    Control", "390 px    /    With clouds"];
      columns.forEach((text, j) => label(text, 186 + 332 * j, 123, 17, j % 2 ? rust : ink, 600));
      audit.labels.forEach((text, i) => {
        const y = 137 + i * 140,
          m = audit.minutes[i];
        rule(y);
        label(text, 40, y + 65, 18, ink, 600);
        label([Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, "0")).join(":"), 40, y + 87, 16, muted);
        columns.forEach((column, j) => {
          const id = (j < 2 ? 1440 : 390) + "-" + i + (j % 2 ? "" : "-control"),
            x = 186 + 332 * j;
          strip(id, x, y + 45);
          detail(id, x + 145, y + 6);
        });
      });
      rule(978);
      label("Seven looks at sunset", 40, 1016, 23, ink, 600);
      audit.looks.forEach(({ id, name }, i) => {
        const x = 44 + i * 208;
        label(name, x, 1049, 16, ink, 600);
        strip(id, x, 1060);
        detail(id, x, 1116);
      });
      rule(1268);
      label("After discovery", 40, 1306, 23, ink, 600);
      label("The water is held on one frame to isolate the drift.", 292, 1306, 17, muted);
      [...audit.motion.map((frame) => frame.second), null].forEach((t, i) => {
        const x = 44 + i * 208;
        label(t === null ? "Reduced motion" : t + " s", x, 1338, 16, ink, 600);
        detail(t === null ? "reduced" : "drift-" + t, x, 1350);
      });
      rule(1504);
      label("Higher contrast", 40, 1568, 17, ink, 600);
      strip("more", 185, 1537);
      label("Forced colors", 385, 1568, 17, ink, 600);
      strip("forced", 520, 1537);
      label("Both settings keep the sky clear at sunset.", 735, 1568, 17, muted);
      return [c.toDataURL(), c.toDataURL("image/jpeg", 0.97)];
    },
    { strips, audit }
  );
  for (const [i, ext] of ["png", "jpg"].entries()) fs.writeFileSync(path.join(out, "sheet." + ext), Buffer.from(output[i].split(",")[1], "base64"));
  await p.close();
}

(async () => {
  const b = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const audit = await examine(b);
    await sheet(b, audit);
    console.log(audit.rows.length + " comparisons, " + audit.motion.length + " drift frames, output in " + out);
  } finally {
    await b.close();
  }
})();
