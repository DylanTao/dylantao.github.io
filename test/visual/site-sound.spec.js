const { test, expect } = require("@playwright/test");
const { PNG } = require("pngjs");
const { preparePage, collectRuntimeErrors } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const { pauseSceneClock } = require("./scene-clock");

// The ordinary graph unlocks on interaction, and recordings wait for Play. The instrument
// lab preserves the synthesized gestures, offline level measurements and bed.
const evidence = (page) => page.evaluate(() => globalThis.siteSound?.evidence() ?? null);
// Count every audio context the page makes, from before any of its scripts run.
const countContexts = (page) =>
  page.addInitScript(() => {
    window.__audioContexts = 0;
    const Native = window.AudioContext;
    if (!Native) return;
    window.AudioContext = class extends Native {
      constructor(...args) {
        super(...args);
        window.__audioContexts++;
      }
    };
  });
const contexts = (page) => page.evaluate(() => window.__audioContexts);
async function openPanel(page) {
  const control = page.locator("[data-sound-toggle]:visible");
  if (await control.count()) return control.first();
  await page.locator("[data-theme-toggle]:visible").first().click();
  return page.locator("[data-sound-toggle]:visible").first();
}

// Keep the page and blur under the label. Hide only its ink when sampling
// the background. Canvas resolves both rgb() and color-mix() to sRGB bytes.
async function panelContrast(label) {
  const luminance = ([r, g, b]) => {
    const linear = (n) => (n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const pixels = PNG.sync.read(
    await label.screenshot({
      animations: "disabled",
      style: `[data-theme-menu] * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
      .sun-arc-motion-track { visibility: hidden !important; }`,
    })
  );
  const ink = luminance(
    await label.evaluate((n) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = getComputedStyle(n).color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    })
  );
  let lowest = Infinity;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const paper = luminance(pixels.data.subarray(i, i + 3));
    lowest = Math.min(lowest, (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05));
  }
  return lowest;
}

for (const hour of ["noon", "evening"]) {
  test(`Graphite keeps the volume percentage legible over the phone homepage at ${hour}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-390", "A bright button sits under the number at this width.");
    const errors = collectRuntimeErrors(page);
    await preparePage(page, hour);
    await page.goto(publicRouteUrl("/?look=pencil"), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
    await expect(page.locator("html")).toHaveAttribute("data-theme-mode", hour);
    await openPanel(page);
    const menu = page.locator("[data-theme-menu]:visible").first();
    await expect(menu).toHaveAttribute("data-glass-over", "paper");
    const number = menu.locator("[data-volume-number]");
    await expect(number).toHaveText(/\d+%/);
    expect(await panelContrast(number), hour).toBeGreaterThanOrEqual(4.5);
    expect(errors).toEqual([]);
  });

  test(`Cosmic cel keeps the glass controls readable over portrait and coast at ${hour}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "laptop-1280", "The portrait sits behind the panel on small laptops.");
    const errors = collectRuntimeErrors(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await preparePage(page, hour);
    await page.goto(publicRouteUrl("/?look=cosmic"), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "cosmic");
    await expect(page.locator("html")).toHaveAttribute("data-theme-mode", hour);
    const toggle = page.locator("[data-theme-toggle]:visible").first();
    await toggle.focus();
    await page.keyboard.press("Enter");
    const panel = page.locator("[data-theme-menu]:visible").first();
    await expect(panel).toHaveAttribute("data-glass-over", /^(picture|veil)$/);
    const ink = await panel.getAttribute("data-glass-ink");
    expect(await panelContrast(panel.locator("[data-motion-toggle]")), hour).toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await expect(page.locator("footer [data-footer-coast]")).toBeInViewport();
    await expect(panel).toHaveAttribute("data-glass-over", "veil");
    expect(await panelContrast(panel.locator(".coastal-media-piece > span")), hour).toBeGreaterThanOrEqual(4.5);
    await expect(panel).toHaveAttribute("data-glass-ink", ink);
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("site sound: a failed idle FX download leaves the first real gesture available", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the idle download is shared across viewport sizes");
  const leafRequests = [],
    audioRequests = [];
  await countContexts(page);
  await preparePage(page, "noon");
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/assets/audio/")) audioRequests.push(request.url());
  });
  await page.route(/\/assets\/js\/sound\/gesture-foley\.mjs(?:\?|$)/, (route) => {
    leafRequests.push(route.request().resourceType());
    return leafRequests.length === 1 ? route.abort() : route.continue();
  });

  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  await expect.poll(() => leafRequests).toEqual(["fetch"]);
  expect(await contexts(page)).toBe(0);
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: true, context: null });
  expect(audioRequests).toEqual([]);

  await openPanel(page);
  await expect.poll(async () => (await evidence(page)).bound).toBe(true);
  expect((await evidence(page)).gestures.cues).toEqual({});
  expect(leafRequests).toEqual(["fetch", "script"]);
  expect(await contexts(page)).toBe(1);
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: true, context: "running" });
  expect(audioRequests).toEqual([]);
});

