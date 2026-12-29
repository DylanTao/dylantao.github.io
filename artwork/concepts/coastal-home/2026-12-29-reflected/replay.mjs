export async function run({ shader, first, pilot }) {
  const w = 1280,
    h = 720;
  const { data } = await (await fetch("frames.json")).json();
  const inputs = await Promise.all(
    data.map(async (item, i) => ({
      ...item,
      hdr: new Uint16Array(await (await fetch(i + ".hdr")).arrayBuffer()),
      depth: new Float32Array(await (await fetch(i + ".depth")).arrayBuffer()),
    }))
  );
  if (![8, 17].includes(data.length)) throw Error("Incomplete camera path");
  const states = inputs.map((m, i) => {
    const a = new Float32Array(252);
    a.set(state(m.phase, m.seconds, 975));
    a.set(m.clip);
    a.set(m.eye, 16);
    a.set(m.proj, 216);
    a.set(m.back, 232);
    a.set([1 / m.w, 1 / m.h, m.mix, i], 248);
    if (m.hdr.length !== m.w * m.h * 4 || m.depth.length !== m.w * m.h || !m.nearest || m.mix !== 1 || !a.every(Number.isFinite))
      throw Error("Bad input");
    return a;
  });
  const { vertices, indices } = await geometry();
  const opts = { w, h, inputs, vertices, indices, shader: constants() + shader };
  const results = {};
  const timings = [];
  for (const api of [first, first === "gl" ? "gpu" : "gl"]) {
    const { renderer, timing } = await measure(api, opts, states, pilot);
    results[api] = renderer;
    timings.push(timing);
  }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  async function png(name, bytes) {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), w, h), 0, 0);
    await window.save(name + ".png", c.toDataURL().split(",")[1]);
  }
  const checks = [];
  let prev, control;
  for (let i = 0; i < states.length; i++) {
    const gl = await results.gl.batch([states[i]], true);
    const gpu = await results.gpu.batch([states[i]], true);
    const err = new Uint8ClampedArray(gl.length);
    const result = compare(gl, gpu, prev, err, w);
    if (result.miss) {
      result.diff = [];
      for (let pixel = 3; pixel < gl.length; pixel += 4)
        if (gl[pixel] !== gpu[pixel]) {
          const x = (pixel >> 2) % w,
            y = Math.floor((pixel >> 2) / w);
          result.diff.push({ x, y, gl: gl[pixel], gpu: gpu[pixel], above: gl[pixel - 4 * w], below: gl[pixel + 4 * w] });
        }
      await png("error" + i, err);
      await png("gl" + i, gl);
      await png("gpu" + i, gpu);
    }
    result.waterMae = round((result.mae * w * h) / result.covered);
    checks.push(result);
    prev = { gl, gpu };
    if (i === 0) {
      const sky = states[0].slice();
      sky[250] = 0;
      const plain = await results.gl.batch([sky], true);
      control = compare(gl, plain, null, null, w);
      await png("off", plain);
    }
    if ([0, Math.floor(states.length / 2), states.length - 1].includes(i)) {
      await png("gl" + i, gl);
      await png("gpu" + i, gpu);
      await png("diff" + i, err);
    }
  }
  return {
    w,
    h,
    first,
    triangles: indices.length / 3,
    timings,
    checks,
    control,
    bytes: {
      reflections: inputs.reduce((s, t) => s + t.hdr.byteLength + t.depth.byteLength, 0),
      geometry: vertices.byteLength + indices.byteLength,
      uniform: states[0].byteLength,
    },
  };
}
