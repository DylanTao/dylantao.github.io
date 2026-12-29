// Rule 5 of the December 7 restraint pass: a homepage record fades in when it starts and out before
// it pauses (assets/js/site-sound.mjs installFades), through the graph's gain node or, without Web
// Audio, through the element's volume. Runs site-sound.mjs in a headless Chromium page served from the
// working tree, with a generated tone as the record. FADE_CURVE_OUT=<file.json> keeps the sampled curve.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skip = fs.existsSync(chromium.executablePath()) ? false : "Chromium is not installed (npx playwright install chromium)";

// A three-second 220 Hz tone as a WAV data URL, so the page needs no recording from the repository.
const PAGE = `<!doctype html><title>fade</title><audio id="record" preload="auto"></audio>
<script>
  const rate = 22050, frames = rate * 3, bytes = new DataView(new ArrayBuffer(44 + frames * 2));
  const text = (at, value) => [...value].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); bytes.setUint32(4, 36 + frames * 2, true); text(8, "WAVEfmt ");
  bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true);
  bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 2, true); bytes.setUint16(32, 2, true);
  bytes.setUint16(34, 16, true); text(36, "data"); bytes.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) bytes.setInt16(44 + i * 2, Math.round(8000 * Math.sin((2 * Math.PI * 220 * i) / rate)), true);
  document.getElementById("record").src = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
</script>
<script type="module" src="/assets/js/site-sound.mjs"></script>`;

async function capture({ webAudio }) {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage();
    if (webAudio)
      await page.addInitScript(() => {
        // Observe the clock that actually drives this record, without opening a second device.
        const createSource = AudioContext.prototype.createMediaElementSource;
        AudioContext.prototype.createMediaElementSource = function (element) {
          const source = createSource.call(this, element);
          if (element.id === "record") window.recordClock = source.context;
          return source;
        };
      });
    else
      await page.addInitScript(() => {
        delete window.AudioContext;
        delete window.webkitAudioContext;
        // The fallback path asks for MP3 support; the generated tone is WAV, which plays either way.
        HTMLMediaElement.prototype.canPlayType = () => "probably";
      });
    await page.route("http://sound.test/**", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html", body: PAGE });
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(file) });
    });
    await page.goto("http://sound.test/");
    await page.waitForFunction(() => window.siteSound && document.getElementById("record").readyState >= 3);
    // Chromium can report "running" and fire "playing" before the first audio block.
    // Isolate device startup from the fade. Keep timing the fade from the play() call.
    const { attached, first } = await page.evaluate(async () => {
      const attached = await window.siteSound.attachMediaElement(document.getElementById("record"));
      return { attached, first: window.recordClock?.currentTime };
    });
    const warmup = performance.now();
    if (webAudio && attached) await page.waitForFunction((t) => window.recordClock.currentTime > t, first, { polling: 10, timeout: 5000 });
    const clockWaitMs = Math.round(performance.now() - warmup);
    const result = await page.evaluate(async () => {
      const element = document.getElementById("record");
      const level = () => window.siteSound.evidence().recordLevel;
      const samples = [];
      let origin = 0;
      const sample = (phase) =>
        samples.push({
          phase,
          t: Math.round(performance.now() - origin),
          level: level(),
          paused: element.paused,
          mediaTime: element.currentTime,
          audioTime: window.recordClock?.currentTime,
        });
      const watch = (phase, ms) =>
        new Promise((resolve) => {
          const until = performance.now() + ms;
          const tick = () => {
            sample(phase);
            if (performance.now() < until) setTimeout(tick, 10);
            else resolve();
          };
          tick();
        });
      origin = performance.now();
      await element.play();
      await watch("start", 700);
      origin = performance.now();
      element.pause();
      await watch("pause", 450);
      // A new record while one plays (home.js selectRecord): pause, drop the source and load, then
      // the next source and play, all in one task. The new record must start.
      origin = performance.now();
      await element.play();
      await watch("again", 600);
      const source = element.src;
      origin = performance.now();
      element.pause();
      element.removeAttribute("src");
      element.load();
      element.src = source;
      await element.play().catch(() => {});
      await watch("replaced", 700);
      return { route: window.siteSound.evidence().recordRoute, samples };
    });
    return { attached, clockWaitMs, ...result };
  } finally {
    await browser.close();
  }
}

function check({ attached, samples }, route) {
  assert.equal(attached, true);
  const start = samples.filter((s) => s.phase === "start"),
    pause = samples.filter((s) => s.phase === "pause");
  const at = (list, ms) => list.find((s) => s.t >= ms);
  // In: near silent at first, climbing through the middle, full by about half a second.
  assert.ok(start[0].level < 0.35, `${route}: starts quiet (${start[0].level})`);
  const middle = start.filter((s) => s.level > 0.15 && s.level < 0.85);
  assert.ok(middle.length >= 3, `${route}: passes through the middle over several samples`);
  assert.ok(at(start, 600).level > 0.95, `${route}: full by 600 ms`);
  // Out: still playing and falling for the first 150 ms, paused and silent by about 300 ms.
  const early = pause.filter((s) => s.t <= 150);
  assert.ok(
    early.every((s) => !s.paused),
    `${route}: the element keeps playing while it fades`
  );
  assert.ok(at(pause, 120).level < 0.75 && at(pause, 120).level > 0.05, `${route}: halfway down at 120 ms (${at(pause, 120).level})`);
  const end = at(pause, 330);
  assert.ok(end.paused && end.level < 0.02, `${route}: paused and silent by 330 ms`);
  // Replaced: the next record plays and comes back up to full.
  const replaced = samples.filter((s) => s.phase === "replaced");
  assert.ok(!replaced.at(-1).paused, `${route}: the next record plays after a replacement`);
  assert.ok(replaced.at(-1).level > 0.95, `${route}: the next record is at full level (${replaced.at(-1).level})`);
}

test("a record fades in and out through the graph", { skip, timeout: 30000 }, async () => {
  const result = await capture({ webAudio: true });
  if (process.env.FADE_CURVE_OUT) fs.writeFileSync(process.env.FADE_CURVE_OUT, JSON.stringify(result, null, 1));
  assert.equal(result.route, "graph");
  check(result, "graph");
});

test("without Web Audio, a record fades through its volume", { skip, timeout: 30000 }, async () => {
  const result = await capture({ webAudio: false });
  assert.equal(result.route, "volume");
  check(result, "volume");
});
