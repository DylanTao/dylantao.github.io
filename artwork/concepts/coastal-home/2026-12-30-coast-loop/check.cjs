// CPU contract check. Replays command ordering and verifies buffer bytes, not GPU rendering.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const { prepareSun, createSun, packIndices } = require("./sun.cjs");
const archive = path.resolve(process.argv[3] || "artwork/concepts/coastal-home/2026-12-30-sun-depth");
const { stage } = require(path.join(archive, "replay.cjs"));
const B = { VERTEX: 1, INDEX: 2, STORAGE: 4, COPY_SRC: 8, COPY_DST: 16 },
  T = { COPY_SRC: 1, TEXTURE_BINDING: 2, RENDER_ATTACHMENT: 4 };
const init = vm.runInNewContext("(" + createSun.toString() + ")", {
  GPUBufferUsage: B,
  GPUShaderStage: { VERTEX: 1, FRAGMENT: 2 },
  GPUTextureUsage: T,
});
async function run(dir, indices = [0, 1, 2, 3]) {
  const { stats, blobs, config } = prepareSun(dir, indices, archive);
  const state = {},
    textures = [],
    ops = [];
  let freed = 0,
    loaded = 0;
  const same = (v) => v,
    device = {
      limits: { maxTextureDimension2D: 8192, maxBufferSize: 256 << 20, maxStorageBufferBindingSize: 128 << 20 },
      createBuffer: ({ label, size, usage, mappedAtCreation }) => {
        assert(mappedAtCreation);
        const a = new ArrayBuffer(size);
        return (state[label] = {
          label,
          usage,
          getMappedRange: () => a,
          unmap() {
            this.raw = Buffer.from(a);
          },
          destroy() {
            freed++;
          },
        });
      },
      createTexture: (d) => {
        textures.push(d);
        return {
          ...d,
          createView: () => ({ texture: d }),
          destroy() {
            freed++;
          },
        };
      },
      createShaderModule: ({ code }) => {
        assert(!code.includes("owner: u32") && code.includes("q24(v.clip.z)"));
        return { getCompilationInfo: () => ({ messages: [] }) };
      },
      createBindGroupLayout: same,
      createBindGroup: same,
      createPipelineLayout: same,
      createRenderPipelineAsync: ({ primitive }) => (primitive.cullMode === "none" ? "none" : primitive.frontFace),
      createRenderBundleEncoder: () => ({
        setPipeline(p) {
          this.pipeline = p;
        },
        setBindGroup() {},
        setIndexBuffer(b, format) {
          assert.equal(format, stats.indexFormat);
          assert.equal(b, state["sun-indices"]);
        },
        setVertexBuffer(slot, b, p) {
          assert.equal(b, state["sun-positions"]);
          this.pos = p;
        },
        drawIndexed(count, instances, first, base, instance) {
          assert.equal(base, 0);
          ops.push([this.pipeline, this.pos, first, count, instances, instance]);
        },
        finish() {
          return ops;
        },
      }),
    };
  await assert.rejects(() => init(device, config, () => new Uint8Array()), /expected/);
  const sun = await init(device, JSON.parse(JSON.stringify(config)), (key) => {
    loaded += blobs[key].length;
    return blobs[key];
  });
  assert.equal(loaded, stats.initUploadBytes);
  assert.equal(sun.texture.usage, T.COPY_SRC | T.TEXTURE_BINDING | T.RENDER_ATTACHMENT);
  assert.equal(textures.length, 2);
  assert.equal(
    textures.reduce((s, d) => s + d.size[0] * d.size[1] * 4, 0),
    stats.textureBytes
  );
  assert.equal(
    Object.values(state).reduce((s, b) => s + b.raw.length, 0),
    stats.bufferBytes
  );
  assert.deepEqual(ops, config.commands);
  let copies = 0,
    copyBytes = 0,
    passes = 0;
  const encoder = {
    copyBufferToBuffer(from, a, to, b, n) {
      assert(from.usage & B.COPY_SRC);
      assert(to.usage & B.COPY_DST);
      assert.equal((a | b | n) & 3, 0);
      assert.equal(from.raw.copy(to.raw, b, a, a + n), n);
      copies++;
      copyBytes += n;
    },
    beginRenderPass(desc) {
      assert.equal(desc.colorAttachments[0].view, sun.view);
      return {
        executeBundles(b) {
          assert.equal(b[0], ops);
        },
        end() {
          passes++;
        },
      };
    },
  };
  assert.throws(() => sun.encode(encoder, -1), /Sun frame index/);
  assert.throws(() => sun.encode(encoder, indices.length), /Sun frame index/);
  const order = indices.length === 1 ? [0, 0] : [2, 0, 3, 1, 3, 0, 0, 1];
  const cache = {};
  for (const j of order) {
    sun.encode(encoder, j);
    const i = indices[j];
    if (!cache[i]) {
      const frame = JSON.parse(fs.readFileSync(path.join(dir, "frame" + i + ".json")));
      const t = stage(dir, frame);
      cache[i] = { packets: t.blobs.packets, matrices: t.blobs.matrices };
      const raw = state["sun-indices"].raw;
      const original = t.blobs.indices;
      const unpacked =
        stats.indexFormat === "uint32" ? raw : Buffer.from(new Uint32Array(new Uint16Array(raw.buffer, raw.byteOffset, original.length / 4)).buffer);
      assert(unpacked.equals(original), "Index mismatch at pose " + i);
      assert.equal(stats.indexFormat, "uint16");
      for (const key of ["positions", "attributes", "lookup"]) assert(state["sun-" + key].raw.equals(t.blobs[key]), key + " mismatch in " + i);
    }
    for (const [key, b] of Object.entries(cache[i])) assert(state["sun-" + key].raw.equals(b), key + " mismatch in " + i);
  }
  assert.equal(passes, order.length);
  assert.equal(copies, stats.frameCopies * passes);
  assert.equal(copyBytes, stats.frameCopyBytes * passes);
  sun.destroy();
  sun.destroy();
  assert.equal(freed, Object.keys(state).length + textures.length);
  assert.throws(() => sun.encode(encoder, 0), /destroyed/);
  return { folder: path.basename(dir), indices, order, stats, freed, passes, copies, copyBytes };
}
(async () => {
  const small = packIndices(Buffer.from(new Uint32Array([0, 1, 65535]).buffer));
  assert.equal(small.indexFormat, "uint16");
  assert.deepEqual([...new Uint16Array(small.data.buffer)], [0, 1, 65535, 0]);
  const full = Buffer.from(new Uint32Array([1, 65536, 2]).buffer);
  const wide = packIndices(full);
  assert.equal(wide.indexFormat, "uint32");
  assert.equal(wide.data, full);
  const root = process.argv[2];
  const results = [];
  for (const folder of ["aligned", "large"]) results.push(await run(path.join(root, folder)));
  results.push(await run(path.join(root, "aligned"), [2]));
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
