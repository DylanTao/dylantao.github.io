// Run from the site root. The only reads of reference data occur in compare() or --check.
import { buildProbeTextures } from "./probe-textures.mjs";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const [mode, ...args] = process.argv.slice(2);
const { textures, lighting } = await buildProbeTextures();
const material = Object.fromEntries(
  Object.entries(textures).map(([name, { w, h, format, hash, bytes }]) => [name, { w, h, format, hash, bytes: bytes.length }])
);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const read = (file) => JSON.parse(fs.readFileSync(file));
function error(a, b) {
  assert.equal(a.length, b.length);
  let changedWords = 0,
    peak = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a.readUInt32LE(i) !== b.readUInt32LE(i)) changedWords++;
    peak = Math.max(peak, Math.abs(a.readFloatLE(i) - b.readFloatLE(i)));
  }
  assert.ok(Number.isFinite(peak));
  return { changedWords, peak };
}
function compare(dir) {
  const frames = [];
  for (let index = 0; index < 4; index++) {
    const { w, h, maps, eye } = read(path.join(dir, index + "-camera.json"));
    const scores = {};
    for (const [name, { bytes, ...descriptor }] of Object.entries(textures)) {
      const { file, ...expected } = maps[name];
      assert.match(file, /^map-[0-9]+$/);
      const raw = fs.readFileSync(path.join(dir, index + "-" + file + ".bin"));
      const hash = sha(raw);
      assert.equal(hash, expected.hash, "raw capture and camera manifest disagree");
      const { changedWords, peak } = error(bytes, raw);
      assert.deepEqual(descriptor, expected, name + " changed words " + changedWords + " peak " + peak);
      assert.ok(bytes.equals(raw), name + " does not match");
      scores[name] = { hash, changedWords, peak };
    }
    frames.push({ index, w, h, eye, scores });
  }
  return frames;
}
if (mode === "--write" && args.length === 1) {
  // Works even if no capture folders exist on disk.
  fs.mkdirSync(args[0], { recursive: true });
  for (const [name, { bytes }] of Object.entries(textures)) fs.writeFileSync(path.join(args[0], name + ".bin"), bytes);
  console.log(JSON.stringify(material, null, 2));
} else if (mode === "--measure" || mode === "--check") {
  const control = await buildProbeTextures(process.cwd(), { applyLounge: false });
  const noLounge = error(control.textures.slfCoefficients.bytes, textures.slfCoefficients.bytes);
  assert.ok(noLounge.changedWords > 0, "negative control did not change the field");
  let records;
  if (mode === "--measure") {
    assert.ok(args.length >= 2, "--measure scores.json small [large]");
    records = { lighting, material, noLounge, sequences: args.slice(1).map(compare) };
  } else {
    assert.equal(args.length, 1, "--check scores.json");
    records = read(args[0]);
    assert.deepEqual(records.material, material);
    assert.deepEqual(records.noLounge, noLounge);
    assert.deepEqual(records.lighting, lighting);
  }
  assert.ok(records.sequences.length);
  for (const sequence of records.sequences) {
    assert.equal(sequence.length, 4);
    assert.equal(new Set(sequence.map((frame) => JSON.stringify(frame.eye))).size, 3);
    assert.deepEqual(sequence[2].eye, sequence[3].eye);
    sequence.forEach(({ index, scores }, i) => {
      assert.equal(index, i);
      for (const name of Object.keys(material)) assert.deepEqual(scores[name], { hash: material[name].hash, changedWords: 0, peak: 0 });
    });
  }
  if (mode === "--measure") fs.writeFileSync(args[0], JSON.stringify(records, null, 2) + "\n");
  const frames = records.sequences.flat().length;
  const bytesPerFrame = Object.values(material).reduce((total, m) => total + m.bytes, 0);
  console.log({ frames, textures: 3 * frames, comparedBytes: frames * bytesPerFrame, changedWords: 0, peak: 0, noLounge });
} else throw Error("Expected --write dir | --measure scores.json small [large] | --check scores.json");
