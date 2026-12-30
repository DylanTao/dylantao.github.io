import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import test from "node:test";
import { gzipSync } from "node:zlib";
import comparison from "../bin/compare_coastal_revisions.cjs";

const base = new URL("http://localhost:8080/site/");
const manifest = {
  shell: "shell.glb",
  coast: "coast.glb",
  wallArt: { file: "../../img/home/sirui_capy.jpg" },
  staticLightFieldCache: { url: "static-light-field.json" },
  rooms: [{ id: "lounge" }],
  avatars: [{ id: "lizard" }],
};
const manifestBytes = Buffer.from(JSON.stringify(manifest));
const content = (file, body = Buffer.from(file), start = 100) => ({ url: new URL(file, base).href, body, start, status: 200 });
const ready = 130;
const entry = [
  content("assets/models/home/manifest.json?v=one", manifestBytes),
  ...[
    "assets/js/home-scene/controller.mjs",
    "assets/js/home-scene/routine.mjs",
    "assets/js/three.module.min.js",
    "assets/models/home/shell.glb",
    "assets/models/home/coast.glb",
    "assets/models/home/static-light-field.json",
    "assets/img/home/sirui_capy.jpg",
  ].map((file) => content(file)),
];

test("first scene charges served gzip6 bodies only within this build and ready cutoff", () => {
  const extra = [
    content("assets/models/home/manifest.json?v=two", manifestBytes),
    content("assets/models/home/flora.glb", Buffer.alloc(400), ready + 1),
    content("/other/assets/models/home/shell.glb"),
    content("https://candidate.example/site/assets/models/home/shell.glb"),
    content("assets/js/home.js"),
  ];
  const result = comparison.firstSceneBudget([...entry, ...extra], base, manifest, ready);
  assert.equal(result.files.length, entry.length);
  assert.equal(
    result.gzip6Bytes,
    entry.reduce((sum, item) => sum + gzipSync(item.body, { level: 6 }).length, 0)
  );
  assert.equal(result.referenceHeadroomBytes, 4 * 1024 * 1024 - result.gzip6Bytes);

  const changed = content("assets/models/home/manifest.json?v=two", Buffer.from("{}"));
  assert.throws(() => comparison.firstSceneBudget([...entry, changed], base, manifest, ready), /Two different served bodies/);
  assert.throws(() => comparison.firstSceneBudget(entry.slice(0, -1), base, manifest, ready), /Missing first-scene response/);
});

test("wrong build pins and incomplete or downscaled frame data cannot report a comparison", () => {
  const expected = createHash("sha256").update(manifestBytes).digest("hex");
  assert.equal(comparison.bindManifest(manifestBytes, expected, "main").sha256, expected);
  assert.throws(() => comparison.bindManifest(manifestBytes, "0".repeat(64), "candidate"), /candidate manifest SHA-256/);
  const valid = {
    canvasAtStart: [2560, 1440],
    canvas: [2560, 1440],
    intervalSamples: 8,
    intervalMs: { median: 25, p95: 39 },
    drawsPerFrame: 180,
  };
  assert.equal(comparison.measuredAt2K(valid, "outside"), valid);
  assert.throws(() => comparison.measuredAt2K({ ...valid, canvas: [2048, 1152] }, "outside"), /did not draw native/);
  assert.throws(() => comparison.measuredAt2K({ ...valid, intervalSamples: 0 }, "outside"), /no valid moving-frame/);
  assert.throws(() => comparison.summarize({ failed: "missing frame" }, {}), /Incomplete measurement/);
});

function side(name, looks = ["realistic"]) {
  const stills = [
    { view: "coast-noon", theme: "noon", minute: 720, fov: 38, orbit: { yaw: 3.48, pitch: 0.37, radius: 48 } },
    { view: "section-dusk", theme: "afternoon", minute: 1006, fov: 38, orbit: { yaw: 3.3, pitch: 0.43, radius: 18.5 } },
    { view: "lounge-night", theme: "evening", minute: 1260, fov: 40, orbit: { yaw: 3.18, pitch: 0.34, radius: 5.8 } },
  ];
  const frame = {
    canvasAtStart: [2560, 1440],
    canvas: [2560, 1440],
    intervalSamples: 8,
    intervalMs: { median: 25, p95: 39 },
    drawsPerFrame: 180,
  };
  return {
    url: "http://" + name,
    renderer: "Native ANGLE",
    chromium: "1",
    ready: { clickToReadyMs: 3200 },
    firstScene: { gzip6Bytes: 64000 },
    views: { "coast-noon": frame, "lounge-night": frame },
    looks,
    pngs: looks.flatMap((look) =>
      stills.map((still) => ({ ...still, orbit: { ...still.orbit }, look, projection: "perspective", camera: [1, 2, 3] }))
    ),
  };
}

