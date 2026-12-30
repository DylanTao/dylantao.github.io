const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

// All indexed commands use local vertex numbers. Packing their concatenated
// storage leaves firstIndex, baseVertex and all position byte offsets intact.
function packIndices(bytes, compact = true) {
  const words = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  let maxIndex = 0;
  for (let i = 0; i < words.length; i++) if (words[i] > maxIndex) maxIndex = words[i];
  if (!compact || maxIndex > 65535) return { indexFormat: "uint32", maxIndex, data: bytes };
  // mappedAtCreation requires a multiple of four bytes, even for a single triangle.
  const packed = new Uint16Array(words.length + (words.length % 2));
  packed.set(words);
  return { indexFormat: "uint16", maxIndex, data: Buffer.from(packed.buffer) };
}

// Node only. Verify the invariant geometry and extract a compact bank of source state.
// Never read a GL reference, native clip positions, or an earlier rendered shadow.
function prepareSun(dir, frames = [0, 1, 2, 3], archive = path.resolve("artwork/concepts/coastal-home/2026-12-30-sun-depth"), compact = true) {
  const { stage } = require(path.join(archive, "replay.cjs"));
  let source = fs.readFileSync(path.join(archive, "shadow.wgsl"), "utf8").replace(/^\ufeff/, "");
  // Omit only the diagnostic owner output. Preserve the packed z/w and D24 test exactly.
  for (const token of ["@location(1) owner: u32, ", "d.ids.x,"]) {
    assert.equal(source.split(token).length, 2, "Unexpected sun-depth shader shape near " + token);
    source = source.replace(token, "");
  }
  assert(frames.length && frames.every((v) => Number.isSafeInteger(v) && v >= 0), "Expected nonnegative frame indices");
  const fields = ["packets", "lookup", "matrices", "attributes", "positions", "indices"];
  const dynamic = ["packets", "matrices"];
  const rows = [];
  let base;
  for (const i of frames) {
    const f = JSON.parse(fs.readFileSync(path.join(dir, "frame" + i + ".json"), "utf8"));
    assert(f.w === f.h && f.w > 0, "Expected a square sun map in frame " + i);
    assert(f.draws.length > 0 && f.draws.every((d) => d.depthBits === undefined || d.depthBits === 24), "Expected 24-bit shadow depth in frame " + i);
    const t = stage(dir, f);
    if (!base) base = t;
    else {
      assert(t.w === base.w && t.h === base.h, "Shadow extent changed in frame " + i);
      assert.deepEqual(t.commands, base.commands, "Caster order or draw ranges changed in frame " + i);
      for (const k of fields) {
        if (dynamic.includes(k)) assert.equal(t.blobs[k].length, base.blobs[k].length, "Changed " + k + " size in frame " + i);
        else assert(t.blobs[k].equals(base.blobs[k]), "Rebuild the sun bundle for changed " + k + " in frame " + i);
      }
    }
    rows.push(Object.fromEntries(dynamic.map((k) => [k, t.blobs[k]])));
  }
  const blobs = Object.fromEntries(fields.map((k) => ["sun-" + k, base.blobs[k]]));
  const { indexFormat, maxIndex, data } = packIndices(blobs["sun-indices"], compact);
  blobs["sun-indices"] = data;
  const copies = [];
  let stride = 0;
  for (const key of dynamic) {
    const first = base.blobs[key];
    let lo = first.length,
      hi = 0;
    for (const row of rows) {
      const b = row[key];
      if (first.equals(b)) continue;
      let start = 0,
        end = b.length;
      while (start < lo && b.readUInt32LE(start) === first.readUInt32LE(start)) start += 4;
      while (end > hi && b.readUInt32LE(end - 4) === first.readUInt32LE(end - 4)) end -= 4;
      lo = Math.min(lo, start);
      hi = Math.max(hi, end);
    }
    if (lo < hi) {
      copies.push({ key: "sun-" + key, src: stride, dst: lo, size: hi - lo });
      stride += hi - lo;
    }
  }
  const unique = [];
  const offsets = rows.map((row) => {
    const chunk = Buffer.concat(copies.map(({ key, dst, size }) => row[key.slice(4)].subarray(dst, dst + size)));
    let n = unique.findIndex((old) => old.equals(chunk));
    if (n < 0) n = unique.push(chunk) - 1;
    return n * stride;
  });
  if (stride) blobs["sun-state"] = Buffer.concat(unique);
  const buffers = Object.fromEntries(Object.entries(blobs).map(([k, v]) => [k, v.byteLength]));
  const bufferBytes = Object.values(buffers).reduce((sum, n) => sum + n, 0);
  const pixels = base.w * base.h;
  const commands = base.commands.map((c) => [c.pipeline, c.position, c.firstIndex, c.count, c.instances, c.firstInstance]);
  const stats = {
    indexFormat,
    maxIndex,
    width: base.w,
    height: base.h,
    draws: commands.length,
    triangles: Object.values(base.groups).reduce((s, q) => s + q.triangles, 0),
    frameCount: frames.length,
    uniqueStates: unique.length,
    buffers,
    bufferBytes,
    textures: { rgba8unorm: 4 * pixels, depth32float: 4 * pixels },
    textureBytes: 8 * pixels,
    totalBytes: bufferBytes + 8 * pixels,
    initUploadBytes: bufferBytes,
    frameUploadBytes: 0,
    frameCopyBytes: stride,
    frameCopies: copies.length,
  };
  const config = { source, commands, offsets, copies, stats };
  return { config, blobs, stats };
}