test("Style ignores a returning scroll but keeps the next stationary tap after pointercancel", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  await openPanel(page);
  const style = page.locator("[data-theme-menu]:visible").first().getByRole("slider", { name: "Style" });
  await expect(style).toHaveAttribute("aria-valuenow", "0");
  const afterScroll = await style.evaluate((slider) => {
    // Replay each contact in one task. Some browsers end the touch after cancelling its pointer.
    function contact(id, look, ending) {
      const box = slider.querySelector('[data-look-stop="' + look + '"]').getBoundingClientRect();
      const clientX = box.left + box.width / 2;
      const clientY = box.top + box.height / 2;
      const pointer = (type) =>
        slider.dispatchEvent(new PointerEvent(type, { isPrimary: true, pointerType: "touch", pointerId: id, clientX, clientY }));
      const touch = (type, dy = 0) => {
        const point = { identifier: id, clientX, clientY: clientY + dy };
        slider.dispatchEvent(Object.assign(new Event(type), { touches: type === "touchend" ? [] : [point], changedTouches: [point] }));
      };
      pointer("pointerdown");
      touch("touchstart");
      if (ending === "scroll") touch("touchmove", 37);
      pointer(ending === "up" ? "pointerup" : "pointercancel");
      if (ending === "scroll") touch("touchmove");
      touch("touchend");
    }
    contact(1, "cosmic", "scroll");
    const value = slider.getAttribute("aria-valuenow");
    contact(2, "realistic", "up");
    contact(3, "pencil", "cancel");
    return value;
  });
  expect(afterScroll).toBe("0");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
  expect(errors).toEqual([]);
});

test("Style fits the phone panel and a centre tap selects Pencil", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  await openPanel(page);
  const panel = page.locator("[data-theme-menu]:visible").first();
  await panel.evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)));
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const middle = await panel.locator('[data-look-stop="pencil"]').boundingBox();
  const centre = page.viewportSize().width / 2;
  expect(Math.abs(middle.x + middle.width / 2 - centre)).toBeLessThan(5);
  await page.touchscreen.tap(centre, middle.y + middle.height / 2);
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
  expect(errors).toEqual([]);
});

test("Style retries a missing preview on reopen without changing the selected look", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  await preparePage(page, "noon");
  const pictures = [];
  await page.route(
    (url) => /\/assets\/img\/media-controls\/looks\/[^/]+\.webp$/.test(url.pathname),
    (route) => {
      const url = new URL(route.request().url());
      pictures.push(url.pathname.split("/").pop());
      return pictures.length === 1 ? route.abort() : route.continue();
    }
  );
  await page.goto(publicRouteUrl("/blog/?look=thermal&sound=0"), { waitUntil: "load" });
  const toggle = page.locator("[data-theme-toggle]:visible").first();
  const panel = page.locator("[data-theme-menu]:visible").first();
  const preview = panel.locator(".coastal-look-picture[data-shown]");
  const style = panel.getByRole("slider", { name: "Style" });
  await toggle.click();
  // The other six requests start once the first image has failed to decode.
  await expect.poll(() => new Set(pictures).size).toBe(7);
  expect(pictures[0]).toBe("thermal.webp");
  expect(pictures).toHaveLength(7);
  await expect(preview).toHaveCount(0);
  await expect(style).toHaveAttribute("aria-valuetext", "Thermal print");

  for (let visit = 0; visit < 2; visit++) {
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await toggle.click();
    await expect(preview).toHaveAttribute("src", /\/thermal\.webp\?v=[a-f0-9]{32}$/);
    await expect(style).toHaveAttribute("aria-valuetext", "Thermal print");
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "thermal");
    expect(pictures.slice(7)).toEqual(["thermal.webp"]);
  }
});

