// Run with Node from the repository root. This is an offline size probe.
// The proxy strip follows the shirt. No model weights or site code changes.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const repo = (f) => import(pathToFileURL(resolve(f)).href);
const { loadNativeAvatar, THREE: T } = await repo("test/helpers/coastal-native-avatar.mjs");
const { createClothIsland, clothBuilder, SHEER_LINEN } = await repo("assets/js/home-scene/cloth-solver.mjs");
const roster = JSON.parse(readFileSync("assets/models/home/manifest.json")).avatars;
const cols = 13,
  rows = 4,
  n = cols * rows,
  hz = 24,
  ft = 1 / hz;
const records = [],
  bundles = [];
const stride = Number(process.argv[2] || 1);
assert([0, 1, 2, 4].includes(stride));
const p95 = (a) => a.sort((a, b) => a - b)[Math.floor(0.95 * a.length)];
const stats = (a) => [+p95(a).toFixed(2), +Math.max(...a).toFixed(2)];
const segments = ["walk", "typing", "drink"];
function play(gltf, shirt, id, track, side) {
  const attr = shirt.geometry.attributes.position;
  const skeleton = shirt.skeleton;
  const arm = skeleton.bones.indexOf(skeleton.getBoneByName("Arm" + side));
  const indices = [];
  const distances = [];
  const surface = [];
  for (let i = 0; i < attr.count; i++)
    if (shirt.geometry.attributes.skinIndex.getX(i) === arm) surface.push(new T.Vector3().fromBufferAttribute(attr, i));
  const source = Array.from({ length: attr.count }, (_, i) => i).filter((i) => shirt.geometry.attributes.skinIndex.getX(i) === arm);
  for (let r = 0; r < rows; r++) {
    const y = 1.179 - 0.028 * r,
      band = surface.filter((p) => Math.abs(p.y - y) < 0.008);
    const bb = new T.Box3().setFromPoints(band),
      center = bb.getCenter(new T.Vector3()),
      ext = bb.getSize(new T.Vector3()).multiplyScalar(0.5);
    for (let c = 0; c < cols; c++) {
      const theta = ((c - 6) * Math.PI) / 13;
      const desired = new T.Vector3(center.x + (side === "R" ? 1 : -1) * ext.x * Math.cos(theta), y, center.z + ext.z * Math.sin(theta));
      let best = Infinity,
        index = -1;
      for (let j = 0; j < surface.length; j++) {
        const d = surface[j].distanceToSquared(desired);
        if (d < best) {
          best = d;
          index = source[j];
        }
      }
      assert(index >= 0);
      indices.push(index);
      distances.push(Math.sqrt(best));
    }
  }
  assert(new Set(indices).size === n);
  const clip = gltf.animations.find((a) => a.name === track),
    frames = Math.round(clip.duration * hz);
  const mix = new T.AnimationMixer(gltf.scene);
  mix.clipAction(clip).play();
  const pose = (t) => {
    mix.setTime(t);
    gltf.scene.updateMatrixWorld(true);
    shirt.skeleton.update();
    return indices.map((i) => shirt.localToWorld(shirt.getVertexPosition(i, new T.Vector3())));
  };
  const start = pose(0);
  const b = clothBuilder(),
    g = b.grid({
      id: "sleeve",
      columns: cols,
      rows,
      width: 0.216,
      height: 0.081,
      place: (u, v, c, r) => start[c + r * cols].toArray(),
      fabric: SHEER_LINEN,
    });
  for (let i = 0; i < cols; i++) b.pin(i);
  const strip = createClothIsland(b.build(), { fixedStep: ft, substeps: 8, sleepDelay: 10 });
  const trace = [];
  let last = start;
  const motion = [];
  const widths = [],
    err = [];
  let atLimit = 0;
  for (let f = 0; f < frames * 2; f++) {
    const next = pose(f * ft);
    for (let i = 0; i < cols; i++) strip.setTarget(i, ...next[i].toArray());
    // A moving proxy only. Restrict the strip to 20 mm from its support.
    const project = (p, alpha) => {
      for (let i = cols; i < n; i++) {
        const center = last[i].clone().lerp(next[i], alpha);
        const gap = new T.Vector3().fromArray(p, i * 3).sub(center);
        gap.clampLength(0, 0.02);
        center.add(gap).toArray(p, i * 3);
      }
    };
    strip.step(f * ft, false, 1, project);
    if (f >= frames) {
      motion.push(next[n - 1].distanceTo(start[n - 1]) * 1000);
      const frame = [];
      for (let i = cols; i < n; i++) {
        const d = new T.Vector3()
          .fromArray(strip.positions, i * 3)
          .sub(next[i])
          .multiplyScalar(1000);
        if (d.length() > 19.99) atLimit++;
        widths.push(d.length());
        frame.push(...d.toArray());
      }
      trace.push(frame);
    }
    last = next;
  }
  assert(widths.every(Number.isFinite));
  mix.stopAllAction();
  mix.uncacheRoot(gltf.scene);
  const full = Buffer.from(new Float32Array(trace.flat()).buffer);
  // Test fixed samples at 0.25 mm and adaptive samples at 0.5 mm. Store successive differences.
  const step = stride ? 0.25 : 0.5;
  const keys = [];
  if (stride) for (let i = 0; i < trace.length; i += stride) keys.push(i);
  else {
    // Select time samples independently per panel. Leave 0.44 mm for rounding.
    function split(a, b) {
      let peak = 0.56,
        k = -1;
      for (let i = a + 1; i < b; i++) {
        const t = (i - a) / (b - a);
        for (let j = 0; j < trace[i].length; j += 3) {
          const gap = Math.hypot(...[0, 1, 2].map((o) => trace[i][j + o] - (1 - t) * trace[a][j + o] - t * trace[b][j + o]));
          if (gap > peak) {
            peak = gap;
            k = i;
          }
        }
      }
      if (k === -1) keys.push(a);
      else {
        split(a, k);
        split(k, b);
      }
    }
    split(0, trace.length - 1);
    keys.push(trace.length - 1);
  }
  const kept = keys.map((i) => trace[i]);
  const quantized = kept.map((row) => row.map((x) => Math.round(x / step) || 0));
  const bytes = Buffer.from(quantized.flatMap((row, f) => row.map((v, i) => v - (f ? quantized[f - 1][i] : 0))));
  const metadata = Buffer.from(JSON.stringify({ id, side, track, hz, stride, frames, cols, rows, indices, step, keys: stride ? undefined : keys }));
  const pack = Buffer.concat([metadata, Buffer.from("\n"), bytes]);
  const encoded = gzipSync(pack, { level: 6 });
  const result = gunzipSync(encoded).subarray(metadata.length + 1);
  const previous = Array(trace[0].length).fill(0),
    decoded = [];
  for (let f = 0, k = 0; f < kept.length; f++) {
    for (let j = 0; j < previous.length; j++) {
      previous[j] = ((previous[j] + result[k++]) << 24) >> 24;
      assert.equal(previous[j], quantized[f][j]);
    }
    decoded.push(previous.slice());
  }
  for (let f = 0; f < frames; f++) {
    const r = keys.findLastIndex((frame) => frame <= f),
      t = r === keys.length - 1 ? 0 : (f - keys[r]) / (keys[r + 1] - keys[r]);
    const next = decoded[Math.min(r + 1, decoded.length - 1)];
    for (let j = 0; j < previous.length; j += 3)
      err.push(Math.hypot(...[0, 1, 2].map((k) => trace[f][j + k] - ((1 - t) * decoded[r][j + k] + t * next[j + k]) * step)));
  }
  const entry = {
    id,
    side,
    track,
    samples: keys.length,
    boundFraction: +(atLimit / widths.length).toFixed(3),
    motion: stats(motion),
    frames,
    positions: attr.count,
    support: new Set(indices).size,
    shift: stats(widths),
    err: stats(err),
    raw: full.length,
    gzip: gzipSync(full, { level: 6 }).length,
    packed: encoded.length,
  };
  if (!stride) assert(Math.max(...err) <= 1);
  records.push(entry);
  return pack;
}
for (const { id } of roster) {
  const gltf = await loadNativeAvatar(id);
  let shirt;
  gltf.scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === "Sirui shirt") shirt = o;
  });
  assert(shirt);
  const packs = ["R", "L"].flatMap((side) => segments.map((name) => play(gltf, shirt, id, name, side)));
  const size = (chunks) => gzipSync(Buffer.concat(chunks), { level: 6 }).length;
  const entry = {
    id,
    one: size([packs[2]]),
    right: size(packs.slice(0, 3)),
    both: size(packs),
    twowalk: size([packs[0], packs[3]]),
    pair: size([packs[2], packs[5]]),
  };
  const e = records.filter((row) => row.id === id);
  entry.p95 = Math.max(...e.map((row) => row.err[0]));
  entry.max = Math.max(...e.map((row) => row.err[1]));
  console.log(JSON.stringify(entry));
  bundles.push(entry);
}
writeFileSync(resolve(process.env.OUT, "pair" + stride + ".json"), JSON.stringify({ records, bundles }, null, 2));
