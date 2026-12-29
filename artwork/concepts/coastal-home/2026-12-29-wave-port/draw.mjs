import { geometry, state, constants, vs, fs } from "./surface.mjs";

// Isolate both backends from the swap chain. One indexed draw, changing inputs, one readback per batch.
function webgl({ vertices, indices, w, h, diagnostic, debug }) {
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
  const name = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (/swiftshader|llvmpipe/i.test(name)) throw Error(name);
  const program = gl.createProgram();
  function stage(type, code) {
    const part = gl.createShader(type);
    gl.shaderSource(part, code);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
  }
  const v = diagnostic ? vs.replace("out vec2 p;", "flat out int face;out vec2 p;").replace("p=point.xz;", "face=gl_VertexID/3;p=point.xz;") : vs;
  const f = diagnostic
    ? fs.replace("in vec2 p;", "flat in int face;in vec2 p;").replace("vec3(1./2.2)),1.);", "vec3(1./2.2)),1.);rgba.gb=vec2(face&255,face>>8)/255.;")
    : fs;
  stage(gl.VERTEX_SHADER, v);
  stage(gl.FRAGMENT_SHADER, debug ? f.replace("vec2(face&255,face>>8)/255.", debug[0]) : f);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  for (const [target, format] of [
    [gl.COLOR_ATTACHMENT0, gl.RGBA8],
    [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
  ]) {
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, target, gl.RENDERBUFFER, buffer);
  }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("framebuffer");
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DITHER);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  for (const [target, array] of [
    [gl.ARRAY_BUFFER, vertices],
    [gl.ELEMENT_ARRAY_BUFFER, indices],
  ]) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, array, gl.STATIC_DRAW);
  }
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const key = gl.getActiveUniform(program, i).name.replace("[0]", "");
    u[key] = gl.getUniformLocation(program, key);
  }
  gl.uniform1i(u.oceanWaveCount, 10);
  gl.uniform1i(u.oceanRippleCount, 12);
  const pixel = new Uint8Array(4);
  return {
    name,
    depth: gl.getParameter(gl.DEPTH_BITS),
    async batch(frames, full) {
      for (const data of frames) {
        gl.uniformMatrix4fv(u.projection, false, data, 0, 16);
        gl.uniform4fv(u.eyeTime, data, 16, 4);
        gl.uniform2fv(u.oceanWindTurn, data, 20, 2);
        gl.uniform2fv(u.oceanWindOrigin, data, 22, 2);
        gl.uniform4fv(u.coastWindState, data, 24, 4);
        gl.uniform1f(u.coastWindClock, data[19]);
        gl.uniform1fv(u.oceanWaveScale, data, 28, 10);
        gl.uniform4fv(u.oceanWaveA, data, 40, 40);
        gl.uniform4fv(u.oceanWaveB, data, 80, 40);
        gl.uniform4fv(u.oceanRippleA, data, 120, 48);
        gl.uniform4fv(u.oceanRippleB, data, 168, 48);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, indices.length, diagnostic ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      }
      const dst = full ? new Uint8Array(w * h * 4) : pixel;
      gl.readPixels(0, 0, full ? w : 1, full ? h : 1, gl.RGBA, gl.UNSIGNED_BYTE, dst);
      if (gl.getError() || gl.isContextLost()) throw Error("WebGL draw failed");
      if (full) {
        const flip = new Uint8Array(dst.length);
        for (let y = 0; y < h; y++) flip.set(dst.subarray(4 * w * y, 4 * w * (y + 1)), 4 * w * (h - y - 1));
        return flip;
      }
    },
  };
}

