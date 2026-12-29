const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { PNG } = require("pngjs");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080",
  out = path.join(process.env.OUT || ".jekyll-cache/visual-qa/day-1229", process.argv[2] || "after");
const widths = process.argv.slice(3).map(Number);
const songs = {
  realistic: "realistic",
  cosmic: "toon",
  "field-guide": "watercolour",
  pencil: "all-the-windows-open",
  paint: "paint",
  thermal: "print",
  silkscreen: "silkscreen",
};
async function check(b, width, look) {
  const height = width === 1280 ? 800 : width === 768 ? 1024 : 1000;
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: width < 900,
    deviceScaleFactor: 1,
    reducedMotion: width === 390 ? "reduce" : "no-preference",
    timezoneId: "America/Los_Angeles",
  });
  const errors = [],
    bad = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") bad.push(m.text().slice(0, 120));
  });
  const name = (key) => path.join(out, width + "-" + look + "-" + key + ".png");
  const theme = p.locator("[data-theme-toggle]:visible").first(),
    menu = p.locator("[data-theme-menu]:visible").first();
  p.setDefaultTimeout(45000);
  await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  await p.clock.setFixedTime(new Date("2026-12-29T16:45:00-08:00"));
  try {
    await p.goto(base + "/projects/designweaver/", { waitUntil: "domcontentloaded" });
    await theme.click();
    await menu.locator('[data-look-stop="' + look + '"]').click();
    await p.waitForFunction((key) => window.siteArt?.look === key, look);
    await menu.locator("[data-sun-knob]").press("ArrowRight");
    await p.waitForFunction(() => sessionStorage.getItem("site-time") === "1020");
    const motion = menu.locator("[data-motion-toggle]");
    if (width > 390 && (await motion.getAttribute("aria-checked")) === "false") await motion.click();
    await p.waitForTimeout(480);
    await p.screenshot({ path: name("page") });
    await p.keyboard.press("Escape");
    const brand = p.locator("a.site-brand-home:visible").first();
    await brand.click();
    await p.waitForURL(base + "/");
    await p.waitForFunction(() => window.siteSound && window.siteTime && document.querySelector(".duh-companion")?.getDuhEvidence);
    const arrived = await p.evaluate(() => {
      const d = document.querySelector(".duh-companion").getDuhEvidence(),
        a = window.siteSound.evidence();
      return {
        style: window.siteArt.look,
        preview: window.siteTime.preview,
        duh: d.look,
        life: d.life?.look,
        paused: d.paused,
        reduced: d.reduced,
        music: a.musicOn,
        context: a.context,
      };
    });
    console.log(width, JSON.stringify(arrived));
    assert.equal(arrived.style, look);
    assert.equal(arrived.duh, look);
    assert.equal(arrived.life, look);
    assert.equal(arrived.preview, 1020);
    assert(arrived.reduced || arrived.paused);
    assert.equal(arrived.music, false);
    assert.equal(arrived.context, null);
    await p.screenshot({ path: name("arrival") });
    await p.locator('[data-home-desk-mode="3d"]').click();
    const host = p.locator("[data-home-desk-scene]");
    await host.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 120000 });
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.getSceneEvidence?.().simulation.lightField?.ready, null, {
      timeout: 90000,
    });
    await p.waitForTimeout(800);
    const get = () =>
      host.evaluate((e) => {
        const s = e.getSceneEvidence();
        return {
          look: e.dataset.drawing,
          animation: e.dataset.animation,
          activity: e.dataset.activity,
          time: e.dataset.clockMode,
          room: s.currentRoom,
          cache: s.simulation.lightField.cacheHit,
          avatar: s.avatarId,
          frames: s.frames,
          backend: s.rendering?.renderer,
        };
      });
    const shot = async (tag) => {
      const file = name(tag);
      await p.screenshot({ path: file });
      const { data } = PNG.sync.read(fs.readFileSync(file));
      let chroma = 0,
        peak = 0;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.max(...data.subarray(i, i + 3)) - Math.min(...data.subarray(i, i + 3));
        peak = Math.max(v, peak);
        if (v > 2) chroma++;
      }
      return { chroma, peak };
    };
    const actual = await get(),
      sceneShot = await shot("scene");
    console.log("scene", width, JSON.stringify(actual), sceneShot);
    assert.equal(actual.time, "preview");
    assert.equal(actual.activity, look === "pencil" ? "reading" : "work");
    assert.equal(actual.look, look);
    assert.equal(actual.cache, true);
    if (look === "pencil") assert.equal(sceneShot.chroma, 0);
    else assert(sceneShot.chroma > 10000);
    await theme.click();
    const sound = menu.locator("[data-sound-toggle]");
    await sound.click();
    await p.waitForFunction((song) => window.siteSound.evidence().coastal?.theme === song, songs[look]);
    await p.waitForTimeout(350);
    const audioShot = await shot("music");
    console.log("playing", width, look, songs[look], audioShot);
    if (look === "pencil") assert.equal(audioShot.chroma, 0);
    await sound.click();
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !window.siteSound.evidence().musicOn);
    console.log("paused", width, JSON.stringify(await get()), errors, bad);
    if (width === 1280 && look === "pencil") {
      const change = async (look, activity) => {
        await p.evaluate((look) => window.siteArt.set(look, false), look);
        await p.waitForFunction(
          (look) => document.querySelector("[data-home-desk-scene]").dataset.drawing === look && window.siteArt.look === look,
          look,
          { timeout: 60000 }
        );
        await p.waitForTimeout(680);
        const r = await get();
        console.log("commit", look, JSON.stringify(r));
        assert.equal(r.activity, activity);
        assert.equal(r.room, "study");
      };
      const setMinute = async (minute) => {
        await p.locator("[data-world-time]").evaluate((element, m) => {
          element.value = m;
          element.dispatchEvent(new Event("input", { bubbles: true }));
        }, minute);
        await p.waitForTimeout(520);
      };
      const snap = async (label) => {
        await p.screenshot({ path: name(label) });
      };
      await change("realistic", "work");
      await snap("same-hour");
      await change("pencil", "reading");
      await setMinute(1050);
      assert.equal((await get()).animation, "typing");
      await snap("writing");
      const times = { "field-guide": 890, cosmic: 930, paint: 900, thermal: 1050, silkscreen: 950 };
      for (const [look, minute] of Object.entries(times)) {
        await setMinute(minute);
        await change(look, "reading");
        await snap(look);
        await setMinute(960);
        const a = await get();
        assert.equal(a.animation, "typing");
        assert.equal(a.activity, "work");
      }
      await p.locator("[data-world-activity]").evaluate((el) => {
        el.value = "reading";
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await change("realistic", "reading");
      await change("pencil", "reading");
      const surface = host.locator("canvas").first();
      const box = await surface.boundingBox();
      assert(box?.width > 100 && box.height > 100);
      const center = [box.x + box.width / 2, box.y + box.height / 2];
      const view = async (tag) => {
        await p.waitForTimeout(680);
        const record = await p.screenshot({ clip: box, path: name(tag) });
        return PNG.sync.read(record);
      };
      const diff = (a, b) => {
        let n = 0;
        for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) > 12) n++;
        assert(n > a.width * a.height * 0.005, "stationary view " + n);
        return n;
      };
      const origin = await view("origin");
      await p.mouse.move(...center);
      await p.mouse.down();
      await p.mouse.move(center[0] + 95, center[1] - 24, { steps: 8 });
      await p.mouse.up();
      const turn = await view("turn");
      console.log("turn", diff(origin, turn));
      await p.mouse.move(...center);
      await p.mouse.wheel(0, -230);
      console.log("zoom", diff(turn, await view("zoom")));
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(bad, []);
  } catch (e) {
    console.log(
      "problem",
      e.message,
      await p.evaluate(() => [
        location.href,
        window.siteArt?.look,
        window.siteTime?.preview,
        document.querySelector("[data-home-desk-scene]")?.dataset.sceneState,
      ]),
      bad,
      errors
    );
    await p.screenshot({ path: name("halt") });
    throw e;
  } finally {
    await p.context().close();
  }
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    for (const w of widths) for (const look of process.env.LOOKS?.split(",") || Object.keys(songs)) await check(b, w, look);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
