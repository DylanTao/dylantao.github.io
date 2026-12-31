// Apply after waterline's direction, phase and accumulation controls.
// Only shared scene inputs and uniforms come from the capture. No rendered pixels.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const sha = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const root = path.resolve("artwork/concepts/coastal-home");
const read = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, "Expected one anchor " + a);
  return s.replace(a, () => b);
}
function waves() {
  const full = read(path.join(root, "2026-12-29-wave-port/waves.wgsl"));
  const start = full.indexOf("// lowbias32"),
    end = full.indexOf("struct Surface {", start);
  assert(start > 0 && end > start);
  // Wind's own clock can differ from the wave phase (e.g. reduced motion).
  const code = patch(full.slice(start, end), "ocean.eyeTime.w-dot(world", "ocean.clock.x-dot(world");
  const wind = require(path.resolve("assets/js/home-scene/wind-field.mjs"));
  const ocean = require(path.resolve("assets/js/home-scene/ocean-spectrum.mjs"));
  const constants = read(path.join(root, "2026-12-29-wave-port/surface.mjs"));
  const expr = constants.slice(constants.indexOf("  const fields = {"), constants.indexOf("    LEVEL:"));
  assert(expr.includes("    BEND1:"));
  const fields = new Function("g", "s", "RIPPLES", "COAST_GUST_BASE", "tau", expr + "};return fields;")(
    wind.COAST_GUSTS,
    ocean.OCEAN_WIND,
    ocean.RIPPLES,
    wind.COAST_GUST_BASE,
    Math.PI * 2
  );
  return (
    Object.entries(fields)
      .map(([k, v]) => "const " + k + ":f32=" + wind.windGLSLFloat(v) + ";")
      .join("\n") +
    "\n" +
    code
  );
}
const vars = `
  wind: vec4f, clock: vec4f,
  rippleA: array<vec4f,12>, rippleB: array<vec4f,12>,
  wakeA: array<vec4f,3>, wakeB: array<vec4f,3>, palmMarks: array<vec4f,2>,
  seaSunDirection: vec4f, seaSunColor: vec4f,
  seaShadowMatrix: mat4x4f, directionalShadowMatrix: mat4x4f,
  shadowBias: vec4f, seabedBounds: vec4f,`;
function shade(src, mode = "normal") {
  src = patch(src, "projection: mat4x4f, eyeTime: vec4f,", "projection: mat4x4f, eyeTime: vec4f, view: mat4x4f, cameraPosition: vec4f,");
  src = patch(src, "pools: array<vec4f, 4>,", "pools: array<vec4f, 4>," + vars);
  src = patch(
    src,
    "@location(0) world: vec3f }",
    "@location(0) world: vec3f, @location(4) base: vec3f, @location(1) xz: vec2f, @location(2) eye: vec3f, @location(3) shadowCoord: vec4f }"
  );
  src = patch(
    src,
    "return Point(vec4f(q.x,-q.y,.5*(q.z+q.w),q.w),(ocean.model*v).xyz);",
    `
   let world=ocean.model*v;
   let shadowCoord=ocean.directionalShadowMatrix*(world+vec4f(0.,.2,0.,0.));
   let base=normalize((ocean.view*vec4f(normalize(cross(wave.tz,wave.tx)),0.)).xyz);
   return Point(vec4f(q.x,-q.y,.5*(q.z+q.w),q.w),world.xyz,base,p.xz,-view.xyz,shadowCoord);`
  );

  let snippet = mode;
  if (typeof mode === "string") {
    const debug = {
      normal: "water.waveNormal",
      rough: "vec3f(water.roughnessFactor,water.roughness,water.footprint)",
      view: "water.normal",
      swash: "vec3f(shore.weight,shore.state.r,shore.state.g)",
    };
    assert(Object.hasOwn(debug, mode));
    snippet = { body: "return vec4f(" + debug[mode] + ",12.);" };
  }
  assert.equal(typeof snippet.body, "string");
  const maps = snippet.bed
    ? `
@group(0) @binding(4) var seabedMap:texture_2d<f32>;
@group(0) @binding(5) var shadowMap:texture_2d<f32>;
`
    : "";
  // Derivatives must run on helper lanes before any pool or shallow-film discard.
  const body = src.slice(src.indexOf("  for (var i = 0u; i < u32(ocean.sizePool.z);"), src.indexOf("  let shore = swash(p);"));
  assert(body.includes("discard;"));
  src = patch(src, body, "");
  src = patch(src, "  if (shore.weight > .995 && shore.state.g < .008) { discard; }", "");
  src = patch(
    src,
    "return vec4f(shore.weight,shore.state.g,inPoint.world.y-ocean.model[3].y,12.);",
    `
  let water=surface(inPoint,shore);
  let shaded=shadeWater(inPoint,water,shore);
  ${body}
  if (shore.weight > .995 && shore.state.g < .008) { discard; }
  return shaded;`
  );
  return (
    src +
    "\n" +
    waves() +
    "\n" +
    read(path.join(__dirname, "surface.wgsl")) +
    maps +
    "\n" +
    (snippet.helpers ?? "") +
    "\nfn shadeWater(inPoint:Point,water:Surface,shore:Swash)->vec4f{\n" +
    snippet.body +
    "\n}\n"
  );
}
function extend(src) {
  src = patch(src, "new Float32Array(172)", "new Float32Array(376)");
  src = patch(
    src,
    'pack(156, "surfPool", 16);',
    `
  pack(156, "surfPool", 16);
  data.set(cfg.surface.origin,54);
  // Insert camera state into the dynamic prefix while keeping the waterline packer intact.
  data.copyWithin(56,36,172);
  check(cfg.surface.fixed.length===184,"surface fields");
  data.set(cfg.surface.fixed,192);`
  );
  src = patch(
    src,
    "  const bind = device.createBindGroup",
    `
  let bedBytes=0;
  if (cfg.code.includes("@binding(4) var seabedMap:")) {
    const rawBed=await load("ocean-bed");
    bedBytes=rawBed.byteLength;
    check(bedBytes===800*160*8,"seabed bytes");
    resources.push(texture(rawBed,800,160,"rgba16float"),beach.shadow);
  }
  const bind = device.createBindGroup`
  );
  src = patch(src, "const textures = 0;", "const textures = bedBytes;");
  src = patch(src, "data.subarray(0, 36)", "data.subarray(0, 56)");
  src = patch(
    src,
    "q.writeBuffer(state, 0, changes);",
    `
      view.toArray(data,36);
      const eye=camera.matrixWorld.elements;
      data[52]=eye[12];data[53]=eye[13];data[54]=eye[14];data[55]=1;
      q.writeBuffer(state, 0, changes);`
  );
  return src;
}

