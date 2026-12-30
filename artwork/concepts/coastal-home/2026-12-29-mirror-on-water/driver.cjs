// Generated together with the source assembly in reflected/study.cjs.
const archive = "artwork/concepts/coastal-home/2026-12-29-";
const windDir = path.resolve(archive + "mirror-wind");
const windSrc = read(path.join(windDir, "wind.cjs"));
function sub(s, a, b) {
  const next = s.replace(a, b);
  assert.notEqual(s, next, String(a));
  return next;
}
// Reuse the geometry decoder, order, cull state, polygon offsets, split transforms and wind.
const pack = section(windSrc, "  const active = variant", "  let draw, read, device, done;");
const glMirror = section(windSrc, '    check(gl.getExtension("EXT_color_buffer_float")', "    read = async (full = false)")
  .replace(
    "gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());",
    "const fb = gl.createFramebuffer(), vao = gl.createVertexArray(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindVertexArray(vao);"
  )
  .replace("[gl.R32F, gl.COLOR_ATTACHMENT0],", "")
  .replace(
    "check(gl.checkFramebufferStatus",
    "gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,live,0);\n    check(gl.checkFramebufferStatus"
  )
  .replace(
    "draw = () => {",
    "return () => { gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.useProgram(program); gl.bindVertexArray(vao); gl.viewport(0,0,w,h); gl.clearColor(1,0,0,1);"
  );
const gpuMirror = section(
  windSrc,
  "    const z = gpu.createTexture",
  "    draw = () => {\n      const encoder = gpu.createCommandEncoder();"
).replace(/    const copyBuffer = [^]*?    const offset =/, "    const offset =");
const mirrors =
  "function prepareMirror(frame,wind,i){ const variant='both';" +
  pack +
  "check(submitted===frame.triangles,'mirror triangles');return { geometryBytes:positions.byteLength+indices.byteLength+transforms.byteLength, draws:draws.length, plants,submitted," +
  "gl(gl,live) {" +
  glMirror +
  "}, async gpu(gpu,target){" +
  gpuMirror +
  "return encoder=>{const pass=encoder.beginRenderPass(passInfo);encode(pass);pass.end()};}}}\n";
// R32F is the depth diagnostic attachment. Only the directly rendered WebGPU
// input needs reversing, after the integer texel is chosen to preserve ties.
const shader = sub(
  waterShader,
  "return textureLoad(depthMap,vec2i(min(vec2u(saturate(uv)*vec2f(size)),size-1u)),0).r;",
  "var q=min(vec2u(saturate(uv)*vec2f(size)),size-1u); if(ocean.info.w==3.){q.y=size.y-1u-q.y;}return textureLoad(depthMap,vec2i(q),0).r;"
);
let draw = waterSource.slice(0, waterSource.indexOf("export async function run("));
assert(draw.includes("function compare("));
draw = sub(draw, "function webgl({ inputs,", "function webgl({ mirror, inputs,");
draw = sub(draw, "function webgpu({ inputs,", "function webgpu({ mirror, inputs,");
draw = sub(
  draw,
  "gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());",
  "const fb=gl.createFramebuffer(), vao=gl.createVertexArray(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindVertexArray(vao);"
);
draw = sub(
  draw,
  "const maps=inputs.map(t=>[texture(t.w,t.h,t.hdr,true),texture(t.w,t.h,t.depth,false)]);",
  `const {w:mw,h:mh,hdr}=inputs[0];
const sharedHDR=texture(mw,mh,hdr,true);
const maps=inputs.map(t=>[sharedHDR,texture(mw,mh,t.depth,false)]);
const live=texture(mw,mh,null,false);
maps.push([sharedHDR,live]);
const mirrorDraw=mirror.gl(gl,live);`
);
draw = sub(
  draw,
  "for (const data of frames) {",
  `for (const data of frames) {
 if(data[251]===3) mirrorDraw();
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.useProgram(program); gl.bindVertexArray(vao);
 gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
 gl.colorMask(true,true,true,true);gl.depthMask(true);
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);`
);
draw = sub(
  draw,
  "const binds=inputs.map(t=>device.createBindGroup(",
  `const {w:mw,h:mh,hdr}=inputs[0];
 const sharedHDR=upload(mw,mh,hdr,true);
 const live=device.createTexture({size:[mw,mh],format:"r32float",usage:U.TEXTURE_BINDING|U.RENDER_ATTACHMENT});
 const mirrorDraw=await mirror.gpu(device,live);
 const binds=[...inputs,null].map(t=>device.createBindGroup(`
);
draw = sub(draw, "resource:upload(t.w,t.h,t.hdr,true)", "resource:sharedHDR");
draw = sub(draw, "resource:upload(t.w,t.h,t.depth,false)", "resource:t?upload(t.w,t.h,t.depth,false):live.createView()");
draw = sub(draw, "const p = enc.beginRenderPass(pass);", "if(frame[251]===3)mirrorDraw(enc);const p = enc.beginRenderPass(pass);");
draw += "\n" + mirrors + "\n" + read(path.join(out, "experiment.mjs"));
for (const [file, code] of Object.entries({
  "draw.mjs": draw,
  "surface.mjs": surface,
  "mirror-water.wgsl": shader,
}))
  fs.writeFileSync(path.join(out, file), code);