// The WebGPU pass and readback follow the cliff-light probe. Submit each state before rewriting its uniform buffer.
async function webgpu({ vertices, indices, w, h, shader, diagnostic, debug }) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware WebGPU required");
  const name = adapter.info.vendor + " " + adapter.info.architecture;
  const device = await adapter.requestDevice();
  device.addEventListener("uncapturederror", (e) => {
    throw e.error;
  });
  const { queue } = device,
    B = GPUBufferUsage,
    U = GPUTextureUsage;
  function buffer(data, usage) {
    const b = device.createBuffer({ size: data.byteLength, usage: usage | B.COPY_DST });
    queue.writeBuffer(b, 0, data);
    return b;
  }
  const vb = buffer(vertices, B.VERTEX),
    ib = buffer(indices, B.INDEX),
    ub = buffer(new Float32Array(216), B.UNIFORM);
  if (diagnostic)
    shader = shader
      .replace("@location(1) world: vec3f,", "@location(1) world: vec3f,@location(2) @interpolate(flat) face: u32,")
      .replace("fn waves(", "fn waves(@builtin(vertex_index) vertex: u32,")
      .replace("Surface(clip,point.xz,world)", "Surface(clip,point.xz,world,vertex/3u)")
      .replace("vec3f(1./2.2)),1.);", "vec3f(1./2.2)).r,f32(in.face&255u)/255.,f32(in.face>>8u)/255.,1.);");
  if (debug) shader = shader.replace("f32(in.face&255u)/255.,f32(in.face>>8u)/255.", debug[1]);
  const module = device.createShaderModule({ code: shader });
  const log = await module.getCompilationInfo();
  if (log.messages.length) throw Error(log.messages.map((m) => m.lineNum + " " + m.message).join("\n"));
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module,
      entryPoint: "waves",
      buffers: [{ arrayStride: 12, attributes: [{ format: "float32x3", shaderLocation: 0, offset: 0 }] }],
    },
    fragment: { module, entryPoint: "pacific", targets: [{ format: "rgba8unorm" }] },
    depthStencil: { format: "depth24plus", depthCompare: "less-equal", depthWriteEnabled: true },
  });
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
  const target = device.createTexture({ format: "rgba8unorm", size: [w, h], usage: U.RENDER_ATTACHMENT | U.COPY_SRC });
  const depth = device.createTexture({ format: "depth24plus", size: [w, h], usage: U.RENDER_ATTACHMENT });
  const pass = {
    colorAttachments: [{ view: target.createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
    depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
  };
  const read = (size) => device.createBuffer({ size, usage: B.COPY_DST | B.MAP_READ });
  const pixel = read(4);
  return {
    name,
    depth: "depth24plus",
    async batch(frames, full) {
      let enc;
      for (const frame of frames) {
        queue.writeBuffer(ub, 0, frame);
        enc = device.createCommandEncoder();
        const p = enc.beginRenderPass(pass);
        p.setPipeline(pipeline);
        p.setBindGroup(0, bind);
        p.setVertexBuffer(0, vb);
        p.setIndexBuffer(ib, diagnostic ? "uint32" : "uint16");
        p.drawIndexed(indices.length);
        p.end();
        queue.submit([enc.finish()]);
      }
      enc = device.createCommandEncoder();
      const dst = full ? read(w * h * 4) : pixel;
      enc.copyTextureToBuffer({ texture: target }, full ? { buffer: dst, bytesPerRow: w * 4 } : { buffer: dst }, full ? [w, h] : [1, 1]);
      queue.submit([enc.finish()]);
      await dst.mapAsync(GPUMapMode.READ);
      const out = full ? new Uint8Array(dst.getMappedRange().slice(0)) : null;
      dst.unmap();
      if (full) dst.destroy();
      return out;
    },
  };
}

async function sha256(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, "0")).join("");
}

const round = (x) => Math.round(x * 1e6) / 1e6;
function stats(times) {
  const sorted = times.slice().sort((a, b) => a - b);
  return {
    median: round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2),
    p95: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    samples: times.map(round),
  };
}
async function measure(api, opts, frames, pilot) {
  let at = performance.now();
  const renderer = await (api === "gpu" ? webgpu : webgl)(opts);
  await renderer.batch([frames[0]]);
  const first = round(performance.now() - at);
  await renderer.batch(frames.slice(0, 16));
  const warm = [],
    serial = [];
  function trajectory(i, n) {
    return Array.from({ length: n }, (_, j) => frames[(i * 8 + j) % frames.length]);
  }
  for (let i = 0; i < (pilot ? 4 : 24); i++) {
    for (const n of i % 2 ? [1, 8] : [8, 1]) {
      const input = trajectory(i, n);
      at = performance.now();
      await renderer.batch(input);
      (n === 1 ? serial : warm).push((performance.now() - at) / n);
    }
  }
  return { renderer, timing: { api, device: renderer.name, depth: renderer.depth, first, warm: stats(warm), serial: stats(serial) } };
}

