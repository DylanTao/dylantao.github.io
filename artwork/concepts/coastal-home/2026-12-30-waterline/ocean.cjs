// Visibility only. No reflected colour, GL depth, or displaced GL positions enter this pass.
const fs = require("node:fs");
const path = require("node:path");
function makeOceanWGSL(file) {
  const full = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const start = full.indexOf("struct Field {"),
    end = full.indexOf("// lowbias32", start);
  if (start < 0 || end < start || !full.slice(start, end).includes("i < 10u")) throw Error("Unexpected analytic wave port");
  return `
struct Ocean {
  modelView: mat4x4f, projection: mat4x4f, eyeTime: vec4f,
  model: mat4x4f, turnOrigin: vec4f, scale: array<vec4f, 3>,
  waveA: array<vec4f, 10>, waveB: array<vec4f, 10>,
  bounds: vec4f, sizePool: vec4f, pools: array<vec4f, 4>,
};
@group(0) @binding(0) var<uniform> ocean: Ocean;
@group(0) @binding(1) var surfLine: texture_2d<f32>;
@group(0) @binding(2) var surfAtlas: texture_2d<f32>;
@group(0) @binding(3) var linearClamp: sampler;
${full.slice(start, end)}
// coastal-surf-material.mjs. The line texture is one row. The atlas is cells by lanes.
struct Swash { weight: f32, state: vec4f }
fn swash(p: vec2f) -> Swash {
  let b = ocean.bounds;
  let size = ocean.sizePool.xy;
  if (ocean.eyeTime.z < .5 || p.x < b.x || p.x > b.y) { return Swash(); }
  let lane = (.5 + (p.x-b.x)/(b.y-b.x)*(size.x-1.))/size.x;
  let s = p.y-textureSampleLevel(surfLine,linearClamp,vec2f(lane,.5),0.).r;
  if (s < b.z || s > b.w) { return Swash(); }
  let row = (.5 + (s-b.z)/(b.w-b.z)*(size.y-1.))/size.y;
  let w = smoothstep(b.z,b.z+2.2,s)*smoothstep(0.,3.4,min(p.x-b.x,b.y-p.x));
  return Swash(w,textureSampleLevel(surfAtlas,linearClamp,vec2f(row,lane),0.));
}
struct Point { @builtin(position) clip: vec4f, @location(0) world: vec3f }
@vertex fn vs(@location(0) p: vec3f) -> Point {
  let wave = field(p.xz,1.1);
  let shore = swash((ocean.model*vec4f(p,1.)).xz);
  let v = vec4f(p + mix(wave.displacement,vec3f(0.,shore.state.r,0.),shore.weight),1.);
  let view = ocean.modelView*v;
  let q = ocean.projection*view;
  return Point(vec4f(q.x,-q.y,.5*(q.z+q.w),q.w),(ocean.model*v).xyz);
}
@fragment fn fs(inPoint: Point) -> @location(0) vec4f {
  let p = inPoint.world.xz;
  for (var i = 0u; i < u32(ocean.sizePool.z); i++) {
    let pool = ocean.pools[i];
    let d = (p - pool.xy) / pool.zw;
    if (dot(d,d) <= 1.) { discard; }
  }
  let shore = swash(p);
  if (shore.weight > .995 && shore.state.g < .008) { discard; }
  return vec4f(shore.weight,shore.state.g,inPoint.world.y-ocean.model[3].y,12.);
}`;
}

