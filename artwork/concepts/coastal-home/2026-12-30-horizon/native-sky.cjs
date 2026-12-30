// Node 24. Use the same locked visit and cameras as waterline. No shader edits.
// Capture the real dome alone in linear light before the rest of the composer.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const original = fs.readFileSync(path.resolve("artwork/concepts/coastal-home/2026-12-30-waterline/native-sea.cjs"), "utf8").replaceAll("\r\n", "\n");
const start = original.indexOf("function install()"),
  end = original.indexOf("const header = part(");
assert(start > 0 && end > start);

function captureScene(e, { w, h, poses }) {
  const { renderer, scene, THREE: T, beauty } = window.cliffInputs;
  const gl = renderer.getContext(),
    draw = gl.drawElements,
    previous = renderer.getRenderTarget(),
    color = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const check = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  const original = scene.getObjectByName("Coastal sky dome");
  check(original?.userData.skyDome && original.visible && original.material.side === T.BackSide, "Missing dome");
  const dome = new T.Mesh(original.geometry, original.material),
    isolated = new T.Scene();
  dome.frustumCulled = false;
  dome.onBeforeRender = original.onBeforeRender;
  isolated.add(dome);
  const u = dome.material.uniforms,
    far = u.farParams.value,
    limit = far.w,
    raster = u.atmoRasterFar.value;
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthTexture: new T.DepthTexture(w, h, T.FloatType) });
  const positions = dome.geometry.attributes.position.array,
    index = dome.geometry.index.array;
  check(positions instanceof Float32Array && index instanceof Uint16Array, "Changed sphere layout");
  const files = { "sky-positions": positions, "sky-index": index },
    textures = {},
    frames = [];
  // Fingerprint the actual bound tables only. These never enter the independent renderer.
  function sampler(name, unit) {
    const tex = u[name].value,
      { width, height, data } = tex.image;
    check(width > 1 && height > 1 && tex.type === T.HalfFloatType && tex.format === T.RGBAFormat, "Missing or unexpected texture " + name);
    const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
      active = gl.getParameter(gl.ACTIVE_TEXTURE),
      fb = gl.createFramebuffer();
    try {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const handle = gl.getParameter(gl.TEXTURE_BINDING_2D);
      check(handle && handle === renderer.properties.get(tex).__webglTexture, "Wrong binding " + name);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, handle, 0);
      check(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, "Texture " + name);
      const a = new Float32Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, a);
      check(!gl.getError(), "Read " + name);
      const key = "table-" + name.toLowerCase();
      files[key] = Float16Array.from(a);
      if (data) files[key + "-cpu"] = data;
      textures[name] = { key, width, height, format: "rgba16float", minFilter: tex.minFilter, magFilter: tex.magFilter };
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
      gl.activeTexture(active);
      gl.deleteFramebuffer(fb);
    }
  }
  let sky;
  gl.drawElements = function (mode, count, type, offset) {
    check(!sky && mode === gl.TRIANGLES && count === index.length && type === gl.UNSIGNED_SHORT && offset === 0, "Unexpected draw");
    check(
      gl.isEnabled(gl.DEPTH_TEST) &&
        gl.getParameter(gl.DEPTH_FUNC) === gl.LEQUAL &&
        !gl.getParameter(gl.DEPTH_WRITEMASK) &&
        gl.getParameter(gl.DEPTH_CLEAR_VALUE) === 1 &&
        !gl.isEnabled(gl.BLEND),
      "Depth or blending"
    );
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    sky = {};
    for (let n = 0; n < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); n++) {
      const { name, type, size } = gl.getActiveUniform(p, n),
        value = gl.getUniform(p, gl.getUniformLocation(p, name));
      check(size === 1, "Unexpected array " + name);
      if (type === gl.SAMPLER_2D) {
        if (!frames.length) sampler(name, value);
      } else sky[name] = ArrayBuffer.isView(value) ? Array.from(value) : value;
    }
    return draw.apply(this, arguments);
  };
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    for (const [i, pose] of [null, ...poses].entries()) {
      const camera = pose ? moveCamera(T, beauty.camera.clone(), pose) : beauty.camera;
      // controller.mjs -> environment.followCamera -> far-field.setEye
      dome.position.copy(camera.position);
      dome.scale.setScalar((camera.far * 0.85) / 120);
      far.w = Math.min(0.6, Math.max(0.12, (250 - camera.position.y) / 400));
      sky = null;
      renderer.clear();
      renderer.render(isolated, camera);
      check(
        sky &&
          sky.atmoCapture === 0 &&
          sky.atmoMirror === 0 &&
          sky.atmoRasterFar === Math.fround(camera.far) &&
          sky.farParams[1] === 1 &&
          sky.farParams[2] === 2,
        "Incomplete dome " + JSON.stringify(sky)
      );
      const image = (files[i + "-gl-sky"] = new Float32Array(w * h * 4));
      renderer.readRenderTargetPixels(target, 0, 0, w, h, image);
      check(!gl.getError() && !gl.isContextLost(), "Sky readback");
      frames.push({
        w,
        h,
        pose,
        view: camera.matrixWorldInverse.toArray(),
        proj: camera.projectionMatrix.toArray(),
        eye: camera.position.toArray(),
        near: camera.near,
        far: camera.far,
        fov: camera.fov,
        sky,
      });
    }
    window.toSave = files;
    return {
      frames,
      textures,
      geometry: { positions: positions.length / 3, index: index.length, side: dome.material.side },
      gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
    };
  } finally {
    gl.drawElements = draw;
    far.w = limit;
    u.atmoRasterFar.value = raster;
    renderer.setClearColor(color, alpha);
    renderer.setRenderTarget(previous);
    target.dispose();
  }
}
async function finish(scene, page, collectFrame, browser, source) {
  const { frames, textures, geometry, gpu } = await scene.evaluate(captureScene, { w, h, poses: views });
  assert(/nvidia/i.test(gpu));
  assert.equal(frames.length, 7);
  const files = await collectFrame(),
    assets = {};
  for (const [name, b] of Object.entries(files)) {
    if (name.startsWith("table-")) continue;
    assets[name] = { bytes: b.length, hash: hash(b) };
    save(name, b);
  }
  for (const tex of Object.values(textures)) {
    tex.hash = hash(files[tex.key]);
    if (files[tex.key + "-cpu"]) tex.cpuHash = hash(files[tex.key + "-cpu"]);
    delete tex.key;
  }
  assert.equal(Object.keys(assets).length, 9);
  for (const [i, f] of frames.entries()) {
    for (const k of ["w", "h", "view", "proj", "pose", "eye", "near", "far", "fov"])
      assert.deepEqual(f[k], baseline.frames[i][k], "Changed camera " + i + " " + k);
    for (const [k, v] of Object.entries({ cameraPosition: f.eye, viewMatrix: f.view, projectionMatrix: f.proj }))
      assert.deepEqual(f.sky[k], v.map(Math.fround), k);
    const b = files[i + "-gl-sky"];
    assert.equal(b.length, w * h * 16);
    const pixels = new Float32Array(b.buffer, b.byteOffset, w * h * 4);
    let lo = Infinity,
      hi = -Infinity;
    for (let j = 0; j < pixels.length; j += 4) {
      if (pixels[j + 3] !== 1) throw Error("Incomplete dome " + i + " at " + j / 4);
      lo = Math.min(lo, pixels[j], pixels[j + 1], pixels[j + 2]);
      hi = Math.max(hi, pixels[j], pixels[j + 1], pixels[j + 2]);
    }
    assert(Number.isFinite(lo) && Number.isFinite(hi) && hi > lo);
    console.log("Sky", i, "linear range", lo, hi);
  }
  const varying = Object.keys(frames[0].sky).filter((k) => frames.some((f) => json(f.sky[k]) !== json(frames[0].sky[k])));
  assert.deepEqual(frames[1].sky, frames[6].sky);
  assert(files["1-gl-sky"].equals(files["6-gl-sky"]), "Repeat");
  await page.close();
  assert.deepEqual(errors, []);
  save("inputs.json", json({ w, h, frames, assets, geometry, textures, varying, gpu, browser: browser.version(), source: hash(source) }));
  console.log("Sky varying", varying);
}

new Function(
  "require",
  original.slice(0, start) + "\nfunction install() {}\n" + captureScene.toString() + "\n" + finish.toString() + "\n" + original.slice(end)
)(require);