function prepare(ocean, get, add) {
  const { frames, assets } = JSON.parse(get("inputs.json"));
  const first = frames[0];
  const check = (k) => {
    const b = get(k);
    assert.equal(sha(b), assets[k].hash, k);
    return b;
  };
  assert.equal(frames.length, 7);
  assert(check("12.vert").toString().includes("worldPosition + vec4( 0., .2, 0., 0. )"));
  assert(check("12.frag").toString().includes("float thinFilm=swashWeight"));
  const m = first.maps.seabedMap;
  assert.deepEqual([m.w, m.h, m.format, m.minFilter, m.magFilter, m.wrapS, m.wrapT], [800, 160, "rgba16float", 1006, 1006, 1001, 1001]);
  assert.equal(m.hash, assets[m.file].hash);
  assert.equal(first.maps["directionalShadowMap[0]"].format, "rgba8unorm");
  add("ocean-bed", check(m.file));
  const config = (f) => {
    const { uniforms: u, id, model } = f.water;
    assert.equal(id, 12);
    assert.deepEqual(model, ocean.model);
    assert.deepEqual(model.slice(0, 12), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    for (const k of ["oceanWaveCount", "oceanWindTurn", "surfBounds", "surfSize", "surfEnabled", "surfPoolCount", "pacificTime"])
      assert.deepEqual(u[k], ocean[k], k);
    assert.equal(u.oceanRippleCount, 12);
    assert.equal(u.rainPacketCount, 0);
    assert.equal(u.rainCoarseVariance, 0);
    assert(u.rainForcingVariance <= 1e-10);
    assert.equal(u.seabedReady, 1);
    assert.equal(u.receiveShadow, true);
    assert.equal(typeof u.palmsActive, "boolean");
    assert(u.seaWakeCount >= 0 && u.seaWakeCount <= 3);
    const arr = (key, n) => Array.from({ length: n }, (_, i) => u[key + "[" + i + "]"]).flat();
    for (const k of ["oceanWaveA", "oceanWaveB", "oceanWaveScale"]) assert.deepEqual(arr(k, 10), ocean[k].flat(), k);
    assert.deepEqual(arr("surfPool", 4), ocean.surfPool);
    const sh = "directionalLightShadows[0].";
    const fixed = [
      ...u.coastWindState,
      u.coastWindClock,
      u.roughness,
      u.seaWakeCount,
      Number(u.palmsActive),
      ...arr("oceanRippleA", 12),
      ...arr("oceanRippleB", 12),
      ...arr("seaWakeA", 3),
      ...arr("seaWakeB", 3),
      ...arr("palmMarks", 2),
      ...u.seaSunDirection,
      0,
      ...u.seaSunColor,
      0,
      ...u.seaShadowMatrix,
      ...u["directionalShadowMatrix[0]"],
      u[sh + "shadowBias"],
      u[sh + "shadowNormalBias"],
      ...u[sh + "shadowMapSize"],
      ...u.seabedBounds,
    ];
    assert.equal(fixed.length, 184);
    assert(fixed.every(Number.isFinite));
    const origin = u.oceanWindOrigin;
    assert.deepEqual(origin, [model[12], model[14]]);
    return { origin, fixed };
  };
  ocean.surface = config(first);
  for (const f of frames.slice(1)) assert.deepEqual(config(f), ocean.surface, "surface constants changed");
  const u = first.water.uniforms;
  return {
    fixed: sha(Buffer.from(new Float32Array(ocean.surface.fixed).buffer)),
    wakeCount: u.seaWakeCount,
    palms: u.palmsActive,
    windClock: u.coastWindClock,
    time: u.pacificTime,
    seabed: m,
  };
}
module.exports = { prepare, shade, extend };