test("imported views must agree on frame counts when supplied, even with sparse GPU timing", () => {
  const main = side("main");
  const candidate = side("candidate");
  const view = {
    ...candidate.views["lounge-night"],
    intervalSamples: 180,
    intervalMs: { n: 180, median: 33.3, p95: 50 },
    submitMs: { n: 181 },
    gpuMs: { n: 126 },
  };
  candidate.views["lounge-night"] = { ...view, frames: 181 };
  assert.doesNotThrow(() => comparison.summarize(main, candidate));
  for (const mismatch of [{ frames: 177 }, { submitMs: { n: 177 } }, { intervalMs: { ...view.intervalMs, n: 176 } }]) {
    candidate.views["lounge-night"] = { ...view, ...mismatch };
    assert.throws(() => comparison.summarize(main, candidate), /candidate lounge-night has inconsistent frame counts/);
  }
});

test("an additional look is named separately and paired views require actual matching photos", () => {
  const main = side("main", ["realistic"]);
  const candidate = side("candidate", ["realistic", "paint"]);
  assert.deepEqual(comparison.summarize(main, candidate).looks, { paired: ["realistic"], mainOnly: [], candidateOnly: ["paint"] });
  candidate.pngs[0].theme = "evening";
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/);
  candidate.pngs[0].theme = "noon";
  candidate.pngs[0].camera = [10, 2, 3];
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/);
  candidate.pngs.shift();
  assert.throws(() => comparison.summarize(main, candidate), /Missing realistic \/ coast-noon frame/);
});

test("per-look bearings wrap across ±π and whole turns without hiding a turn away", () => {
  const preset = { yaw: Math.PI - 0.002, pitch: 0.2, radius: 5, fov: 40 };
  const still = { orbit: { yaw: -Math.PI + 0.002, pitch: 0.2, radius: 5 }, fov: 40 };
  assert.ok(comparison.matchesOrbit(still, preset));
  still.orbit.yaw += 0.02;
  assert.equal(comparison.matchesOrbit(still, preset), false);
  const candidate = side("candidate");
  candidate.pngs[0].orbit.yaw -= 2 * Math.PI;
  assert.deepEqual(comparison.summarize(side("main"), candidate).looks.paired, ["realistic"]);
});

test("two frames must match one another as well as the requested view after each look change", () => {
  for (const [field, offset] of [
    ["yaw", 0.007],
    ["pitch", 0.007],
    ["radius", 0.02],
    ["fov", 0.1],
  ]) {
    const main = side("main");
    const candidate = side("candidate");
    const move = (frame) => (field === "fov" ? frame : frame.orbit);
    move(main.pngs[0])[field] += offset;
    move(candidate.pngs[0])[field] -= offset;
    assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/, field);
    move(candidate.pngs[0])[field] += 2 * offset;
    assert.doesNotThrow(() => comparison.summarize(main, candidate), field);
    for (const build of [main, candidate]) move(build.pngs[0])[field] += offset;
    assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/, field);
  }
  const main = side("main");
  const candidate = side("candidate");
  candidate.pngs[1].projection = "orthographic";
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for section-dusk/);
  main.pngs[1].projection = "orthographic";
  assert.doesNotThrow(() => comparison.summarize(main, candidate));
});

