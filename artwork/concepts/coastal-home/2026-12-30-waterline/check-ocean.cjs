// CPU preflight. Run from the site root with Node 24 and one or more native capture directories.
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const { registerHooks } = require("node:module");
const { createOcean, oceanWGSL } = require("./ocean.cjs");
const url = (file) => pathToFileURL(path.resolve(file)).href;
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const archive = path.resolve("artwork/concepts/coastal-home");
const { moveCamera, views } = require(path.join(archive, "2026-12-30-flight/camera.cjs"));
globalThis.location = { search: "" };
registerHooks({
  resolve(key, ctx, next) {
    return next(key.startsWith("/assets/") ? url(key.slice(1)) : key, ctx);
  },
});
globalThis.fetch = async (file) => {
  assert.equal(file, "/assets/models/home/manifest.json");
  return { json: () => read(file.slice(1)) };
};
const bin = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
async function main() {
  const wave = await import(url(archive + "/2026-12-29-wave-port/surface.mjs"));
  const T = await import(url("assets/js/three.module.min.js"));
  const { vertices, indices } = await wave.geometry();
  assert.equal(vertices.length, 161 * 161 * 3);
  assert.equal(indices.length, 160 * 160 * 6);
  const raw = wave.state(0, 3, 900);
  const files = process.argv.slice(2);
  const standalone = new Function("GPUBufferUsage", "GPUTextureUsage", "return (" + createOcean.toString() + ")")(
    { UNIFORM: 1, INDEX: 2, VERTEX: 4, COPY_DST: 8 },
    { TEXTURE_BINDING: 1, COPY_DST: 2 }
  );
  for (const folder of files.length ? files : [null]) {
    const cfg = folder
      ? read(path.join(folder, "ocean.json"))
      : {
          model: new T.Matrix4().makeTranslation(0, -7.35, -28).toArray(),
          side: 0,
          pacificTime: 3,
          oceanWaveCount: 10,
          oceanWindTurn: raw.slice(20, 22),
          oceanWaveScale: raw.slice(28, 38),
          oceanWaveA: raw.slice(40, 80),
          oceanWaveB: raw.slice(80, 120),
          surfBounds: [0, 1, -10.4, 3.9],
          surfSize: [58, 60],
          surfEnabled: 1,
          surfPoolCount: 0,
          surfPool: new Float32Array(16),
        };
    const frames = folder && read(path.join(folder, "inputs.json")).frames;
    const [lanes, cells] = cfg.surfSize;
    const blobs = {
      "ocean-vertices": bin(vertices),
      "ocean-indices": bin(indices),
      "ocean-line": Buffer.alloc(2 * lanes),
      "ocean-atlas": Buffer.alloc(8 * lanes * cells),
    };
    if (folder)
      for (const k of Object.keys(blobs)) {
        const actual = fs.readFileSync(path.join(folder, k));
        if (k === "ocean-vertices" || k === "ocean-indices") assert(actual.equals(blobs[k]), "different grid " + k);
        blobs[k] = actual;
      }
    assert.deepEqual(Array.from(cfg.oceanWaveA), Array.from(raw.slice(40, 80)));
    assert.deepEqual(Array.from(cfg.oceanWaveB), Array.from(raw.slice(80, 120)));
    const tex = {
      createView() {
        return {};
      },
      destroy() {},
    };
    let writes = 0,
      draws = 0;
    const state = new Float32Array(172);
    const device = {
      queue: {
        writeBuffer(b, off, v) {
          assert.equal(off, 0);
          assert(v.byteLength <= b.size);
          if (b.usage === 9) {
            assert.equal(v.byteLength, writes++ ? 144 : 688);
            state.set(v);
          }
        },
        writeTexture({ texture }, bytes, { bytesPerRow }, size) {
          assert.deepEqual(size, texture.size);
          assert.equal(bytes.byteLength, size[0] * size[1] * (texture.format === "r16float" ? 2 : 8));
          assert.equal(bytesPerRow, bytes.byteLength / size[1]);
        },
      },
      createTexture(opt) {
        return { ...tex, ...opt };
      },
      createBuffer(opt) {
        return { ...tex, ...opt };
      },
      createShaderModule(opt) {
        assert.equal(opt.code, oceanWGSL);
      },
      createRenderPipelineAsync(opt) {
        assert.equal(opt.primitive.frontFace, "cw");
        return { getBindGroupLayout() {} };
      },
      createSampler() {},
      createBindGroup() {},
    };
    const encoder = {
      beginRenderPass(desc) {
        assert.equal(desc.depthStencilAttachment.depthLoadOp, "load");
        assert.equal(desc.colorAttachments[0].loadOp, "load");
        return {
          setPipeline() {},
          setBindGroup() {},
          setVertexBuffer() {},
          setIndexBuffer(b, f) {
            assert.equal(f, "uint16");
          },
          drawIndexed(n) {
            assert.equal(n, 153600);
            draws++;
          },
          end() {},
        };
      },
    };
    const sea = await standalone(device, { ...cfg, code: oceanWGSL }, async (k) => blobs[k], tex, tex);
    assert.equal(sea.bytes.total, 688 + Object.values(blobs).reduce((a, b) => a + b.length, 0));
    assert.equal(state[154], cfg.surfPoolCount);
    assert.deepEqual(state.slice(156), Float32Array.from(cfg.surfPool.flat?.() ?? cfg.surfPool));
    const model = new T.Matrix4().fromArray(cfg.model);
    const camera = new T.PerspectiveCamera();
    for (const [i, cmd] of views.entries()) {
      const frame = frames?.[i + 1];
      camera.aspect = frame ? frame.w / frame.h : 16 / 9;
      camera.near = frame?.near ?? 0.1;
      camera.far = frame?.far ?? 300;
      moveCamera(T, camera, cmd);
      sea.encode(encoder, camera);
      const view = frame ? new T.Matrix4().fromArray(frame.view) : camera.matrixWorldInverse;
      assert.deepEqual(state.slice(0, 16), Float32Array.from(view.clone().multiply(model).elements));
      assert.deepEqual(state.slice(16, 32), Float32Array.from(frame?.proj ?? camera.projectionMatrix.elements));
      assert.deepEqual([...state.slice(34, 36)], [1, Math.fround(cfg.pacificTime)]);
    }
    sea.encode(encoder, camera, { time: 4.5, surf: false });
    assert.deepEqual([...state.slice(34, 36)], [0, 4.5]);
    assert.equal(draws, 7);
    assert.equal(writes, 8);
    sea.destroy();
    console.log(
      JSON.stringify({ mode: folder ? "captured" : "mock atlas", triangles: indices.length / 3, poses: views.length, lanes, cells, bytes: sea.bytes })
    );
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