test("site sound: effects unlock while transport and all recordings stay paused until Play", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  const errors = collectRuntimeErrors(page);
  const recordings = [],
    pictures = [],
    versions = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (/\/assets\/audio\/(?:coastal-score|desk-records)\/.*\.mp3$/.test(pathname)) {
      recordings.push(pathname.slice(pathname.indexOf("/assets/audio/")));
    }
    if (pathname.includes("/assets/img/media-controls/looks/")) {
      pictures.push(pathname.split("/").pop());
      versions.push(new URL(request.url()).searchParams.get("v"));
    }
  });
  await countContexts(page);
  await page.addInitScript(() => localStorage.setItem("site-sound", "on"));
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  expect(await contexts(page)).toBe(0);
  expect(await evidence(page)).toMatchObject({ offered: true, musicOn: false, effectsOn: true, context: null });
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  expect(recordings).toEqual([]);
  // The Style pictures are not part of the page: none is fetched until the panel opens.
  expect(pictures).toEqual([]);

  const player = await openPanel(page);
  const panel = page.locator("[data-theme-menu]:visible").first();
  const effects = panel.locator("[data-effects-toggle]");
  const style = panel.getByRole("slider", { name: "Style" });
  const volume = panel.getByRole("slider", { name: "Music and sound volume" });
  await expect(player).toHaveAccessibleName("Play music");
  await expect(player).toHaveAttribute("aria-pressed", "false");
  await expect(effects).toHaveAttribute("aria-checked", "true");
  // Style: a slider with one detent per look, named by the look under the thumb.
  await expect(panel.locator("[data-look-stop]")).toHaveCount(7);
  await expect(style).toHaveAttribute("tabindex", "0");
  await expect(style).toHaveAttribute("aria-valuemin", "0");
  await expect(style).toHaveAttribute("aria-valuemax", "6");
  await expect(style).toHaveAttribute("aria-valuenow", "0");
  await expect(style).toHaveAttribute("aria-valuetext", "Photoreal");
  await expect(panel.locator("[data-art-name]")).toHaveText("Photoreal");
  // Above it, the house rendered in the look under the thumb: that picture first, then the others.
  const picture = panel.locator(".coastal-look-picture[data-shown]");
  await expect(picture).toHaveCount(1);
  await expect(picture).toHaveAttribute("src", /\/realistic\.webp\?v=[a-f0-9]{32}$/);
  expect(pictures[0]).toBe("realistic.webp");
  await expect.poll(() => new Set(pictures).size).toBe(7);
  expect(new Set(versions).size).toBe(7);
  for (const version of versions) expect(version).toMatch(/^[a-f0-9]{32}$/);
  expect(await picture.evaluate((image) => [image.naturalWidth, image.naturalHeight])).toEqual([736, 216]);
  await expect.poll(async () => (await evidence(page)).context).toBe("running");
  await expect.poll(async () => (await evidence(page)).bound).toBe(true);
  expect((await evidence(page)).gestures.cues).toEqual({});
  expect(await contexts(page)).toBe(1);
  expect(recordings).toEqual([]);

  // Volume: Left and Right move by 5, Page Up and Page Down by 20, Home and End to the ends; zero says Off.
  await volume.press("ArrowLeft");
  await expect.poll(async () => (await evidence(page)).volume).toBe(0.95);
  await expect(volume).toHaveAttribute("aria-valuetext", "95%");
  await volume.press("PageDown");
  await expect.poll(async () => (await evidence(page)).volume).toBe(0.75);
  await volume.press("Home");
  await expect.poll(async () => (await evidence(page)).volume).toBe(0);
  await expect(volume).toHaveAttribute("aria-valuetext", "Off");
  await expect(panel.locator("[data-volume-number]")).toHaveText("Off");
  await volume.press("End");
  await expect.poll(async () => (await evidence(page)).volume).toBe(1);
  // A level set elsewhere (the hidden listening page has its own slider) reaches the control.
  await page.evaluate(() => window.siteSound.setVolume(0.35));
  await expect(volume).toHaveAttribute("aria-valuetext", "35%");
  await page.evaluate(() => window.siteSound.setVolume(1));

  // Style: one tab stop; an arrow moves one look, the name follows at once, and the look itself is
  // applied when the keys rest (300 ms).
  await style.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await evidence(page)).gestures?.cues.detent).toBeGreaterThan(0);
  await expect(style).toHaveAttribute("aria-valuetext", "Cosmic cel");
  await expect(panel.locator("[data-art-name]")).toHaveText("Cosmic cel");
  await expect(panel.locator(".coastal-look-window > :last-child")).toHaveAttribute("src", /\/cosmic\.webp\?v=[a-f0-9]{32}$/);
  await expect(panel.locator(".coastal-look-window > :last-child")).toHaveAttribute("data-shown", "");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "cosmic");
  await expect(style).toBeFocused();
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: true, coastal: { theme: null, cached: [] } });
  expect(recordings).toEqual([]);

  await page.keyboard.press("Home");
  await expect(style).toHaveAttribute("aria-valuetext", "Photoreal");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  await player.click();
  await expect(player).toHaveAccessibleName("Pause music");
  await expect(player).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await evidence(page)).coastal?.theme).toBe("realistic");
  expect(recordings).toContain("/assets/audio/coastal-score/realistic.mp3");

  // A click on a detent chooses that look.
  await panel.locator('[data-look-stop="pencil"]').click();
  await expect(style).toHaveAttribute("aria-valuetext", "Graphite noir");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
  await expect(panel.locator("[data-art-piece]")).toHaveText("All the Windows Open");
  await expect.poll(async () => (await evidence(page)).coastal?.theme).toBe("all-the-windows-open");
  expect(recordings).toContain("/assets/audio/desk-records/all-the-windows-open.mp3");

  await effects.click();
  await expect(effects).toHaveAttribute("aria-checked", "false");
  expect(await evidence(page)).toMatchObject({ musicOn: true, effectsOn: false, context: "running" });
  // An internal link carries the reading style and effect preference. Every
  // document starts paused, and a reload returns to the original art style.
  const alreadyFetched = recordings.length;
  await page.keyboard.press("Escape");
  const projects = page.locator('.navbar-nav a[href$="/projects/"]').first();
  if (!(await projects.isVisible())) await page.locator(".navbar-toggler").click();
  await projects.click();
  await page.waitForURL(/\/projects\/$/);
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
  await expect.poll(() => evidence(page)).toMatchObject({ musicOn: false, effectsOn: false, context: null });
  await page.reload({ waitUntil: "load" });
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: false, context: null });
  expect(recordings).toHaveLength(alreadyFetched);

  await openPanel(page);
  expect(await contexts(page)).toBe(0);
  await effects.click();
  await expect.poll(async () => (await evidence(page)).context).toBe("running");
  await expect(effects).toHaveAttribute("aria-checked", "true");
  await player.click();
  await expect.poll(async () => (await evidence(page)).coastal?.theme).toBe("realistic");
  await player.click();
  await expect.poll(async () => (await evidence(page)).coastal?.theme).toBeNull();
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: true, context: "running" });
  await effects.click();
  await expect.poll(async () => (await evidence(page)).context).toBe("suspended");

  await page.goto(publicRouteUrl("/cv/?sound=0"), { waitUntil: "load" });
  await page.locator("[data-theme-toggle]:visible").first().click();
  await expect(page.locator("[data-sound-toggle]:visible, [data-effects-toggle]:visible")).toHaveCount(0);
  expect(await evidence(page)).toBeNull();
  expect(await contexts(page)).toBe(0);
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  expect(await evidence(page)).toMatchObject({ offered: true, musicOn: false, effectsOn: false, context: null });
  expect(errors).toEqual([]);
});

