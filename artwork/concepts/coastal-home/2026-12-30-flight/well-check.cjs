const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { patchWell, checkWell } = require("./well.cjs");
const root = process.argv[2];
const { prepare } = require("./prepare.cjs");
(async () => {
  for (const n of [2, 3]) {
    const frames = JSON.parse(fs.readFileSync(path.join(root, "native" + n, "inputs.json"), "utf8")).frames;
    for (const f of frames) checkWell(frames[0], f);
    const mutants = [
      (u) => (u.wellPatch[3] = 1),
      (u) => (u.wellPatchRadiance[1] = 0.5),
      (u) => (u.wellExit[0] *= 1.5),
      (u) => (u.wellEnabled = 0),
      (u) => (u.slfReady = 0),
      (u) => (u.modelMatrix[12] = 1),
      (u) => (u["hemisphereLights[0].direction"] = [0, 1, 0]),
      (u) => (u["hemisphereLights[0].skyColor"][1] = 0),
      (u) => (u["directionalLights[0].color"][0] = 0),
    ];
    for (const change of mutants) {
      const bad = structuredClone(frames[1]);
      change(bad.draws[2].uniforms);
      assert.throws(() => checkWell(frames[0], bad));
    }
    const added = structuredClone(frames[1]);
    added.draws[10].uniforms.wellEnabled = 1;
    assert.throws(() => checkWell(frames[0], added));
    const shader = patchWell(
      (await prepare(process.argv[3], process.argv[3] + "-stone-set", path.join(root, "native" + n), n)).config.main.shader,
      frames[0]
    );
    assert.equal(shader.split("wellIrradiance(").length, 3);
    console.log(n, frames.length, "accepted views,", mutants.length + 1, "rejected variations");
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
