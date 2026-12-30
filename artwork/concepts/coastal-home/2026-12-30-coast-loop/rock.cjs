// One surface pass for the eleven measured draws. Keep material and lighting
// equations, strip only the unobserved debug outputs in single-target mode.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
const sha = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const read = (d, f) => fs.readFileSync(path.join(d, f));
const json = (d, f) => JSON.parse(read(d, f));
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const floats = (a) => bytes(new Float32Array(a));

function lights(u) {
  if (u.slfReady !== 1 || u.envMapRotation.join() !== "1,0,0,0,1,0,0,0,1") throw Error("Unported material input");
  const prefix = "directionalLightShadows[0].";
  const a = [
    ...u.viewMatrix,
    ...u["directionalShadowMatrix[0]"],
    ...u["directionalLights[0].color"],
    u[prefix + "shadowBias"],
    u[prefix + "shadowNormalBias"],
    u.installActive,
    u.envMapIntensity,
    0,
  ];
  const add = (name, i, w = 0) => {
    const vec = u[name + "[" + i + "]"];
    a.push(...vec);
    if (vec.length === 3) a.push(w);
  };
  for (let i = 0; i < 4; i++) add("slfFallback", i);
  for (let i = 0; i < 16; i++) for (const part of ["Min", "Max", "Frame", "Axis"]) add("slfRegion" + part, i);
  for (let i = 0; i < 18; i++) for (const part of ["A", "B", "Color", "Min", "Max"]) add("installLine" + part, i);
  for (let i = 0; i < 10; i++)
    for (const part of ["Position", "Color", "Cone", "Min", "Max"]) add("installPoint" + part, i, u["installShadeTransmission[" + i + "]"]);
  if (a.length !== 872 || !a.every(Number.isFinite)) throw Error("Source block " + a.length);
  return a;
}

function material(d) {
  const u = d.uniforms;
  if (
    !d.ccw ||
    u.isOrthographic ||
    (d.flags[0] === -2 ? u.surfaceOctaves !== undefined : u.surfaceOctaves !== 3) ||
    u.contactEnabled ||
    u.metalness !== 0 ||
    d.count % 3
  )
    throw Error("Missing feature");
  const nm = u.normalMatrix,
    p = "spotLights[0].";
  const a = [
    ...u.modelMatrix,
    ...u.modelViewMatrix,
    ...u.projectionMatrix,
    ...nm.slice(0, 3),
    0,
    ...nm.slice(3, 6),
    0,
    ...nm.slice(6),
    0,
    ...u.diffuse,
    u.roughness,
    ...d.flags,
    Number(u.receiveShadow),
    ...u.fogColor,
    u.fogNear,
    ...u["directionalLights[0].direction"],
    u.fogFar,
    ...u[p + "direction"],
    u[p + "coneCos"],
    u[p + "penumbraCos"],
    0,
    d.id,
    0,
  ];
  for (let i = 0; i < 8; i++) {
    const key = i === 7 ? p : "pointLights[" + i + "].";
    a.push(...u[key + "position"], u[key + "distance"], ...u[key + "color"], u[key + "decay"]);
  }
  if (a.length !== 148 || !a.every(Number.isFinite)) throw Error("Bad uniform block " + a.length);

  return a;
}

function prepareRock(runner, dir, sky, probes, shadow, diagnostics = false) {
  const j = json(dir, "inputs.json"),
    frames = j.frames;
  assert.equal(frames.length, 4);
  const { w, h } = frames[0];
  let shader = execFileSync(process.execPath, [runner, dir, "--code"], { encoding: "utf8" }).replaceAll("\r\n", "\n");
  if (!diagnostics) {
    const end = "return Outputs(vec4f(mix(illum,u.fog.rgb,fog),u.penumbra.z),vec4f(m.diffuse,1.),vec4f(m.normal,m.roughness));";
    assert.equal(shader.split(end).length, 2);
    shader = shader
      .replace(/struct Outputs\s*{[^}]*}/, "")
      .replace("->Outputs{", "->@location(0) vec4f{")
      .replace(end, "return vec4f(mix(illum,u.fog.rgb,fog),u.penumbra.z);");
    assert(!shader.includes("Outputs"));
  }
  const blobs = {};
  function save(b) {
    const k = "main-" + sha(b);
    blobs[k] = b;
    return k;
  }
  const maps = {};
  for (const k of ["slfPositions", "slfMoments", "slfCoefficients", "envMap"]) {
    const data = k === "envMap" ? read(sky, "atlas") : read(probes, k + ".bin");
    for (const f of frames) assert.equal(sha(data), f.maps[k].hash, k);
    maps[k] = save(data);
  }
  const asset = (k) => {
    assert(/^\d+-(position|normal|color|idx)$/.test(k));
    const b = read(dir, k + ".bin");
    assert.equal(sha(b), j.assets[k].hash);
    return save(b);
  };
  const poses = frames.map((f, i) => {
    assert.equal(f.draws.length, 11);
    assert.equal(f.omitted.length, 0);
    assert.equal(f.w, w);
    assert.equal(f.h, h);
    const sh = json(shadow, "frame" + i + ".json");
    assert.equal(f.maps["directionalShadowMap[0]"].hash, sh.depthHash);
    assert.equal(f.seconds, sh.seconds);
    assert.equal(f.maps["directionalShadowMap[0]"].w, sh.w);
    assert(sh.eye.every((x, k) => Math.abs(x - f.eye[k]) < 1e-5));
    return f.draws.map((d, n) => {
      const first = frames[0].draws[n];
      for (const key of ["id", "key", "count", "ccw", "flags"]) assert.deepEqual(d[key], first[key]);
      assert.equal(d.id, n + 1);
      assert(d.uniforms["directionalShadowMatrix[0]"].every((v, k) => v === sh.light[k]));
      return { local: save(floats(material(d))), lighting: save(floats(lights(d.uniforms))) };
    });
  });
  const meshes = frames[0].draws.map((d) => ({ attrs: ["position", "normal", "color", "idx"].map((k) => asset(d.id + "-" + k)), count: d.count }));
  assert.equal(
    meshes.reduce((n, m) => n + m.count, 0),
    624309
  );
  return {
    config: { w, h, shader, diagnostics, maps, meshes, poses },
    blobs,
    frames,
    browser: j.browser,
    stats: { shader: sha(shader), uniquePayloads: Object.keys(blobs).length },
  };
}

