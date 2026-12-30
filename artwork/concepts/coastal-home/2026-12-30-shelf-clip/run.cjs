const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const [edge, dir, ...choices] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const p = path.join(edge, "trial/measurement/captures");
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const f = JSON.parse(read(path.join(p, "frames.json"))).data[0];
const { draws, w, h, projCam } = f;
const arrays = draws.map((d, i) => {
  assert.equal(i, d.id);
  return ["xyz", "idx"].map((a) => fs.readFileSync(path.join(p, "0-" + a + i + ".bin"), "base64"));
});
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await b.newPage();
    await page.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await page.goto("https://localhost/");
    if (choices.includes("gl")) {
      const raw = await page.evaluate(require("./gl.cjs"), { w, h, draws, projCam, arrays });
      fs.writeFileSync(path.join(dir, "gl.bin"), Buffer.from(raw, "base64"));
    }
    if (choices.includes("animated")) {
      const rig = JSON.parse(read(path.join(dir, "rig.json")));
      const raw = await page.evaluate(require("./gl.cjs"), { w, h, draws, projCam, arrays, rig });
      fs.writeFileSync(path.join(dir, "animated.bin"), Buffer.from(raw, "base64"));
    }
    const names = choices.filter((v) => v !== "gl" && v !== "animated");
    if (!names.length) return;
    let src = read(path.join(edge, "supported/coverage.cjs"));
    src = src
      .slice(src.indexOf("async function execute("), src.indexOf("(async () => {"))
      .replace("...(bindingsByDraw.get(d.id)||[0,0,0,0]),", "0,0,d.id+1,0,")
      .replace(
        "const scene = upload(new Float32Array(uniforms)",
        `if(fog?.fold){
     for(let j=0;j<16;j+=4)uniforms[j+2]=(projCam[j+2]+projCam[j+3])*.5
    }
    const scene = upload(new Float32Array(uniforms)`
      )
      .replace('["coverage","again"]', '["identity"]');
    const execute = Function(src + ";return execute")();
    const template = read(path.join(edge, "supported/room.wgsl"))
      .replace("@builtin(front_facing) facing:bool", "@builtin(front_facing) facing:bool,@builtin(sample_index) slot:u32")
      .replace("if(incoming.direct.x==0.){return vec4f(0.);}", "")
      .replace("return vec4f(light+emission,1.);", "var q4=vec4f(0.);q4[slot]=incoming.direct.z;return q4;")
      .replace("vec4f(q.xy,", "vec4f(q.x,-q.y,");
    const args = {
      surface: f.surface,
      materials: [{ id: draws.find((d) => d.lamp).id, attrs: f.surface.attrs }],
      w,
      h,
      draws,
      projCam,
      arrays,
      native: true,
      rear: false,
      fog: null,
    };
    const data = await page.evaluateHandle((x) => x, args);
    for (const name of names) {
      const folds = name === "fold";
      const forms = {
        standard: "(q.z+q.w)*0.5",
        fold: "q.z",
        distributed: "q.z*0.5 + q.w*0.5",
        fma: "fma(q.z,0.5,q.w*0.5)",
        dot: "dot(q.zw,vec2f(.5))",
        difference: "q.w - (q.w - q.z)*0.5",
        row: "dot((vec4f(scene.projection[0].z,scene.projection[1].z,scene.projection[2].z,scene.projection[3].z)+vec4f(scene.projection[0].w,scene.projection[1].w,scene.projection[2].w,scene.projection[3].w))*.5,v)",
        divide: "(q.z/q.w*.5+.5)*q.w",
      };
      assert(name in forms, name);
      const code = template.replace("(q.z+q.w)*0.5", forms[name]);
      const params = await page.evaluateHandle(([data, code, fold]) => ({ ...data, code, fog: fold ? { fold } : null }), [data, code, folds]);
      const result = await page.evaluate(execute, params);
      fs.writeFileSync(path.join(dir, name + ".bin"), Buffer.from(result.identity, "base64"));
      await params.dispose();
      console.log(name);
    }
    await data.dispose();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
