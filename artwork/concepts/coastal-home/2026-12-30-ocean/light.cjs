const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { pathToFileURL } = require("node:url");
const sha = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const read = (p) => fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const { reflectedEye } = require("./mirror.cjs");
const bed = process.env.BED_DIR || __dirname;
const { verifyBed } = require(path.join(bed, "bed.cjs"));
const root = path.resolve("artwork/concepts/coastal-home");
const { moveCamera } = require(path.join(root, "2026-12-30-flight/camera.cjs"));
const patch = (src, a, b) => {
  assert.equal(src.split(a).length, 2, a);
  return src.replace(a, () => b);
};

// Material uniforms follow the camera. Compare them against the independent GL capture on the CPU.
function parameters(T, cfg) {
  const state = new Float32Array(cfg.block);
  const v = new T.Vector3();
  return function update(camera, mirror) {
    const view = camera.matrixWorldInverse;
    mirror.uv.toArray(state, 0);
    mirror.back.toArray(state, 16);
    v.fromArray(cfg.sources.sun.direction).transformDirection(view).toArray(state, 44);
    v.fromArray(cfg.sources.spot.direction).transformDirection(view).toArray(state, 56);
    for (let i = 0; i < 8; i++) {
      const source = i === 7 ? cfg.sources.spot : cfg.sources.points[i];
      v.fromArray(source.position)
        .applyMatrix4(view)
        .toArray(state, 60 + 8 * i);
    }
    return state;
  };
}

function pack(f, mode) {
  const u = f.water.uniforms;
  const s = "spotLights[0].";
  const row = [
    ...u.coastalProjection,
    ...u.coastalWorldFromClip,
    ...u.coastalMirrorTexel,
    u.reflectionStrength,
    mode.depth,
    ...u.fogColor,
    u.fogNear,
    ...u.ambientLightColor,
    mode.id,
    ...u["directionalLights[0].direction"],
    u[s + "penumbraCos"],
    ...u["directionalLights[0].color"],
    u.fogFar,
    ...u.seaSunTint,
    0,
    ...u[s + "direction"],
    u[s + "coneCos"],
  ];
  for (let i = 0; i < 8; i++) {
    const name = i === 7 ? s : "pointLights[" + i + "].";
    row.push(...u[name + "position"], u[name + "distance"], ...u[name + "color"], u[name + "decay"]);
  }
  for (let i = 0; i < 2; i++) row.push(...u["seaLampPosition[" + i + "]"], 0, ...u["seaLampColor[" + i + "]"], 0);
  assert(row.length === 140 && row.every(Number.isFinite));
  return row;
}

function lightingCode(root) {
  const light = read(path.join(__dirname, "light.wgsl"));
  const parts = read(path.join(root, "2026-12-29-foundation-wgsl/incident.wgsl"));
  const variables = parts
    .slice(0, parts.indexOf("@group(0) @binding(5)"))
    .replace(/@group\(0\) @binding\((\d+)\)/g, (_, k) => "@group(1) @binding(" + (Number(k) + 4) + ")");
  const terms = parts
    .slice(parts.indexOf("fn worldDirection("), parts.indexOf("fn lineLamp("))
    .replaceAll("environment,linear,", "environment,linearClamp,")
    .replaceAll("u.flags.w<.5||", "")
    .replaceAll(/\bshadow\b/g, "shadowMap");
  const mirror = read(path.join(root, "2026-12-29-reflected/mirror.wgsl"));
  const filter = mirror
    .slice(mirror.indexOf("fn edge("))
    .replace(
      /let size=textureDimensions\(depthMap\);[\s\S]+?0\)\.r;/,
      `if(lamp.info.w==1.){return 1.;}
     let tap=textureSampleLevel(depthMap,nearest,saturate(uv),0.);
     return bitcast<f32>(pack4x8unorm(tap));`
    )
    .replace("base:vec3f)->vec3f", "base:vec3f,incidence:f32,swash:f32)->vec3f")
    .replace("let angle=max(0.,dot(n,-incoming));", "let angle=incidence;")
    .replace("mean<.29 && readDepth", "mean<.29 && swash<.02 && readDepth")
    .replaceAll("ocean.eyeTime.xyz", "ocean.cameraPosition.xyz")
    .replaceAll(/ocean\.(mirror|back|info)/g, "lamp.$1")
    .replaceAll("colourMap,linear,", "colourMap,linearClamp,");
  assert(filter.includes("swash<.02") && filter.includes("pack4x8unorm"));
  return [variables, terms, light, filter].join("\n");
}

function vertex(code) {
  const a = "@location(3) shadowCoord: vec4f }",
    b = ",p.xz,-view.xyz,shadowCoord);";
  return patch(
    patch(code, a, "@location(3) shadowCoord: vec4f, @location(5) witness: vec4f }"),
    b,
    ",p.xz,-view.xyz,shadowCoord,lamp.mirror*ocean.model*vec4f(v.x,-v.y,v.z,1.));"
  );
}

