// Run at the root with the site served on 8080. The analyser feeds a zero-gain sink.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    for (const before of [true, false]) {
      const page = await browser.newPage();
      if (before)
        await page.route("**/assets/js/sound/coastal-music.mjs", (r) =>
          r.fulfill({
            contentType: "text/javascript",
            body: execFileSync("git", ["show", "40491916b9:assets/js/sound/coastal-music.mjs"], { encoding: "utf8" }),
          })
        );
      await page.goto("http://127.0.0.1:8080/assets/audio/coastal-score/score.json");
      for (const kind of ["film", "cabinet"]) {
        const result = await page.evaluate(async (kind) => {
          const { createCoastalMusic } = await import("/assets/js/sound/coastal-music.mjs");
          const context = new AudioContext();
          try {
            const dry = context.createAnalyser(),
              mute = context.createGain();
            mute.gain.value = 0;
            dry.connect(mute).connect(context.destination);
            const starts = [];
            const source = context.createBufferSource.bind(context);
            context.createBufferSource = () => {
              const node = source();
              const start = node.start.bind(node);
              node.start = (...args) => {
                starts.push(args[1]);
                return start(...args);
              };
              return node;
            };
            const music = createCoastalMusic({ context, dry });
            const film = kind === "film",
              file = film ? "film/coast-dawn.mp3" : "watercolour.mp3";
            let seconds = 1;
            const sync = () =>
              film
                ? music.playFilm(() => ({ shot: "coast-dawn", shotSeconds: seconds, playing: true }))
                : music.playRecord(
                    () => ({ seconds, cutoff: 9000, pan: 0.2, gain: 0.4 }),
                    () => {}
                  );
            await context.resume();
            await context.suspend();
            sync();
            let delay = () => new Promise((done) => setTimeout(done, 25));
            for (let i = 0; i < 400 && !music.evidence().cached.includes(file); i++) await delay();
            if (!music.evidence().cached.includes(file) || context.state !== "suspended" || starts.length)
              throw Error("failed to stage silent decode");
            sync();
            await delay();
            seconds = 3.25;
            await context.resume();
            sync();
            sync();
            const samples = new Float32Array(dry.fftSize);
            let peak = 0;
            for (let i = 0; i < 25; i++) {
              await delay();
              if (i === 8) sync();
              dry.getFloatTimeDomainData(samples);
              for (const n of samples) peak = Math.max(Math.abs(n), peak);
            }
            const downloads = performance.getEntriesByType("resource").filter((e) => e.name.endsWith("/" + file)).length;
            return { kind, starts, peak, downloads };
          } finally {
            await context.close();
          }
        }, kind);
        console.log(JSON.stringify({ before, ...result }));
        assert.equal(result.downloads, 1);
        assert.deepEqual(result.starts, before ? [] : [3.25]);
        if (before) assert.equal(result.peak, 0);
        else assert.ok(result.peak > 0.0001);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
