// From the repo root. Uses only the local capture and the archived analytic water pass.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const out = process.env.OUT;
const mm = process.argv.includes("--mm");
const read = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const prior = (file) => read("artwork/concepts/coastal-home/2026-12-29-wave-port/" + file);
const src = read("assets/js/home-scene/reflection.mjs");
function section(s, a, b) {
  const i = s.indexOf(a),
    j = s.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  return s.slice(i, j);
}
const header = section(src, "uniform sampler2D coastalReflection,", "` + shader.fragmentShader")
  .replace("uniform sampler2D", "uniform highp sampler2D")
  .replace("varying", "in");
const filter = section(src, "if(reflectionStrength>.0", "\n    `")
  .replaceAll("texture2D(", "texture(")
  .replace("${MIRROR_LENS_SCALE.toFixed(8)}", (1 / 1.18).toFixed(8))
  .replaceAll("reflectedLight.indirectSpecular", "specular")
  .replaceAll("rainSurfaceWorld", "world")
  .replaceAll("cameraPosition", "eyeTime.xyz")
  .replaceAll("waveNormal", "n")
  .replace("dot(normal,normalize(vViewPosition))", "dot(n,eye)")
  .replaceAll("roughnessFactor", "rough")
  .replace("swashWeight<.02", "true");
assert(src.includes("MIRROR_LENS_SCALE = 1 / 1.18"));
const surface = prior("surface.mjs")
  .replace(/const coherent = [^]*?export const fs =/, "export const fs =")
  .replace('location.search === "?coherent" ? coherent : noise', "noise")
  .replace("out vec2 p;", "uniform mat4 coastalProjection;out vec4 reflectionPoint;out vec2 p;")
  .replace("gl_Position=projection", mm ? "world=round(world*1000.)*.001;gl_Position=projection" : "gl_Position=projection")
  .replace("gl_Position=projection", "reflectionPoint=coastalProjection*vec4(world.x,2.*(${SEA_LEVEL})-world.y,world.z,1.);gl_Position=projection")
  .replace("in vec2 p;", header + "\nin vec2 p;")
  .replace(
    /  vec3 colour=.*;/,
    `
float slopeVariance=variance+ripple.z;
float F=seaFresnel(dot(n,eye));
vec3 specular=(sky+vec3(1.,.74,.40)*sunspot*.19)*F;
${filter}
vec3 colour=sea*(12.+9.*max(0.,dot(n,sun)))*(1.-F)+specular;
`
  );
const shader =
  prior("waves.wgsl")
    .replace("let world =", mm ? "let highPoint =" : "let world =")
    .replace("var clip = ocean.projection", mm ? "let world=round(highPoint*1000.)*.001; var clip = ocean.projection" : "var clip = ocean.projection")
    .replace("let f = fract(p);", "let f = saturate(p-vec2f(vec2i(floor(p))));")
    .replace("rippleB: array<vec4f, 12>,", "rippleB: array<vec4f, 12>,mirror:mat4x4f,back:mat4x4f,info:vec4f,")
    .replace("@location(1) world: vec3f,", "@location(1) world: vec3f,@location(2) hit:vec4f,")
    .replace("Surface(clip,point.xz,world)", "Surface(clip,point.xz,world,ocean.mirror*vec4f(world.x,2.*LEVEL-world.y,world.z,1.))")
    .replace(
      /  let colour = mix.*;/,
      `
let F=fresnel(dot(n,eye));
let colour=sea*(12.+9.*max(0.,dot(n,sun)))*(1.-F)+mirror(in.hit,in.world,n,f.variance+ripple.z,rough,footprint,(sky+vec3f(1.,.74,.40)*sunspot*.19)*F);`
    ) +
  "\n" +
  read(path.join(__dirname, "mirror.wgsl"));
