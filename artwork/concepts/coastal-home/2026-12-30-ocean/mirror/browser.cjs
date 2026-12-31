// Browser-side mirror pass. Geometry, shadow, lighting maps, swash, and sky LUTs
// are shared with the main view. Only view-dependent uniforms and targets differ.
async function makeReflection(device, main, sky, rock, load, sun, config) {
  const { w, h, level } = config;
  const surfaces = await createRock(device, { ...main, w, h, mirror: true }, load, sun, rock);
  const dome = await sky.reflection(surfaces.lit, surfaces.depth);
  const bytes = { ...surfaces.bytes, sky: 288, total: surfaces.bytes.total + 288 };
  return {
    colour: surfaces.lit,
    depth: surfaces.depth,
    bytes,
    encode(enc, camera) {
      const { mirror } = reflectedEye(THREE, camera, level);
      surfaces.encode(enc, mirror, () => {});
      dome.encode(enc, mirror, camera);
    },
    destroy() {
      dome.destroy();
      surfaces.destroy();
    },
  };
}

// Optional evidence only. WebGPU depth24plus cannot be copied to a host buffer,
// so read its actual samples with textureLoad. No output here feeds shading.
async function makeCheck(device, pass) {
  const w = pass.colour.width,
    h = pass.colour.height;
  const U = GPUBufferUsage;
  const draw = await device.createComputePipelineAsync({
    layout: "auto",
    compute: {
      entryPoint: "sampleZ",
      module: device.createShaderModule({
        code: `
 @group(0) @binding(0) var depthTex:texture_depth_2d;
 @group(0) @binding(1) var<storage,read_write> output:array<f32>;
 @compute @workgroup_size(8,8) fn sampleZ(@builtin(global_invocation_id) gid:vec3u){
 let size=textureDimensions(depthTex);
 if(any(gid.xy>=size)){return;}
 output[gid.x+size.x*gid.y]=textureLoad(depthTex,vec2i(gid.xy),0);
 }`,
      }),
    },
  });
  const target = device.createBuffer({ size: w * h * 4, usage: U.STORAGE | U.COPY_SRC });
  const out = device.createBuffer({ size: w * h * 12, usage: U.MAP_READ | U.COPY_DST });
  const bind = device.createBindGroup({
    layout: draw.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: pass.depth.createView({ aspect: "depth-only" }) },
      { binding: 1, resource: { buffer: target } },
    ],
  });
  return {
    encode(enc) {
      const p = enc.beginComputePass();
      p.setPipeline(draw);
      p.setBindGroup(0, bind);
      p.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
      p.end();
      enc.copyBufferToBuffer(target, 0, out, 0, w * h * 4);
      enc.copyTextureToBuffer({ texture: pass.colour }, { buffer: out, offset: w * h * 4, bytesPerRow: w * 8 }, [w, h]);
    },
    async read(put) {
      await out.mapAsync(GPUMapMode.READ);
      const b = out.getMappedRange();
      await put("mirrorz", new Uint8Array(b, 0, w * h * 4));
      await put("mirror", new Uint8Array(b, w * h * 4));
      out.unmap();
    },
    destroy() {
      target.destroy();
      out.destroy();
    },
  };
}

// Keep the world-space dome centred on the original eye, but transform
// vertices, atmosphere height and direction with the reflected camera.
async function reflectedDome(color, z) {
  const pipe = await pipeline(
    config.reflected,
    "sphere",
    "dome",
    "rgba16float",
    3,
    { format: z.format, depthWriteEnabled: false, depthCompare: "equal" },
    { frontFace: "cw", cullMode: "front" }
  );
  const state = new Float32Array(72),
    constants = device.createBuffer({ size: state.byteLength, usage: B.UNIFORM | B.COPY_DST });
  const entries = [...skyResources];
  entries[6] = { buffer: constants };
  const skyGroup = bind(pipe, entries);
  const desc = {
    colorAttachments: [{ view: color.createView(), loadOp: "load", storeOp: "store" }],
    depthStencilAttachment: {
      view: z.createView(),
      ...(z.format === "depth24plus-stencil8" ? { stencilLoadOp: "clear", stencilClearValue: 0, stencilStoreOp: "discard" } : {}),
      depthLoadOp: "load",
      depthStoreOp: "store",
    },
  };
  return {
    encode(encoder, mirror, eye) {
      const radius = (eye.far * 0.85) / 120;
      const inv = mirror.matrixWorldInverse;
      const mat = inv.clone().makeScale(radius, radius, radius).setPosition(eye.position);
      inv.clone().multiply(mat).toArray(state, 0);
      mirror.projectionMatrix.toArray(state, 16);
      mat.toArray(state, 32);
      inv.toArray(state, 48);
      mirror.position.toArray(state, 64);
      state[67] = mirror.far;
      state[68] = Math.min(0.6, Math.max(0.12, (250 - eye.position.y) / 400));
      state[69] = 1;
      q.writeBuffer(constants, 0, state);
      const p = encoder.beginRenderPass(desc);
      p.setPipeline(pipe);
      p.setVertexBuffer(0, vertices);
      p.setIndexBuffer(indices, "uint16");
      p.setBindGroup(0, skyGroup);
      p.drawIndexed(indices.size / 2);
      p.end();
    },
    destroy() {
      constants.destroy();
    },
  };
}
// Reuse the actual GPU views in place of the standalone water test's uploads.
function attach(device, pipe, cfg, beach, buffer) {
  const control = parameters(THREE, cfg);
  const state = buffer(new Float32Array(cfg.block), GPUBufferUsage.UNIFORM);
  const { colour, depth } = beach.mirror;
  const nearest = device.createSampler({ magFilter: "nearest", minFilter: "nearest" });
  const resources = [
    { buffer: state },
    beach.env,
    colour.createView(),
    depth.createView({ aspect: "depth-only" }),
    nearest,
    { buffer: beach.source },
    ...beach.probes.map((x) => ({ buffer: x })),
  ];
  const group = device.createBindGroup({
    layout: pipe.getBindGroupLayout(1),
    entries: resources.map((resource, binding) => ({ binding, resource })),
  });
  return {
    group,
    update(camera) {
      const pose = reflectedEye(THREE, camera, cfg.level);
      const block = control(camera, pose);
      device.queue.writeBuffer(state, 0, block);
    },
  };
}
module.exports = { makeReflection, makeCheck, reflectedDome, attach };