function compare(gl, gpu, prev, err, w) {
  let peakAt = 0;
  const pixels = gl.length / 4;
  let covered = 0,
    miss = 0,
    sum = 0,
    peak = 0,
    over = 0,
    movement = 0,
    temporal = 0,
    tPeak = 0,
    tOver = 0;
  for (let i = 0; i < gl.length; i += 4) {
    if (gl[i + 3] && gpu[i + 3]) covered++;
    if (gl[i + 3] !== gpu[i + 3]) miss++;
    let max = 0,
      tMax = 0;
    for (let j = i; j < i + 3; j++) {
      const d = Math.abs(gl[j] - gpu[j]);
      max = Math.max(max, d);
      sum += d;
      if (prev) {
        const a = gl[j] - prev.gl[j],
          b = gpu[j] - prev.gpu[j];
        temporal += Math.abs(a - b);
        movement += Math.abs(a);
        tMax = Math.max(tMax, Math.abs(a - b));
      }
    }
    if (err) {
      err[i] = max * 72;
      err[i + 1] = max * 23;
      err[i + 2] = max * 8;
      err[i + 3] = 255;
    }
    if (max > peak) peakAt = i;
    peak = Math.max(peak, max);
    tPeak = Math.max(tPeak, tMax);
    if (max > 2) over++;
    if (tMax > 4) tOver++;
  }
  return {
    covered,
    miss,
    at: [(peakAt / 4) % w, Math.floor(peakAt / 4 / w)],
    gl: [...gl.subarray(peakAt, peakAt + 3)],
    gpu: [...gpu.subarray(peakAt, peakAt + 3)],
    mae: round(sum / (3 * pixels)),
    peak,
    over,
    ...(prev && { motion: round(movement / (3 * pixels)), deltaMae: round(temporal / (3 * pixels)), deltaPeak: tPeak, deltaOver: tOver }),
  };
}

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { alpha: false });
}

function pictures(w, h) {
  const original = canvas(w, h),
    thumb = canvas(640, 360),
    sheet = canvas(1440, 3 * 270 + 50);
  sheet.fillStyle = "#12222b";
  sheet.fillRect(0, 0, 1440, 860);
  sheet.fillStyle = "#f5f3eb";
  sheet.font = "bold 18px Arial";
  ["WebGL 2", "WebGPU", "Peak RGB difference   ·   1 level = 72 red"].forEach((label, i) => sheet.fillText(label, 14 + i * 480, 31));
  async function row(gl, gpu, err, index, id) {
    const entries = { gl, gpu, err };
    for (const [column, [api, data]] of Object.entries(entries).entries()) {
      original.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), w, h), 0, 0);
      sheet.drawImage(original.canvas, column * 480, 50 + 270 * index, 480, 270);
      if (api !== "err") await window.capture(id + "-" + api + ".png", original.canvas.toDataURL().split(",")[1]);
    }
  }
  async function frame(gl, gpu, err, id) {
    const strip = canvas(3 * 640, 360);
    for (const [i, data] of [gl, gpu, err].entries()) {
      original.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), w, h), 0, 0);
      thumb.drawImage(original.canvas, 0, 0, 640, 360);
      strip.drawImage(thumb.canvas, 640 * i, 0);
    }
    await window.capture("motion-" + String(id).padStart(2, "0") + ".jpg", strip.canvas.toDataURL("image/jpeg", 0.97).split(",")[1]);
  }
  return { row, frame, save: () => window.capture("sheet.webp", sheet.canvas.toDataURL("image/webp", 0.96).split(",")[1]) };
}

export async function run({ w, order, pilot, shader }) {
  const mesh = await geometry(),
    h = (w * 9) / 16;
  const opts = { ...mesh, w, h, shader: constants() + shader };
  const frames = Array.from({ length: 49 }, (_, i) => state(i / 48));
  const engines = {},
    timings = [],
    records = [];
  for (const api of order) {
    const { renderer, timing } = await measure(api, opts, frames, pilot);
    engines[api] = renderer;
    timings.push(timing);
  }
  const shots = pictures(w, h);
  let prev;
  const sequence = w === 1280 && !pilot;
  const checkpoints = sequence ? frames.map((_, i) => i) : [0, 24, 48];
  const err = new Uint8ClampedArray(w * h * 4);
  async function pair(data, id) {
    const gl = await engines.gl.batch([data], true),
      gpu = await engines.gpu.batch([data], true);
    const report = compare(gl, gpu, prev, err, w);
    records.push({ id, ...report });
    prev = { gl, gpu };
    if (id % 24 === 0) await shots.row(gl, gpu, err, id / 24, id);
    if (sequence && order[0] === "gl" && Number.isInteger(id)) await shots.frame(gl, gpu, err, id);
  }
  for (const i of checkpoints) await pair(frames[i], i);
  await shots.save();
  // Fix the camera and change only time. Then hold both fixed and change the wind.
  prev = undefined;
  await pair(state(0.5, 22), "anchor");
  await pair(state(0.5, 22.25), "time");
  await pair(state(0.5, 22.25, 300), "wind");
  const field = (k) => records.map((r) => r[k]).filter((x) => x !== undefined);
  const max = (k) => Math.max(...field(k)),
    min = (k) => Math.min(...field(k));
  const summary = {
    worst: records.find((x) => x.peak === max("peak")),
    pairs: records.length,
    minCoverage: min("covered") / (w * h),
    maxMiss: max("miss"),
    maxMae: max("mae"),
    peak: max("peak"),
    maxOver: max("over"),
    fractionOver: round(max("over") / (w * h)),
    minMotion: min("motion"),
    maxDeltaMae: max("deltaMae"),
    deltaPeak: max("deltaPeak"),
    maxDeltaOver: max("deltaOver"),
    timeOnly: records.at(-2).motion,
    windOnly: records.at(-1).motion,
    pass:
      min("covered") === w * h &&
      max("miss") === 0 &&
      max("mae") < 0.1 &&
      max("over") / (w * h) < 0.001 &&
      max("deltaMae") < 0.2 &&
      max("deltaOver") / (w * h) < 0.002 &&
      min("motion") > 1,
  };
  const inputs = {
    positions: await sha256(mesh.vertices),
    indices: await sha256(mesh.indices),
    states: await sha256(new Float32Array(frames.flatMap((d) => [...d]))),
    vs: await sha256(new TextEncoder().encode(vs)),
    fs: await sha256(new TextEncoder().encode(fs)),
    wgsl: await sha256(new TextEncoder().encode(opts.shader)),
  };
  return {
    w,
    h,
    inputs,
    vertices: mesh.vertices.length / 3,
    triangles: mesh.indices.length / 3,
    buffers: { positions: mesh.vertices.byteLength, indices: mesh.indices.byteLength, state: frames[0].byteLength, color: w * h * 4 },
    timings,
    records,
    summary,
  };
}

