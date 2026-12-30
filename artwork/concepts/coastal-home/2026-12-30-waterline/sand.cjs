// Both opaque sand meshes are in world space. Positions and indices only.
const assert = require("node:assert/strict");
function appendSand(get, add, views) {
  const { frames } = JSON.parse(get("inputs.json"));
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  assert.equal(frames.length, views.length + 1);
  for (const [i, frame] of frames.entries()) {
    assert.deepEqual(frame.order, [1, 2, 3, 4, 5, 12, 6, 7, 8, 9, 10, 11, 13, 14]);
    if (i > 0) assert.deepEqual(frame.pose, views[i - 1]);
    for (const [j, draw] of frame.sand.entries()) {
      assert.deepEqual(draw.model, identity);
      assert.deepEqual(draw.modelView, frame.view.map(Math.fround));
      assert(draw.depthTest && draw.depthWrite && draw.side === 2 && draw.type === 5123);
      assert.equal(draw.id, 13 + j);
    }
  }
  for (const draw of frames[0].sand) {
    const v = get(draw.id + "-position");
    const idx = get(draw.id + "-idx");
    assert.equal(idx.length, draw.count * 4);
    assert.equal(v.length % 12, 0);
    const source = new Uint32Array(idx.buffer, idx.byteOffset, idx.length / 4);
    const packed = Uint16Array.from(source);
    for (let i = 0; i < source.length; i++) assert(source[i] === packed[i] && source[i] < v.length / 12);
    add(draw.id + "-position", v);
    add(draw.id + "-idx", Buffer.from(packed.buffer));
  }
}
async function createSand(device, load, rock) {
  const shader = device.createShaderModule({
    code: `
struct Camera { view: mat4x4f, projection: mat4x4f }
@group(0) @binding(0) var<uniform> camera:Camera;
struct Point { @builtin(position) position:vec4f, @location(0) @interpolate(flat) owner:u32 }
@vertex fn vs(@location(0) p:vec3f,@builtin(instance_index) surface:u32)->Point {
 let eye=camera.view*vec4f(p,1.);
 let q=camera.projection*eye;
 return Point(vec4f(q.x,-q.y,.5*(q.z+q.w),q.w),surface);
}
@fragment fn fs(inPoint:Point)->@location(0) vec4f {
 return vec4f(0.,0.,0.,f32(inPoint.owner));
}`,
  });
  const pipe = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module: shader, entryPoint: "vs", buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }] }] },
    fragment: { module: shader, entryPoint: "fs", targets: [{ format: "rgba32float" }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  const B = GPUBufferUsage;
  const state = device.createBuffer({ size: 128, usage: B.UNIFORM | B.COPY_DST });
  const group = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: state } }] });
  const data = new Float32Array(32);
  const attachments = {
    colorAttachments: [{ view: rock.lit.createView(), loadOp: "load", storeOp: "store" }],
    depthStencilAttachment: { view: rock.depth.createView(), depthLoadOp: "load", depthStoreOp: "store" },
  };
  const buffers = [state];
  async function make(k, usage) {
    const bytes = await load(k);
    const b = device.createBuffer({ size: bytes.length, usage, mappedAtCreation: true });
    new Uint8Array(b.getMappedRange()).set(bytes);
    b.unmap();
    buffers.push(b);
    return b;
  }
  const parts = [];
  for (const id of [13, 14]) {
    const vertices = await make(id + "-position", B.VERTEX);
    const index = await make(id + "-idx", B.INDEX);
    parts.push({ vertices, index, id });
  }
  return {
    bytes: buffers.reduce((n, b) => n + b.size, 0),
    encode(encoder, camera) {
      camera.matrixWorldInverse.toArray(data, 0);
      camera.projectionMatrix.toArray(data, 16);
      device.queue.writeBuffer(state, 0, data);
      const p = encoder.beginRenderPass(attachments);
      p.setPipeline(pipe);
      p.setBindGroup(0, group);
      for (const { vertices, index, id } of parts) {
        p.setVertexBuffer(0, vertices);
        p.setIndexBuffer(index, "uint16");
        p.drawIndexed(index.size / 2, 1, 0, 0, id);
      }
      p.end();
    },
    destroy() {
      for (const b of buffers) b.destroy();
    },
  };
}
module.exports = { appendSand, createSand };