async function run() {
  const [key, order = "forward", res = "720", spec = "all"] = process.argv.slice(2);
  if (!key) return;
  const h = Number(res),
    w = (h * 16) / 9;
  assert([720, 1440, 2160].includes(h) && /^[a-z0-9-]+$/.test(key) && ["forward", "reverse"].includes(order));
  const dir = path.join(out, key);
  fs.mkdirSync(dir);
  const { annotate, shader: wind, hash } = await require(path.join(windDir, "inputs.cjs"))(process.cwd());
  const cases = [
    ["posed", 0, 0],
    ["posed", 2, 1],
    ["posed", 7, 2],
    ["other", 0, 0],
    ["other", 16, 1],
  ];
  const apis = ["gl", "gpu"];
  if (order === "reverse") {
    cases.reverse();
    apis.reverse();
  }
  const args = ["--use-angle=d3d11"];
  if (process.env.NVIDIA_LUID) args.push("--use-adapter-luid=" + process.env.NVIDIA_LUID);
  const b = await chromium.launch({ channel: "chromium", args });
  const report = [];
  try {
    for (const [folder, i, n] of cases) {
      if (spec !== "all" && !spec.includes(folder + i)) continue;
      const from = path.join(process.env.CAPTURES, folder, "captures");
      const meta = JSON.parse(read(path.join(from, "frames.json"))).data[n];
      const raw = fs.readFileSync(path.join(from, i + ".json"));
      const packet = JSON.parse(raw);
      annotate(packet, i === 0 ? 0 : 27);
      packet.inverse = meta.back;
      const text = JSON.stringify(packet);
      for (const api of apis) {
        const saved = path.join(process.env.WINDS, "forward-" + api + "-both-" + folder + "-" + i + ".bin");
        const expected = JSON.parse(read(path.join(process.env.WINDS, "forward-" + api + "-both.json"))).find(
          (info) => info.i === i && info.folder === folder
        );
        assert.equal(expected.sha256, hash(raw));
        const p = await b.newPage();
        const origin = "http://127.0.0.1:42761";
        const errors = [];
        p.on("pageerror", (e) => errors.push(String(e)));
        p.on("console", (e) => {
          if (e.type() === "error") errors.push(e.text().slice(0, 400));
        });
        await p.route("**/*", (r) => {
          const u = new URL(r.request().url());
          const k = u.pathname.slice(1);
          if (u.origin !== origin || k.includes("..")) return r.abort();
          if (!k)
            return r.fulfill({
              contentType: "text/html",
              body: "<!doctype html><title>Mirror depth on moving water</title>",
            });
          if (k === "frame.json") return r.fulfill({ contentType: "application/json", body: text });
          if (k === "draw.mjs" || k === "surface.mjs")
            return r.fulfill({
              body: k === "draw.mjs" ? draw : surface,
              contentType: "text/javascript",
            });
          if (k === "restored.depth") return r.fulfill({ path: saved });
          if (k === "original.depth" || k === "original.hdr") return r.fulfill({ path: path.join(from, i + path.extname(k)) });
          const mime = {
            ".js": "text/javascript",
            ".mjs": "text/javascript",
            ".json": "application/json",
          }[path.extname(k)];
          if (!k.startsWith("assets/") || !mime || !fs.existsSync(k)) return r.abort();
          return r.fulfill({ path: k, contentType: mime });
        });
        const stem = path.join(dir, [folder, i, api].join("-"));
        await p.exposeFunction("save", (bytes) => fs.writeFileSync(stem + ".png", Buffer.from(bytes, "base64")));
        await p.goto(origin);
        const row = await p.evaluate(async (options) => (await import("/draw.mjs")).experiment(options), {
          api,
          i,
          wind,
          meta,
          shader,
          w,
          h,
          pilot: key.includes("pilot"),
          isolate: key.includes("isolate"),
        });
        await p.close();
        assert.deepEqual(errors, []);
        row.folder = folder;
        row.order = order;
        row.source = expected.sha256;
        fs.writeFileSync(stem + ".json", JSON.stringify(row, null, 2));
        console.log(
          folder,
          i,
          api,
          row.name,
          row.first,
          row.warm.median,
          row.samples.map((s) => [s.liveVsDirect.touched, s.savedVsDirect.touched, (s.noDepth || s.oneRestored).touched])
        );
        assert(/nvidia/i.test(row.name));
        assert.equal(row.triangles, packet.triangles);
        assert.equal(row.waves, 51200);
        report.push(row);
      }
    }
    assert(report.length > 0);
    fs.writeFileSync(path.join(dir, "results.json"), JSON.stringify(report, null, 2));
    for (const row of report)
      for (const s of row.samples) {
        assert(s.liveVsDirect.covered > 200000 && s.liveVsDirect.miss === 0 && s.noMirror.over > 10000 && (s.j === 0 || s.motion > 0));
        assert.equal(s.savedVsDirect.touched, 0);
      }
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
