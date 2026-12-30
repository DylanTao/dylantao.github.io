// Run from the site root. Compare the two committed cache revisions, including the decoder for each.
const { execFileSync } = require("node:child_process");
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const load = (rev, f) => execFileSync("git", ["show", rev + ":" + f], { encoding: "utf8" });
const cache = "assets/models/home/static-light-field.json",
  moduleFile = "assets/js/home-scene/static-light-cache-codec.mjs";
const inputs = [cache, moduleFile].flatMap((f) => ["31ea589da3", process.argv[2] || "HEAD"].map((rev) => load(rev, f)));
(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch({ headless: true });
    try {
      const p = await browser.newPage();
      const answer = await p.evaluate(async ([a, b, aa, bb]) => {
        const data = [a, b].map((x) => JSON.parse(x)),
          env = typeof Uint8Array.fromBase64;
        const [prev, post] = await Promise.all(
          [aa, bb].map(async (s) => (await import(URL.createObjectURL(new Blob([s], { type: "text/javascript" })))).decodeStaticLightArrays)
        );
        const test = (i) => (i === 0 ? prev : post)(data[i === 0 ? 0 : 1], 47616, 32768);
        const v0 = test(0),
          v1 = test(1);
        const same = Object.keys(v0).every((k) => v0[k].every((v, i) => Object.is(v, v1[k][i])));
        const times = [[], []];
        function measure(i) {
          const t = performance.now();
          for (let s = 0; s < 8; s++) if (!test(i)) throw Error("decode");
          times[i].push((performance.now() - t) / 8);
        }
        for (let j = 0; j < 24; j++) {
          measure(j % 2);
          measure(1 - (j % 2));
        }
        return { env, same, median: times.map((ts) => ts.slice(4).sort((a, b) => a - b)[10]) };
      }, inputs);
      console.log(engine.name(), answer);
      assert(answer.same);
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