// Browser only. No outer bindings: safe to serve as "export " + createSun.toString().
// The caller owns the queue, command encoder, timing, readbacks and device lifetime.
async function createSun(device, config, load) {
  const { source, commands, offsets, copies, stats } = config;
  const { width, height } = stats;
  const { GPUBufferUsage: B, GPUTextureUsage: T, GPUShaderStage: S } = globalThis;
  if (!device || !B || !T) throw Error("Sun pass requires an existing WebGPU device");
  if (device.limits.maxTextureDimension2D < Math.max(width, height)) throw Error("Sun shadow exceeds maxTextureDimension2D");
  const inventory = [];
  let dead = false;
  const keep = (obj) => {
    inventory.push(obj);
    return obj;
  };
  function destroy() {
    if (dead) return;
    dead = true;
    for (const resource of inventory) resource.destroy();
    inventory.length = 0;
  }
  const buffers = {};
  const storage = ["sun-packets", "sun-lookup", "sun-matrices", "sun-attributes"];
  const uses = { "sun-positions": B.VERTEX, "sun-indices": B.INDEX, "sun-state": B.COPY_SRC };
  // Finish loading before allocating resources. Keep failures local and avoid asynchronous
  // partial allocations when one request fails.
  const inputs = await Promise.all(
    Object.entries(stats.buffers).map(async ([key, size]) => {
      if (size > device.limits.maxBufferSize || (storage.includes(key) && size > device.limits.maxStorageBufferBindingSize))
        throw Error("Sun buffer too large: " + key);
      let raw;
      try {
        raw = await load(key);
      } catch (error) {
        throw Error("Could not load " + key + ": " + error.message);
      }
      const bytes = ArrayBuffer.isView(raw) ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength) : new Uint8Array(raw);
      if (bytes.byteLength !== size) throw Error(key + ": expected " + size + " bytes, got " + bytes.byteLength);
      return [key, bytes];
    })
  );
  try {
    for (const [key, bytes] of inputs) {
      const usage = (uses[key] ?? B.STORAGE) | (copies.some((c) => c.key === key) ? B.COPY_DST : 0);
      const buf = keep(device.createBuffer({ size: bytes.byteLength, label: key, usage, mappedAtCreation: true }));
      new Uint8Array(buf.getMappedRange()).set(bytes);
      buf.unmap();
      buffers[key] = buf;
    }
    const module = device.createShaderModule({ label: "Sun depth", code: source });
    const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (errors.length) throw Error("Sun shader: " + errors.map((m) => m.lineNum + ":" + m.linePos + " " + m.message).join("\n"));
    const bgl = device.createBindGroupLayout({
      entries: storage.map((_, binding) => ({
        binding,
        visibility: S.VERTEX | (binding === 0 ? S.FRAGMENT : 0),
        buffer: { type: "read-only-storage" },
      })),
    });
    const bind = device.createBindGroup({
      layout: bgl,
      entries: storage.map((key, binding) => ({ binding, resource: { buffer: buffers[key] } })),
    });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });
    const format = "rgba8unorm",
      depthStencilFormat = "depth32float",
      pipelines = {};
    await Promise.all(
      Array.from(new Set(commands.map((row) => row[0])), async (key) => {
        if (!["none", "cw", "ccw"].includes(key)) throw Error("Unknown sun winding " + key);
        pipelines[key] = await device.createRenderPipelineAsync({
          label: "Sun depth " + key,
          layout,
          vertex: {
            module,
            entryPoint: "vs",
            buffers: [{ arrayStride: 12, attributes: [{ format: "float32x3", offset: 0, shaderLocation: 0 }] }],
          },
          primitive: { frontFace: key === "none" ? "cw" : key, cullMode: key === "none" ? "none" : "back" },
          depthStencil: { format: depthStencilFormat, depthWriteEnabled: true, depthCompare: "less-equal" },
          fragment: { module, entryPoint: "fs", targets: [{ format }] },
        });
      })
    );
    const size = [width, height];
    const texture = keep(
      device.createTexture({ label: "Sun RGBA8, bottom row first", size, format, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING | T.COPY_SRC })
    );
    const view = texture.createView();
    const depth = keep(device.createTexture({ label: "Sun D24 ties", size, format: depthStencilFormat, usage: T.RENDER_ATTACHMENT }));
    const bundleEncoder = device.createRenderBundleEncoder({ label: "Sun casters", colorFormats: [format], depthStencilFormat });
    bundleEncoder.setBindGroup(0, bind);
    bundleEncoder.setIndexBuffer(buffers["sun-indices"], stats.indexFormat);
    let lastPipeline, lastPosition;
    for (const [key, position, index, count, instances, first] of commands) {
      if (key !== lastPipeline) {
        bundleEncoder.setPipeline(pipelines[key]);
        lastPipeline = key;
      }
      if (position !== lastPosition) {
        bundleEncoder.setVertexBuffer(0, buffers["sun-positions"], position);
        lastPosition = position;
      }
      bundleEncoder.drawIndexed(count, instances, index, 0, first);
    }
    const bundles = [bundleEncoder.finish()];
    const descriptor = {
      label: "Sun shadow",
      colorAttachments: [{ view, loadOp: "clear", storeOp: "store", clearValue: [1, 1, 1, 1] }],
      depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthClearValue: 1, depthStoreOp: "discard" },
    };
    // Copy commands live in the caller's timeline. Arbitrary order and several frames
    // in a single submission work without queue.writeBuffer races or CPU readback.
    function encode(encoder, index) {
      if (dead) throw Error("Sun pass already destroyed");
      if (!Number.isInteger(index) || index < 0 || index >= offsets.length)
        throw RangeError("Sun frame index " + index + " outside [0," + offsets.length + ")");
      for (const c of copies) encoder.copyBufferToBuffer(buffers["sun-state"], offsets[index] + c.src, buffers[c.key], c.dst, c.size);
      const pass = encoder.beginRenderPass(descriptor);
      pass.executeBundles(bundles);
      pass.end();
    }
    return { texture, view, encode, destroy, stats };
  } catch (error) {
    destroy();
    throw error;
  }
}

module.exports = { prepareSun, createSun, packIndices };
