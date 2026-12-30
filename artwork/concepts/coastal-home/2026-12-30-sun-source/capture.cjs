// Capture the sun camera submission. A fresh native shadow must reproduce the one the visitor saw.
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
function grab(e, i) {
  const {
    renderer,
    scene,
    THREE: T,
    beauty: { camera },
  } = window.cliffInputs;
  const gl = renderer.getContext(),
    shadow = renderer.shadowMap,
    direct = renderer.renderBufferDirect;
  const sun = scene.getObjectsByProperty("isDirectionalLight", true).find((o) => o.castShadow && o.shadow.map);
  if (!sun) throw Error("No live shadow");
  const s = sun.shadow,
    old = [s.autoUpdate, s.needsUpdate, shadow.autoUpdate, shadow.needsUpdate],
    target = renderer.getRenderTarget();
  const map = s.map,
    w = map.width,
    h = map.height,
    raw = new Uint8Array(w * h * 4),
    redraw = new Uint8Array(raw.length);
  const saved = {},
    draws = [],
    ids = new Map(),
    programs = new Map(),
    shaders = [];
  let current;
  const keep = (attr, key) => {
    if (!attr) return;
    if (!ids.has(attr)) {
      const file = i + "-" + ids.size + "-" + key;
      ids.set(attr, file);
      const size = attr.itemSize;
      if (key === "index") saved[file] = Uint32Array.from(attr.array);
      else if (size > 4) saved[file] = Float32Array.from(attr.array);
      else {
        const a = new Float32Array(attr.count * size);
        for (let j = 0; j < attr.count; j++) for (let c = 0; c < size; c++) a[j * size + c] = attr.getComponent(j, c);
        saved[file] = a;
      }
    }
    return ids.get(attr) + ".bin";
  };
  const record = (mode, first, count, instances) => {
    if (!current) return;
    if (mode !== gl.TRIANGLES) throw Error("Unexpected draw " + mode);
    const { o, m, g, cam } = current;
    const prog = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!programs.has(prog)) {
      const code = {};
      for (const shader of gl.getAttachedShaders(prog)) {
        code[gl.getShaderParameter(shader, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? "vertex" : "fragment"] = gl.getShaderSource(shader);
      }
      const keys = Array.from({ length: gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) }, (_, j) => {
        const a = gl.getActiveUniform(prog, j);
        return a.size === 1 ? [a.name] : Array.from({ length: a.size }, (_, k) => a.name.replace("[0]", "[" + k + "]"));
      }).flat();
      programs.set(prog, { id: shaders.length, keys });
      shaders.push({ ...code, keys });
    }
    const program = programs.get(prog);
    const uniforms = Object.fromEntries(
      program.keys.map((k) => {
        const v = gl.getUniform(prog, gl.getUniformLocation(prog, k));
        return [k, ArrayBuffer.isView(v) ? Array.from(v) : v];
      })
    );
    const mat = (m) => m.toArray().map(Math.fround);
    const d = {
      depthBits: gl.getParameter(gl.DEPTH_BITS),
      id: draws.length + 1,
      name: o.name || o.parent?.name || "unnamed",
      shader: program.id,
      custom: uniforms.floraSway
        ? "flora"
        : program.keys.some((k) => /sheer/.test(k))
          ? "sheer"
          : program.keys.some((k) => /coastalPlant/.test(k))
            ? "plant"
            : "",
      kind: o.isInstancedMesh ? "instance" : o.isSkinnedMesh ? "skin" : "static",
      side: m.side,
      negative: o.matrixWorld.determinant() < 0,
      ccw: gl.getParameter(gl.FRONT_FACE) === gl.CCW,
      cull: gl.isEnabled(gl.CULL_FACE),
      depthWrite: m.depthWrite,
      depthTest: m.depthTest,
      depthFunc: m.depthFunc,
      colorWrite: m.colorWrite,
      polygonOffset: m.polygonOffset,
      alphaTest: m.alphaTest,
      start: first,
      count,
      instances,
      model: mat(o.matrixWorld),
      modelView: mat(o.modelViewMatrix),
      projection: mat(cam.projectionMatrix),
      position: keep(g.attributes.position, "position"),
      uv: keep(g.attributes.uv, "uv"),
      index: keep(g.index, "index"),
      instanceMatrix: keep(o.instanceMatrix, "instances"),
      uniforms,
    };
    if (m.map && m.alphaTest > 0) {
      const tex = m.map,
        image = tex.image;
      const file = i + "-" + d.id + "-cutout";
      saved[file] = image.getContext("2d").getImageData(0, 0, image.width, image.height).data;
      d.map = {
        file: file + ".bin",
        w: image.width,
        h: image.height,
        flipY: tex.flipY,
        mipmaps: tex.generateMipmaps,
        minFilter: tex.minFilter,
        magFilter: tex.magFilter,
        wrapS: tex.wrapS,
        wrapT: tex.wrapT,
      };
    }
    if (d.custom === "sheer") {
      d.normal = keep(g.attributes.normal, "normal");
      d.sheerTangent = keep(g.attributes.sheerTangent, "tangent");
      d.normalMatrix = uniforms.normalMatrix;
      d.parallel = shaders[d.shader].vertex.includes("vSheerPoint = isPerspectiveMatrix( projectionMatrix )") && d.projection[15] === 1;
    }
    if (d.custom === "plant") {
      d.coastalPlantRoot = keep(g.attributes.coastalPlantRoot, "proot");
      d.coastalPlantWeight = keep(g.attributes.coastalPlantWeight, "weight");
      for (const n of ["coastalPlantPhase", "coastalPlantScale"]) uniforms[n] = Array.from({ length: 6 }, (_, k) => uniforms[n + "[" + k + "]"]);
    }
    if (!g.index) {
      const file = i + "-draw" + d.id + "-index";
      saved[file] = Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
      d.index = file + ".bin";
    }
    if (o.isSkinnedMesh) {
      d.skinIndex = keep(g.attributes.skinIndex, "joints");
      d.skinWeight = keep(g.attributes.skinWeight, "weights");
      d.bindMatrix = mat(o.bindMatrix);
      d.bindMatrixInverse = mat(o.bindMatrixInverse);
      d.bones = keep({ array: o.skeleton.boneMatrices, itemSize: 16 }, "bones");
    }
    if (o.morphTargetInfluences?.length) {
      d.morphWeights = Array.from(o.morphTargetInfluences, Math.fround);
      d.morphRelative = g.morphTargetsRelative;
      d.morphs = (g.morphAttributes.position || []).map((a) => keep(a, "morph"));
    }
    if (o.isBatchedMesh) throw Error("Unhandled geometry " + o.name);
    for (const [key, array] of [
      ["modelViewMatrix", d.modelView],
      ["projectionMatrix", d.projection],
    ]) {
      if (!uniforms[key] || uniforms[key].some((x, j) => x !== array[j])) throw Error("Mismatch " + key + " " + o.name);
      delete uniforms[key];
    }
    draws.push(d);
  };
  const methods = {};
  try {
    renderer.readRenderTargetPixels(map, 0, 0, w, h, raw);
    for (const key of ["drawArrays", "drawElements", "drawElementsInstanced", "drawArraysInstanced"]) {
      const fn = (methods[key] = gl[key]);
      gl[key] = function (...args) {
        const [mode, x, y, z, n] = args;
        if (key.includes("Elements")) record(mode, z / (y === gl.UNSIGNED_INT ? 4 : y === gl.UNSIGNED_SHORT ? 2 : 1), x, n ?? 1);
        else record(mode, x, y, z ?? 1);
        return fn.apply(this, args);
      };
    }
    renderer.renderBufferDirect = function (cam, world, g, m, o, group) {
      if (cam !== s.camera) return;
      current = { cam, g, m, o };
      try {
        return direct.apply(this, arguments);
      } finally {
        current = null;
      }
    };
    // One uncached submission in the current pose. The original shadow texture is the oracle.
    s.autoUpdate = false;
    s.needsUpdate = true;
    shadow.autoUpdate = true;
    shadow.needsUpdate = true;
    const plane = new T.WebGLRenderTarget(1, 1);
    renderer.setRenderTarget(plane);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(target);
      plane.dispose();
    }
    renderer.readRenderTargetPixels(s.map, 0, 0, w, h, redraw);
    if (gl.getError() !== gl.NO_ERROR) throw Error("GL error");
    saved[i + "-depth"] = raw;
    saved[i + "-fresh"] = redraw;
    let total = 0;
    const files = Object.entries(saved).map(([file, x]) => {
      const start = total;
      total += x.byteLength;
      return [file + ".bin", start, total];
    });
    const packet = new Uint8Array(total);
    files.forEach(([name, start]) => {
      const a = saved[name.slice(0, -4)];
      packet.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), start);
    });
    window.toSave = { packet };
    return {
      files,
      shaders,
      frame: {
        w,
        h,
        draws,
        reference: i + "-depth.bin",
        eye: camera.position.toArray(),
        light: s.matrix.toArray().map(Math.fround),
        gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
      },
    };
  } finally {
    for (const [k, v] of Object.entries(methods)) gl[k] = v;
    renderer.renderBufferDirect = direct;
    [s.autoUpdate, s.needsUpdate, shadow.autoUpdate, shadow.needsUpdate] = old;
    renderer.setRenderTarget(target);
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
  const frames = process.argv.includes("--pilot") ? [0] : [0, 1, 2, 2];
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

  let previous;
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

    const { files, shaders, frame } = await scene.evaluate(grab, i);
    const { packet } = await collectFrame();
    for (const [name, start, end] of files) save(name, packet.subarray(start, end));
    save("shaders" + i + ".json", json(shaders));
    const aggregate = {};
    for (const d of frame.draws) {
      const name = [d.shader, d.kind, d.custom].join("/");
      const a = (aggregate[name] ??= { n: 0, triangles: 0, name: d.name });
      a.n++;
      a.triangles += (d.count / 3) * d.instances;
    }
    const actual = data(i + "-depth.bin"),
      fresh = data(i + "-fresh.bin");
    let changed = 0;
    for (let k = 0; k < actual.length; k += 4) if (actual.readUInt32LE(k) !== fresh.readUInt32LE(k)) changed++;
    frame.depthHash = hash(actual);
    frame.freshHash = hash(fresh);
    frame.changed = changed;
    assert.equal(changed, 0, "Uncached redraw diverged");
    if (i === 3) assert.equal(frame.depthHash, previous, "Repeated frame changed");
    previous = frame.depthHash;
    const sheer = frame.draws.filter((d) => d.custom === "sheer");
    assert(sheer.length > 0 && sheer.every((d) => d.parallel));
    assert(frame.draws.every((d) => d.depthBits === 24));
    frame.seconds = seconds;
    console.log(i, packet.length, frame.depthHash, frame.changed, frame.draws.length, aggregate);
    save("frame" + i + ".json", json(frame));
    assert.deepEqual(errors, []);
    assert(frame.draws.length > 0 && frame.eye.every((v, j) => Math.abs(v - eye[j]) < 1e-5));
  }
}
(async () => {
  fs.mkdirSync(out);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    await capture(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