test("site sound: the explicit instrument lab keeps its original gestures and visibility handling", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440");
  const errors = collectRuntimeErrors(page);
  await countContexts(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/cv/?sound-lab=1"), { waitUntil: "load" });
  expect(await contexts(page)).toBe(0);
  const control = await openPanel(page);
  await control.click();
  await expect.poll(() => evidence(page)).toMatchObject({ on: true, bed: true, bound: true, context: "running", mode: "noon", instrumentLab: true });
  const before = (await evidence(page)).played;
  await page.locator("[data-motion-toggle]:visible").first().click();
  await expect.poll(async () => (await evidence(page)).played).toBeGreaterThanOrEqual(before + 2);
  await page.locator("[data-motion-toggle]:visible").first().click();
  await page.keyboard.press("Escape");
  const notes = (await evidence(page)).played;
  await page.locator(".navbar-nav .nav-link").nth(1).hover();
  await expect.poll(async () => (await evidence(page)).played).toBeGreaterThan(notes);

  const hide = (hidden) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await expect.poll(async () => (await evidence(page)).context).toBe("suspended");
  await hide(false);
  await expect.poll(async () => (await evidence(page)).context).toBe("running");
  await (await openPanel(page)).click();
  expect(await evidence(page)).toMatchObject({ musicOn: false, effectsOn: true, bed: false, bound: true, context: "running" });
  await page.locator("[data-effects-toggle]:visible").first().click();
  await expect.poll(async () => (await evidence(page)).context).toBe("suspended");
  expect(errors).toEqual([]);
});