// Forensic replay of the worst frame in each size. Preserve the original red channel and
// write the source triangle's 16-bit index into green and blue. Expand the indexed grid
// for this replay only, so every vertex on a face has its face ID.
export async function diagnose({ w, shader, id, at }) {
  const mesh = await geometry(),
    h = (w * 9) / 16;
  const vertices = new Float32Array(mesh.indices.length * 3);
  for (const [i, j] of mesh.indices.entries()) vertices.set(mesh.vertices.subarray(j * 3, j * 3 + 3), 3 * i);
  const indices = Uint32Array.from(mesh.indices, (_, i) => i);
  const options = { w, h, vertices, indices, shader: constants() + shader, diagnostic: true };
  const frame = [typeof id === "number" ? state(id / 48) : state(0.5, id === "anchor" ? 22 : 22.25, id === "wind" ? 300 : 975)];
  const gl = await webgl(options).batch(frame, true);
  const gpu = await (await webgpu(options)).batch(frame, true);
  const face = (data, i) => data[i + 1] + 256 * data[i + 2];
  let mismatchedIDs = 0,
    redOver = 0,
    redOverWithDifferentID = 0,
    peakSame = 0;
  for (let i = 0; i < gl.length; i += 4) {
    const mismatch = face(gl, i) !== face(gpu, i);
    const delta = Math.abs(gl[i] - gpu[i]);
    if (mismatch) mismatchedIDs++;
    else peakSame = Math.max(peakSame, delta);
    if (delta > 2) {
      redOver++;
      if (mismatch) redOverWithDifferentID++;
    }
  }
  const i = (w * at[1] + at[0]) * 4;
  const inspect = (data) => {
    const tri = face(data, i);
    return { red: data[i], triangle: tri, originalIndices: [...mesh.indices.subarray(tri * 3, tri * 3 + 3)] };
  };
  const samples = {};
  if (w === 1280) {
    for (const [name, debug] of Object.entries({
      position: ["fract(p)", "fract(in.p)"],
      ripple: [".5+.5*ripple.xy", ".5+.5*ripple.xy"],
      footprint: ["vec2(footprint*10.,ripple.z*10.)", "vec2f(footprint*10.,ripple.z*10.)"],
      phase: [
        "vec2(seaNoise(p*1.11111111111111),seaNoise(vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y)*1.54320987654321+41.))",
        "vec2f(seaNoise(in.p*BEND0),seaNoise(vec2f(.8*in.p.x-.6*in.p.y,.6*in.p.x+.8*in.p.y)*BEND1+41.))",
      ],
      normal: [".5+.5*n.xz", ".5+.5*n.xz"],
    })) {
      const a = await webgl({ ...options, debug }).batch(frame, true);
      const b = await (await webgpu({ ...options, debug })).batch(frame, true);
      samples[name] = [[...a.subarray(i, i + 3)], [...b.subarray(i, i + 3)]];
    }
  }
  return { samples, w, id, at, gl: inspect(gl), gpu: inspect(gpu), mismatchedIDs, redOver, redOverWithDifferentID, peakSame };
}
