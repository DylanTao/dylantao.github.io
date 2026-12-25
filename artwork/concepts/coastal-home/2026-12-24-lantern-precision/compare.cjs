// Compare two position streams in the December 14 viewer without changing the live home.
const { chromium } = require("playwright");
const { mkdirSync, writeFileSync } = require("node:fs");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

const output = resolve(__dirname, "../../../../.jekyll-cache/visual-qa/lantern-precision");
const fixture = resolve(__dirname, "../2026-12-14-splats/lab.html");

async function study() {
  // The original lab exposes its camera, points and software rasterizer as script globals.
  select(1);
  await document.fonts.ready;
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const original = Float32Array.from(shade.flatMap((s) => s.p));
  const lo = new Float32Array(3).fill(Infinity);
  const span = new Float32Array(3).fill(-Infinity);
  original.forEach((x, i) => {
    const axis = i % 3;
    lo[axis] = Math.min(lo[axis], x);
    span[axis] = Math.max(span[axis], x);
  });
  span.forEach((x, i) => (span[i] = x - lo[i]));
  const positions = (bits) => {
    const array = bits === 8 ? Uint8Array : Uint16Array;
    return array.from(original, (x, i) => Math.round(((x - lo[i % 3]) / span[i % 3]) * (2 ** bits - 1)));
  };

  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) throw new Error("WebGL2 unavailable");
  const adapter = await navigator.gpu?.requestAdapter();
  const device = await adapter?.requestDevice();
  const glDecode = (packed, bits) => {
    const program = gl.createProgram();
    const shader = (type, source) => {
      const code = gl.createShader(type);
      gl.shaderSource(code, source);
      gl.compileShader(code);
      if (!gl.getShaderParameter(code, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(code));
      gl.attachShader(program, code);
    };
    shader(
      gl.VERTEX_SHADER,
      `#version 300 es
      layout(location=0) in vec3 position;
      uniform vec3 minimum, extent;
      out vec3 decoded;
      void main() {
        decoded = minimum + extent * position;
        gl_Position = vec4(decoded,1.0);
      }`
    );
    shader(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; out vec4 c; void main(){ c=vec4(1.0); }");
    gl.transformFeedbackVaryings(program, ["decoded"], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform3fv(gl.getUniformLocation(program, "minimum"), lo);
    gl.uniform3fv(gl.getUniformLocation(program, "extent"), span);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, packed, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, bits === 8 ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT, true, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, original.byteLength, gl.STREAM_READ);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, shade.length);
    gl.endTransformFeedback();
    const result = new Float32Array(original.length);
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
    if (gl.getError() !== gl.NO_ERROR) throw new Error("WebGL2 position decode failed");
    return result;
  };
  async function gpuDecode(packed, bits) {
    const buffer = (size, usage) => device.createBuffer({ size, usage });
    const storage = GPUBufferUsage.STORAGE;
    const bytes = new Uint8Array(Math.ceil(packed.byteLength / 4) * 4);
    bytes.set(new Uint8Array(packed.buffer));
    const src = buffer(bytes.length, storage | GPUBufferUsage.COPY_DST);
    device.queue.writeBuffer(src, 0, bytes);
    const dst = buffer(original.byteLength, storage | GPUBufferUsage.COPY_SRC);
    const read = buffer(original.byteLength, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    const mod = device.createShaderModule({
      code: `
      @group(0) @binding(0) var<storage,read> src: array<u32>;
      @group(0) @binding(1) var<storage,read_write> dst: array<f32>;
      @compute @workgroup_size(64)
      fn main(@builtin(global_invocation_id) id:vec3u) {
        let i=id.x;
        if(i>=arrayLength(&dst)) {return;}
        let word=src[i/${32 / bits}u];
        let q=(word >> ((i % ${32 / bits}u)*${bits}u)) & ${2 ** bits - 1}u;
        let a=i%3u;
        dst[i]=vec3f(${lo.join(",")})[a]+vec3f(${span.join(",")})[a]*(f32(q)/${2 ** bits - 1}.0);
      }`,
    });
    const pipeline = await device.createComputePipelineAsync({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [src, dst].map((b, binding) => ({ binding, resource: { buffer: b } })),
    });
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(original.length / 64));
    pass.end();
    commands.copyBufferToBuffer(dst, 0, read, 0, original.byteLength);
    device.queue.submit([commands.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const values = new Float32Array(read.getMappedRange().slice(0));
    read.unmap();
    for (const b of [src, dst, read]) b.destroy();
    return values;
  }
  const summary = {
    points: shade.length,
    canvas: [canvas.width, canvas.height],
    webgpu: adapter ? [adapter.info.vendor, adapter.info.architecture] : null,
    streams: [],
  };
  const images = {};
  const sheet = document.createElement("canvas");
  sheet.width = 1230;
  sheet.height = 494;
  const ink = sheet.getContext("2d");
  ink.fillStyle = "#102025";
  ink.fillRect(0, 0, sheet.width, sheet.height);
  function panel(slot, title, caption) {
    const center = 205 + slot * 410;
    const size = Math.min(390, canvas.width, canvas.height);
    ink.drawImage(canvas, (canvas.width - size) / 2, (canvas.height - size) / 2, size, size, center - 195, 56, 390, 390);
    ink.textAlign = "center";
    ink.font = "bold 20px Arial";
    ink.fillStyle = "#fff3d9";
    ink.fillText(title, center, 36);
    ink.font = "16px Arial";
    ink.fillStyle = "#c6d7d6";
    ink.fillText(caption, center, 475);
  }
  const poses = [
    [0, -16],
    [0, -67],
    [41, 9],
    [123, -31],
  ];
  const render = (values, [a, t]) => {
    for (let i = 0; i < shade.length; i++) shade[i].p = Array.from(values.subarray(i * 3, i * 3 + 3));
    yaw = a;
    tilt = t;
    draw();
    return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const reference = poses.map((pose, i) => {
    const data = render(original, pose);
    if (i === 1) {
      images.float = canvas.toDataURL();
      panel(0, "Float32 reference", "99,192 bytes for XYZ");
    }
    return data;
  });
  for (const bits of [8, 16]) {
    const packed = positions(bits);
    const cpu = Float32Array.from(packed, (n, i) => lo[i % 3] + span[i % 3] * (n / (2 ** bits - 1)));
    const variants = { webgl2: glDecode(packed, bits) };
    if (device) variants.webgpu = await gpuDecode(packed, bits);
    for (const [backend, xyz] of Object.entries(variants)) {
      const errors = shade.map((_, i) => Math.hypot(...[0, 1, 2].map((j) => original[3 * i + j] - xyz[3 * i + j])) * 1000).sort((a, b) => a - b);
      const decodeError = Math.max(...xyz.map((x, i) => Math.abs(x - cpu[i])));
      const views = poses.map((pose, i) => {
        const data = render(xyz, pose);
        if (i === 1 && backend === "webgl2") images["q" + bits] = canvas.toDataURL();
        let sum = 0,
          changed = 0;
        for (let j = 0; j < data.length; j += 4) {
          let peak = 0;
          for (let k = 0; k < 3; k++) {
            const d = Math.abs(data[j + k] - reference[i][j + k]);
            sum += d;
            peak = Math.max(peak, d);
          }
          if (peak > 8) changed++;
        }
        if (i === 1 && backend === "webgl2") {
          panel(
            bits === 8 ? 1 : 2,
            bits + "-bit positions",
            (packed.byteLength + 24).toLocaleString("en-US") + " bytes  ·  " + changed.toLocaleString("en-US") + " pixels over threshold"
          );
        }
        return { pose, mae: sum / (data.length * 0.75), changed };
      });
      summary.streams.push({
        bits,
        backend,
        bytes: packed.byteLength + 24,
        decodeError,
        p95mm: errors[Math.ceil(errors.length * 0.95) - 1],
        maxmm: errors.at(-1),
        views,
      });
    }
  }
  device?.destroy();
  return { summary, images, plate: sheet.toDataURL("image/webp", 0.94) };
}

(async () => {
  mkdirSync(output, { recursive: true });
  // Use the full browser. The headless shell can enumerate an adapter without its DX12 compiler.
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL(fixture).href);
    const { summary, images, plate } = await page.evaluate(study);
    assert.deepEqual(errors, []);
    assert.equal(summary.points, 8266);
    for (const row of summary.streams) {
      assert(row.decodeError <= 1e-6, "GPU disagreed with decoded scalar reference");
      assert(row.maxmm <= (row.bits === 8 ? 1.8 : 0.007));
      assert(row.views.every((v) => Number.isFinite(v.mae)));
    }
    for (const [name, url] of Object.entries(images)) writeFileSync(join(output, name + ".png"), Buffer.from(url.split(",")[1], "base64"));
    summary.chromium = browser.version();
    writeFileSync(join(output, "rim.webp"), Buffer.from(plate.split(",")[1], "base64"));
    const csv = ["bits,backend,xyz_bytes_with_bounds,p95_mm,max_mm,decoder_max_abs_m,yaw,tilt,mean_abs_channel_error,pixels_above_8"];
    for (const s of summary.streams)
      for (const v of s.views) csv.push([s.bits, s.backend, s.bytes, s.p95mm, s.maxmm, s.decodeError, ...v.pose, v.mae, v.changed].join(","));
    writeFileSync(join(output, "rim.csv"), csv.join("\n") + "\n");
    writeFileSync(join(output, "results.json"), JSON.stringify(summary, null, 2) + "\n");
    console.log(JSON.stringify(summary));
  } finally {
    await browser.close();
  }
})();
