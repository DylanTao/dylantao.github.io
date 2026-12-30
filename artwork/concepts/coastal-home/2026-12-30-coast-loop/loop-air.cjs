// Node prepares small camera and optical constants. The browser function below
// accepts existing lit + depth textures on a single device and only encodes work.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createHash } = require("node:crypto");
const archive = "artwork/concepts/coastal-home";
const read = (file) => fs.readFileSync(path.join(archive, file), "utf8").replaceAll("\r\n", "\n");
const hash = (value) => createHash("sha256").update(value).digest("hex");

const airEntry = `
@group(0) @binding(1) var litColor:texture_2d<f32>;
@group(0) @binding(2) var sceneDepth:texture_depth_2d;
@group(0) @binding(3) var airField:texture_storage_2d<rgba16float,write>;
@group(0) @binding(4) var beauty:texture_storage_2d<rgba16float,write>;

// air-cliff uploads its finite lit values through JS Float16Array (nearest
// even), while pack2x16float truncates on the measured D3D11 backend.
// For normal half values keep ten mantissa bits. A halfway remainder only
// increments the retained mantissa when that mantissa is odd. Subnormals
// use constant spacing 2^-24 below 2^-14. Inputs must be in half range.
fn nearestHalf(x:vec4f)->vec4f{
 let bits=bitcast<vec4u>(x);
 let odd=(bits>>vec4u(13u))&vec4u(1u);
 let rounded=(bits+vec4u(4095u)+odd)&vec4u(0xffffe000u);
 let subnormal=round(x*16777216.)*(1./16777216.);
 return select(bitcast<vec4f>(rounded),subnormal,abs(x)<vec4f(1./16384.));
}
// Retain the archived shader's original packing at the haze output.
// Mark unsupported rays (-1) in airField for validation.
fn halfPair(p:vec2f)->vec2f{return unpack2x16float(pack2x16float(p));}
@compute @workgroup_size(8,8)
fn haze(@builtin(global_invocation_id) id:vec3u){
 let size=textureDimensions(litColor,0);
 if(any(id.xy>=size)){return;}
 let pixel=vec2i(id.xy);
 let original=textureLoad(litColor,pixel,0);
 var color=nearestHalf(original);
 if(color.a!=0.){
  let uv=(vec2f(id.xy)+.5)/vec2f(size);
  color=analyticHaze(color,uv,textureLoad(sceneDepth,pixel,0));
 }
 color=vec4f(halfPair(color.rg),halfPair(color.ba));
 textureStore(airField,pixel,color);
 textureStore(beauty,pixel,vec4f(color.rgb,select(0.,1.,original.a>0.)));
}`;

async function prepare(frames) {
  assert(Array.isArray(frames) && frames.length);
  const { airUniforms } = await import(pathToFileURL(path.resolve(archive, "2026-12-30-air-analytic/air.mjs")).href);
  const { w: width, h: height } = frames[0];
  assert(Number.isInteger(width) && Number.isInteger(height) && Math.min(width, height) >= 32);
  const uniforms = [],
    indices = [],
    cameraHashes = [];
  for (const frame of frames) {
    assert(frame.w === width && frame.h === height);
    const block = airUniforms(frame);
    assert(block.byteLength === 6352 && block.every(Number.isFinite));
    const digest = hash(Buffer.from(block.buffer, block.byteOffset, block.byteLength));
    let id = cameraHashes.indexOf(digest);
    if (id < 0) {
      id = uniforms.length;
      uniforms.push(Array.from(block));
      cameraHashes.push(digest);
    }
    indices.push(id);
  }
  const airCode = read("2026-12-30-air-analytic/air.wgsl") + airEntry;
  const displayCode = read("2026-12-28-pacific-display/display.wgsl");
  const bloomCode = read("2026-12-28-pacific-bloom/bloom.wgsl");
  assert.equal(hash(displayCode + bloomCode), "2dbf20dbd713ae3c63b6076405a833d7d1649e4ce5a02ec87cdf2ea59558a444");
  const preset = JSON.parse(read("2026-12-30-rock-display/recipe.json"));
  const { recipe, exposure, lift } = preset;
  assert.equal(recipe.levels.length, 5);
  assert(recipe.tints.flat().every((v) => v === 1));
  let x = width,
    y = height;
  recipe.levels = recipe.levels.map(([, , weights], i) => {
    assert(weights.length === 3 + 2 * i && weights.every(Number.isFinite));
    return [(x = Math.round(x / 2)), (y = Math.round(y / 2)), weights];
  });
  const hashes = {
    air: hash(airCode),
    display: hash(displayCode),
    bloom: hash(bloomCode),
    cameras: cameraHashes,
    recipe: hash(JSON.stringify({ ...preset, width, height })),
  };
  return { width, height, uniforms, indices, airCode, displayCode, bloomCode, exposure, lift, recipe, hashes };
}