// Browser function may be loaded by source. One camera update per queue submission.
async function createOcean(device, cfg, load, lit, depth) {
  const B = GPUBufferUsage,
    T = GPUTextureUsage,
    q = device.queue;
  const check = (ok, key) => {
    if (!ok) throw Error("Unsupported Pacific input: " + key);
  };
  const data = new Float32Array(172);
  function pack(at, key, n) {
    const v = Array.from(cfg[key]).flat();
    check(v.length === n && v.every(Number.isFinite), key);
    data.set(v, at);
  }
  check(cfg.oceanWaveCount === 10 && !cfg.oceanFFTEnabled, "spectrum");
  check(Number.isFinite(cfg.pacificTime) && cfg.surfEnabled === 1, "surf");
  check([0, 1, 2].includes(cfg.side) && cfg.depthWrite !== false && cfg.depthTest !== false, "depth");
  check(Number.isInteger(cfg.surfPoolCount) && cfg.surfPoolCount >= 0 && cfg.surfPoolCount <= 4, "pools");
  pack(36, "model", 16);
  pack(52, "oceanWindTurn", 2);
  pack(56, "oceanWaveScale", 10);
  pack(68, "oceanWaveA", 40);
  pack(108, "oceanWaveB", 40);
  pack(148, "surfBounds", 4);
  pack(152, "surfSize", 2);
  data[154] = cfg.surfPoolCount;
  pack(156, "surfPool", 16);
  const [lanes, cells] = cfg.surfSize;
  check(
    [lanes, cells].every((v) => Number.isInteger(v) && v > 1),
    "size"
  );
  const raw = await Promise.all(["vertices", "indices", "line", "atlas"].map((k) => load("ocean-" + k)));
  check(raw[0].byteLength === 161 * 161 * 12 && raw[1].byteLength === 160 * 160 * 12, "grid");
  check(raw[2].byteLength === lanes * 2 && raw[3].byteLength === lanes * cells * 8, "atlas");
  check(typeof cfg.code === "string", "shader source");
  const module = device.createShaderModule({ code: cfg.code });
  const pipe = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, format: "float32x3", offset: 0 }] }] },
    fragment: { module, entryPoint: "fs", targets: [{ format: "rgba32float" }] },
    primitive: { frontFace: "cw", cullMode: ["back", "front", "none"][cfg.side] },
    depthStencil: { format: "depth32float", depthCompare: "less-equal", depthWriteEnabled: true },
  });
  const owned = [];
  function buffer(src, usage) {
    const b = device.createBuffer({ size: src.byteLength, usage: usage | B.COPY_DST });
    owned.push(b);
    q.writeBuffer(b, 0, src);
    return b;
  }
  function texture(src, w, h, format) {
    const tex = device.createTexture({ size: [w, h], format, usage: T.TEXTURE_BINDING | T.COPY_DST });
    owned.push(tex);
    q.writeTexture({ texture: tex }, src, { bytesPerRow: src.byteLength / h }, [w, h]);
    return tex.createView();
  }
  const vertex = buffer(raw[0], B.VERTEX),
    index = buffer(raw[1], B.INDEX),
    state = buffer(data, B.UNIFORM);
  const resources = [
    { buffer: state },
    texture(raw[2], lanes, 1, "r16float"),
    texture(raw[3], cells, lanes, "rgba16float"),
    device.createSampler({ minFilter: "linear", magFilter: "linear" }),
  ];
  const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: resources.map((resource, binding) => ({ resource, binding })) });
  const desc = {
    colorAttachments: [{ view: lit.createView(), loadOp: "load", storeOp: "store" }],
    depthStencilAttachment: { view: depth.createView(), depthLoadOp: "load", depthStoreOp: "store" },
  };
  const buffers = data.byteLength + raw[0].byteLength + raw[1].byteLength;
  const textures = raw[2].byteLength + raw[3].byteLength;
  const changes = data.subarray(0, 36);
  const count = raw[1].byteLength / 2;
  let model, mv;
  return {
    bytes: { buffers, textures, total: buffers + textures, update: changes.byteLength },
    encode(encoder, camera, control) {
      const view = camera.matrixWorldInverse;
      model ??= view.clone().fromArray(cfg.model);
      mv ??= view.clone();
      mv.multiplyMatrices(view, model).toArray(data, 0);
      camera.projectionMatrix.toArray(data, 16);
      data[34] = control?.surf === false ? 0 : cfg.surfEnabled;
      data[35] = control?.time ?? cfg.pacificTime;
      check(Number.isFinite(data[35]), "clock");
      q.writeBuffer(state, 0, changes);
      const p = encoder.beginRenderPass(desc);
      p.setPipeline(pipe);
      p.setBindGroup(0, bind);
      p.setVertexBuffer(0, vertex);
      p.setIndexBuffer(index, "uint16");
      p.drawIndexed(count);
      p.end();
    },
    destroy() {
      for (const resource of owned) resource.destroy();
    },
  };
}
module.exports = {
  createOcean,
  makeOceanWGSL,
  get oceanWGSL() {
    const rel = "2026-12-29-wave-port/waves.wgsl";
    const file = [path.join(__dirname, "..", rel), path.resolve("artwork/concepts/coastal-home", rel)].find((p) => fs.existsSync(p));
    if (!file) throw Error("Supply makeOceanWGSL(pathToWaves) or run from the site root");
    return makeOceanWGSL(file);
  },
};
