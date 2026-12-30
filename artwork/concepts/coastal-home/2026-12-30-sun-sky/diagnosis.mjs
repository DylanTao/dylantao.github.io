// Paired raw coverage and distance audit. No colour measurements feed the reconstruction.
export async function diagnose({ cover, dome, glsl }) {
  const inputs = {};
  const get = async (name, Type = Float32Array) => (inputs[name] ??= new Type(await (await fetch(name)).arrayBuffer()));
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware required");
  const device = await adapter.requestDevice(),
    q = device.queue;
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
  if (!gl.getExtension("EXT_color_buffer_float")) throw Error("RGBA float unavailable");
  const glTex = (w, h, v, full = false) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, full ? gl.RGBA32F : gl.RGBA16F, w, h, 0, gl.RGBA, full ? gl.FLOAT : gl.HALF_FLOAT, v);
    for (const p of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, full ? gl.NEAREST : gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  };
  const wgTex = (w, h, v, full = false) => {
    const t = device.createTexture({
      size: [w, h],
      format: full ? "rgba32float" : "rgba16float",
      usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    if (v) q.writeTexture({ texture: t }, v, { bytesPerRow: w * 8 }, [w, h]);
    return t;
  };
  const glShader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, "#version 300 es\nprecision highp float;\n" + src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const wgBuf = (v, usage = GPUBufferUsage.UNIFORM) => {
    const b = device.createBuffer({ size: v.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
    q.writeBuffer(b, 0, v);
    return b;
  };
  const glInput = [],
    wgInput = [];
  const p = await get("params");
  const results = {};
  for (const name of ["ground", "canopy", "ray"]) {
    const ray = name === "ray",
      vert = await get(ray ? "vertices" : name),
      idx = await get(ray ? "indices" : name + "Index", Uint32Array),
      mv = await get(ray ? "faces" : "project");
    const width = ray ? 768 : 640,
      height = ray ? 512 : 464;
    const wg = wgTex(width, height, null, ray),
      gt = glTex(width, height, null, ray);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gt, 0);
    if (!ray) {
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    } else gl.disable(gl.DEPTH_TEST);
    const program = gl.createProgram();
    const vertex =
      "uniform mat4 projectionMatrix,viewMatrix;layout(location=0) in vec4 pt;out vec4 locationP;void main(){locationP=pt;gl_Position=projectionMatrix*viewMatrix*vec4(pt.xyz,1.0);" +
      (ray ? "gl_Position.z=gl_Position.w;" : "") +
      "}";
    const fragment =
      "in vec4 locationP;out vec4 color;\n" +
      (ray
        ? glsl +
          "\nuniform vec3 cameraPosition;void main(){ vec3 d=normalize(locationP.xyz);float heightKm=0.001*max(1.0,cameraPosition.y+7.35);float dip=sqrt(2.0*heightKm/ATMO_BOTTOM);float b=(ATMO_BOTTOM+heightKm)*d.y,c=heightKm*(2.0*ATMO_BOTTOM+heightKm);float seaKm=d.y>=-dip?60.0:-b-sqrt(max(b*b-c,0.0));float t=farMarch(cameraPosition,d,seaKm*1000.,0.);color=vec4(seaKm*1000.,t,d.y,t>0.?1.:0.); }"
        : "void main(){color=vec4(locationP.y,locationP.w,0.,1.);}");
    gl.attachShader(program, glShader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, glShader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for (const [target, v] of [
      [gl.ARRAY_BUFFER, vert],
      [gl.ELEMENT_ARRAY_BUFFER, idx],
    ]) {
      gl.bindBuffer(target, gl.createBuffer());
      gl.bufferData(target, v, gl.STATIC_DRAW);
    }
    gl.vertexAttribPointer(0, ray ? 3 : 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    if (ray) {
      const loc = (k) => gl.getUniformLocation(program, k);
      glInput.push(glTex(320, 320, await get("region", Uint16Array)));
      wgInput.push(wgTex(320, 320, await get("region", Uint16Array)));
      for (const [unit, t] of glInput.entries()) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(loc(["farNear", "farCanopy", "farMap"][unit]), unit);
      }
      gl.uniform4fv(loc("farNearBounds"), p.slice(32, 36));
      gl.uniform4fv(loc("farParams"), p.slice(36, 40));
      gl.uniform1f(loc("farSteps"), 128);
    }
    const src = ray ? dome.slice(0, dome.indexOf(" var len=s.direct.w;")) + " return vec4f(dist,hit,d.y,select(0.,1.,hit>0.));\n}" : cover;
    const module = device.createShaderModule({ code: src });
    const err = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (err.length) throw Error(err.map((e) => e.lineNum + ":" + e.message).join("\n"));
    const pipeline = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: {
        module,
        entryPoint: ray ? "sphere" : "canopy",
        buffers: [{ arrayStride: ray ? 12 : 16, attributes: [{ shaderLocation: 0, offset: 0, format: ray ? "float32x3" : "float32x4" }] }],
      },
      fragment: { module, entryPoint: ray ? "dome" : "highest", targets: [{ format: ray ? "rgba32float" : "rgba16float" }] },
      depthStencil: ray ? undefined : { format: "depth24plus", depthCompare: "less-equal", depthWriteEnabled: true },
    });
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: wg.createView(), loadOp: "clear", storeOp: "store" }],
      depthStencilAttachment: ray
        ? undefined
        : {
            view: device.createTexture({ size: [width, height], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT }).createView(),
            depthLoadOp: "clear",
            depthClearValue: 1,
            depthStoreOp: "discard",
          },
    });
    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, wgBuf(vert, GPUBufferUsage.VERTEX));
    pass.setIndexBuffer(wgBuf(idx, GPUBufferUsage.INDEX), "uint32");
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const base = ray
      ? [
          { binding: 0, resource: { buffer: wgBuf(p) } },
          { binding: 1, resource: device.createSampler({ minFilter: "linear", magFilter: "linear" }) },
          { binding: 3, resource: wgInput[0].createView() },
          { binding: 5, resource: wgInput[2].createView() },
        ]
      : [];
    for (let i = 0; i < (ray ? 6 : 1); i++) {
      const x = (i % 3) * 256,
        y = i < 3 ? 0 : 256,
        w = ray ? 256 : width,
        h = ray ? 256 : height;
      gl.viewport(x, y, w, h);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, "projectionMatrix"), false, mv.slice(32 * i + 16, 32 * i + 32));
      gl.uniformMatrix4fv(gl.getUniformLocation(program, "viewMatrix"), false, mv.slice(32 * i, 32 * i + 16));
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
      const entries = base.concat({ binding: ray ? 6 : 0, resource: { buffer: wgBuf(mv.slice(32 * i, 32 * i + 32)) } });
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
      pass.setViewport(x, y, w, h, 0, 1);
      pass.setScissorRect(x, y, w, h);
      pass.drawIndexed(idx.length);
    }
    pass.end();
    const stride = width * (ray ? 16 : 8);
    const read = device.createBuffer({ size: height * stride, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    enc.copyTextureToBuffer({ texture: wg }, { buffer: read, bytesPerRow: stride }, [width, height]);
    q.submit([enc.finish()]);
    const gs = new Float32Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, gs);
    if (gl.getError() !== gl.NO_ERROR) throw Error("WebGL failed at " + name);
    await read.mapAsync(GPUMapMode.READ);
    const ws = ray ? new Float32Array(read.getMappedRange()) : new Float16Array(read.getMappedRange());
    const stats = Array.from({ length: 4 }, () => ({ peak: 0, changed: 0, over: 0 })),
      sample = [];
    let near = 0,
      deep = 0,
      sea = 0;
    for (let i = 0; i < gs.length; i++) {
      const q = i % 4,
        delta = Math.abs(gs[i] - ws[i]);
      stats[q].peak = Math.max(stats[q].peak, delta);
      stats[q].changed += Number(delta > 0);
      stats[q].over += Number(delta > 1 / 1024);
      if ((q === 3 && delta > 0) || (!ray && q === 0 && delta > 0)) {
        const x = (i >> 2) % width,
          y = Math.floor(i / 4 / width);
        if (ray && gs[i - 3] !== ws[i - 3]) sea++;
        if (ray ? gs[i - 3] < 100 : Math.hypot(((x + 0.5) / width) * 1420 - 680, 700 - ((y + 0.5) / height) * 1030) < 100) near++;
        else deep++;
        if (sample.length < 4) sample.push({ x, y, gl: [...gs.slice(i - q, i - q + 4)], gpu: [...ws.slice(i - q, i - q + 4)] });
      }
    }
    read.unmap();
    if (!ray) {
      glInput.push(gt);
      wgInput.push(wg);
    }
    results[name] = { stats, sample, near, deep, sea };
  }
  device.destroy();
  return results;
}
