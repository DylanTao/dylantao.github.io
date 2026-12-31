// CPU replay only. Run from the site root using Node 24 and the common capture prefix.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const A = path.resolve("artwork/concepts/coastal-home/2026-12-30-"),
  T = require(path.resolve("assets/js/three.module.min.js"));
const { views, moveCamera } = require(A + "flight/camera.cjs");
const { phase } = require(A + "waterline/phase.cjs"),
  { sum } = require(A + "waterline/sum.cjs");
const { oceanWGSL, createOcean } = require(A + "waterline/ocean.cjs");
const { withOcean } = require(A + "beach/beach.cjs");
const { prepare, shade, extend } = require(process.env.SURFACE_FILE || "./surface.cjs");
const [stem, n] = process.argv.slice(2);
assert(["2", "3"].includes(n));
const read = (folder, key) =>
  fs.readFileSync(path.join(stem + folder, ((folder === "-ocean-gl" && process.env.OCEAN_REFERENCE) || "native") + n, key));
const get = (k) => read("-ocean-gl", k),
  old = (k) => read("-shore-fill", k);
const ocean = JSON.parse(old("ocean.json"));
const { frames } = JSON.parse(get("inputs.json"));
const blobs = {};
const receipt = prepare(ocean, get, (k, v) => (blobs[k] = v));
if (process.env.OCEAN_REFERENCE === "cont") assert(get("12.frag").toString().includes("seaNoiseCell(rotated*bendScale.y, uvec2(41u))"));
for (const k of ["ocean-line", "ocean-atlas", "ocean-vertices", "ocean-indices"]) {
  blobs[k] = old(k);
  assert(blobs[k].equals(get(k)));
}
const host = new Function("GPUBufferUsage", "GPUTextureUsage", "return " + extend(withOcean(createOcean.toString())))(
  { UNIFORM: 1, VERTEX: 2, INDEX: 4, COPY_DST: 8 },
  { TEXTURE_BINDING: 1, COPY_DST: 2 }
);
const beach = { line: {}, atlas: {}, shadow: {} };
const controls = { bed: true, body: "return vec4f(textureLoad(seabedMap,vec2i(0),0).x,textureLoad(shadowMap,vec2i(0),0).x,water.wakeFoam,12.);" };
const base = sum(phase(oceanWGSL));
async function run(mode) {
  const code = shade(base, mode);
  let active = 0,
    count = 0,
    verts = 0,
    changes = 0;
  const state = new Float32Array(376);
  function resource(desc) {
    active++;
    return {
      ...desc,
      createView() {
        return this;
      },
      destroy() {
        active--;
      },
    };
  }
  const fake = {
    queue: {
      writeBuffer(b, i, d) {
        if (b.usage & 1) {
          state.set(d, i / 4);
          if (d.length === 56) changes++;
        }
      },
      writeTexture(t, d) {
        assert.equal(d.byteLength, 1024000);
      },
    },
    createShaderModule() {},
    createSampler() {},
    createTexture: resource,
    createBuffer: resource,
    createRenderPipelineAsync() {
      return { getBindGroupLayout() {} };
    },
    createBindGroup({ entries }) {
      assert.equal(entries.length, mode.bed ? 6 : 4);
      assert.equal(entries[1].resource, beach.line);
      assert.equal(entries[2].resource, beach.atlas);
      if (mode.bed) assert.equal(entries[5].resource, beach.shadow);
    },
  };
  const enc = {
    beginRenderPass(p) {
      assert.equal(p.depthStencilAttachment.depthLoadOp, "load");
      return {
        setPipeline() {},
        setVertexBuffer() {},
        setIndexBuffer() {},
        setBindGroup() {},
        drawIndexed(q) {
          count++;
          verts += q;
        },
        end() {},
      };
    },
  };
  const sea = await host(fake, { ...ocean, code }, (k) => blobs[k], resource({}), resource({}), beach);
  const { near, far } = frames[0],
    camera = new T.PerspectiveCamera(38, 16 / 9, near, far);
  for (const [i, pose] of views.entries()) {
    const f = frames[i + 1],
      u = f.water.uniforms;
    assert.equal(Math.fround(f.water.model[13]), Math.fround(-7.35));
    assert.deepEqual(pose, f.pose);
    moveCamera(T, camera, pose);
    sea.encode(enc, camera);
    for (const [off, key] of [
      [0, "modelViewMatrix"],
      [16, "projectionMatrix"],
      [36, "viewMatrix"],
      [52, "cameraPosition"],
      [56, "modelMatrix"],
      [72, "oceanWindTurn"],
      [74, "oceanWindOrigin"],
      [168, "surfBounds"],
      [172, "surfSize"],
      [192, "coastWindState"],
      [328, "seaSunDirection"],
      [332, "seaSunColor"],
      [336, "seaShadowMatrix"],
      [352, "directionalShadowMatrix[0]"],
      [372, "seabedBounds"],
    ]) {
      for (const [j, value] of u[key].entries()) assert.equal(state[off + j] - Math.fround(value), 0, key);
    }
    assert.equal(state[35], u.pacificTime);
    assert.equal(state[196], u.coastWindClock);
    assert.equal(state[197], u.roughness);
    assert.equal(state[198], u.seaWakeCount);
    assert.equal(state[199], Number(u.palmsActive));
    for (const [key, off, r] of [
      ["oceanWaveScale", 76, 10],
      ["oceanWaveA", 88, 10],
      ["oceanWaveB", 128, 10],
      ["surfPool", 176, 4],
      ["oceanRippleA", 200, 12],
      ["oceanRippleB", 248, 12],
    ]) {
      const ref = Array.from({ length: r }, (_, j) => u[key + "[" + j + "]"]).flat();
      assert.deepEqual(state.slice(off, off + ref.length), new Float32Array(ref), key);
    }
  }
  sea.destroy();
  assert.equal(active, 2);
  assert.equal(count, 6);
  assert.equal(verts, 6 * 153600);
  assert.equal(changes, 6);
  assert.equal(sea.bytes.update, 224);
  return sea.bytes;
}
(async () => {
  for (const mode of ["normal", "rough", "view", controls]) console.log(n, typeof mode === "string" ? mode : "bed", await run(mode));
  console.log(receipt);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