test("site sound: every sound it can make is quiet, and the bed quieter still", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "the sounds are the same at every width");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/cv/?sound-lab=1"), { waitUntil: "load" });
  // Rendered without a speaker, by the page's own instrument.
  const rows = await page.evaluate(async () => {
    const base = document.querySelector('script[src*="site-sound.mjs"]').src.replace(/site-sound\.mjs.*$/, "sound/");
    const [{ render }, score] = await Promise.all([import(`${base}engine.mjs`), import(`${base}score.mjs`)]);
    const decibels = (value) => 20 * Math.log10(Math.max(value, 1e-9));
    const measure = ({ channels }) => {
      let peak = 0,
        square = 0,
        count = 0;
      for (const channel of channels)
        for (const value of channel) {
          peak = Math.max(peak, Math.abs(value));
          square += value * value;
          count++;
        }
      return { peak: decibels(peak), rms: decibels(Math.sqrt(square / count)) };
    };
    const gestures = [
      ["tap", {}],
      ["point", { index: 2 }],
      ["switch", { on: true }],
      ["open", {}],
      ["close", {}],
      ["arrive", { index: 1 }],
      ["hour", {}],
      ["land", { force: 1 }],
    ];
    const rows = [];
    for (const mode of score.MODES) {
      for (const [event, detail] of gestures) rows.push({ mode, event, ...measure(await render(score.play(event, mode, detail))) });
      rows.push({ mode, event: "bed", ...measure(await render(score.bedNotes(mode, 0, 40), { seconds: 40 })) });
    }
    return rows;
  });
  await testInfo.attach("sound-levels", { body: JSON.stringify(rows, null, 2), contentType: "application/json" });
  expect(rows).toHaveLength(36);
  for (const { mode, event, peak, rms } of rows) {
    const name = `${mode} ${event}`;
    if (event === "bed") {
      // Under everything: its loudest instant stays below a pointed-at link's.
      expect(peak, name).toBeLessThan(-20);
      expect(rms, name).toBeLessThan(-33);
      expect(rms, `${name} is not silence`).toBeGreaterThan(-50);
    } else {
      // No gesture comes within 12 dB of full scale, and each can be heard.
      expect(peak, name).toBeLessThan(-12);
      expect(peak, name).toBeGreaterThan(-32);
    }
  }
  expect(errors).toEqual([]);
});

