// Run from the site root, optionally passing folders of native captures.
// Exercises scalar algebra and the input guards only. GPU tests own the
// derivative, interpolation, nearest shadow tap and subtraction error checks.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { verifyBed } = require("./bed.cjs");

async function main() {
  const scene = (name) => import(pathToFileURL(path.resolve("assets/js/home-scene", name + ".mjs")));
  const optics = await scene("sea-optics");
  const { OCEAN_WIND, WATER_IOR, waterFresnel } = await scene("ocean-spectrum");
  const shader = fs.readFileSync(path.join(__dirname, "bed.wgsl"), "utf8");
  // Single-band evaluation of the elementwise expressions in this WGSL.
  // These functions contain no vector reduction or cross-channel operation.
  const scalar = (name, ...extra) => {
    const signature = shader.split("fn " + name + "(")[1];
    const names = signature
      .split(") ->")[0]
      .split(",")
      .map((v) => v.split(":")[0].trim());
    const body = signature.split("{")[1].split("}")[0].replaceAll("vec3f(", "(");
    assert(!body.match(/[{}[\]'"\\]/));
    return new Function(...names, ...extra, "const {pow,exp,sqrt,min,max}=Math;const clamp=(x,a,b)=>max(a,min(b,x));" + body);
  };
  const fresnel = scalar("fresnel");
  for (let i = 0; i <= 512; i++) assert(Math.abs(fresnel(i / 512) - waterFresnel(i / 512)) < 1e-12);
  const leaving = scalar("bedLeaving", "seaKappa", "seaU");
  const { kappa, u } = optics.seawaterIOPs(optics.LA_JOLLA_WATER);
  for (const [name, v] of Object.entries({ seaKappa: kappa, seaU: u })) {
    const actual = shader
      .split("const " + name + " = vec3f(")[1]
      .split(");")[0]
      .split(",")
      .map(Number);
    assert.deepEqual(
      actual,
      v.map((x) => Number(x.toPrecision(9))),
      name
    );
  }
  assert(shader.includes("refract(-toEye,s.waveNormal," + (1 / WATER_IOR).toFixed(6).slice(1) + ")"));
  assert.equal(OCEAN_WIND.whitecap[1], 3.41);
  assert(Math.abs(OCEAN_WIND.whitecap[2] * OCEAN_WIND.whitecap[0] - 0.0000384) < 1e-14);
  let paths = 0,
    peak = 0;
  for (let c = 0; c < 3; c++)
    for (const depth of [0, 0.008, 0.1, 0.4, 2, 7, 14, 37])
      for (const silt of [0, 0.003, 0.009])
        for (const cosSun of [0.08, 0.6, 1])
          for (const cosView of [0.08, 0.8, 1])
            for (const light of [0, 0.45, 1, 5])
              for (const rho of [0, 0.34, 0.76]) {
                const params = { depth, rho, cosSun, cosView, light, kappa: kappa[c] + silt, u: (u[c] * kappa[c] + silt) / (kappa[c] + silt) };
                const combined = optics.aboveSurface(optics.shallowReflectance(params));
                const column = optics.aboveSurface(optics.shallowReflectance({ ...params, rho: 0 }));
                const actual = leaving(depth, rho, cosSun, cosView, light, silt, 1.35, 0.71, kappa[c], u[c]);
                const err = Math.abs(actual - (combined * 1.35 + (combined - column) * 0.71));
                peak = Math.max(peak, err);
                assert(err < 1e-12);
                paths++;
              }
  const { seaCausticWave, seaCausticShape, seaCausticCount } = optics.causticUniforms();
  const controls = {
    seabedReady: 1,
    seaCausticCount: seaCausticCount.value,
    seabedBounds: [-200, 0, 0.0025, 0.0125].map(Math.fround),
    oceanWindOrigin: [0, -28],
    "directionalLightShadows[0].shadowMapSize": [2048, 2048],
    "directionalLightShadows[0].shadowBias": 0,
    seaShadowMatrix: Array(16).fill(0),
    seaSunDirection: [0, 1, 0],
    seaSunColor: [1, 1, 1],
    cameraPosition: [0, 0, 0],
    coastWindState: [1, 0, 3, 1],
    pacificTime: 3,
  };
  for (const [k, { value }] of Object.entries({ seaCausticWave, seaCausticShape }))
    for (let i = 0; i < controls.seaCausticCount; i++) controls[k + "[" + i + "]"] = Array.from(value.slice(i * 4, i * 4 + 4));
  assert(verifyBed(controls, [2048, 2048]));
  for (const bad of [{ seabedReady: 0 }, { seaCausticCount: 6 }, { "seaCausticWave[3]": [0, 0, 0, 0] }, { oceanWindOrigin: [0, 0] }])
    assert.throws(() => verifyBed({ ...controls, ...bad }, [2048, 2048]), assert.AssertionError);
  let frames = 0;
  for (const source of process.argv.slice(2)) {
    const data = JSON.parse(fs.readFileSync(path.resolve(source, "inputs.json"), "utf8"));
    for (const row of data.frames) {
      const { uniforms, model } = row.water;
      assert.equal(Math.fround(model[13]), Math.fround(-7.35));
      assert(uniforms.receiveShadow);
      assert(verifyBed(uniforms, data.w === 1280 ? [2048, 2048] : [4096, 4096]));
      frames++;
    }
  }
  console.log({ fresnel: 513, paths, peak, negativeControls: 4, nativeFrames: frames });
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
