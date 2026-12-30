const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const boolean = process.argv.includes("--boolean");
async function calibrate(boolean) {
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
  if (!gl?.getExtension("EXT_color_buffer_float")) throw Error("Floating colour unavailable");
  const vendor = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (!vendor.includes("NVIDIA")) throw Error(vendor);
  const w = boolean ? 640 : 32,
    h = boolean ? 360 : 16;
  const p = gl.createProgram();
  for (const [type, source] of [
    [
      gl.VERTEX_SHADER,
      `#version 300 es
 out vec4 value;
 uniform bool wipe;
 uniform vec4 intensities;
 void main(){
  int q=gl_InstanceID%4, k=gl_InstanceID/4;
  vec2 pt=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.);
  vec2 pos=(vec2(k%${w},k/${w})+.5*(vec2(q%2,q/2)+pt))/vec2(${w}.,${h}.);
  gl_Position=vec4(wipe?vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.):2.*pos-1.,0.,1.);
  value=vec4(0.);
  if(!wipe)value[q]=intensities[q];
 }`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `#version 300 es
 precision highp float;
 in vec4 value;
 out vec4 colour;
 void main(){colour=value;}`,
    ],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const wipe = gl.getUniformLocation(p, "wipe"),
    ints = gl.getUniformLocation(p, "intensities");
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DITHER);
  const report = { vendor, w, h, formats: {} };
  for (const name of ["RGBA16F", "RGBA32F"]) {
    const format = gl[name],
      samples = [...gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)];
    if (!samples.includes(4)) {
      report.formats[name] = { samples };
      continue;
    }
    const target = (n) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Incomplete");
      return f;
    };
    const src = target(4),
      dst = target(0);
    const rows = [];
    for (const strength of [
      [1, 1, 1, 1],
      [8.0625, 0.578125, 16.25, 0.04541015625],
    ]) {
      gl.uniform4fv(ints, strength);
      for (const order of [0, 1]) {
        for (const mode of ["full", "prefix", "suffix", "iso"]) {
          const stop = mode === "full" ? 1 : mode === "iso" ? 4 : 5;
          for (let n = 0; n < stop; n++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, src);
            gl.disable(gl.SAMPLE_COVERAGE);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform1i(wipe, 0);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, w * h * 4);
            gl.uniform1i(wipe, 1);
            gl.enable(gl.SAMPLE_COVERAGE);
            const proposed = [
              [
                [0.5, false],
                [0.25, false],
              ],
              [[0.75, false]],
              [[0.25, true]],
              [
                [0.5, true],
                [0.75, true],
              ],
            ];
            const calls =
              mode === "iso" && boolean
                ? proposed[n]
                : mode === "full"
                  ? []
                  : mode === "iso"
                    ? [
                        [n / 4, false],
                        [(n + 1) / 4, true],
                      ]
                    : [[n / 4, mode === "suffix"]];
            for (const [coverage, invert] of order ? calls.reverse() : calls) {
              gl.sampleCoverage(coverage, invert);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
            }
            gl.disable(gl.SAMPLE_COVERAGE);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
            gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dst);
            const a = new Float32Array(4 * w * h);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a);
            if (gl.getError() !== 0) throw Error("GL failure");
            const values = [...a.slice(0, 4)].map((v, i) => (4 * v) / strength[i]);
            const changes = a.reduce((sum, v, j) => sum + (v !== a[j % 4]), 0);
            rows.push({ mode, n, order, strength, values, changes });
          }
        }
      }
    }
    const patterns = rows.filter((r) => r.mode === "iso" && r.order === 0 && r.strength[0] === 1).map((r) => r.values.indexOf(1));
    const ok =
      (!boolean || patterns.every((q, i) => q === i)) &&
      new Set(patterns).size === 4 &&
      !patterns.includes(-1) &&
      rows.every(
        (r) =>
          !r.changes &&
          r.values.every((x, i) => {
            if (boolean && r.mode !== "iso") return x === 0 || x === 1;
            const v = patterns.indexOf(i);
            return x === +(r.mode === "full" || (r.mode === "iso" ? v === r.n : r.mode === "prefix" ? v >= r.n : v < r.n));
          })
      );
    report.formats[name] = { samples, patterns, rows, ok };
  }
  return report;
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await browser.newPage();
    await p.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await p.goto("https://localhost/");
    const data = await p.evaluate(calibrate, boolean);
    fs.writeFileSync(path.join(process.env.WORK, boolean ? "boolean.json" : "calibration.json"), JSON.stringify(data));
    for (const [name, result] of Object.entries(data.formats))
      console.log(
        name,
        result.samples,
        result.patterns,
        result.ok,
        result.rows?.slice(11, 15).map((o) => [o.values, o.changes])
      );
    if (!data.formats.RGBA16F.ok) throw Error("Cannot reconstruct");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
