// Compose the captured frames, without running the WebGL or Cycles tests again.
const { chromium } = require("playwright");
const { gzipSync } = require("node:zlib");
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const assert = require("node:assert/strict");
const out = resolve(__dirname, "../../../../.jekyll-cache/visual-qa/lantern-roundtrip");
const read = (name) => readFileSync(join(out, name));
const write = (name, data) => writeFileSync(join(out, name), data);
const report = JSON.parse(read("results.json"));
const light = JSON.parse(read("lighting.json"));
const still = JSON.parse(read("stills.json"));
const secondLight = JSON.parse(read("repeat/lighting.json"));
const names = ["mesh", "ply", "spz"];
assert.deepEqual(report.clearance, still.clearance);
assert.deepEqual(report.decoded, still.decoded);
assert.equal(report.motion.length, 49);
assert.equal(still.motion.length, 49);
assert.equal(report.poses.length, 8);
const peak = (values) => Math.max(...values);
const repeat = {
  sweepMaxPixelCountChange: peak(report.motion.map((p, i) => Math.abs(p.changed - still.motion[i].changed))),
  sweepMaxMeanChange: peak(report.motion.map((p, i) => Math.abs(p.mean - still.motion[i].mean))),
  orbMaxPixelCountChange: peak(report.poses.flatMap((p, i) => names.map((n) => Math.abs(p.changedByOrb[n] - still.poses[i].changedByOrb[n])))),
};
const receipt = {};
for (const name of [
  "lantern.ply",
  "lantern.spz",
  "orb.ply",
  "orb.spz",
  "lantern-and-orb.ply",
  "lantern-and-orb.spz",
  "matched.bin",
  "orb.bin",
  "delivered.bin",
  "decode.js",
  "viewer.js",
  "room-library-upper.glb",
]) {
  const bytes = name.endsWith(".js")
    ? readFileSync(join(__dirname, name))
    : name.endsWith(".glb")
      ? readFileSync(resolve(__dirname, "../../../../assets/models/home", name))
      : read(name);
  receipt[name] = {
    bytes: bytes.length,
    gzip: name.endsWith(".spz") ? undefined : gzipSync(bytes).length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
for (const k of names) {
  assert.equal(report.timing[k].length, 3);
  for (const run of report.timing[k]) assert.equal(run.intervalMs.n, 90);
  assert.equal(report.clearance[k].cordGapsIn80Rows, 0);
}
assert.equal(light.triangles.delivered, 572);
assert.deepEqual([light.seed, secondLight.seed], [13, 37]);
for (const trial of [light, secondLight]) {
  assert.deepEqual(trial.results.matched.card0, [0, 0]);
  assert(trial.results.matched.card3[0] > trial.results.delivered.card3[0]);
}

const json = JSON.stringify({ report, light, secondLight, repeat, receipt }, (k, v) => (typeof v === "number" ? Number(v.toPrecision(8)) : v), 2);
write("record.json", json + "\n");
async function plates(images) {
  const source = {};
  for (const [name, b64] of Object.entries(images)) {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    source[name] = img;
  }
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  const paper = "#f5f1df",
    ink = "#152828",
    accent = "#ffc98b",
    muted = "#b6d0cd";
  function text(value, x, y, size = 22, col = paper, heavy = false) {
    c.font = (heavy ? "bold " : "") + size + "px Arial";
    c.fillStyle = col;
    c.fillText(value, x, y);
  }
  function start(w, h, n, header, subtitle) {
    canvas.width = w;
    canvas.height = h;
    c.fillStyle = ink;
    c.fillRect(0, 0, w, h);
    text(n, 36, 50, 18, accent, true);
    text(header, 36, 101, 39, paper, true);
    text(subtitle, 36, 139, 21, muted);
    c.fillStyle = "#456461";
    c.fillRect(36, 164, w - 72, 1);
  }
  const webp = () => canvas.toDataURL("image/webp", 0.96);
  start(
    1216,
    1188,
    "01     /     WEBGL 2     ·     512 × 512",
    "What is left of the opening?",
    "Turn the camera past the orb. Both splat files keep the same soft edge."
  );
  for (const [j, name] of ["mesh", "ply", "spz"].entries()) {
    const x = 242 + 316 * j;
    text(["Open mesh", "Source PLY", "Decoded SPZ"][j], x, 209, 24, paper, true);
    c.drawImage(source["edge-" + name], x, 231, 304, 304);
    c.drawImage(source["front-" + name], x, 547, 304, 304);
    c.drawImage(source["cut-" + name], 154, 154, 204, 204, x, 863, 304, 304);
  }
  text("Passing", 36, 369, 25, paper, true);
  text("−9°   /   +8°", 36, 403, 20, muted);
  text("In front", 36, 686, 25, paper, true);
  text("146°   /   −15°", 36, 720, 20, muted);
  text("Below", 36, 974, 25, paper, true);
  text("Axial section", 36, 1010, 20, muted);
  text("204 px crop", 36, 1041, 20, muted);
  const orbit = webp();
  start(
    1288,
    987,
    "02     /     CYCLES     ·     48 SAMPLES",
    "Where does the glow go?",
    "The shade faces a second light. On the right, the card sits 340 mm below the shade."
  );
  const labels = ["Line only", "Line + side", "Card, line off", "Card, line on"];
  const details = ["3 W", "3 W + 5 W", "0 W", "3 W"];
  for (const [i, label] of labels.entries()) {
    text(label, 222 + i * 260, 205, 22, paper, true);
    text(details[i], 222 + i * 260, 236, 18, muted);
  }
  for (const [j, name] of ["matched", "ply", "spz"].entries()) {
    const y = 256 + j * 234;
    text(["Open mesh", "Source PLY", "Decoded SPZ"][j], 36, y + 106, 23, paper, true);
    text(["Diffuse paper", "SH degree 0", "SH degree 0"][j], 36, y + 139, 18, muted);
    for (const [i, k] of ["side-0", "side-5", "card-0", "card-3"].entries()) {
      const img = source[name + "-" + k],
        x = 222 + i * 260;
      c.drawImage(img, x, y, 222, 222);
    }
  }
  return { orbit, lighting: webp() };
}
async function main() {
  const frames = {};
  for (const k of names) for (const label of ["edge", "front", "cut"]) frames[label + "-" + k] = read(label + "-" + k + ".png").toString("base64");
  for (const k of ["matched", "ply", "spz"])
    for (const label of ["side-0", "side-5", "card-0", "card-3"]) frames[k + "-" + label] = read(k + "-" + label + ".png").toString("base64");
  const browser = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage();
    const sheets = await page.evaluate(plates, frames);
    for (const [k, img] of Object.entries(sheets)) write(k + ".webp", Buffer.from(img.split(",")[1], "base64"));
    console.log(JSON.stringify({ repeat, receipt }, null, 2));
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