const uploadGL = `
gl.uniform1i(u.coastalReflection,0);
gl.uniform1i(u.coastalReflectionDepth,1);
function texture(width,height,pixels,hdr){
  const map=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,hdr?gl.LINEAR:gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,hdr?gl.LINEAR:gl.NEAREST);
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.R32F,width,height,0,hdr?gl.RGBA:gl.RED,hdr?gl.HALF_FLOAT:gl.FLOAT,pixels);
  return map;
}
const maps=inputs.map(t=>[texture(t.w,t.h,t.hdr,true),texture(t.w,t.h,t.depth,false)]);
`;
const bindGL = `
  gl.uniformMatrix4fv(u.coastalProjection,false,data,216,16);
  gl.uniformMatrix4fv(u.coastalWorldFromClip,false,data,232,16);
  gl.uniform2fv(u.coastalMirrorTexel,data,248,2);
  gl.uniform1f(u.reflectionStrength,data[250]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,maps[data[251]][0]);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,maps[data[251]][1]);
`;
const uploadGPU = `
const sampler=device.createSampler({magFilter:"linear",minFilter:"linear"});
function upload(width,height,pixels,hdr){
  const img=device.createTexture({size:[width,height],format:hdr?"rgba16float":"r32float",usage:U.TEXTURE_BINDING|U.COPY_DST});
  queue.writeTexture({texture:img},pixels,{bytesPerRow:width*(hdr?8:4)},[width,height]);
  return img.createView();
}
const binds=inputs.map(t=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0), entries:[
{binding:0,resource:{buffer:ub}},{binding:1,resource:upload(t.w,t.h,t.hdr,true)},{binding:2,resource:upload(t.w,t.h,t.depth,false)},{binding:3,resource:sampler}
]}));
`;
const draw =
  section(prior("draw.mjs"), "import { geometry", "function canvas(")
    .replaceAll("{ vertices, indices, w, h,", "{ inputs, vertices, indices, w, h,")
    .replace("const pixel = new Uint8Array(4);", uploadGL + "const pixel = new Uint8Array(4);")
    .replace("gl.clear(gl.COLOR_BUFFER_BIT", bindGL + "gl.clear(gl.COLOR_BUFFER_BIT")
    .replace("new Float32Array(216)", "new Float32Array(252)")
    .replace(/const bind = device.createBindGroup.*;/, uploadGPU)
    .replace("p.setBindGroup(0, bind);", "p.setBindGroup(0, binds[frame[251]]);")
    .replace("frames[(i * 8 + j)", "frames[(i + j)")
    .replace("i < (pilot ? 4 : 24)", "i < (pilot ? 4 : 32)") + read(path.join(__dirname, "replay.mjs"));
(async () => {
  const key = process.argv[2];
  assert(/^(gl|gpu)-[a-z0-9]+$/.test(key));
  const dst = path.join(out, key),
    frames = path.join(out, "captures");
  assert(!fs.existsSync(dst), "Choose a fresh name");
  fs.mkdirSync(dst, { recursive: true });
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    const origin = "http://127.0.0.1:4179";
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url()),
        file = u.pathname.slice(1);
      if (u.origin !== origin || file.includes("..")) return r.abort();
      if (!file) return r.fulfill({ body: "<!doctype html><title>Reflected house</title>", contentType: "text/html" });
      if (file === "draw.mjs" || file === "surface.mjs")
        return r.fulfill({ body: file === "draw.mjs" ? draw : surface, contentType: "text/javascript" });
      if (/^(?:frames\.json|[0-9]{1,2}\.(?:hdr|depth))$/.test(file)) return r.fulfill({ path: path.join(frames, file) });
      const type = { ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json" }[path.extname(file)];
      if (!file.startsWith("assets/") || !type || !fs.existsSync(file)) return r.abort();
      return r.fulfill({ path: file, contentType: type });
    });
    await page.exposeFunction("save", (id, bytes) => {
      assert(/^[a-z0-9]+\.png$/.test(id));
      fs.writeFileSync(path.join(dst, id), Buffer.from(bytes, "base64"));
    });
    await page.goto(origin);
    const report = await page.evaluate(async (opts) => (await import("/draw.mjs")).run(opts), {
      shader,
      first: key.split("-")[0],
      pilot: key.includes("pilot"),
    });
    assert.deepEqual(errors, []);
    report.millimeter = mm;
    fs.writeFileSync(path.join(dst, "result.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report.timings.map((t) => [t.api, t.device, t.first, t.warm.median, t.warm.p95, t.serial.median])));
    console.log(
      report.checks.map((t) => [t.peak, t.over, t.miss, t.mae]),
      report.control
    );
    assert(report.timings.every((t) => /nvidia/i.test(t.device)));
    assert(
      report.checks.every((t) => t.covered > 200000 && t.miss <= 10),
      "More than 10 coverage mismatches or insufficient water. Keep out of the site."
    );
    assert(report.control.over > 10000 && report.checks[1].motion > 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