async function createRock(device, cfg, load, shadow) {
  const { w, h, shader, diagnostics, maps, meshes, poses } = cfg;
  const U = GPUTextureUsage,
    B = GPUBufferUsage;
  const module = device.createShaderModule({ code: shader });
  const formats = diagnostics ? ["rgba32float", "rgba16float", "rgba16float"] : ["rgba32float"];
  const pending = device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module,
      entryPoint: "vs",
      buffers: [0, 1, 2].map((shaderLocation) => ({ arrayStride: 12, attributes: [{ shaderLocation, format: "float32x3", offset: 0 }] })),
    },
    fragment: { module, entryPoint: "fs", targets: formats.map((format) => ({ format })) },
    primitive: { frontFace: "cw", cullMode: "none" },
    depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  const owned = [],
    cache = new Map();
  let buffers = 0,
    textures = 0;
  const makeTexture = (w, h, format, bytes, usage) => {
    const t = device.createTexture({ size: [w, h], format, usage });
    textures += w * h * bytes;
    owned.push(t);
    return t;
  };
  const buffer = (k, usage) => {
    const id = usage + "/" + k;
    if (!cache.has(id))
      cache.set(
        id,
        (async () => {
          const a = await load(k);
          const b = device.createBuffer({ size: a.byteLength, usage: usage | B.COPY_DST });
          device.queue.writeBuffer(b, 0, a);
          owned.push(b);
          buffers += a.byteLength;
          return b;
        })()
      );
    return cache.get(id);
  };
  const env = makeTexture(768, 1024, "rgba16float", 8, U.TEXTURE_BINDING | U.COPY_DST);
  const sky = load(maps.envMap).then((b) => device.queue.writeTexture({ texture: env }, b, { bytesPerRow: 768 * 8 }, [768, 1024]));
  const lighting = Promise.all([maps.slfPositions, maps.slfMoments, maps.slfCoefficients].map((k) => buffer(k, B.STORAGE)));
  const geometry = Promise.all(meshes.map((m) => Promise.all(m.attrs.map((k, i) => buffer(k, i === 3 ? B.INDEX : B.VERTEX)))));
  const parameters = Promise.all(
    poses.map((rows) => Promise.all(rows.map((row) => Promise.all([buffer(row.local, B.UNIFORM), buffer(row.lighting, B.STORAGE)]))))
  );
  const [pipeline, lights, groups, vertex] = await Promise.all([pending, lighting, parameters, geometry, sky]);
  const common = [
    ...lights.map((buffer) => ({ buffer })),
    env.createView(),
    device.createSampler({ minFilter: "linear", magFilter: "linear" }),
    (await shadow).view,
  ];
  const targets = formats.map((f, i) => makeTexture(w, h, f, i ? 8 : 16, U.TEXTURE_BINDING | U.RENDER_ATTACHMENT | U.COPY_SRC));
  const depth = makeTexture(w, h, "depth32float", 4, U.TEXTURE_BINDING | U.RENDER_ATTACHMENT | U.COPY_SRC);
  const bundles = groups.map((rows) => {
    const b = device.createRenderBundleEncoder({ colorFormats: formats, depthStencilFormat: "depth32float" });
    b.setPipeline(pipeline);
    rows.forEach(([local, lighting], i) => {
      const group = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ buffer: local }, { buffer: lighting }, ...common].map((resource, binding) => ({ resource, binding })),
      });
      b.setBindGroup(0, group);
      for (let k = 0; k < 3; k++) b.setVertexBuffer(k, vertex[i][k]);
      b.setIndexBuffer(vertex[i][3], meshes[i].indexFormat ?? "uint32");
      b.drawIndexed(meshes[i].count);
    });
    return b.finish();
  });
  const desc = {
    colorAttachments: targets.map((t) => ({ view: t.createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] })),
    depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" },
  };
  return {
    lit: targets[0],
    depth,
    bytes: { buffers, textures, total: buffers + textures },
    encode(encoder, i) {
      const p = encoder.beginRenderPass(desc);
      p.executeBundles([bundles[i]]);
      p.end();
    },
    destroy() {
      for (const resource of owned) resource.destroy();
    },
  };
}
module.exports = { prepareRock, createRock };
