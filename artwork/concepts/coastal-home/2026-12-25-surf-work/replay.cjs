// A headless Chromium replay of the shoreline solver. Only the incoming swell and
// sand profile are supplied here. The site also samples a depth map of the rocks.
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const url = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const manifest = JSON.parse(fs.readFileSync("assets/models/home/manifest.json"));
const before = execFileSync("git", ["show", "e089b433f:assets/js/home-scene/coastal-surf.mjs"], { encoding: "utf8" });

async function replay() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route(url + "/sand-test", (route) => route.fulfill({ contentType: "text/html", body: "<title>Wave test</title>" }));
    await page.route("**/baseline.mjs", (route) => route.fulfill({ contentType: "text/javascript", body: before }));
    await page.goto(url + "/sand-test");
    const results = await page.evaluate(
      async ({ beach, pools }) => {
        const former = await import("/baseline.mjs");
        const current = await import("/assets/js/home-scene/coastal-surf.mjs");
        const { sampleOcean, createOceanHeightSampler, oceanWindState } = await import("/assets/js/home-scene/ocean-spectrum.mjs");
        const { SEA_PLANE, SEA_LEVEL } = await import("/assets/js/home-scene/sea-optics.mjs");
        const height = createOceanHeightSampler(1.1);
        const wind = oceanWindState(1.3, 0.1);
        const build = (version, lanes, cells) =>
          version.createCoastalSurf({
            lanes,
            cells,
            beach,
            pools,
            seaLevel: SEA_LEVEL,
            incoming(x, z, t) {
              x -= SEA_PLANE.center[0];
              z -= SEA_PLANE.center[1];
              return version === former ? sampleOcean(x, z, t, 1.1, wind).displacement[1] : height(x, z, t, wind);
            },
          });
        const results = [];
        for (const [lanes, cells] of [
          [58, 60],
          [34, 52],
        ]) {
          const a = build(former, lanes, cells);
          const b = build(current, lanes, cells);
          const oldWords = new Uint32Array(a.atlas.buffer);
          const newWords = new Uint32Array(b.atlas.buffer);
          const match = () => {
            if (a.seconds !== b.seconds || a.uploads !== b.uploads) throw Error("atlas clock");
            for (let j = 0; j < oldWords.length; j++) {
              if (oldWords[j] !== newWords[j] || !Number.isFinite(b.atlas[j])) throw Error("difference at " + j + " after " + a.seconds);
            }
          };
          a.rebuild();
          b.rebuild();
          match();
          let t = 0;
          for (let i = 1; i <= 360; i++) {
            oceanWindState(3 + 2.8 * Math.sin(i / 40), Math.cos(i / 20), wind);
            t += i === 180 ? 6 : i % 13 === 0 ? 0 : i % 7 === 0 ? 0.112 : 1 / 30;
            if (a.advance(t) !== b.advance(t)) throw Error("upload");
            match();
          }
          const timed = [];
          for (const surf of [a, b, b, a, b, a, a, b]) {
            const start = performance.now();
            surf.rebuild(0);
            const ready = performance.now();
            for (let frame = 1; frame <= 240; frame++) surf.advance(frame / 30);
            timed.push({
              version: surf === a ? "before" : "after",
              warm: +(ready - start).toFixed(2),
              eightSeconds: +(performance.now() - ready).toFixed(2),
            });
          }
          results.push({ lanes, cells, wordsChecked: oldWords.length * 361, timed });
        }
        return results;
      },
      { beach: manifest.beach, pools: manifest.terrain.tidePools }
    );
    console.log(JSON.stringify({ browser: browser.version(), results }, null, 2));
  } finally {
    await browser.close();
  }
}
replay().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