async function create(device, post, lit, depth) {
  const { width, height, uniforms, indices, airCode, displayCode, bloomCode, exposure, lift, recipe } = post;
  const T = GPUTextureUsage,
    U = GPUBufferUsage;
  for (const [texture, format] of [
    [lit, "rgba32float"],
    [depth, "depth32float"],
  ]) {
    if (
      texture.format !== format ||
      texture.width !== width ||
      texture.height !== height ||
      texture.sampleCount !== 1 ||
      texture.depthOrArrayLayers !== 1 ||
      texture.mipLevelCount !== 1 ||
      !(texture.usage & T.TEXTURE_BINDING)
    ) {
      throw Error("Expected resident sampleable single-level " + format + " at " + width + "x" + height);
    }
  }
  let destroyed = false;
  const owned = [];
  const bytes = { textures: 0, buffers: 0, total: 0, resources: [] };
  function resource(item, key, record) {
    owned.push(item);
    bytes.resources.push({ ...record, kind: key, bytes: record.bytes });
    bytes[key] += record.bytes;
    bytes.total += record.bytes;
    return item;
  }
  function uniform(name, values) {
    const data = new Float32Array(values);
    // Separate fixed bindings at offset 0, so no dynamic-offset alignment gaps.
    const size = Math.ceil(data.byteLength / 4) * 4;
    const b = device.createBuffer({ label: name, size, usage: U.UNIFORM | U.COPY_DST });
    resource(b, "buffers", { name, bytes: size });
    device.queue.writeBuffer(b, 0, data);
    return { buffer: b };
  }
  function texture(name, w, h, extra = 0, format = "rgba16float") {
    const usage = T.TEXTURE_BINDING | extra;
    const t = device.createTexture({ label: name, size: [w, h], format, usage });
    return resource(t, "textures", { name, width: w, height: h, format, bytes: w * h * (format === "rgba16float" ? 8 : 4) });
  }
  function destroy() {
    if (!destroyed) for (const item of owned) item.destroy();
    destroyed = true;
  }
  function group(pipeline, values) {
    return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: values.map((resource, binding) => ({ binding, resource })) });
  }
  function draw(pipeline, bindings, destination, load = false) {
    const desc = {
      colorAttachments: [{ view: destination.createView(), loadOp: load ? "load" : "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
    };
    return (encoder) => {
      const pass = encoder.beginRenderPass(desc);
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindings);
      pass.draw(3);
      pass.end();
    };
  }
  try {
    const air = texture("Air with draw ID", width, height, T.COPY_SRC | T.STORAGE_BINDING);
    const beauty = texture("Air and bloom", width, height, T.STORAGE_BINDING | T.RENDER_ATTACHMENT);
    const output = texture("ACES sRGB", width, height, T.RENDER_ATTACHMENT | T.COPY_SRC, "rgba8unorm");
    const visibility = GPUShaderStage.COMPUTE;
    const airLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility, buffer: { type: "uniform", minBindingSize: 6352 } },
        { binding: 1, visibility, texture: { sampleType: "unfilterable-float" } },
        { binding: 2, visibility, texture: { sampleType: "depth" } },
        ...[3, 4].map((binding) => ({ binding, visibility, storageTexture: { access: "write-only", format: "rgba16float" } })),
      ],
    });
    const airModule = device.createShaderModule({ label: "Coastal haze", code: airCode });
    const bloomModule = device.createShaderModule({ label: "Bloom", code: bloomCode });
    const displayModule = device.createShaderModule({ label: "Display", code: displayCode });
    const airPipe = device.createComputePipelineAsync({
      layout: device.createPipelineLayout({ bindGroupLayouts: [airLayout] }),
      compute: { module: airModule, entryPoint: "haze" },
    });
    const displayPipe = device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: displayModule, entryPoint: "cover" },
      fragment: { module: displayModule, entryPoint: "pixel", targets: [{ format: "rgba8unorm" }] },
    });
    const sampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });
    const pending = [],
      cache = new Map();
    function bloom(entry, sources, dst, axis = [0, 0], weights = []) {
      const key = entry + weights.length;
      if (!cache.has(key)) {
        const target = { format: "rgba16float" };
        if (entry === "add") {
          // Preserve the winning surface's coverage through the bloom blend.
          // Three writes blur weight into alpha, which the old cutout discarded.
          const equation = { operation: "add", srcFactor: "src-alpha", dstFactor: "one" };
          target.blend = { color: equation, alpha: equation };
          target.writeMask = GPUColorWrite.RED | GPUColorWrite.GREEN | GPUColorWrite.BLUE;
        }
        const fragment = { module: bloomModule, entryPoint: entry, targets: [target] };
        if (entry === "blur") fragment.constants = { taps: weights.length };
        cache.set(key, device.createRenderPipelineAsync({ layout: "auto", vertex: { module: bloomModule, entryPoint: "cover" }, fragment }));
      }
      const params = new Float32Array(20);
      params.set([1 / dst.width, 1 / dst.height, ...axis, recipe.threshold, recipe.width, recipe.radius, recipe.strength, ...weights]);
      const values = [sampler, uniform("Bloom " + pending.length, params), ...sources.map((t) => t.createView())];
      pending.push(cache.get(key).then((pipeline) => draw(pipeline, group(pipeline, values), dst, entry === "add")));
    }
    // Once the horizontal pass has consumed the bright target, it can store
    // the vertical result. Likewise the first horizontal target holds the sum.
    const vertical = [];
    let previous, combined;
    for (const [i, [w, h, weights]] of recipe.levels.entries()) {
      const a = texture("Horizontal " + i, w, h, T.RENDER_ATTACHMENT);
      const b = texture("Vertical " + i, w, h, T.RENDER_ATTACHMENT);
      if (!i) {
        bloom("bright", [beauty], b);
        previous = b;
        combined = a;
      }
      bloom("blur", [previous], a, [1, 0], weights);
      bloom("blur", [a], b, [0, 1], weights);
      vertical.push(b);
      previous = b;
    }
    bloom("combine", vertical, combined);
    bloom("add", [combined], beauty);
    const [haze, tone, calls] = await Promise.all([airPipe, displayPipe, Promise.all(pending)]);
    const views = [lit, depth, air, beauty].map((t) => t.createView());
    const cameras = uniforms.map((values, i) => group(haze, [uniform("Camera " + i, values), ...views]));
    const byFrame = indices.map((i) => cameras[i]);
    const display = draw(tone, group(tone, [beauty.createView(), uniform("Exposure and lift", [exposure, lift])]), output);
    function encode(encoder, frameIndex, options) {
      if (destroyed || !Number.isInteger(frameIndex) || !byFrame[frameIndex]) throw Error("Invalid downstream frame");
      const pass = encoder.beginComputePass();
      pass.setPipeline(haze);
      pass.setBindGroup(0, byFrame[frameIndex]);
      pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
      pass.end();
      if (!options?.skipBloom) for (const render of calls) render(encoder);
      display(encoder);
    }
    return { encode, output, air, bytes, destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}
module.exports = { prepare, create };
