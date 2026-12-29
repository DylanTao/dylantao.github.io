import * as T from "/assets/js/three.module.min.js";
import { createModelLoader } from "/assets/js/home-scene/model-loader.mjs";
import { coastalDaylight } from "/assets/js/home-scene/daylight.mjs";
import { skyLighting, apparentDirection } from "/assets/js/home-scene/atmosphere.mjs";

const exposure = 1.05;
async function load() {
  const { loader, decoder } = createModelLoader();
  const { scene } = await loader.loadAsync("/assets/models/home/coast.glb");
  decoder.dispose();
  scene.updateMatrixWorld(true);
  const vertices = [],
    indices = [],
    pieces = [],
    materials = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.material.name.includes("sea glass")) return;
    const mesh = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const { position, normal, color } = mesh.attributes;
    const base = vertices.length / 9,
      albedo = o.material.color;
    materials.push(o.material.name);
    for (let i = 0; i < position.count; i++) {
      vertices.push(
        position.getX(i),
        position.getY(i),
        position.getZ(i),
        normal.getX(i),
        normal.getY(i),
        normal.getZ(i),
        albedo.r * (color?.getX(i) ?? 1),
        albedo.g * (color?.getY(i) ?? 1),
        albedo.b * (color?.getZ(i) ?? 1)
      );
    }
    for (const i of mesh.index.array) indices.push(base + i);
    pieces.push({ end: indices.length / 3, name: o.material.name });
  });
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), materials, pieces };
}
function lighting(hour, camera) {
  const sun = apparentDirection(coastalDaylight("2026-06-21", 60 * hour).direction);
  const { sunColor, irradiance, ground } = skyLighting({ sun });
  const sky = irradiance,
    bounce = ground.map((x) => x * Math.PI);
  const view = (v) => new T.Vector3(...v).transformDirection(camera.matrixWorldInverse).toArray();
  const uniform = new Float32Array([
    ...camera.matrixWorldInverse.elements,
    ...camera.projectionMatrix.elements,
    ...view(sun),
    0,
    ...sunColor,
    0,
    ...view([0, 1, 0]),
    0,
    ...sky,
    0,
    ...bounce,
    0,
    exposure,
    0,
    0,
    0,
  ]);
  return { sun, sunColor, sky, bounce, uniform };
}

