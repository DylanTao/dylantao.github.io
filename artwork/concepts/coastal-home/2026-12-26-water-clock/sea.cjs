// Heights in the analytic open-water spectrum, before the surf blend or screen shading.
const assert = require("node:assert/strict"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const source = (n) => import(pathToFileURL(path.resolve("assets/js/home-scene/" + n + ".mjs")));
async function measure() {
  const { createCoastWind } = await source("wind-field");
  const { oceanWindState, createOceanHeightSampler, sampleOcean, OCEAN_WAVES } = await source("ocean-spectrum");
  function wind(minute) {
    const { state } = createCoastWind({ minute });
    return oceanWindState(state.meanSpeed, state.yaw);
  }
  const day = wind(900),
    night = wind(0);
  console.log("swell", OCEAN_WAVES.filter((w) => !w.windSea).length, "of", OCEAN_WAVES.length);
  for (const footprint of [0, 1.1]) {
    const height = createOceanHeightSampler(footprint),
      loop = [],
      change = [];
    for (let k = 0; k < 24; k++)
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < 24; i++) {
          const x = i - 11.5,
            z = j - 5.5,
            t = k / 3;
          const live = height(x, z, t, day);
          assert.equal(live, sampleOcean(x, z, t, footprint, day).displacement[1]);
          loop.push(1000 * Math.abs(live - height(x, z, t + 8, day)));
          change.push(1000 * Math.abs(live - height(x, z, t, night)));
        }
    for (const [name, all] of [
      ["eight seconds later", loop],
      ["other wind", change],
    ]) {
      all.sort((a, b) => a - b);
      const quantile = (f) => all[Math.floor(f * (all.length - 1))];
      console.log(footprint, name, all.length, "median and p95 (mm)", quantile(0.5).toFixed(3), quantile(0.95).toFixed(3));
    }
  }
}
measure().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
