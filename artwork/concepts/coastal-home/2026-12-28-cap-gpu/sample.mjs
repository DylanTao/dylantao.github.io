import { T, load, lighting, webgl, webgpu, compare, sha256 } from "/cliff.mjs";

function probe(pixels, gl, gpu) {
  let glCovered = 0,
    gpuCovered = 0,
    over = 0;
  for (const i of pixels) {
    const j = 4 * i;
    if (gl[j + 3]) glCovered++;
    if (gpu[j + 3]) gpuCovered++;
    if ([0, 1, 2].some((c) => Math.abs(gl[j + c] - gpu[j + c]) > 2)) over++;
  }
  return { count: pixels.size, glCovered, gpuCovered, over };
}

export async function sample({ w, shader, fixed, isolated, points, order }) {
  const h = (w * 9) / 16;
  const camera = new T.PerspectiveCamera(37, w / h, 0.5, 200);
  const loaded = await load(fixed);
  if (loaded.vertices.length !== 70481 * 9 || loaded.indices.length !== 128518 * 3) throw Error("Changed coast export");
  const positions = await sha256(loaded.vertices);
  const indices = await sha256(loaded.indices);
  if (isolated) {
    // These are exactly the two ranges in north-cap.mjs. Keep the same vertex data.
    const ids = loaded.indices;
    loaded.indices = new Uint32Array([...ids.subarray(1039 * 3, 1118 * 3), ...ids.subarray(1198 * 3, 1200 * 3)]);
    if (loaded.indices.length !== 81 * 3 || loaded.indices.some((i) => loaded.vertices[i * 9] !== 76)) throw Error("Changed cap");
  }
  const renderers = {};
  for (const api of order) {
    const renderer = await (api === "gl" ? webgl : webgpu)({ ...loaded, camera, w, h, shader });
    if (!/nvidia/i.test(renderer.name)) throw Error(renderer.name);
    renderers[api] = renderer;
  }

  // Reproject each of the 63 world-space contacts. Use the archived integer
  // pixel on the original camera to avoid dependence on CSV rounding.
  function projected(inland) {
    const set = new Set();
    for (const { x, y, z } of points) {
      const p = new T.Vector3(x, y, z + inland).project(camera);
      if (Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1 || Math.abs(p.z) >= 1) throw Error("Probe missed view");
      set.add(Math.floor((w * (1 + p.x)) / 2) + w * Math.floor((h * (1 - p.y)) / 2));
    }
    return set;
  }
  const views = isolated ? [[19.5, 0]] : [[14, 0], ...(w === 2560 ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [0]).map((i) => [19.5, i])];
  const samples = [];
  let noon, dayChange;
  for (const [hour, i] of views) {
    const dz = i * 0.03;
    const eye = isolated ? [80, -2.8, -6.15] : [10, -2.6, -29 + dz];
    const target = isolated ? [76, -2.8, -6.15] : [26, -3.1, -17 + dz];
    camera.position.fromArray(eye);
    camera.lookAt(...target);
    camera.updateMatrixWorld(true);
    const light = lighting(hour, camera);
    const frame = {};
    const hash = {};
    for (const api of order) {
      // One submit per pose so the uniform buffer cannot contain a later camera.
      const r = renderers[api];
      r.light(light);
      const bytes = await r.batch(1, true);
      hash[api] = await sha256(bytes);
      frame[api] = bytes;
      if (i === 0) {
        if (hash[api] !== (await sha256(await r.batch(1, true)))) throw Error("Unstable frame");
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), w, h), 0, 0);
        await window.saveFrame(api, hour, canvas.toDataURL().split(",")[1]);
      }
    }
    const { gl, gpu } = frame;
    const probes = isolated || i !== 0 ? projected(0) : new Set(points.map((p) => p.u + p.v * w));
    const old = probe(probes, gl, gpu);
    const inland = probe(projected(0.65), gl, gpu);
    const changes = new Set();
    const metrics = compare(gl, gpu, w, changes);
    samples.push({
      hour,
      dz,
      eye,
      target,
      hash,
      metrics,
      old,
      inland,
      outliers: changes.size <= 200 ? [...changes].map((idx) => [idx % w, Math.floor(idx / w)]) : null,
    });
    if (hour === 14) noon = gl;
    if (!isolated && hour === 19.5 && !i) dayChange = compare(noon, gl, w).mae;
  }
  const devices = order.map((api) => ({ api, name: renderers[api].name, depth: renderers[api].depth }));
  return { w, h, fixed, isolated, devices, positions, indices, dayChange, samples };
}
