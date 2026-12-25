// Measure the character playing street dance at its real page size, including the body lift.
const { chromium, devices } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const out = path.resolve(".jekyll-cache/visual-qa/duh/dance");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({
      ...devices["Pixel 5"],
      viewport: { width: 390, height: 1000 },
      deviceScaleFactor: 1,
      timezoneId: "America/Los_Angeles",
    });
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "light");
    await page.route("**/assets/js/companion/*.mjs*", (r) =>
      r.fulfill({ path: path.resolve("." + new URL(r.request().url()).pathname), contentType: "application/javascript" })
    );
    await page.clock.install({ time: new Date("2026-10-09T13:00:00") });
    await page.clock.pauseAt(new Date("2026-10-09T13:00:01"));
    await page.goto("http://127.0.0.1:8080/duh/studio/", { waitUntil: "load" });
    await page.clock.runFor(2500);
    await page.locator("[data-duh-studio-stage]").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.clock.runFor(5500);
    await page.evaluate(() => {
      const dh = document.querySelector(".duh-companion"),
        canvas = dh.querySelector("canvas");
      const frames = (window.framesDuh = []),
        moments = (window.moments = []);
      const animated = () => {
        const e = dh.getDuhEvidence();
        if (e.act === "street-dance" && e.pose) {
          const r = canvas.getBoundingClientRect();
          const image = document.createElement("canvas");
          image.width = image.height = 128;
          const g = image.getContext("2d");
          g.fillStyle = "#faf9f6";
          g.fillRect(0, 0, 128, 128);
          g.fillStyle = "#deded9";
          g.fillRect(0, 102, 128, 1);
          const x = Math.round(r.left - e.x + 64),
            y = Math.round(r.top - e.y + 72);
          g.drawImage(canvas, x, y, r.width, r.height);
          frames.push(image);
          moments.push({ time: e.actTime, x, y, w: r.width, h: r.height, state: e.act, tilt: e.pose.body[2], turn: e.pose.body[4] });
        }
        if (!frames.length || e.act) requestAnimationFrame(animated);
      };
      requestAnimationFrame(animated);
    });
    await page.locator('[data-duh-play="street-dance"]').click();
    await page.clock.runFor(13500);
    const moments = await page.evaluate(() => window.moments);
    console.log("Frames", moments.length, moments.at(-1), "Errors", errors);
    fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify({ errors, moments }));
    if (moments.length < 540 || errors.length) throw Error("Capture incomplete");
    const images = await page.evaluate(() => {
      const atlas = document.createElement("canvas");
      atlas.width = 12 * 128;
      atlas.height = 10 * 128;
      const context = atlas.getContext("2d");
      const small = document.createElement("canvas");
      small.height = 384;
      small.width = 768;
      const g = small.getContext("2d");
      for (let i = 0; i < 120; i++)
        context.drawImage(window.framesDuh[Math.round((i * (window.framesDuh.length - 1)) / 119)], 128 * (i % 12), 128 * Math.floor(i / 12));
      for (let i = 0; i < 18; i++)
        g.drawImage(window.framesDuh[Math.round((i * (window.framesDuh.length - 1)) / 17)], 128 * (i % 6), 128 * Math.floor(i / 6));
      return { atlas: atlas.toDataURL("image/webp", 0.91), sample: small.toDataURL() };
    });
    for (const [key, value] of Object.entries(images))
      fs.writeFileSync(path.join(out, key === "atlas" ? "dance.webp" : "sample.png"), Buffer.from(value.split(",")[1], "base64"));
    const webm = await page.evaluate(async () => {
      const dest = document.createElement("canvas");
      dest.width = dest.height = 128;
      const ctx = dest.getContext("2d");
      ctx.drawImage(window.framesDuh[0], 0, 0);
      const stream = dest.captureStream(60);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9", videoBitsPerSecond: 300000 });
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const stopped = new Promise((resolve) => (recorder.onstop = resolve));
      const native = window.__pwClock.builtins;
      recorder.start();
      const start = native.performance.now();
      await new Promise((resolve) => {
        const tick = () => {
          const t = native.performance.now() - start;
          const i = Math.min(window.framesDuh.length - 1, Math.floor(t / 16));
          ctx.drawImage(window.framesDuh[i], 0, 0);
          if (i === window.framesDuh.length - 1) resolve();
          else native.requestAnimationFrame(tick);
        };
        tick();
      });
      recorder.stop();
      await stopped;
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(new Blob(chunks, { type: "video/webm" }));
      });
    });
    fs.writeFileSync(path.join(out, "dance.webm"), Buffer.from(webm.split(",")[1], "base64"));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
