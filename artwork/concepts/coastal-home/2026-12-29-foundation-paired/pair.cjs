// Paired WebGL2 and WebGPU cost, measured with the archived four-draw foundation inputs.
// Run from the site root with NODE_PATH, WORK, OUT and STUDY as described in README.md.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { chromium } = require("playwright");
const { WORK, OUT, STUDY, RUN = "final" } = process.env;
const section = process.argv[2];
assert(["forward", "reverse", "pilot"].includes(section));
const trials = [
  ["approach", 0],
  ["approach", 2],
  ["approach", 7],
  ["crossing", 0],
  ["crossing", 16],
];
if (section === "reverse") trials.reverse();
if (section === "pilot") trials.length = 1;
const source = ["material", "incident", "shade"].map((name) => fs.readFileSync(path.join(STUDY, name + ".wgsl"), "utf8")).join("\n");
const shader = source
  .replace(/struct Outputs \{[^}]*\}/, "")
  .replace("->Outputs{", "->@location(0) vec4f{")
  .replace(
    "return Outputs(vec4f(mix(illum,u.fog.rgb,fog),1.),vec4f(m.diffuse,1.),vec4f(m.normal,m.roughness));",
    "return vec4f(mix(illum,u.fog.rgb,fog),1.);"
  );
assert(!shader.includes("Outputs"));
assert(shader.includes("return vec4f(mix(illum,u.fog.rgb,fog),1.);"));
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");
const original = fs.readFileSync(path.join(process.env.GPU_STUDY, "cost.cjs"), "utf8");
const gpuCode = original.slice(original.indexOf("async function render(shader)"), original.lastIndexOf("(async () => {")).trim();
assert(gpuCode.startsWith("async function render(shader)") && gpuCode.endsWith("}"));
const glsl = { vert: fs.readFileSync(path.join(WORK, "vertex.glsl"), "utf8"), frag: fs.readFileSync(path.join(WORK, "fragment.glsl"), "utf8") };
const output = path.join(OUT, section);
fs.mkdirSync(output);
async function trial(group, i, api) {
  const camera = group + i;
  const id = api + "-" + camera;
  const input = fs.readFileSync(path.join(WORK, "raw-" + group, "captures", i + ".json"));
  const { images, ...raw } = JSON.parse(input);
  assert.equal(images[0], images.at(-1));
  assert.equal(raw.draws.length, 4);
  assert.equal(raw.w, 384);
  assert.equal(raw.h, 384);
  assert.equal(raw.triangles, 109795);
  const data = JSON.stringify(raw);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const origin = "http://127.0.0.1:4179/";
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url === origin)
        return route.fulfill({
          body: "<!doctype html><title>Foundation timing</title>",
          contentType: "text/html",
          headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
        });
      if (url === origin + "inputs") return route.fulfill({ body: data, contentType: "application/json" });
      return route.abort();
    });
    await page.goto(origin);
    const result = api === "gl" ? await page.evaluate(renderGL, glsl) : await page.evaluate("(" + gpuCode + ")(" + JSON.stringify(shader) + ")");
    assert.deepEqual(errors, []);
    assert(/nvidia/i.test(result.gpu));
    assert.equal(result.triangles, 109795);
    assert.equal(result.draws, 4);
    const reference = api === "gl" ? Buffer.from(images[0], "base64") : fs.readFileSync(path.join(WORK, RUN, camera + "-0.bin"));
    assert.equal(reference.length, 384 * 384 * 8);
    const { first, last, ...metrics } = result;
    for (const [point, image] of [
      ["first", first],
      ["last", last],
    ]) {
      const actual = Buffer.from(image, "base64");
      fs.writeFileSync(path.join(output, id + "-" + point + ".bin"), actual);
      assert(actual.equals(reference), id + " " + point + " differs from the archived reference");
    }
    const record = {
      section,
      id,
      api,
      camera,
      chromium: browser.version(),
      reference: hash(reference),
      input: hash(input),
      shader: hash(api === "gl" ? JSON.stringify(glsl) : shader),
      ...metrics,
    };
    fs.writeFileSync(path.join(output, id + ".json"), JSON.stringify(record, null, 2));
    console.log(id, result.gpu, result.stamp, "first ms", result.startup.first, "batch", result.samples[0].ns);
  } finally {
    await browser.close();
  }
}