test("Style fonts: intent warms only the selected display face and a reversal cancels the pending switch", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  const errors = collectRuntimeErrors(page),
    requests = [];
  await preparePage(page, "noon");
  await page.clock.install();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname;
    if (/\/fonts\/(newsreader|big-shoulders-display)\//.test(p)) requests.push(p.split("/").pop());
  });
  await page.route("**/assets/fonts/newsreader/Newsreader-Latin.woff2", async (r) => {
    await gate;
    await r.continue();
  });
  await page.goto(publicRouteUrl("/blog/2026/build-your-portfolio-website/"), { waitUntil: "load" });
  await openPanel(page);
  const style = page.locator("#theme-menu").getByRole("slider", { name: "Style" });
  await style.focus();
  await pauseSceneClock(page);
  await page.evaluate(() => {
    window.selections = [];
    window.addEventListener("siteArtChange", () => window.selections.push(window.siteArt.look));
  });
  const selectField = async () => {
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
  };
  const latin = "Newsreader-Latin.woff2";
  expect(requests).toEqual([]);
  try {
    await selectField();
    await page.clock.runFor(149);
    expect(requests).toEqual([]);
    await page.clock.runFor(1);
    await expect.poll(() => requests).toEqual([latin]);
    await page.clock.runFor(160);
    await page.evaluate(() => window.dispatchEvent(new Event("siteSoundChange")));
    await expect(style).toHaveAttribute("aria-valuetext", "Field notes");
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
    await page.keyboard.press("Home");
  } finally {
    release();
  }
  await page.evaluate(() => window.siteArt.prepareLook("field-guide"));
  await page.clock.runFor(500);
  expect(await page.evaluate(() => window.selections)).toEqual([]);
  await expect(style).toHaveAttribute("aria-valuetext", "Photoreal");
  await selectField();
  await page.clock.runFor(310);
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "field-guide");
  expect(await page.evaluate(() => document.fonts.check('600 1em "Newsreader"', "Aa"))).toBe(true);
  expect(requests).toEqual([latin]);
  await page.keyboard.press("End");
  await page.clock.runFor(160);
  await expect.poll(() => requests).toEqual([latin, "BigShouldersDisplay.woff2"]);
  await page.evaluate(() => window.siteArt.prepareLook("silkscreen"));
  await page.clock.runFor(150);
  expect(await page.evaluate(() => window.selections)).toEqual(["field-guide", "silkscreen"]);
  await expect(style).toBeFocused();
  expect(errors).toEqual([]);
});

