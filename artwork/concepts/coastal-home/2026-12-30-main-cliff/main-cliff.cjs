// Three external camera poses. Geometry and material parameters are the only WebGPU inputs.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const repo = process.cwd(),
  out = path.resolve(process.argv[2] || "");
assert(process.argv[2] && path.isAbsolute(process.argv[2]) && !out.toLowerCase().startsWith(repo.toLowerCase()));
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const read = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const save = (name, b) => fs.writeFileSync(path.join(out, name), b, { flag: "wx" });
const data = (name) => fs.readFileSync(path.join(out, name));
const hash = (b) => createHash("sha256").update(b).digest("hex");
const json = (x) => JSON.stringify(x, null, 2) + "\n";
const w = Number(process.env.CLIFF_WIDTH || 1280),
  h = (w * 9) / 16;
assert([640, 1280, 1920, 2560].includes(w));
const errors = [];
function listen(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
}
// The older port predates the intertidal ledges and cut treads in realism.mjs.
function materialCode() {
  let s = read("artwork/concepts/coastal-home/2026-12-29-foundation-wgsl/material.wgsl");
  function patch(a, b) {
    assert.equal(s.split(a).length, 2, a);
    s = s.replace(a, () => b);
  }
  patch(
    "diffuse:vec4f, flags:vec4f, fog:vec4f, sun:vec4f, spot:vec4f,\n penumbra:vec4f, lights:array<Light,8>",
    "diffuse:vec4f, flags:vec4f, view:mat4x4f"
  );
  patch("let coord=scene.shadow*(world+vec4f(worldDirection(norm)*scene.settings.x,0.));", "let coord=vec4f(0.);");
  patch(
    "let flatNormal=normalize(cross(dpdx(p),dpdy(p)));",
    `
 var flatNormal=normalize(cross(dpdx(p),dpdy(p)));
 let ledge=soil*shell*smoothstep(-7.5,-7.25,p.y)*(1.-smoothstep(-5.87,-5.4,p.y));
 if(ledge>0.){
  c*=mix(vec3f(1.),vec3f(.63,.46,.295)/max(u.diffuse.xyz,vec3f(.01)),ledge);
  let rounded=normalize((vec4f(v.normal,0.)*u.view).xyz);
  if(dot(rounded,flatNormal)>0.){flatNormal=normalize(mix(flatNormal,rounded,ledge));}
 }`
  );
  patch("shell*step(.82,grainNoise(p*58.))", "shell*smoothstep(.71,.94,grainNoise(p*58.))");
  patch("shellBits*.7", "shellBits*.46");
  patch("let sandHeight=", "var sandHeight=");
  patch(".002*shellBits", ".0012*shellBits");
  patch(
    "let film=wet*",
    `
 if(ledge>0. && foot<.092){
  let worn=ledge*(.28+.72*smoothstep(.10,.89,flatNormal.y))*(1.-smoothstep(.026,.092,foot));
  let fine=1.-smoothstep(.008,.026,foot);
  let rust=.52*(detail-.5)+.3*(layers-.5)+.43*(erosion-.5);
  let chips=grainNoise(mineral*(p*vec3f(23.,15.,36.)+1.8*detail))-.5;
  let bedCut=p.y*2.35-p.x*.62+p.z*1.16+.4*rust+.05*chips*fine;
  let band=1.-smoothstep(.01,.119,abs(fract(bedCut)-.5));
  let pocket=smoothstep(.22,.43,chips-rust*.34)*fine;
  let fleck=grain*smoothstep(.72,.86,flatNormal.y)*(1.-smoothstep(.004,.013,foot));
  c*=1.+worn*(rust*vec3f(.61,.85,1.08)+.15*chips*fine+.31*fleck-.23*pocket-.12*band);
  sandHeight+=worn*(.006*rust-.0016*pocket-.0023*band+.00073*fleck);
 }
 let paving=(1.-shell)*(1.-smoothstep(-6.4,-6.2,p.y));
 let cap=u.flags.z*(1.-smoothstep(.012,.048,abs(p.y+5.269)));
 let dressed=max(paving,cap)*smoothstep(.68,.93,flatNormal.y)*(1.-smoothstep(.035,.105,foot));
 if(dressed>0.){
  let fine=1.-smoothstep(.006,.024,foot);
  let chip=grainNoise(mineral*(p*vec3f(24.,13.,36.)+detail*1.6))-.5;
  let tint=.29*(detail-.5)+.12*(erosion-.5)+.18*(layers-.5);
  let tooth=fine*(.17*chip+.22*grain);
  let cut=mix(c*vec3f(1.16,1.,.83),vec3f(.62,.40,.213),.32*paving);
  c=mix(c,cut*(1.+tint+tooth),dressed);
  sandHeight+=dressed*(.004*tint+.005*tooth);
  if(paving>0. && p.y> -6.61){
   let inset=select(-11.80,-12.20,p.y> -6.51)-p.x;
   let px=max(.001,foot);
   let lip=saturate(.5+(.046-inset)/px)-saturate(.5+(.006-inset)/px);
   let flute=saturate(.5+(.066-inset)/px)-saturate(.5+(.058-inset)/px);
   let worn=dressed*paving;
   c=mix(c,vec3f(.74,.485,.233)*(1.+tint+tooth),worn*lip);
   c*=vec3f(1.-.52*worn*flute);
   sandHeight-=.0014*worn*flute;
  }
 }
 let film=wet*`
  );
  return (
    s +
    `
 struct Fields { @location(0) albedo:vec4f, @location(1) surface:vec4f }
 @fragment fn fs(v:Vary,@builtin(front_facing) facing:bool)->Fields{
   let a=sandstone(v,facing);
   let rgb=select(a.diffuse,u.diffuse.rgb*v.color,u.flags.w<0.);
   return Fields(vec4f(rgb,abs(u.flags.w)),vec4f(a.normal,a.roughness));
 }`
  );
}
function variant(name) {
  const code = materialCode();
  const expr = {
    first: "fma(a.yzx,b.zxy,-(a.zxy*b.yzx))",
    second: "fma(-a.zxy,b.yzx,a.yzx*b.zxy)",
    reversed: "-cross(b,a)",
    separate: "a.yzx*b.zxy-a.zxy*b.yzx",
  };
  if (name in expr)
    return code.replace(
      "var flatNormal=normalize(cross(dpdx(p),dpdy(p)));",
      "let a=dpdx(p);let b=dpdy(p);var flatNormal=normalize(" + expr[name] + ");"
    );
  if (name === "xy" || name === "zy") return code.replace("select(p.xy,p.zy,abs(flatNormal.x)>abs(flatNormal.z))", "p." + name);
  if (name === "axis") return code.replace("return Material(c,n,", "return Material(flatNormal,side.xyx,");
  if (name === "foot") return code.replace("return Material(c,n,", "return Material(dpdx(p),dpdy(p),");
  if (name === "branch") return code.replace("return Material(c,n,", "return Material(vec3f(pit,zone,fade),p,");
  if (name === "raw")
    return code
      .replace("var flatNormal=normalize(cross(dpdx(p),dpdy(p)));", "let pre=cross(dpdx(p),dpdy(p));var flatNormal=normalize(pre);")
      .replace("abs(flatNormal.x)>abs(flatNormal.z)", "select(abs(pre.x)>abs(pre.z),abs(flatNormal.x)>abs(flatNormal.z),ledge>0.)");
  assert.equal(name, "original");
  return code;
}
// Keep the first product fused for the face determinant. See the recorded two-quad test.
const shader = variant(process.env.CLIFF_VARIANT || "first");
// Pigment, final normal, roughness and depth are native shader diagnostics.
// The default labPass value of zero leaves ordinary site output alone.
function install() {
  const proto = WebGL2RenderingContext.prototype,
    orig = proto.shaderSource;
  proto.shaderSource = function (shader, code) {
    if (code.includes("float sandHeight = -.012*iron") && code.includes("PhysicalMaterial material;")) {
      code = code.replace("void main() {", "uniform int labPass; uniform float labId;\nvoid main() {");
      code =
        code.slice(0, code.lastIndexOf("}")) +
        "if(labPass==1)gl_FragColor=vec4(material.diffuseColor,labId);\n" +
        "if(labPass==2)gl_FragColor=vec4(normal,material.roughness);\n" +
        "if(labPass==3)gl_FragColor=vec4(gl_FragCoord.z,0.,0.,1.);\n}";
    }
    orig.call(this, shader, code);
  };
}
// Serialize object-space attributes once. No reference framebuffer is shared with WebGPU.
function grab(e, { w, h }) {
  const { renderer, scene, THREE: T, beauty } = window.cliffInputs;
  const camera = beauty.camera,
    gl = renderer.getContext(),
    direct = renderer.renderBufferDirect;
  const savedTarget = renderer.getRenderTarget(),
    prior = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthTexture: new T.DepthTexture(w, h, T.FloatType) });
  const old = gl.drawElements,
    background = scene.background;
  const draws = [],
    omitted = [],
    images = [],
    fresh = {};
  const ids = (window.cliffIDs ??= new Map());
  const valid = /^(?:coast_continuous_cliff_foundation(?:_\d+)?|core_carved_mainland00[12](?:_\d+)?)$/;
  let record = null,
    pass = 0,
    calls = 0;
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const array = (g, name) => {
    const a = g.getAttribute(name);
    const out = new Float32Array(3 * g.getAttribute("position").count);
    if (!a && name === "color") return out.fill(1);
    assert(a && a.itemSize >= 3 && a.count === out.length / 3, "attribute " + name);
    for (let j = 0; j < a.count; j++) {
      out[3 * j] = a.getX(j);
      out[3 * j + 1] = a.getY(j);
      out[3 * j + 2] = a.getZ(j);
    }
    return out;
  };
  renderer.renderBufferDirect = function (cam, s, g, m, o) {
    if (cam !== camera || renderer.getRenderTarget() !== target || !valid.test(o.name)) return;
    if (!/sandstone|sediment/i.test(m.name)) {
      if (pass === 1) omitted.push([o.name, m.name]);
      return;
    }
    assert(g.index && !o.isInstancedMesh && !o.isSkinnedMesh && !g.morphAttributes.position && !m.map, "unsupported geometry " + o.name);
    record = { g, m, o };
    try {
      return direct.apply(this, arguments);
    } finally {
      record = null;
    }
  };
  gl.drawElements = function (mode, count, type, off) {
    if (!record) return old.apply(this, arguments);
    const { o, g, m } = record,
      p = gl.getParameter(gl.CURRENT_PROGRAM);
    const loc = (k) => gl.getUniformLocation(p, k),
      get = (k) => gl.getUniform(p, loc(k));
    const key = o.name + "/" + m.name;
    assert(loc("labPass") && mode === gl.TRIANGLES && count % 3 === 0, "untapped " + key);
    const id = ids.get(key) ?? ids.size + 1;
    if (!ids.has(key)) {
      ids.set(key, id);
      const offset = off / g.index.array.BYTES_PER_ELEMENT;
      fresh[id + "-idx"] = Uint32Array.from(g.index.array.subarray(offset, offset + count));
      for (const name of ["position", "color", "normal"]) fresh[id + "-" + name] = array(g, name);
    }
    if (pass === 1) {
      assert(
        !gl.isEnabled(gl.CULL_FACE) &&
          gl.isEnabled(gl.DEPTH_TEST) &&
          gl.getParameter(gl.DEPTH_FUNC) === gl.LEQUAL &&
          gl.getParameter(gl.DEPTH_WRITEMASK) &&
          !gl.isEnabled(gl.BLEND) &&
          !gl.isEnabled(gl.POLYGON_OFFSET_FILL),
        "state " + key
      );
      assert(get("surfaceOctaves") === 3 && get("metalness") === 0, "lighting " + key);
      const mv = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld);
      const nm = new T.Matrix3().getNormalMatrix(mv);
      const check = (k, value) => {
        const live = get(k);
        assert(value.length === live.length && value.every((v, j) => Math.fround(v) === live[j]), "matrix " + k);
        return value;
      };
      draws.push({
        id,
        key,
        object: o.name,
        material: m.name,
        count,
        ccw: gl.getParameter(gl.FRONT_FACE) === gl.CCW,
        flags: ["coastalSoil", "shellCover", "galleryWall"].map(get),
        diffuse: Array.from(get("diffuse")),
        roughness: get("roughness"),
        model: check("modelMatrix", o.matrixWorld.toArray()),
        mv: check("modelViewMatrix", mv.toArray()),
        norm: check("normalMatrix", nm.toArray()),
      });
    }
    assert(draws[calls]?.id === id, "draw order");
    calls++;
    gl.uniform1i(loc("labPass"), pass);
    gl.uniform1f(loc("labId"), id);
    try {
      return old.apply(this, arguments);
    } finally {
      gl.uniform1i(loc("labPass"), 0);
    }
  };
  try {
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    for (pass = 1; pass <= 3; pass++) {
      calls = 0;
      renderer.clear();
      renderer.render(scene, camera);
      assert(calls > 0 && calls === draws.length, "no main cliff draws " + JSON.stringify(omitted));
      const image = new Float32Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, image);
      assert(gl.getError() === gl.NO_ERROR, "native reference failed");
      if (pass === 3) {
        const depth = new Float32Array(w * h);
        for (let i = 0; i < depth.length; i++) depth[i] = image[4 * i + 3] === 0 ? 1 : image[4 * i];
        images.push(depth);
      } else images.push(image);
    }
    const ocean = e.labScene.surfEvidence(0, -20);
    window.toSave = { ...fresh, albedo: images[0], surface: images[1], depth: images[2] };
    return {
      w,
      h,
      view: camera.matrixWorldInverse.toArray(),
      proj: camera.projectionMatrix.toArray(),
      eye: camera.position.toArray(),
      fov: camera.fov,
      water: ocean.seconds,
      draws,
      omitted,
      gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
    };
  } finally {
    gl.drawElements = old;
    renderer.renderBufferDirect = direct;
    scene.background = background;
    renderer.setClearColor(prior, alpha);
    renderer.setRenderTarget(savedTarget);
    target.dispose();
  }
}
// Move large views out in blocks, never over a network.
async function collect(page) {
  const pieces = {};
  await page.route(base + "/__cliff/save/*", (r) => {
    const key = new URL(r.request().url()).pathname.split("/").pop();
    assert(/^[a-z0-9-]+$/.test(key));
    (pieces[key] ??= []).push(r.request().postDataBuffer());
    return r.fulfill({ status: 204 });
  });
  return async () => {
    await page.evaluate(async () => {
      for (const [key, x] of Object.entries(window.toSave)) {
        const v = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
        for (let j = 0; j < v.length; j += 4194304) {
          const res = await fetch("/__cliff/save/" + key, { method: "POST", body: v.subarray(j, j + 4194304) });
          if (!res.ok) throw Error(key);
        }
      }
      window.toSave = null;
    });
    const output = {};
    for (const key of Object.keys(pieces)) {
      output[key] = Buffer.concat(pieces[key]);
      delete pieces[key];
    }
    return output;
  };
}
async function capture(browser) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  listen(page);
  await page.addInitScript(install);
  const collectFrame = await collect(page);
  await page.clock.setFixedTime(new Date("2026-06-21T15:00:00-07:00"));
  await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));

  const source = read("assets/js/home-scene/realism.mjs"),
    pin = "if (bloom) composer.addPass(bloom);";
  assert.equal(source.split(pin).length, 2);
  await page.route(/\/assets\/js\/home-scene\/realism\.mjs/, (r) =>
    r.fulfill({ body: source.replace(pin, () => pin + "\nwindow.cliffInputs={renderer,scene,THREE,beauty};"), contentType: "text/javascript" })
  );
  const frames = [0, 1, 2, 2],
    assets = {};
  await page.goto(base + "/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed", { waitUntil: "domcontentloaded" });
  await page.locator("[data-home-desk-scene]").evaluate((e) => {
    e.dataset.avatar = "lizard";
  });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
  console.log("Home ready.", w);
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.labScene?.collisionGrid()?.ready, null, { timeout: 120000 });
  await page
    .locator('[data-world-room="outside"]')
    .first()
    .evaluate((b) => b.click());
  // Camera movement must not be confused with the first reveal of the
  // distant hills or the planting over the roof.
  await page.waitForFunction(
    () => {
      const world = document.querySelector("[data-home-desk-scene]").labScene.scene;
      return ["coastal-hinterland", "clifftop-flora"].every((name) => world.getObjectByName(name)?.visible);
    },
    null,
    { timeout: 90000 }
  );

  const result = [];
  for (const [i, k] of frames.entries()) {
    const eye = [-11.8569 + 0.2 * k, 17.15754, -44.6136],
      target = [3, -0.2, -2.4],
      seconds = 3 + k / 10;
    const [x, y, z] = eye.map((v, j) => v - target[j]);
    const pose = { target, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: 38, free: true };
    // Advance the Pacific simulation and manual camera. Repeat the last pose unchanged.
    if (i < 3) {
      await scene.evaluate(
        (e, { seconds, pose }) => {
          if (!e.labScene.captureSurfTime(seconds)) throw Error("Surf time rejected");
          e.setLabCamera(pose);
        },
        { seconds, pose }
      );
      // The camera refits the coast shadow after 600 ms of rest. A 350 ms
      // wait compared a moving fit with a settled one at the repeat pose.
      await page.waitForTimeout(i ? 1700 : 3600);
    }

    await scene.evaluate((e, v) => e.setLabCamera({ ...v, yaw: e.getSceneEvidence().cameraOrbit.yaw }), pose);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const record = await scene.evaluate(grab, { w, h });
    record.seconds = seconds;
    assert(/nvidia/i.test(record.gpu));
    assert(record.eye.every((v, j) => Math.abs(v - eye[j]) < 0.0001) && Math.abs(record.fov - 38) < 1e-5);
    assert(record.water <= seconds + 1e-6 && record.water > seconds - 1 / 24 - 1 / 84 - 1e-6);
    assert.equal(new Set(record.draws.map((d) => d.id)).size, record.draws.length);
    save(i + "-camera.json", json(record));
    const samples = await collectFrame();
    for (const [key, b] of Object.entries(samples)) {
      if (/^\d+-/.test(key)) {
        assets[key] = { bytes: b.length, hash: hash(b) };
        save(key + ".bin", b);
      } else {
        save(i + "-gl-" + key, b);
      }
    }
    console.log(
      "Native",
      i,
      record.eye,
      record.draws.map((d) => d.key),
      record.omitted
    );
    result.push(record);
    assert.deepEqual(errors, []);
  }
  await page.close();
  save("inputs.json", json({ source: hash(source), browser: browser.version(), assets, frames: result }));
}
// This page has no site scene, GL renderer or reference images. Parameters include
// camera matrices and material constants only. The four streams are object-local.
async function draw({ shader, w, h }) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware WebGPU required");
  const device = await adapter.requestDevice(),
    q = device.queue,
    B = GPUBufferUsage,
    U = GPUTextureUsage;
  const faults = [];
  device.addEventListener("uncapturederror", (e) => faults.push(e.error.message));
  const code = device.createShaderModule({ code: shader });
  for (const m of (await code.getCompilationInfo()).messages) if (m.type === "error") throw Error(m.lineNum + ":" + m.linePos + " " + m.message);
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module: code,
      entryPoint: "vs",
      buffers: [0, 1, 2].map((shaderLocation) => ({ arrayStride: 12, attributes: [{ shaderLocation, format: "float32x3", offset: 0 }] })),
    },
    fragment: { module: code, entryPoint: "fs", targets: [{ format: "rgba32float" }, { format: "rgba32float" }] },
    primitive: { frontFace: "cw", cullMode: "none" },
    depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  const texture = (format) => device.createTexture({ size: [w, h], format, usage: U.RENDER_ATTACHMENT | U.COPY_SRC });
  const colors = [texture("rgba32float"), texture("rgba32float")],
    depth = texture("depth32float");
  const bytes = w * h * 4,
    len = bytes * 9;
  const read = device.createBuffer({ size: len, usage: B.MAP_READ | B.COPY_DST });
  const streams = new Map();
  async function upload(id, key) {
    const response = await fetch("geometry/" + id + "-" + key);
    if (!response.ok) throw Error("Missing " + key);
    const data = await response.arrayBuffer();
    const buffer = device.createBuffer({ size: data.byteLength, usage: B.COPY_DST | (key === "idx" ? B.INDEX : B.VERTEX) });
    q.writeBuffer(buffer, 0, data);
    return buffer;
  }
  window.renderCliffs = async ({ view, proj, draws }, skip) => {
    for (const d of draws)
      if (!streams.has(d.id)) {
        const ub = device.createBuffer({ size: 84 * 4, usage: B.UNIFORM | B.COPY_DST });
        const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
        const buffers = await Promise.all(["position", "normal", "color", "idx"].map((k) => upload(d.id, k)));
        streams.set(d.id, { ub, buffers, group });
      }
    const enc = device.createCommandEncoder(),
      pass = enc.beginRenderPass({
        colorAttachments: colors.map((tex) => ({ view: tex.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" })),
        depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
      });
    pass.setPipeline(pipeline);
    for (const d of draws) {
      if (!d.ccw) throw Error("Mirrored cliff facing");
      const { ub, buffers, group } = streams.get(d.id);
      const nm = d.norm;
      const params = new Float32Array([
        ...d.model,
        ...d.mv,
        ...proj,
        ...nm.slice(0, 3),
        0,
        ...nm.slice(3, 6),
        0,
        ...nm.slice(6),
        0,
        ...d.diffuse,
        d.roughness,
        ...d.flags,
        skip ? -d.id : d.id,
        ...view,
      ]);
      if (params.length !== 84 || !params.every(Number.isFinite) || buffers[3].size !== d.count * 4) throw Error("Unsupported stream");
      q.writeBuffer(ub, 0, params);
      pass.setBindGroup(0, group);
      for (let j = 0; j < 3; j++) pass.setVertexBuffer(j, buffers[j]);
      pass.setIndexBuffer(buffers[3], "uint32");
      pass.drawIndexed(d.count);
    }
    pass.end();
    colors.forEach((texture, i) => enc.copyTextureToBuffer({ texture }, { buffer: read, offset: i * bytes * 4, bytesPerRow: w * 16 }, [w, h]));
    enc.copyTextureToBuffer({ texture: depth, aspect: "depth-only" }, { buffer: read, offset: bytes * 8, bytesPerRow: w * 4 }, [w, h]);
    q.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const dst = new Float32Array(read.getMappedRange());
    window.toSave = { albedo: dst.slice(0, 4 * w * h) };
    if (!skip) {
      window.toSave.surface = dst.slice(4 * w * h, 8 * w * h);
      window.toSave.depth = dst.slice(8 * w * h);
    }
    read.unmap();
    if (faults.length) throw Error(faults.join(";"));
  };
  return adapter.info.vendor + " " + adapter.info.architecture;
}

async function replay(browser, inputs, test = null) {
  const page = await browser.newPage();
  listen(page);
  const collectFrame = await collect(page);
  await page.route(base + "/__cliff/", (r) => r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' }));
  await page.route(base + "/__cliff/geometry/*", (r) => {
    const key = new URL(r.request().url()).pathname.split("/").pop();
    assert(/^\d+-(idx|position|normal|color)$/.test(key));
    const b = data(key + ".bin");
    assert.equal(hash(b), inputs.assets[key].hash);
    return r.fulfill({ body: b, contentType: "application/octet-stream" });
  });
  await page.goto(base + "/__cliff/");
  const { w, h } = inputs.frames[0];
  const gpu = await page.evaluate(draw, { shader: test ? variant(test) : shader, w, h });
  assert(/nvidia/i.test(gpu));
  for (const [i, { view, proj, draws }] of inputs.frames.entries()) {
    if (test && i !== 1) continue;
    for (const skip of i === 0 ? [false, true] : [false]) {
      await page.evaluate(({ frame, skip }) => window.renderCliffs(frame, skip), { frame: { view, proj, draws }, skip });
      const result = await collectFrame();
      if (test) {
        await page.close();
        assert.deepEqual(errors, []);
        return result;
      }
      for (const [key, b] of Object.entries(result)) save(i + (skip ? "-control-" : "-gpu-") + key, b);
      console.log("WebGPU", gpu, i, skip ? "unweathered" : "current", hash(result.albedo).slice(0, 12));
    }
  }
  assert.deepEqual(errors, []);
  await page.close();
  save("render.json", json({ gpu, shader: hash(shader) }));
}

async function evaluateVariants(browser, inputs) {
  const report = {};
  const n = inputs.frames[1].w * inputs.frames[1].h,
    w = inputs.frames[1].w;
  const buf = (x) => new Float32Array(x.buffer, x.byteOffset, x.length / 4);
  const lost = JSON.parse(data("score.json")).frames[1].examples.map(([x, y]) => x + y * w);
  for (const name of ["axis", "foot", "branch", "xy", "zy", "first", "second", "reversed", "separate", "raw"]) {
    const result = await replay(browser, inputs, name);
    const fields = {};
    for (const k of ["albedo", "surface"]) {
      const a = buf(result[k]),
        b = buf(data("1-gl-" + k));
      let count = 0,
        peak = 0;
      const sample = lost.map((j) => Array.from(a.subarray(4 * j, 4 * j + 4)));
      for (let i = 0; i < 4 * n; i += 4) {
        const e = Math.max(...[0, 1, 2, 3].map((j) => Math.abs(a[i + j] - b[i + j])));
        if (e > 1 / 1024) count++;
        peak = Math.max(peak, e);
      }
      fields[k] = { count, peak, sample };
    }
    report[name] = fields;
    console.log(name, fields.albedo.count, fields.surface.count);
  }
  console.log("PROBE", json(report));
}
function score(inputs) {
  const limit = 1 / 1024,
    depthLimit = 1e-5;
  const engine = JSON.parse(data("render.json"));
  assert.equal(engine.shader, hash(shader));
  const result = { ...engine, browser: inputs.browser, source: inputs.source, limit, depthLimit, frames: [], failures: [] };
  let previous;
  for (const [i, f] of inputs.frames.entries()) {
    const { w, h } = f;
    const hashes = {};
    const load = (key) => {
      const b = data(i + "-" + key);
      assert.equal(b.length, w * h * (key.endsWith("depth") ? 4 : 16));
      hashes[key] = hash(b);
      return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    };
    const [albedo, normals, depth, rgb, normal, z] = ["gl-albedo", "gl-surface", "gl-depth", "gpu-albedo", "gpu-surface", "gpu-depth"].map(load);
    const control = i === 0 ? load("control-albedo") : null;
    const groups = Object.fromEntries(f.draws.map((d) => [d.id, { key: d.key, triangles: d.count / 3, native: 0, port: 0, mismatch: 0, failed: 0 }]));
    const r = {
      w,
      h,
      eye: f.eye,
      seconds: f.seconds,
      water: f.water,
      pixels: w * h,
      triangles: f.draws.reduce((a, d) => a + d.count / 3, 0),
      omitted: f.omitted,
      hashes,
      groups,
      covered: 0,
      coverageMismatch: 0,
      ownershipMismatch: 0,
      albedoOver: 0,
      normalOver: 0,
      roughOver: 0,
      depthOver: 0,
      failed: 0,
      peak: [0, 0, 0, 0],
      examples: [],
    };
    if (control) r.noWeatherOver = 0;
    const diff = (x, y, k) => Math.max(Math.abs(x[k] - y[k]), Math.abs(x[k + 1] - y[k + 1]), Math.abs(x[k + 2] - y[k + 2]));
    for (let j = 0; j < w * h; j++) {
      const k = j * 4,
        id = albedo[k + 3],
        test = rgb[k + 3];
      if (id) {
        groups[id].native++;
        r.covered++;
      }
      if (test) groups[test].port++;
      if (Boolean(id) !== Boolean(test)) r.coverageMismatch++;
      if (id !== test) {
        r.ownershipMismatch++;
        if (id) groups[id].mismatch++;
        if (test) groups[test].mismatch++;
      }
      const a = diff(albedo, rgb, k),
        n = diff(normals, normal, k),
        q = Math.abs(normals[k + 3] - normal[k + 3]),
        d = Math.abs(depth[j] - z[j]);
      if (!Number.isFinite(a + n + q + d)) throw Error("nonfinite");
      if (a > limit) r.albedoOver++;
      if (n > limit) r.normalOver++;
      if (q > limit) r.roughOver++;
      if (d > depthLimit) r.depthOver++;
      r.peak[0] = Math.max(a, r.peak[0]);
      r.peak[1] = Math.max(n, r.peak[1]);
      r.peak[2] = Math.max(q, r.peak[2]);
      r.peak[3] = Math.max(d, r.peak[3]);
      if (control && diff(control, albedo, k) > limit) r.noWeatherOver++;
      if (id !== test || a > limit || n > limit || q > limit || d > depthLimit) {
        r.failed++;
        if (id) groups[id].failed++;
        if (r.examples.length < 10) r.examples.push([j % w, Math.floor(j / w), id, test, a, n, q, d]);
      }
    }
    if (r.failed || !r.covered || r.noWeatherOver === 0) result.failures.push("pose " + i);
    if (i === 3) {
      if (json(hashes) !== json(previous.hashes) || json(f.view) !== json(inputs.frames[2].view)) result.failures.push("repeat");
    } else if (previous && previous.hashes["gl-albedo"] === hashes["gl-albedo"]) result.failures.push("motion " + i);
    previous = r;
    result.frames.push(r);
    console.log("score", i, r.covered, r.ownershipMismatch, r.failed, r.peak);
  }
  if (process.argv.includes("--check")) assert.deepEqual(result, JSON.parse(data("score.json")));
  else save("score.json", json(result));
  assert.deepEqual(result.failures, []);
}
(async () => {
  if (process.argv.includes("--code")) {
    console.log(shader);
    return;
  }
  if (process.argv.includes("--check")) return score(JSON.parse(data("inputs.json")));
  const replayOnly = process.argv.includes("--replay");
  const probe = process.argv.includes("--variants");
  if (!replayOnly && !probe) fs.mkdirSync(out);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    if (probe) return await evaluateVariants(browser, JSON.parse(data("inputs.json")));
    if (!replayOnly) await capture(browser);
    const inputs = JSON.parse(data("inputs.json"));
    assert.equal(inputs.frames.length, 4);
    assert.equal(inputs.browser, browser.version());
    await replay(browser, inputs);
    score(inputs);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