function webgl({ vertices, indices, camera, w, h }) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  const gl = renderer.getContext(),
    name = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  renderer.setSize(w, h, false);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  gl.disable(gl.DITHER);
  const buf = new T.InterleavedBuffer(vertices, 9),
    geometry = new T.BufferGeometry();
  for (const [i, name] of ["position", "normal", "color"].entries()) geometry.setAttribute(name, new T.InterleavedBufferAttribute(buf, 3, i * 3));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  const scene = new T.Scene(),
    sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight();
  const coast = new T.Mesh(geometry, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }));
  coast.frustumCulled = false;
  scene.add(coast, sun, hemi);
  const pixel = new Uint8Array(4);
  return {
    name,
    depth: gl.getParameter(gl.DEPTH_BITS),
    light(l) {
      sun.position.fromArray(l.sun);
      sun.color.fromArray(l.sunColor);
      hemi.color.fromArray(l.sky);
      hemi.groundColor.fromArray(l.bounce);
    },
    async batch(n, full) {
      for (let i = 0; i < n; i++) renderer.render(scene, camera);
      const dst = full ? new Uint8Array(w * h * 4) : pixel;
      gl.readPixels(0, 0, full ? w : 1, full ? h : 1, gl.RGBA, gl.UNSIGNED_BYTE, dst);
      if (gl.getError() || gl.isContextLost()) throw Error("WebGL draw failed");
      if (full) {
        const flip = new Uint8Array(dst.length);
        for (let y = 0; y < h; y++) flip.set(dst.subarray(4 * w * y, 4 * w * (y + 1)), 4 * w * (h - y - 1));
        return flip;
      }
    },
  };
}
async function webgpu({ vertices, indices, w, h, shader }) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware WebGPU required");
  const name = adapter.info.vendor + " " + adapter.info.architecture;
  const device = await adapter.requestDevice();
  device.addEventListener("uncapturederror", (e) => {
    throw e.error;
  });
  const { queue } = device,
    B = GPUBufferUsage,
    U = GPUTextureUsage;
  function buffer(data, usage) {
    const b = device.createBuffer({ size: data.byteLength, usage: usage | B.COPY_DST });
    queue.writeBuffer(b, 0, data);
    return b;
  }
  const vb = buffer(vertices, B.VERTEX),
    ib = buffer(indices, B.INDEX),
    ub = buffer(new Float32Array(56), B.UNIFORM);
  const module = device.createShaderModule({ code: shader });
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module,
      entryPoint: "cliff",
      buffers: [{ arrayStride: 36, attributes: [0, 1, 2].map((i) => ({ format: "float32x3", shaderLocation: i, offset: 12 * i })) }],
    },
    fragment: { module, entryPoint: "sandstone", targets: [{ format: "rgba8unorm" }] },
    depthStencil: { format: "depth24plus", depthCompare: "less-equal", depthWriteEnabled: true },
  });
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
  const target = device.createTexture({ format: "rgba8unorm", size: [w, h], usage: U.RENDER_ATTACHMENT | U.COPY_SRC });
  const depth = device.createTexture({ format: "depth24plus", size: [w, h], usage: U.RENDER_ATTACHMENT });
  const pass = {
    colorAttachments: [{ view: target.createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
    depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
  };
  const read = (size) => device.createBuffer({ size, usage: B.COPY_DST | B.MAP_READ });
  const pixel = read(4);
  return {
    name,
    depth: "depth24plus",
    light(l) {
      queue.writeBuffer(ub, 0, l.uniform);
    },
    async batch(n, full) {
      const enc = device.createCommandEncoder();
      for (let i = 0; i < n; i++) {
        const p = enc.beginRenderPass(pass);
        p.setPipeline(pipeline);
        p.setBindGroup(0, bind);
        p.setVertexBuffer(0, vb);
        p.setIndexBuffer(ib, "uint32");
        p.drawIndexed(indices.length);
        p.end();
      }
      const dst = full ? read(w * h * 4) : pixel;
      enc.copyTextureToBuffer({ texture: target }, full ? { buffer: dst, bytesPerRow: w * 4 } : { buffer: dst }, full ? [w, h] : [1, 1]);
      queue.submit([enc.finish()]);
      await dst.mapAsync(GPUMapMode.READ);
      const out = full ? new Uint8Array(dst.getMappedRange().slice(0)) : null;
      dst.unmap();
      if (full) dst.destroy();
      return out;
    },
  };
}
function compare(a, b, w, changes) {
  let covered = 0,
    miss = 0,
    over = 0,
    changed = 0,
    peakAt = [0, 0],
    total = 0,
    max = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (!(a[i + 3] || b[i + 3])) continue;
    covered++;
    if (a[i + 3] !== b[i + 3]) miss++;
    let peak = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c]);
      total += d;
      peak = Math.max(peak, d);
    }
    if (peak > max) peakAt = [(i / 4) % w, Math.floor(i / (4 * w))];
    if (peak) changed++;
    if (peak > 2) {
      over++;
      changes?.add(i / 4);
    }
    max = Math.max(max, peak);
  }
  return {
    covered,
    miss,
    over,
    changed,
    peakAt,
    max,
    mae: total / (3 * covered),
    pass: covered > a.length / 40 && miss / covered < 0.0005 && over / covered < 0.001 && total / (3 * covered) < 0.1,
  };
}
async function sha256(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, "0")).join("");
}
// At discrepant pixels, inspect the original triangles at the same pixel centre.
function probeContact(changes, { vertices, indices, camera, w, h, pieces }) {
  const mesh = new T.BufferGeometry(),
    buf = new T.InterleavedBuffer(vertices, 9);
  mesh.setAttribute("position", new T.InterleavedBufferAttribute(buf, 3, 0));
  mesh.setIndex(new T.BufferAttribute(indices, 1));
  const target = new T.Mesh(mesh, new T.MeshBasicMaterial({ side: T.DoubleSide })),
    ray = new T.Raycaster();
  return [...changes].map((i) => {
    const x = i % w,
      y = Math.floor(i / w);
    ray.setFromCamera({ x: (2 * (x + 0.5)) / w - 1, y: 1 - (2 * (y + 0.5)) / h }, camera);
    const hits = ray.intersectObject(target).slice(0, 2);
    return {
      x,
      y,
      surfaces: hits.map((hit) => pieces.find((p) => p.end > hit.faceIndex).name),
      point: hits[0]?.point.toArray().map((v) => +v.toFixed(5)),
      faces: hits.map((hit) => hit.faceIndex),
      alignment: hits.length === 2 ? hits[0].face.normal.dot(hits[1].face.normal) : null,
      facing: hits.map((hit) => Math.sign(hit.face.normal.dot(ray.ray.direction))),
      gap: hits.length === 2 ? hits[1].distance - hits[0].distance : null,
    };
  });
}
export async function run({ w, shader, pilot, probe, order, eye, target }) {
  const h = (w * 9) / 16,
    camera = new T.PerspectiveCamera(37, w / h, 0.5, 200);
  camera.position.fromArray(eye);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  const loaded = await load(),
    input = { ...loaded, camera, w, h, shader };
  const frames = {},
    timings = [],
    lights = [14, 19.5].map((hour) => lighting(hour, camera));
  for (const api of order) {
    const start = performance.now(),
      r = await (api === "gl" ? webgl(input) : webgpu(input));
    r.light(lights[0]);
    await r.batch(1);
    const first = performance.now() - start;
    if (!/nvidia/i.test(r.name)) throw Error(r.name);
    const times = [];
    if (!pilot)
      for (let i = 0; i < 13; i++) {
        const t = performance.now();
        await r.batch(32);
        if (i >= 2) times.push((performance.now() - t) / 32);
      }
    timings.push({ api, device: r.name, depth: r.depth, first, times, median: times.slice().sort((a, b) => a - b)[5] });
    frames[api] = [];
    for (const l of lights) {
      r.light(l);
      const data = await r.batch(1, true);
      if ((await sha256(data)) !== (await sha256(await r.batch(1, true)))) throw Error("unstable render");
      frames[api].push(data);
    }
  }
  const changes = probe ? new Set() : null;
  const metrics = lights.map((_, i) => compare(frames.gl[i], frames.gpu[i], w, changes));
  const hits = probe && changes.size <= 200 ? probeContact(changes, input) : null;
  const change = compare(...frames.gl, w);
  const hashes = await Promise.all([...frames.gl, ...frames.gpu].map(sha256));
  const sheet = document.createElement("canvas"),
    tile = document.createElement("canvas");
  sheet.width = 1536;
  sheet.height = 864;
  tile.width = w;
  tile.height = h;
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#213745";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.imageSmoothingQuality = "high";
  const crops = document.createElement("canvas");
  crops.width = 768;
  crops.height = 512;
  const detail = crops.getContext("2d");
  detail.fillStyle = ctx.fillStyle;
  detail.fillRect(0, 0, 768, 512);
  for (const [j, api] of ["gl", "gpu"].entries())
    for (const [i, bytes] of frames[api].entries()) {
      tile.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), w, h), 0, 0);
      ctx.drawImage(tile, 768 * i, 432 * j, 768, 432);
      const [x, y] = metrics[i].peakAt;
      detail.drawImage(tile, Math.min(w - 384, Math.max(0, x - 192)), Math.min(h - 256, Math.max(0, y - 128)), 384, 256, 384 * i, 256 * j, 384, 256);
    }
  return {
    timings,
    metrics,
    change,
    hashes,
    hits,
    suns: lights.map((l) => l.sun),
    materials: loaded.materials,
    triangles: loaded.indices.length / 3,
    vertices: loaded.vertices.length / 9,
    sheet: sheet.toDataURL("image/webp", 0.95).split(",")[1],
    crops: crops.toDataURL("image/png").split(",")[1],
  };
}