test("legacy reports need actual per-frame orbits, including radius, even for an unpaired look", () => {
  const main = side("main");
  const candidate = side("candidate", ["realistic", "paint"]);
  const picture = candidate.pngs[3];
  candidate.viewReadiness = { "still coast-noon": { orbit: { ...picture.orbit } } };
  delete picture.orbit;
  assert.throws(() => comparison.summarize(main, candidate), /Missing per-frame orbit for coast-noon \/ paint.*Recapture/);
  picture.orbit = { yaw: 3.48, pitch: 0.37 };
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon \/ paint/);
  candidate.pngs.pop();
  picture.orbit.radius = 48;
  assert.throws(() => comparison.summarize(main, candidate), /Missing paint \/ lounge-night frame/);
});

test("non-finite, incomplete or identically wrong evidence cannot make a pair", () => {
  for (const invalid of [
    { camera: [1, 2] },
    { camera: new Array(3) },
    { camera: [1, NaN, 3] },
    { camera: ["1", 2, 3] },
    { orbit: { yaw: null, pitch: 0.37, radius: 48 } },
    { orbit: { yaw: 3.48, pitch: Infinity, radius: 48 } },
    { orbit: { yaw: 3.48, pitch: 0.37, radius: "48" } },
    { fov: NaN },
    { minute: 721 },
    { theme: undefined },
    { projection: "unknown" },
  ]) {
    const main = side("main");
    Object.assign(main.pngs[0], invalid);
    assert.throws(() => comparison.summarize(main, main), /Camera mismatch for coast-noon/, JSON.stringify(invalid));
  }
});

test("only a complete unique matrix with at least one common look can report paired frames", () => {
  const main = side("main", ["paint", "realistic"]);
  const candidate = side("candidate", ["thermal", "realistic"]);
  assert.deepEqual(comparison.summarize(main, candidate).looks, { paired: ["realistic"], mainOnly: ["paint"], candidateOnly: ["thermal"] });
  assert.throws(() => comparison.summarize(main, side("candidate", ["thermal"])), /No common look/);
  for (const looks of [null, [], ["realistic", "realistic"], ["realistic", null]]) {
    assert.throws(() => comparison.summarize(main, { ...candidate, looks }), /Invalid look or frame list/);
  }
  candidate.pngs.push(candidate.pngs[0]);
  assert.throws(() => comparison.summarize(main, candidate), /Duplicate thermal \/ coast-noon frame/);
  candidate.pngs[candidate.pngs.length - 1] = { view: "unrequested", look: "paint" };
  assert.throws(() => comparison.summarize(main, candidate), /Unexpected extra frame/);
});

test("paired views report visible channel changes and exclude alpha and small movements from the count", () => {
  const a = { width: 2, height: 1, data: Buffer.from([10, 20, 30, 255, 100, 90, 80, 255]) };
  const b = { width: 2, height: 1, data: Buffer.from([26, 20, 30, 0, 100, 73, 77, 255]) };
  assert.deepEqual(comparison.imageDifference(a, b), { meanAbsoluteRgb: 6, pixelsAbove16: 1, pixels: 2 });
  assert.throws(() => comparison.imageDifference(a, { ...b, height: 2 }), /sizes differ/);
  assert.throws(() => comparison.imageDifference(a, { ...b, data: Buffer.alloc(0) }), /Incomplete RGBA/);
});

test("a six-colour print stands alone without UI overlays, while an empty sheet fails", () => {
  const width = 480,
    height = 480;
  const png = { width, height, data: Buffer.alloc(width * height * 4, 255) };
  assert.throws(() => comparison.frameCoverage(png, "silkscreen"), /Insufficient picture coverage/);
  // A few stray marks over blank paper do not make a picture.
  for (let i = 0; i < 6; i++) png.data.writeUInt32BE(i * 0x1010100 + 255, 4 * (12 * width + 12 + i * 48));
  assert.throws(() => comparison.frameCoverage(png, "silkscreen"), /Insufficient picture coverage/);
  for (let i = 0; i < 100; i++) png.data.writeUInt32BE((i % 6) * 0x1010100 + 255, 4 * ((12 + Math.floor(i / 10) * 48) * width + 12 + (i % 10) * 48));
  assert.deepEqual(comparison.frameCoverage(png, "silkscreen"), { sampledColors: 6, dominant: 0.17 });
  assert.throws(() => comparison.frameCoverage(png, "realistic"), /Insufficient picture coverage/);
});