async function renderGL(shader) {
  const raw = await (await fetch("inputs")).json();
  const { draws, w, h } = raw;
  const start = performance.now();
  const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance", antialias: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw Error("Need float FBO");
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!timer) throw Error("Missing WebGL2 GPU timer");
  const gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  const ready = performance.now();
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, shader.vert],
    [gl.FRAGMENT_SHADER, shader.frag],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const linked = performance.now();
  function valid(stage) {
    const e = gl.getError();
    if (e || gl.isContextLost()) throw Error(stage + ": " + e);
  }
  const u0 = draws[0].uniforms;
  const dynamic = ["diffuse", "coastalSoil"];
  const locations = {};
  for (const d of draws) {
    if (!d.ccw || d.uniforms.contactEnabled || d.uniforms.labPass !== 0 || d.count % 3) throw Error("Unsupported material");
    for (const k of Object.keys(u0))
      if (!dynamic.includes(k) && JSON.stringify(u0[k]) !== JSON.stringify(d.uniforms[k])) throw Error("Unexpected change: " + k);
  }
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, size, type } = gl.getActiveUniform(program, i);
    for (let n = 0; n < size; n++) {
      const key = n === 0 ? name : name.replace("[0]", "[" + n + "]");
      const loc = gl.getUniformLocation(program, key),
        v = u0[key];
      if (!loc || v == null) throw Error("No recorded value for " + key);
      locations[key] = loc;
      if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else if (type === gl.INT || type === gl.BOOL || type === gl.SAMPLER_2D) gl.uniform1i(loc, Number(v));
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
      else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(loc, false, v);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(loc, false, v);
      else throw Error("Unexpected uniform " + key + " " + type);
    }
  }
  if (!locations.diffuse || !locations.coastalSoil) throw Error("Missing draw inputs");
  valid("uniforms");
  function texture(slot, w, h, format, data, filter) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const [storage, type, pixels] = {
      rgba8unorm: [gl.RGBA8, gl.UNSIGNED_BYTE, Uint8Array],
      rgba16float: [gl.RGBA16F, gl.HALF_FLOAT, Uint16Array],
      rgba32float: [gl.RGBA32F, gl.FLOAT, Float32Array],
    }[format];
    gl.texImage2D(gl.TEXTURE_2D, 0, storage, w, h, 0, gl.RGBA, type, data ? new pixels(Uint8Array.fromBase64(data).buffer) : null);
    return tex;
  }
  texture(u0.contactTexture, 1, 1, "rgba8unorm", null, gl.NEAREST);
  for (const [key, v] of Object.entries(raw.maps)) {
    texture(u0[key], v.w, v.h, v.format, v.data, key === "envMap" ? gl.LINEAR : gl.NEAREST);
  }
  valid("texture");
  const colour = texture(7, w, h, "rgba16float", null, gl.NEAREST);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("FBO");
  gl.viewport(0, 0, w, h);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.frontFace(gl.CCW);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  gl.clearDepth(1);
  gl.clearColor(0, 0, 0, 0);
  const list = draws.map((d) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const k of ["position", "normal", "color"]) {
      const index = gl.getAttribLocation(program, k);
      if (index < 0) throw Error("Attribute " + k);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, Uint8Array.fromBase64(d[k]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint8Array.fromBase64(d.indices), gl.STATIC_DRAW);
    return { vao, diffuse: new Float32Array(d.uniforms.diffuse), soil: d.uniforms.coastalSoil, count: d.count };
  });
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const d of list) {
      gl.bindVertexArray(d.vao);
      gl.uniform3fv(locations.diffuse, d.diffuse);
      gl.uniform1f(locations.coastalSoil, d.soil);
      gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0);
    }
  }
  const port = new MessageChannel();
  function wait(test) {
    return new Promise((resolve, reject) => {
      const until = performance.now() + 10000;
      port.port1.onmessage = () => {
        try {
          if (test()) return resolve();
          if (performance.now() > until) throw Error("WebGL timeout");
          port.port2.postMessage(0);
        } catch (e) {
          reject(e);
        }
      };
      port.port2.postMessage(0);
    });
  }
  async function sync() {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    await wait(() => {
      const s = gl.clientWaitSync(fence, 0, 0);
      if (s === gl.WAIT_FAILED) throw Error("WebGL fence failed");
      return s !== gl.TIMEOUT_EXPIRED;
    });
    gl.deleteSync(fence);
  }
  valid("prepare");
  const prepared = performance.now();
  draw();
  await sync();
  const consumed = performance.now();
  valid("draw");
  const startup = {
    adapterDevice: ready - start,
    pipeline: linked - ready,
    setup: prepared - linked,
    submitDrain: consumed - prepared,
    first: consumed - start,
  };
  function read() {
    const pixels = new Uint16Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.HALF_FLOAT, pixels);
    valid("read");
    return new Uint8Array(pixels.buffer).toBase64();
  }
  const first = read();
  const batch = 16,
    warm = 8,
    iterations = 64;
  const samples = [];
  gl.getParameter(timer.GPU_DISJOINT_EXT);
  for (let k = -warm; k < iterations; k++) {
    const query = gl.createQuery();
    const t = performance.now();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    for (let i = 0; i < batch; i++) draw();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    await sync();
    const wall = performance.now() - t;
    await wait(() => gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE));
    if (gl.getParameter(timer.GPU_DISJOINT_EXT)) throw Error("Disjoint GPU time");
    const ns = gl.getQueryParameter(query, gl.QUERY_RESULT);
    if (!(ns > 0)) throw Error("Invalid elapsed time");
    gl.deleteQuery(query);
    if (k >= 0) samples.push({ wall, ns });
  }
  const last = read();
  valid("complete");
  port.port1.close();
  port.port2.close();
  return {
    gpu,
    stamp: true,
    isolated: crossOriginIsolated,
    triangles: list.reduce((n, d) => n + d.count / 3, 0),
    draws: list.length,
    batch,
    warm,
    iterations,
    samples,
    startup,
    first,
    last,
  };
}

(async () => {
  for (const [group, i] of trials) {
    const order = section === "pilot" ? ["gl"] : section === "forward" ? ["gl", "gpu"] : ["gpu", "gl"];
    for (const api of order) await trial(group, i, api);
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
