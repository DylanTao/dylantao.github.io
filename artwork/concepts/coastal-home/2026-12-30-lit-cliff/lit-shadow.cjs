// Three external camera poses. The replay receives native geometry, uniforms and original incident-light maps only.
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
    "let flatNormal=normalize(cross(dpdx(p),dpdy(p)));",
    `
 var flatNormal=normalize(cross(dpdx(p),dpdy(p)));
 let ledge=soil*shell*smoothstep(-7.5,-7.25,p.y)*(1.-smoothstep(-5.87,-5.4,p.y));
 if(ledge>0.){
  c*=mix(vec3f(1.),vec3f(.63,.46,.295)/max(u.diffuse.xyz,vec3f(.01)),ledge);
  let rounded=normalize((vec4f(v.normal,0.)*scene.view).xyz);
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
  const base = (file) => read("artwork/concepts/coastal-home/2026-12-29-foundation-wgsl/" + file + ".wgsl");
  const lit = base("shade")
    .replace("if(u.flags.z>0.)", "if(u.penumbra.y>0.)")
    .replace("mix(illum,u.fog.rgb,fog),1.", "mix(illum,u.fog.rgb,fog),u.penumbra.z");
  assert(lit.includes("u.penumbra.z") && lit.includes("u.penumbra.y"));
  return [
    s.replace(
      "var flatNormal=normalize(cross(dpdx(p),dpdy(p)));",
      "let a=dpdx(p);let b=dpdy(p);var flatNormal=normalize(fma(a.yzx,b.zxy,-(a.zxy*b.yzx)));"
    ),
    base("incident"),
    lit,
  ].join("\n");
}
const shader = materialCode();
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
        "if(labPass==3)gl_FragColor=vec4(gl_FragCoord.z,0.,0.,1.);if(labPass>=4)gl_FragColor.a=labId;\n}";
    }
    orig.call(this, shader, code);
  };
}
// Serialize object-space attributes once. No reference framebuffer is shared with WebGPU.
function grab(e, { w, h, empty }) {
  const { renderer, scene, THREE: T, beauty } = window.cliffInputs;
  const camera = beauty.camera,
    gl = renderer.getContext(),
    direct = renderer.renderBufferDirect;
  const savedTarget = renderer.getRenderTarget(),
    prior = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthTexture: new T.DepthTexture(w, h, T.FloatType) });
  const old = gl.drawElements,
    background = scene.background,
    autoUpdate = renderer.shadowMap.autoUpdate,
    needsUpdate = renderer.shadowMap.needsUpdate;
  const draws = [],
    omitted = [],
    images = [],
    fresh = {},
    maps = {};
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
      const uniforms = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name, size } = gl.getActiveUniform(p, i),
          v = gl.getUniform(p, gl.getUniformLocation(p, name));
        uniforms[name] = ArrayBuffer.isView(v) ? Array.from(v) : v;
        for (let j = 1; j < size; j++) {
          const k = name.replace("[0]", "[" + j + "]");
          const item = gl.getUniform(p, gl.getUniformLocation(p, k));
          uniforms[k] = ArrayBuffer.isView(item) ? Array.from(item) : item;
        }
      }
      if (draws.length === 0) {
        const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
          active = gl.getParameter(gl.ACTIVE_TEXTURE);
        const fb = gl.createFramebuffer();
        try {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
          const sizes = {
            slfPositions: [128, 1],
            slfMoments: [8, 1024],
            slfCoefficients: [4, 128],
            "directionalShadowMap[0]": uniforms["directionalLightShadows[0].shadowMapSize"],
            envMap: [768, 1024],
          };
          for (const [key, [w, h]] of Object.entries(sizes)) {
            gl.activeTexture(gl.TEXTURE0 + uniforms[key]);
            const texture = gl.getParameter(gl.TEXTURE_BINDING_2D);
            gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Missing texture " + key);
            const isByte = key.startsWith("directional"),
              isHalf = key === "envMap";
            const array = isByte ? new Uint8Array(w * h * 4) : new Float32Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, isByte ? gl.UNSIGNED_BYTE : gl.FLOAT, array);
            const err = gl.getError();
            if (err !== gl.NO_ERROR) throw Error("Texture " + key + " " + err);
            if (isByte && empty === array.some((x) => x !== 255)) throw Error("Unexpected shadow map contents");
            const file = "map-" + Object.keys(maps).length;
            fresh[file] = isHalf ? Float16Array.from(array) : array;
            maps[key] = { file, w, h, format: isByte ? "rgba8unorm" : isHalf ? "rgba16float" : "rgba32float" };
          }
        } finally {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous);
          gl.activeTexture(active);
          gl.deleteFramebuffer(fb);
        }
      }

      draws.push({
        uniforms,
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
    // Retain the shadow map from the last full scene. Filtering the casters in a new shadow render would invalidate it.
    if (!empty) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
    }
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    for (pass = 1; pass <= 5; pass++) {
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
    assert(
      images[3].every((n, k) => Number.isFinite(n) && n === images[4][k]),
      "GL repeat changed"
    );
    window.toSave = { ...fresh, albedo: images[0], surface: images[1], depth: images[2], lit: images[3] };
    return {
      w,
      h,
      view: camera.matrixWorldInverse.toArray(),
      proj: camera.projectionMatrix.toArray(),
      eye: camera.position.toArray(),
      fov: camera.fov,
      water: ocean.seconds,
      draws,
      maps,
      omitted,
      gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
    };
  } finally {
    gl.drawElements = old;
    renderer.renderBufferDirect = direct;
    scene.background = background;
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.shadowMap.needsUpdate = needsUpdate;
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
  const frames = process.argv.includes("--pilot") ? [0] : [0, 1, 2, 2],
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
    const record = await scene.evaluate(grab, { w, h, empty: process.argv.includes("--empty") });
    record.seconds = seconds;
    assert(/nvidia/i.test(record.gpu));
    assert(record.eye.every((v, j) => Math.abs(v - eye[j]) < 0.0001) && Math.abs(record.fov - 38) < 1e-5);
    assert(record.water <= seconds + 1e-6 && record.water > seconds - 1 / 24 - 1 / 84 - 1e-6);
    assert.equal(new Set(record.draws.map((d) => d.id)).size, record.draws.length);
    assert.equal(record.draws.length, 8);
    const samples = await collectFrame();
    for (const [key, b] of Object.entries(samples)) {
      if (/^\d+-/.test(key)) {
        assets[key] = { bytes: b.length, hash: hash(b) };
        save(key + ".bin", b);
      } else if (key.startsWith("map-")) {
        const map = Object.values(record.maps).find((m) => m.file === key);
        map.hash = hash(b);
        save(i + "-" + key + ".bin", b);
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
    save(i + "-camera.json", json(record));
    result.push(record);
    assert.deepEqual(errors, []);
  }
  await page.close();
  save("inputs.json", json({ source: hash(source), browser: browser.version(), assets, frames: result }));
}

async function render(shader) {
  const raw = await (await fetch("inputs")).json();
  const get = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw Error("Missing " + url);
    return new Uint8Array(await r.arrayBuffer());
  };
  for (const m of Object.values(raw.maps)) m.data = await get(m.data);
  for (const d of raw.draws) for (const name of ["indices", "position", "color", "normal"]) d[name] = await get(d[name]);
  const { w, h, draws } = raw;
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware adapter required");
  const device = await adapter.requestDevice();
  device.lost.then((info) => {
    if (info.reason !== "destroyed") console.error("WebGPU device lost", info.reason, info.message);
  });
  const errors = [];
  device.addEventListener("uncapturederror", (e) => errors.push(e.error.message));
  const code = device.createShaderModule({ code: shader });
  const info = await code.getCompilationInfo();
  for (const m of info.messages) if (m.type === "error") throw Error(m.lineNum + ":" + m.linePos + " " + m.message);
  const q = device.queue,
    U = GPUTextureUsage,
    B = GPUBufferUsage;
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module: code,
      entryPoint: "vs",
      buffers: [0, 1, 2].map((shaderLocation) => ({ arrayStride: 12, attributes: [{ shaderLocation, format: "float32x3", offset: 0 }] })),
    },
    fragment: { module: code, entryPoint: "fs", targets: ["rgba32float", "rgba16float", "rgba16float"].map((format) => ({ format })) },
    primitive: { frontFace: "cw", cullMode: "none" },
    depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  function upload(v, usage) {
    const bytes = v;
    const buffer = device.createBuffer({ size: bytes.byteLength, usage: usage | B.COPY_DST });
    q.writeBuffer(buffer, 0, bytes);
    return buffer;
  }
  const maps = raw.maps;
  function tex(key) {
    const { w, h, format, data } = maps[key];
    const tex = device.createTexture({ size: [w, h], format, usage: U.TEXTURE_BINDING | U.COPY_DST });
    q.writeTexture({ texture: tex }, data, { bytesPerRow: w * (format === "rgba8unorm" ? 4 : 8) }, [w, h]);
    return tex.createView();
  }
  const incident = [
    ...["slfPositions", "slfMoments", "slfCoefficients"].map((k) => ({ buffer: upload(maps[k].data, B.STORAGE) })),
    tex("envMap"),
    device.createSampler({ minFilter: "linear", magFilter: "linear" }),
    tex("directionalShadowMap[0]"),
  ];
  function lights(u) {
    if (u.slfReady !== 1 || u.envMapRotation.join() !== "1,0,0,0,1,0,0,0,1") throw Error("Unported material input");
    const prefix = "directionalLightShadows[0].";
    const a = [
      ...u.viewMatrix,
      ...u["directionalShadowMatrix[0]"],
      ...u["directionalLights[0].color"],
      u[prefix + "shadowBias"],
      u[prefix + "shadowNormalBias"],
      u.installActive,
      u.envMapIntensity,
      0,
    ];
    const add = (name, i, w = 0) => {
      const vec = u[name + "[" + i + "]"];
      a.push(...vec);
      if (vec.length === 3) a.push(w);
    };
    for (let i = 0; i < 4; i++) add("slfFallback", i);
    for (let i = 0; i < 16; i++) for (const part of ["Min", "Max", "Frame", "Axis"]) add("slfRegion" + part, i);
    for (let i = 0; i < 18; i++) for (const part of ["A", "B", "Color", "Min", "Max"]) add("installLine" + part, i);
    for (let i = 0; i < 10; i++)
      for (const part of ["Position", "Color", "Cone", "Min", "Max"]) add("installPoint" + part, i, u["installShadeTransmission[" + i + "]"]);
    if (a.length !== 872 || !a.every(Number.isFinite)) throw Error("Source block " + a.length);
    return upload(new Float32Array(a), B.STORAGE);
  }
  let count = 0;
  const list = draws.map((d) => {
    const u = d.uniforms;
    if (!d.ccw || u.isOrthographic || u.surfaceOctaves !== 3 || u.contactEnabled || u.metalness !== 0 || d.count % 3) throw Error("Missing feature");
    const nm = u.normalMatrix,
      p = "spotLights[0].";
    const a = [
      ...u.modelMatrix,
      ...u.modelViewMatrix,
      ...u.projectionMatrix,
      ...nm.slice(0, 3),
      0,
      ...nm.slice(3, 6),
      0,
      ...nm.slice(6),
      0,
      ...u.diffuse,
      u.roughness,
      u.coastalSoil,
      u.shellCover,
      u.galleryWall,
      Number(u.receiveShadow),
      ...u.fogColor,
      u.fogNear,
      ...u["directionalLights[0].direction"],
      u.fogFar,
      ...u[p + "direction"],
      u[p + "coneCos"],
      u[p + "penumbraCos"],
      0,
      d.id,
      0,
    ];
    for (let i = 0; i < 8; i++) {
      const key = i === 7 ? p : "pointLights[" + i + "].";
      a.push(...u[key + "position"], u[key + "distance"], ...u[key + "color"], u[key + "decay"]);
    }
    if (a.length !== 148 || !a.every(Number.isFinite)) throw Error("Bad uniform block " + a.length);
    count += d.count / 3;
    const ub = upload(new Float32Array(a), B.UNIFORM);
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: ub } },
        { binding: 1, resource: { buffer: lights(u) } },
        ...incident.map((resource, i) => ({ binding: i + 2, resource })),
      ],
    });
    return { group, ub, buffers: [d.position, d.normal, d.color].map((s) => upload(s, B.VERTEX)), idx: upload(d.indices, B.INDEX), count: d.count };
  });
  const textures = ["rgba32float", "rgba16float", "rgba16float"].map((format) =>
    device.createTexture({ size: [w, h], format, usage: U.RENDER_ATTACHMENT | U.COPY_SRC })
  );
  const depth = device.createTexture({ size: [w, h], format: "depth32float", usage: U.RENDER_ATTACHMENT });
  const bytes = w * h * 16;
  const read = device.createBuffer({ size: bytes, usage: B.COPY_DST | B.MAP_READ });
  async function draw(control) {
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: textures.map((img) => ({ view: img.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" })),
      depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" },
    });
    pass.setPipeline(pipeline);
    for (const d of list) {
      q.writeBuffer(d.ub, 81 * 4, new Float32Array([control]));
      pass.setBindGroup(0, d.group);
      d.buffers.forEach((b, i) => pass.setVertexBuffer(i, b));
      pass.setIndexBuffer(d.idx, "uint32");
      pass.drawIndexed(d.count);
    }
    pass.end();
    enc.copyTextureToBuffer({ texture: textures[0] }, { buffer: read, bytesPerRow: w * 16 }, [w, h]);
    q.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const a = new Uint8Array(read.getMappedRange()).slice();
    read.unmap();
    return a;
  }
  const actual = await draw(0),
    control = await draw(1),
    repeat = await draw(0);
  if (errors.length) throw Error(errors.join(","));
  device.destroy();
  if (!actual.every((x, i) => x === repeat[i])) throw Error("Nonrepeatable WebGPU draw");
  window.toSave = { lit: actual, control };
  return { gpu: adapter.info.vendor + " " + adapter.info.architecture, count };
}

function inputsFor(inputs, i, payloads) {
  const frame = inputs.frames[i];
  function payload(file, sha) {
    const b = data(file);
    assert.equal(hash(b), sha);
    if (payloads) payloads.set(file, b);
    return "asset/" + file;
  }
  const maps = Object.fromEntries(
    Object.entries(frame.maps).map(([name, m]) => {
      const { w, h, format } = m;
      return [name, { w, h, format, data: payload(i + "-" + m.file + ".bin", m.hash) }];
    })
  );
  const draws = frame.draws.map(({ id, ccw, uniforms, count }) => {
    const asset = (k) => payload(id + "-" + k + ".bin", inputs.assets[id + "-" + k].hash);
    return { id, ccw, uniforms, count, position: asset("position"), normal: asset("normal"), color: asset("color"), indices: asset("idx") };
  });
  return { w: frame.w, h: frame.h, maps, draws };
}
async function replay(browser, inputs) {
  const page = await browser.newPage();
  listen(page);
  const origin = base + "/__cliff/replay/";
  let packet;
  const payloads = new Map();
  await page.route("**/*", (r) => {
    if (r.request().url() === origin) return r.fulfill({ body: "<!doctype html><title>Lit cliff</title>", contentType: "text/html" });
    if (r.request().url() === origin + "inputs") return r.fulfill({ body: packet, contentType: "application/json" });
    if (
      r
        .request()
        .url()
        .startsWith(origin + "asset/")
    ) {
      const file = r
        .request()
        .url()
        .slice((origin + "asset/").length);
      if (payloads.has(file)) return r.fulfill({ body: payloads.get(file), contentType: "application/octet-stream" });
    }
    return r.abort();
  });
  const saveFrame = await collect(page);
  await page.goto(origin);
  const results = [];
  for (let i = 0; i < inputs.frames.length; i++) {
    payloads.clear();
    const raw = inputsFor(inputs, i, payloads);
    packet = JSON.stringify(raw);
    let timer, result;
    try {
      const limit = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("WebGPU replay timed out on pose " + i)), 120000);
      });
      result = await Promise.race([page.evaluate(render, shader), limit]);
    } finally {
      clearTimeout(timer);
    }
    assert.equal(
      result.count,
      raw.draws.reduce((n, d) => n + d.count / 3, 0)
    );
    const sample = await saveFrame();
    for (const [k, v] of Object.entries(sample)) {
      const key = i + "-gpu-" + k;
      if (fs.existsSync(path.join(out, key))) assert(data(key).equals(v), "Mismatched prior read " + key);
      else save(key, v);
    }
    results.push(result);
    console.log("WebGPU", i, result);
    assert.deepEqual(errors, []);
  }
  save("render.json", json({ results, shader: hash(shader) }));
  await page.close();
}
function score(inputs) {
  const render = JSON.parse(data("render.json"));
  assert.equal(render.shader, hash(shader));
  const stats = () => ({ n: 0, peak: 0, over: 0, controlOver: 0, absolute: 0, controlAbsolute: 0, peakAt: null });
  const reports = inputs.frames.map((f, i) => {
    if (process.argv.includes("--check")) inputsFor(inputs, i);
    const read = (name) => {
      const b = data(i + "-" + name);
      assert.equal(b.length, f.w * f.h * 16);
      return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    };
    const a = read("gl-lit"),
      b = read("gpu-lit"),
      c = read("gpu-control");
    const r = {
      pose: i,
      skyMismatch: 0,
      idMismatch: 0,
      total: stats(),
      objects: Object.fromEntries(f.draws.map((d) => [d.id, { key: d.key, ...stats() }])),
    };
    for (let j = 0; j < a.length; j += 4) {
      const id = a[j + 3];
      assert(b[j + 3] === c[j + 3]);
      if (!!id !== !!b[j + 3]) r.skyMismatch++;
      if (id !== b[j + 3]) r.idMismatch++;
      if (!id && !b[j + 3]) continue;
      let high = 0,
        alt = 0,
        sum = 0,
        bad = 0;
      for (let k = j; k < j + 3; k++) {
        const d = Math.abs(a[k] - b[k]),
          e = Math.abs(a[k] - c[k]);
        if (!Number.isFinite(d + e)) throw Error("Nonfinite pixel");
        high = Math.max(high, d);
        alt = Math.max(alt, e);
        sum += d;
        bad += e;
      }
      for (const item of [r.total, r.objects[id || b[j + 3]]]) {
        item.n++;
        if (high > item.peak) {
          item.peak = high;
          item.peakAt = [(j / 4) % f.w, Math.floor(j / (4 * f.w))];
        }
        item.absolute += sum;
        item.controlAbsolute += bad;
        item.over += high > 1 / 1024;
        item.controlOver += alt > 1 / 1024;
      }
    }
    for (const item of [r.total, ...Object.values(r.objects)]) {
      item.mae = item.absolute / Math.max(1, item.n * 3);
      item.controlMAE = item.controlAbsolute / Math.max(1, item.n * 3);
    }
    console.log("RGB", i, r.total, "coverage mismatch", r.skyMismatch, "id mismatch", r.idMismatch);
    return r;
  });
  if (inputs.frames.length === 4)
    for (const key of ["gl-lit", "gpu-lit"]) assert(data("2-" + key).equals(data("3-" + key)), "last pose changed " + key);
  const failed = reports.some((r) => r.skyMismatch || r.idMismatch || !r.total.n || r.total.over || !r.total.controlOver);
  const report = { threshold: 1 / 1024, failed, reports };
  if (!process.argv.includes("--check")) save("score.json", json(report));
  else assert.deepEqual(report, JSON.parse(data("score.json")));
  assert(!failed, "Review score.json for errors above 1/1024 or missing coverage / control");
}
(async () => {
  if (process.argv.includes("--code")) return console.log(shader);
  if (process.argv.includes("--check")) return score(JSON.parse(data("inputs.json")));
  const again = process.argv.includes("--replay");
  if (!again) fs.mkdirSync(out);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    if (!again) await capture(browser);
    if (process.argv.includes("--capture")) return;
    const inputs = JSON.parse(data("inputs.json"));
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
