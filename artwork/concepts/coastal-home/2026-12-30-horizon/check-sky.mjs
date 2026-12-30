// Check authored inputs and camera updates. The atlas and final image require separate GPU checks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { prepareSky, createSky } from "./visible.mjs";
const site = (p) => import(pathToFileURL(resolve(p)).href);
const T = await site("assets/js/three.module.min.js");
const { moveCamera, views } = await site("artwork/concepts/coastal-home/2026-12-30-flight/camera.cjs");
const { config, blobs } = await prepareSky();
const res = Object.fromEntries(Object.entries(blobs).map(([k, v]) => [k, createHash("sha256").update(v).digest("hex")]));
const prefix = blobs["sky-params"],
  params = [...new Float32Array(prefix.buffer, prefix.byteOffset, 56)];
let cameraBlock;
let active = 0;
const pass = { setPipeline() {}, setBindGroup() {}, setVertexBuffer() {}, setIndexBuffer() {}, drawIndexed() {}, end() {} };
const enc = {
  beginRenderPass(o) {
    if (o.depthStencilAttachment.depthStoreOp === "store") assert.equal(o.depthStencilAttachment.depthLoadOp, "load");
    return pass;
  },
  finish() {},
};
function resource(options) {
  active++;
  return {
    ...options,
    createView() {
      return {};
    },
    destroy() {
      active--;
    },
  };
}
const fake = {
  queue: {
    writeBuffer(b, o, d) {
      assert.equal(d.byteLength, b.size);
      if (b.size === 288) cameraBlock = [...d];
    },
    writeTexture() {},
    submit() {},
  },
  createBuffer: resource,
  createTexture: resource,
  createCommandEncoder: () => enc,
  createBindGroup() {},
  createSampler() {},
  createShaderModule() {
    return { getCompilationInfo: () => ({ messages: [] }) };
  },
  createRenderPipelineAsync() {
    return { getBindGroupLayout() {} };
  },
};
const create = new Function("GPUBufferUsage", "GPUTextureUsage", "return (" + createSky.toString() + ")")(
  { UNIFORM: 1, VERTEX: 2, INDEX: 4, COPY_DST: 8 },
  { TEXTURE_BINDING: 1, COPY_DST: 2, RENDER_ATTACHMENT: 4 }
);
const sky = await create(fake, config, async (k) => blobs[k], resource({}), resource({}));
const result = { res, bytes: sky.bytes, checks: [] };
for (const dir of process.argv.slice(2)) {
  const j = JSON.parse(readFileSync(resolve(dir, "inputs.json")));
  for (const [k, g] of [
    ["sky-vertices", "sky-positions"],
    ["sky-indices", "sky-index"],
  ])
    assert.equal(res[k], j.assets[g].hash);
  assert.equal(res["sky-region"], j.textures.farMap.cpuHash);
  assert.equal(j.frames.length, 7);
  const stats = { size: [j.w, j.h], minimumAngles: [], uniforms: 0 };
  for (const [i, pose] of views.entries()) {
    const frame = j.frames[i + 1],
      s = frame.sky;
    const camera = moveCamera(T, new T.PerspectiveCamera(38, j.w / j.h, frame.near, frame.far), pose);
    sky.encode(enc, camera);
    for (const [k, off] of [
      ["modelViewMatrix", 0],
      ["projectionMatrix", 16],
      ["modelMatrix", 32],
      ["viewMatrix", 48],
      ["cameraPosition", 64],
    ]) {
      assert.deepEqual(cameraBlock.slice(off, off + s[k].length), s[k], k);
    }
    assert.equal(cameraBlock[67], s.atmoRasterFar);
    assert.equal(cameraBlock[68], s.farParams[3]);
    for (const [k, off] of [
      ["atmoSun", 0],
      ["atmoScale", 4],
      ["atmoNightHorizon", 8],
      ["atmoNightZenith", 12],
      ["atmoSunLight", 16],
      ["atmoAmbient", 20],
      ["atmoMoon", 24],
      ["atmoMoonLight", 28],
      ["farNearBounds", 32],
      ["atmoSunCentre", 40],
      ["atmoSunDisc", 44],
      ["atmoMoonDisc", 48],
      ["atmoMoonSun", 52],
    ]) {
      assert.deepEqual(params.slice(off, off + s[k].length), s[k], k);
    }
    assert.deepEqual(s.farParams.slice(0, 3), params.slice(36, 39));
    assert.equal(s.atmoSunSquash, params[43]);
    assert.deepEqual(s.atmoHaze, [params[27], params[31], params[19], params[23]]);
    assert.equal(s.atmoSeaSlope, Math.fround(0.08));
    assert.equal(s.atmoMirror + s.atmoCapture + s.atmoMarine[0] + s.atmoMarine[2], 0);
    assert.equal(s.farSteps, 128);
    stats.uniforms++;
    const fov = Math.atan(Math.hypot(1 / s.projectionMatrix[0], 1 / s.projectionMatrix[5]));
    const dir = camera.getWorldDirection(new T.Vector3());
    stats.minimumAngles.push([s.atmoSunCentre, s.atmoMoon].map((c) => +((180 / Math.PI) * (dir.angleTo(new T.Vector3(...c)) - fov)).toFixed(2)));
  }
  result.checks.push(stats);
}
sky.destroy();
assert.equal(active, 2);
console.log(JSON.stringify(result, null, 2));
