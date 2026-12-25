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

test("an additional look is named separately and paired views require actual matching photos", () => {
  const viewIds = ["coast-noon", "section-dusk", "lounge-night"];
  const frame = {
    canvasAtStart: [2560, 1440],
    canvas: [2560, 1440],
    intervalSamples: 8,
    intervalMs: { median: 25, p95: 39 },
    drawsPerFrame: 180,
  };
  const side = (name, looks) => ({
    url: "http://" + name,
    renderer: "Native ANGLE",
    chromium: "1",
    ready: { clickToReadyMs: 3200 },
    firstScene: { gzip6Bytes: 64000 },
    views: { "coast-noon": frame, "lounge-night": frame },
    looks,
    pngs: looks.flatMap((look) => viewIds.map((view) => ({ view, look, fov: 40, minute: 720, projection: "perspective", camera: [1, 2, 3] }))),
  });
  const main = side("main", ["realistic"]);
  const candidate = side("candidate", ["realistic", "paint"]);
  assert.deepEqual(comparison.summarize(main, candidate).looks, { paired: ["realistic"], mainOnly: [], candidateOnly: ["paint"] });
  candidate.pngs[0].theme = "evening";
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/);
  delete candidate.pngs[0].theme;
  candidate.pngs[0].camera = [10, 2, 3];
  assert.throws(() => comparison.summarize(main, candidate), /Camera mismatch for coast-noon/);
  candidate.pngs.shift();
  assert.throws(() => comparison.summarize(main, candidate), /Missing realistic \/ coast-noon frame/);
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
