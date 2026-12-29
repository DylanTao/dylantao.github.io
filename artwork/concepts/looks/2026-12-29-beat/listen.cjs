const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const out = process.env.OUT || ".jekyll-cache/visual-qa/day-1229";
const src = path.resolve("assets");
const target = "http://localhost";
async function run() {
  const browser = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage();
    const faults = [];
    page.on("pageerror", (e) => faults.push(e.message));
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== target) return r.abort();
      if (u.pathname === "/") return r.fulfill({ body: "<title>Listening room</title>", contentType: "text/html" });
      const file = path.resolve("." + u.pathname);
      if (!file.startsWith(src + path.sep)) return r.abort();
      return r.fulfill({ path: file, ...(/mjs$/.test(file) ? { contentType: "text/javascript" } : {}) });
    });
    await page.goto(target + "/");
    const takes = await page.evaluate(async () => {
      const { COASTAL_THEME_LEVELS, createCoastalMusic } = await import("/assets/js/sound/coastal-music.mjs");
      const rate = 48000;
      const meta = await (await fetch("/assets/audio/coastal-score/score.json")).json();
      const results = [];
      for (const look of Object.keys(COASTAL_THEME_LEVELS)) {
        const file = look === "all-the-windows-open" ? "../desk-records/all-the-windows-open.mp3" : look + ".mp3";
        const c = new OfflineAudioContext(1, rate * 6, rate);
        const track = await c.decodeAudioData(await (await fetch("/assets/audio/coastal-score/" + file)).arrayBuffer());
        const context = new Proxy(c, {
          get(o, k) {
            if (k === "state") return "running";
            if (k === "decodeAudioData") return () => track;
            return typeof o[k] === "function" ? o[k].bind(o) : o[k];
          },
        });
        const music = createCoastalMusic({ context, dry: c.destination }, { load: async (key) => (key === "score.json" ? meta : key) });
        async function play() {
          music.select(look, { explicit: true });
          for (let i = 0; i < 32 && !music.evidence().playing; i++) await Promise.resolve();
          if (music.evidence().theme !== look) throw Error("Silent " + look);
        }
        await play();
        const pause = c.suspend(2.4).then(async () => {
          music.pause();
          await c.resume();
        });
        const resume = c.suspend(3.04).then(async () => {
          await play();
          await c.resume();
        });
        const [audio] = await Promise.all([c.startRendering(), pause, resume]);
        const samples = audio.getChannelData(0);
        const rms = (a, b) => Math.sqrt(samples.slice(Math.round(a * rate), Math.round(b * rate)).reduce((n, x) => n + x * x, 0) / ((b - a) * rate));
        const pcm = Int16Array.from(samples, (x) => Math.round(x * 32767));
        let bytes = "",
          raw = new Uint8Array(pcm.buffer);
        for (let i = 0; i < raw.length; i += 4096) bytes += String.fromCharCode(...raw.subarray(i, i + 4096));
        results.push({ look, before: rms(1, 2.4), gap: rms(2.64, 3.04), after: rms(3.8, 5.2), pcm: btoa(bytes) });
      }
      return results;
    });
    fs.mkdirSync(out, { recursive: true });
    assert.deepEqual(faults, []);
    assert.equal(takes.length, 7);
    for (const { look, before, gap, after, pcm } of takes) {
      console.log(look, before, gap, after);
      assert(before > 0 && after > 0 && gap === 0);
      const raw = Buffer.from(pcm, "base64"),
        header = Buffer.alloc(44);
      header.write("RIFF");
      header.writeUInt32LE(raw.length + 36, 4);
      header.write("WAVEfmt ", 8);
      header.writeUInt32LE(16, 16);
      header.writeUInt16LE(1, 20);
      header.writeUInt16LE(1, 22);
      header.writeUInt32LE(48000, 24);
      header.writeUInt32LE(96000, 28);
      header.writeUInt16LE(2, 32);
      header.writeUInt16LE(16, 34);
      header.write("data", 36);
      header.writeUInt32LE(raw.length, 40);
      fs.writeFileSync(path.join(out, look + ".wav"), Buffer.concat([header, raw]));
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