test("Style fonts: paired headings and labels arrive together without moving the introduction", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/\/fonts\/(cabin-sketch|architects-daughter|barlow-condensed|shantell-sans|fraunces|b612-mono)\//.test(url.pathname)) {
      requests.push(url.pathname.split("/").pop());
    }
  });
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "load" });
  const read = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      const title = document.querySelector(".home-title");
      const intro = document.querySelector(".home-lede");
      const action = document.querySelector(".home-actions .home-btn");
      const box = (el) => el.getBoundingClientRect();
      return {
        title: getComputedStyle(title).fontFamily.split(",")[0].replaceAll('"', ""),
        label: getComputedStyle(action).fontFamily.split(",")[0].replaceAll('"', ""),
        body: getComputedStyle(intro).fontFamily,
        titleHeight: box(title).height,
        offset: box(intro).top - box(title).top,
        actionHeight: box(action).height,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
  const original = await read();
  expect(requests).toEqual([]);
  const expected = [];
  for (const [id, title, label, files] of [
    ["cosmic", "Barlow Condensed", "Shantell Sans", ["BarlowCondensed-ExtraBoldItalic.woff2", "ShantellSans.woff2"]],
    ["pencil", "Graphite Sketch", "Architects Daughter", ["GraphiteSketch.woff2", "ArchitectsDaughter.woff2"]],
    ["paint", "Fraunces", original.label, ["Fraunces.woff2"]],
    ["thermal", original.title, "B612 Mono", ["B612Mono.woff2"]],
    ["realistic", original.title, original.label, []],
  ]) {
    await page.evaluate((value) => Promise.all([siteArt.prepareLook(value), siteArt.prepareLook(value)]), id);
    expected.push(...files);
    expect([...requests].sort(), id).toEqual([...expected].sort());
    await page.evaluate((value) => siteArt.set(value), id);
    const next = await read();
    expect(next.title, id).toBe(title);
    expect(next.label, id).toBe(label);
    expect(next.body, id).toBe(original.body);
    expect(Math.abs(next.titleHeight - original.titleHeight), id).toBeLessThan(2);
    expect(Math.abs(next.offset - original.offset), id).toBeLessThan(2);
    expect(next.actionHeight, id).toBeGreaterThanOrEqual(44);
    expect(next.overflow, id).toBeLessThanOrEqual(1);
    if (id === "cosmic") {
      // The actions sit flush with both edges of the clipped column on phones.
      const action = page.locator(".home-actions .home-btn-primary");
      await page.keyboard.press("Tab");
      await action.focus();
      const ring = await action.evaluate((el) => {
        const column = el.closest(".home-page");
        const clip = getComputedStyle(column);
        const ink = getComputedStyle(el);
        const reach = parseFloat(ink.outlineWidth) + parseFloat(ink.outlineOffset);
        const clearance = el.getBoundingClientRect().left - column.getBoundingClientRect().left;
        const margin = clip.overflow === "clip" ? parseFloat(clip.overflowClipMargin) : 0;
        return el.matches(":focus-visible") && parseFloat(ink.outlineWidth) > 0 && clearance + margin >= reach;
      });
      expect(ring, "the entire left edge of the keyboard outline fits").toBe(true);
    }
    expect([...requests].sort(), id).toEqual([...expected].sort());
  }
  expect(errors).toEqual([]);
});

test("Style fonts: returning to Field notes recovers from a failed Latin font request", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  let offline = true;
  let attempts = 0;
  await page.route("**/assets/fonts/newsreader/Newsreader-Latin.woff2", (route) => {
    attempts++;
    return offline ? route.abort() : route.continue();
  });
  await page.goto(publicRouteUrl("/blog/?look=realistic&sound=0"), { waitUntil: "load" });
  await page.locator("[data-theme-toggle]:visible").first().click();
  const style = page.locator("[data-theme-menu]:visible").first().getByRole("slider", { name: "Style" });
  const selectField = async () => {
    await style.press("ArrowRight");
    await style.press("ArrowRight");
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "field-guide");
    await expect(style).toBeFocused();
  };
  const face = () =>
    page.evaluate(() => Array.from(document.fonts).find((font) => font.family.includes("Newsreader") && /U\+0*20-/i.test(font.unicodeRange))?.status);
  await selectField();
  await expect.poll(face).toBe("error");
  await style.press("Home");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  const failed = attempts;
  expect(failed).toBeGreaterThan(0);
  expect(failed).toBeLessThanOrEqual(2);
  offline = false;
  await selectField();
  await expect.poll(face).toBe("loaded");
  expect(attempts).toBe(failed + 1);
  expect(await page.evaluate(() => document.fonts.check('600 1em "Newsreader"', "Aa"))).toBe(true);
});

test("Style fonts: an unavailable font can be retried and a hung load cannot hold the look past 400 ms", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  await openPanel(page);
  const style = page.locator("#theme-menu").getByRole("slider", { name: "Style" });
  await style.focus();
  await pauseSceneClock(page);
  const attempts = await page.evaluate(async () => {
    let calls = 0;
    document.fonts.load = () => {
      calls++;
      return Promise.reject(new Error("unavailable"));
    };
    await window.siteArt.prepareLook("field-guide");
    await window.siteArt.prepareLook("field-guide");
    document.fonts.load = () => new Promise(() => {});
    return calls;
  });
  expect(attempts).toBe(2);
  await page.keyboard.press("End");
  await page.clock.runFor(699);
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "realistic");
  await page.clock.runFor(1);
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "silkscreen");
  await expect(style).toBeFocused();
  expect(errors).toEqual([]);
});
