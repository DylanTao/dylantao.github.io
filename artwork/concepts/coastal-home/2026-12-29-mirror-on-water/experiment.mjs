// Each camera holds still. The water advances by 1/30 of a second each frame.
export async function experiment({ api, i, wind, meta, shader, w, h, pilot, isolate }) {
  const get = async (file) => (await fetch("/" + file)).arrayBuffer();
  const frame = await (await fetch("/frame.json")).json();
  const mirror = prepareMirror(frame, wind, i);
  const { vertices, indices } = await geometry();
  const hdr = new Uint16Array(await get("original.hdr")),
    depth = new Float32Array(await get("original.depth")),
    restored = new Float32Array(await get("restored.depth"));
  if (
    meta.w * meta.h !== 384 * 384 ||
    !meta.nearest ||
    meta.mix !== 1 ||
    depth.length !== 384 * 384 ||
    restored.length !== depth.length ||
    hdr.length !== depth.length * 4
  )
    throw Error("inputs");
  let largest = 0;
  for (let k = 1; k < depth.length; k++) if (Math.abs(depth[k] - restored[k]) > Math.abs(depth[largest] - restored[largest])) largest = k;
  const control = isolate ? restored.slice() : new Float32Array(depth.length).fill(1);
  if (isolate) control[largest] = depth[largest];
  const inputs = [depth, restored, control].map((d) => ({
    w: meta.w,
    h: meta.h,
    hdr,
    depth: d,
  }));
  function pose(j, mode) {
    const a = new Float32Array(252);
    a.set(state(meta.phase, meta.seconds + j / 30, 975));
    a.set(meta.clip);
    a.set(meta.eye, 16);
    a.set(meta.proj, 216);
    a.set(meta.back, 232);
    a.set([1 / meta.w, 1 / meta.h, meta.mix, mode], 248);
    if (!a.every(Number.isFinite)) throw Error("nonfinite");
    return a;
  }
  const waves = Array.from({ length: 16 }, (_, j) => pose(j, 3));
  const at = performance.now();
  const renderer = await (api === "gl" ? webgl : webgpu)({
    mirror,
    w,
    h,
    inputs,
    vertices,
    indices,
    shader: constants() + shader,
  });
  await renderer.batch([waves[0]]);
  const first = performance.now() - at;
  const series = [];
  for (let j = 0; j < 4; j++) series.push(waves.slice(j * 4, j * 4 + 4));
  for (const s of series) await renderer.batch(s);
  const times = [];
  for (let j = 0; j < (pilot ? 4 : 20); j++) {
    const start = performance.now();
    await renderer.batch(series[j % 4]);
    times.push((performance.now() - start) / 4);
  }
  const samples = [];
  let previous;
  const delta = (a, b) => {
    const q = compare(a, b, null, null, w);
    let touched = 0;
    for (let p = 0; p < a.length; p += 4) if (a[p] !== b[p] || a[p + 1] !== b[p + 1] || a[p + 2] !== b[p + 2] || a[p + 3] !== b[p + 3]) touched++;
    return { touched, ...q };
  };
  for (const j of [0, 5, 10, 15]) {
    const mode = async (m) => renderer.batch([pose(j, m)], true);
    const a = await mode(0),
      b = await mode(1),
      flat = await mode(2),
      c = await mode(3);
    const off = pose(j, 0);
    off[250] = 0;
    const plain = await renderer.batch([off], true);
    samples.push({
      j,
      liveVsSaved: delta(a, b),
      liveVsDirect: delta(a, c),
      savedVsDirect: delta(b, c),
      [isolate ? "oneRestored" : "noDepth"]: delta(a, flat),
      noMirror: delta(a, plain),
      motion: previous && delta(a, previous).touched,
      hash: await sha256(c),
      original: await sha256(a),
    });
    previous = a;
    if (j === 0) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(c.buffer), w, h), 0, 0);
      await window.save(canvas.toDataURL().split(",")[1]);
    }
  }
  return {
    api,
    i,
    w,
    h,
    largest: [largest % meta.w, Math.floor(largest / meta.w), depth[largest], restored[largest]],
    name: renderer.name,
    mirrorBytes: mirror.geometryBytes,
    waveBytes: vertices.byteLength + indices.byteLength,
    draws: mirror.draws,
    plants: mirror.plants,
    triangles: mirror.submitted,
    waves: indices.length / 3,
    first,
    warm: stats(times),
    samples,
  };
}