async function attachWaterLight(device, pipe, cfg, beach, buffer, load, owned) {
  const control = parameters(THREE, cfg);
  const state = buffer(new Float32Array(cfg.block), GPUBufferUsage.UNIFORM);
  const q = device.queue;
  const { w, h } = cfg;
  const make = (format) => {
    const target = device.createTexture({
      size: [w, h],
      format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    owned.push(target);
    return target;
  };
  const colour = make("rgba16float"),
    depth = make("rgba8unorm");
  const nearest = device.createSampler({
    magFilter: "nearest",
    minFilter: "nearest",
  });
  const resources = [
    { buffer: state },
    beach.env,
    colour.createView(),
    depth.createView(),
    nearest,
    { buffer: beach.source },
    ...beach.probes.map((x) => ({ buffer: x })),
  ];
  const group = device.createBindGroup({
    layout: pipe.getBindGroupLayout(1),
    entries: resources.map((resource, binding) => ({ binding, resource })),
  });
  const samples = await Promise.all(cfg.layers.map(async (key) => [await load(key + "-color"), await load(key + "-depth")]));
  let index = 0;
  return {
    group,
    update(camera) {
      const pose = reflectedEye(THREE, camera, cfg.level);
      const block = control(camera, pose);
      q.writeBuffer(state, 0, block);
      // Independent reflection inputs only. A previous pose is a negative control.
      const i = cfg.stale ? Math.max(0, index - 1) : index;
      index++;
      q.writeTexture({ texture: colour }, samples[i][0], { bytesPerRow: w * 8 }, [w, h]);
      q.writeTexture({ texture: depth }, samples[i][1], { bytesPerRow: w * 4 }, [w, h]);
    },
  };
}
function install(src) {
  src = patch(
    src,
    "const bind = device.createBindGroup",
    `
  const reflectedEye=${reflectedEye.toString()};
  const parameters=${parameters.toString()};
  const attach=${attachWaterLight.toString()};
  const lighting=await attach(device,pipe,cfg.sealight,beach,buffer,load,owned);
  const bind = device.createBindGroup`
  );
  src = patch(src, "p.setBindGroup(0, bind);", "p.setBindGroup(0, bind);p.setBindGroup(1,lighting.group);");
  src = patch(src, "q.writeBuffer(state, 0, changes);", "q.writeBuffer(state, 0, changes);lighting.update(camera);");
  return src;
}

async function prepare(ocean, native, data, add, stage, dir, poses) {
  const T = await import(pathToFileURL(path.resolve("assets/js/three.module.min.js")).href);
  const { frames, assets } = native;
  const modes = ["lit", "leaving", "foam", "light", "spec", "bottom", "glint", "incidence"];
  const mode = {
    id: modes.indexOf(stage),
    depth: Number(stage === "infinite"),
  };
  if (mode.id < 0) {
    assert(["infinite", "stale"].includes(stage));
    mode.id = 0;
  }
  const first = frames[0],
    m = first.mirror;
  const cfg = {
    w: m.w,
    h: m.h,
    level: m.seaLevel,
    block: pack(first, mode),
    sources: data.config.main.sources,
    layers: [],
    stale: stage === "stale",
  };
  const cam = new T.PerspectiveCamera(38, native.w / native.h, data.config.near, data.config.far);
  const update = parameters(T, cfg);
  const refs = [];
  for (const [i, pose] of poses.entries()) {
    const f = frames[i + 1],
      u = f.water.uniforms;
    const { width, height } = data.config.sunConfig.stats;
    assert.deepEqual([width, height], native.w === 1280 ? [2048, 2048] : [4096, 4096]);
    verifyBed(u, [width, height]);
    assert(u.receiveShadow && u.seaLampCount === 2 && u.ior === Math.fround(1.333) && u.slfReady === 1 && u.reflectionStrength === 1);
    assert(u.envMapIntensity === 1 && u.specularIntensity === 1 && u.metalness === 0);
    assert.deepEqual(u.specularColor, [1, 1, 1]);
    assert.deepEqual(u.emissive, [0, 0, 0]);
    assert.deepEqual(f.mirror.w, m.w);
    assert.deepEqual(f.mirror.h, m.h);
    moveCamera(T, cam, pose);
    const target = reflectedEye(T, cam, m.seaLevel);
    assert.deepEqual(target.mirror.matrixWorldInverse.toArray(), f.mirror.view);
    assert.deepEqual(target.mirror.projectionMatrix.toArray(), f.mirror.proj);
    assert.deepEqual(update(cam, target), new Float32Array(pack(f, mode)));
    if (dir === null) continue;
    const key = i + 1 + "-mirror";
    const row = {};
    for (const channel of ["color", "depth"]) {
      const name = key + "-" + channel;
      const b = fs.readFileSync(path.join(dir, name));
      assert.equal(b.length, m.w * m.h * (channel === "color" ? 8 : 4));
      row[channel] = sha(b);
      assert.equal(row[channel], assets[name].hash);
      add(name, b);
    }
    refs.push(row);
    cfg.layers.push(key);
  }
  if (dir !== null) assert.equal(new Set(refs.slice(0, 5).map((x) => x.color)).size, 5);
  ocean.sealight = cfg;
  const helpers = read(path.join(bed, "bed.wgsl")) + "\n" + lightingCode(root);
  return {
    output: {
      bed: true,
      helpers,
      body: "return vec4f(illuminated(inPoint,water),12.);",
    },
    receipt: {
      width: m.w,
      height: m.h,
      uniformBytes: cfg.block.length * 4,
      externalMirrorBytesPerPose: dir === null ? 0 : m.w * m.h * 12,
      refs,
    },
  };
}
module.exports = { prepare, vertex, install, parameters };
