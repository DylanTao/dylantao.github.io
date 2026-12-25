// Run from the repository root after prepare.cjs and lighting.py.
const { chromium } = require("playwright");
const { readFileSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { gzipSync } = require("node:zlib");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const out = resolve(__dirname, "../../../../.jekyll-cache/visual-qa/lantern-roundtrip");
const read = (name) => readFileSync(join(out, name));
const fixtures = ["lantern", "orb", "lantern-and-orb"];

async function study({ raw, stillsOnly }) {
  const files = Object.fromEntries(Object.entries(raw).map(([k, b]) => [k, Uint8Array.fromBase64(b)]));
  const viewer = createViewer();
  const { draw, upload, pixels, readTimers, canvas, meta } = viewer;
  const stats = (values) => {
    if (!values.length) return null;
    const v = values.slice().sort((a, b) => a - b);
    const percentile = (p) => v[Math.ceil(v.length * p) - 1];
    return { n: v.length, median: percentile(0.5), p95: percentile(0.95), max: v.at(-1) };
  };
  function diff(a, b) {
    let sum = 0,
      changed = 0,
      peak = 0;
    for (let i = 0; i < a.length; i += 4) {
      let high = 0;
      for (let c = i; c < i + 3; c++) {
        const d = Math.abs(a[c] - b[c]);
        sum += d;
        high = Math.max(high, d);
      }
      peak = Math.max(peak, high);
      if (high > 8) changed++;
    }
    return { mean: sum / (a.length * 0.75), changed, peak };
  }
  function compare(data, decoded, reference) {
    const displacement = [],
      angle = [],
      colour = [],
      scale = [],
      opacity = [];
    if (data.length !== decoded.length || reference.length !== data.length) throw Error("Wrong number of attributes");
    let err = 0;
    for (let i = 0; i < data.length; i += 16) {
      for (let k = i; k < i + 16; k++) err = Math.max(err, Math.abs(decoded[k] - reference[k]));
      const delta = (j) => decoded[i + j] - data[i + j];
      displacement.push(1000 * Math.hypot(delta(0), delta(1), delta(2)));
      colour.push(255 * Math.max(...[12, 13, 14].map((j) => Math.abs(delta(j)))));
      opacity.push(Math.abs(delta(3)));
      scale.push(100 * Math.max(...[4, 5, 6].map((j) => Math.abs(delta(j) / data[i + j]))));
      const q = data.subarray(i + 8, i + 12),
        r = decoded.subarray(i + 8, i + 12);
      const dot = q.reduce((sum, x, j) => sum + x * r[j], 0) / (Math.hypot(...q) * Math.hypot(...r));
      angle.push((2 * Math.acos(Math.min(1, Math.abs(dot))) * 180) / Math.PI);
    }
    if (!(err < 1e-6)) throw Error("SPZ disagrees with reference decoder " + err);
    return {
      count: data.length / 16,
      referenceMaxAbs: err,
      positionMM: stats(displacement),
      angleDegrees: stats(angle),
      scalePercent: stats(scale),
      colour255: stats(colour),
      opacity: stats(opacity),
    };
  }
  const report = { meta, decoded: {}, preparation: {}, poses: [], timing: {} };
  const objects = {};
  const images = {};
  const pose = [0, 0, 0.56];
  const armNames = ["mesh", "ply", "spz"];
  // Boot clocks start at bytes already in memory and end at synchronous framebuffer readback.
  for (const arm of armNames) {
    const times = [];
    const key = { mesh: "mesh.gz", ply: "lantern-and-orb.ply.gz", spz: "lantern-and-orb.spz" }[arm];
    async function decode() {
      if (arm === "spz") return spz(files[key]);
      const bytes = await inflate(files[key]);
      return arm === "mesh" ? new Float32Array(bytes.buffer) : ply(bytes);
    }
    const begin = performance.now();
    const data = await decode();
    const decodedAt = performance.now();
    objects[arm] = upload(data, arm !== "mesh");
    draw(objects[arm], pose);
    pixels();
    const first = performance.now() - begin;
    for (let i = 0; i < 21; i++) {
      const t = performance.now();
      await decode();
      times.push(performance.now() - t);
    }
    report.preparation[arm] = {
      wire: files[key].byteLength,
      decoded: data.byteLength,
      gpuInput: objects[arm].bytes,
      firstDecodeMs: decodedAt - begin,
      firstWithReadMs: first,
      warmDecodeMs: stats(times),
    };
  }
  for (const k of ["lantern", "orb", "lantern-and-orb"]) {
    const data = ply(files[k + ".ply"]),
      decoded = await spz(files[k + ".spz"]);
    report.decoded[k] = compare(data, decoded, ply(files[k + "-decoded.ply"]));
    if (k === "lantern") {
      objects.plyOnly = upload(data, true);
      objects.spzOnly = upload(decoded, true);
    }
    if (k === "orb") {
      objects.plyOrb = upload(data, true);
      objects.spzOrb = upload(decoded, true);
    }
  }
  objects.meshOnly = upload(new Float32Array(files["matched.bin"].buffer), false);
  objects.capped = upload(new Float32Array(files["delivered.bin"].buffer), false);
  for (const [name, yaw, tilt, width] of [
    ["rim", 0, -87, 0.42],
    ["cord", 29, 1, 0.68],
    ["behind", -34, 15, 0.51],
    ["edge", -9, 8, 0.55],
    ["beside", 30, -10, 0.84],
    ["front", 146, -15, 0.55],
    ["back", 123, -31, 0.64],
    ["high", 41, 29, 0.64],
  ]) {
    const params = [yaw, tilt, width];
    const snap = (which) => {
      draw(objects[which], params);
      const a = pixels();
      images[name + "-" + which] = canvas.toDataURL();
      return a;
    };
    if (name === "rim") snap("capped");
    const single = Object.fromEntries(armNames.map((k) => [k, snap(k + "Only")]));
    const pair = Object.fromEntries(armNames.map((k) => [k, snap(k)]));
    const changedByOrb = Object.fromEntries(armNames.map((k) => [k, diff(single[k], pair[k]).changed]));
    report.poses.push({ name, yaw, tilt, width, single: diff(single.ply, single.spz), pair: diff(pair.ply, pair.spz), changedByOrb });
    if (name === "beside") report.orb = diff(snap("plyOrb"), snap("spzOrb"));
  }
  // Clearance proxy. Remove the upper shade so the light backdrop is visible
  // through the collar. Sample the central row at an axial camera.
  report.clearance = {};
  for (const arm of armNames) {
    const geometry = arm === "mesh";
    const source = geometry ? new Float32Array(files["matched.bin"].buffer) : objects[arm + "Only"].data;
    const rows = [];
    for (let i = 0; i < source.length; i += geometry ? 12 : 16) {
      const highest = geometry ? Math.max(source[i + 1], source[i + 5], source[i + 9]) : source[i + 1];
      if (highest < -0.109) rows.push(...source.subarray(i, i + (geometry ? 12 : 16)));
    }
    const section = upload(Float32Array.from(rows), !geometry);
    draw(section, [0, -90, 0.42]);
    const cut = pixels();
    function onSky(img, x, y) {
      const i = (512 * y + x) * 4;
      return [0, 1, 2].every((c) => Math.abs(img[i + c] - img[c]) <= 8);
    }
    let left = 256,
      right = 256;
    while (left >= 0 && onSky(cut, left, 256)) left--;
    while (right < 512 && onSky(cut, right, 256)) right++;
    if (left < 0 || right > 511 || right - left < 2) throw Error("Missing or occluded ring");
    images["cut-" + arm] = canvas.toDataURL();
    draw(objects[arm + "Only"], [29, 1, 0.68]);
    const cord = pixels();
    let clear = 0;
    for (let y = 420; y < 500; y++) if ([252, 253, 254, 255, 256, 257, 258, 259].every((x) => onSky(cord, x, y))) clear++;
    report.clearance[arm] = { skyPixels: right - left - 1, cordGapsIn80Rows: clear };
  }
  report.motion = [];
  for (let i = 0; i <= 48; i++) {
    const yaw = -55 + 5 * i;
    draw(objects.ply, [yaw, 15 - (30 * i) / 48, 0.84]);
    const a = pixels();
    draw(objects.spz, [yaw, 15 - (30 * i) / 48, 0.84]);
    const b = pixels();
    report.motion.push({ yaw, ...diff(a, b) });
  }
  const frames = 90;
  const tick = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const pan = (i) => [-52 + (204 * i) / (frames - 1), 15 - (30 * i) / (frames - 1), 0.84];
  for (const arm of armNames) report.timing[arm] = [];
  const rawTimes = {};
  if (!stillsOnly)
    for (let cycle = 0; cycle < 3; cycle++)
      for (let j = 0; j < 3; j++) {
        const arm = armNames[(j + cycle) % 3];
        const target = objects[arm];
        const intervals = [],
          cpu = [],
          sort = [];
        for (let i = 0; i < 12; i++) {
          await tick();
          draw(target, pan(0));
        }
        let last = await tick();
        for (let i = 0; i < frames; i++) {
          const begin = performance.now();
          sort.push(draw(target, pan(i), i % 6 === 0));
          cpu.push(performance.now() - begin);
          const next = await tick();
          intervals.push(next - last);
          last = next;
        }
        await tick();
        await tick();
        const gpu = readTimers();
        pixels();
        report.timing[arm].push({
          intervalMs: stats(intervals),
          cpuWithSortMs: stats(cpu),
          sortMs: stats(sort),
          gpuMs: stats(gpu),
          over25ms: intervals.filter((t) => t > 25).length,
        });
        rawTimes[arm + cycle] = { intervals, cpu, sort, gpu };
      }
  return { report, images, rawTimes };
}

async function main() {
  const raw = {},
    sizes = {};
  const write = (name, bytes) => writeFileSync(join(out, name), bytes);
  for (const name of fixtures) {
    for (const ext of [".ply", "-decoded.ply", ".spz"]) raw[name + ext] = read(name + ext);
    raw[name + ".ply.gz"] = gzipSync(raw[name + ".ply"]);
    sizes[name] = [raw[name + ".ply"].length, raw[name + ".ply.gz"].length, raw[name + ".spz"].length];
  }
  for (const k of ["matched", "orb", "delivered"]) raw[k + ".bin"] = read(k + ".bin");
  raw["mesh.gz"] = gzipSync(Buffer.concat([raw["matched.bin"], raw["orb.bin"]]));
  const rawStrings = Object.fromEntries(Object.entries(raw).map(([k, b]) => [k, b.toString("base64")]));
  const browser = await chromium.launch({ channel: "chromium" });
  const errors = [];
  function load() {
    try {
      return execFileSync("nvidia-smi", ["--query-gpu=name,driver_version,utilization.gpu,memory.used", "--format=csv,noheader"], {
        encoding: "utf8",
      }).trim();
    } catch {
      return null;
    }
  }
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const file of ["decode.js", "viewer.js"]) await page.addScriptTag({ path: join(__dirname, file) });
    const before = load();
    const { report, images, rawTimes } = await page.evaluate(study, { raw: rawStrings, stillsOnly: process.argv.includes("--stills") });
    const after = load();
    assert.deepEqual(errors, []);
    report.meta = { ...report.meta, chromium: browser.version(), before, after };
    report.bytes = sizes;
    for (const [name, url] of Object.entries(images)) write(name + ".png", Buffer.from(url.split(",")[1], "base64"));
    write(process.argv.includes("--stills") ? "stills.json" : "results.json", JSON.stringify(report, null, 2) + "\n");
    if (!process.argv.includes("--stills")) write("times.json", JSON.stringify(rawTimes, null, 2) + "\n");
    console.log(JSON.stringify(report));
    assert.deepEqual(
      Object.values(report.decoded).map((k) => k.count),
      [8266, 1470, 9736]
    );
    assert(report.poses.every((row) => row.single.changed < 512 * 512 * 0.15 && row.single.peak > 0));
    const front = report.poses.find((row) => row.name === "front"),
      behind = report.poses.find((row) => row.name === "behind");
    for (const key of ["mesh", "ply", "spz"]) assert(front.changedByOrb[key] > behind.changedByOrb[key] + 10000);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
