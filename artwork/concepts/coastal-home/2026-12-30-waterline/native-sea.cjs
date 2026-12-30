// Node 24. Reuse the flight camera helper and stone-set's fixed visit.
// Capture native draw ownership and Float32 depth, without material color.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { moveCamera, views } = require(path.resolve("artwork/concepts/coastal-home/2026-12-30-flight/camera.cjs"));
const prior = fs.readFileSync(process.argv[3], "utf8").replaceAll("\r\n", "\n");
const dir = path.resolve(process.argv[4]);
const baseline = JSON.parse(fs.readFileSync(path.join(dir, "inputs.json")));
function part(a, b) {
  const start = prior.indexOf(a),
    end = prior.indexOf(b, start + 1);
  assert(start >= 0 && end > start, a);
  return prior.slice(start, end);
}
function install() {
  const prototype = WebGL2RenderingContext.prototype,
    source = prototype.shaderSource;
  prototype.shaderSource = function (shader, code) {
    const water = code.includes("coastalPool(swashXZ)") && code.includes("swashState.g<.008");
    const stone =
      code.includes("float sandHeight = -.012*iron") ||
      code.includes("uniform float trowelStrength;") ||
      code.includes("uniform bool listeningPaving, formwork;");
    if (water || (stone && code.includes("PhysicalMaterial material;"))) {
      // Keep the native vertex stage and every fragment discard.
      code = code.replace("void main() {", "uniform float flightOwner;\nvoid main() {");
      code = code.slice(0, code.lastIndexOf("}")) + "if(flightOwner>0.)gl_FragColor=vec4(gl_FragCoord.z,0.,0.,flightOwner);\n}";
    }
    return source.call(this, shader, code);
  };
}
function captureScene(e, { w, h, keys, poses }) {
  const { renderer, scene, THREE: T, beauty } = window.cliffInputs;
  const gl = renderer.getContext(),
    direct = renderer.renderBufferDirect,
    draw = gl.drawElements;
  const before = renderer.getRenderTarget(),
    prior = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  const shadow = renderer.shadowMap,
    auto = shadow.autoUpdate,
    needs = shadow.needsUpdate,
    background = scene.background;
  const target = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthTexture: new T.DepthTexture(w, h, T.FloatType) });
  const files = {},
    frames = [];
  const check = (condition, msg) => {
    if (!condition) throw Error(msg);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let camera,
    active,
    ocean = null,
    order;
  const candidates = [];
  scene.traverseVisible((o) => {
    if (o.isMesh && o.material?.isMeshPhysicalMaterial && o.geometry.attributes.position?.count === 161 * 161 && o.userData.noContactOcclusion)
      candidates.push(o);
  });
  check(candidates.length === 1, "Expected exactly one Pacific surface, found " + candidates.length);
  const sea = candidates[0];
  renderer.renderBufferDirect = function (cam, s, g, m, o) {
    if (cam !== camera || renderer.getRenderTarget() !== target) return;
    const id = o === sea ? 12 : keys.indexOf(o.name + "/" + m.name) + 1;
    if (!id) return;
    active = { id, g, m, o };
    try {
      return direct.apply(this, arguments);
    } finally {
      active = null;
    }
  };
  gl.drawElements = function (mode, count, type, offset) {
    if (!active) return draw.apply(this, arguments);
    const { id, g, m, o } = active;
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const loc = (k) => gl.getUniformLocation(program, k);
    const get = (k) => {
      const l = loc(k);
      check(l !== null, "Missing uniform " + k);
      const v = gl.getUniform(program, l);
      return ArrayBuffer.isView(v) ? Array.from(v) : v;
    };
    const array = (k, n) => Array.from({ length: n }, (_, i) => get(k + "[" + i + "]")).flat();
    check(loc("flightOwner") && mode === gl.TRIANGLES && count % 3 === 0 && !o.isSkinnedMesh && !o.isInstancedMesh, "Untapped draw " + id);
    check(
      gl.isEnabled(gl.DEPTH_TEST) &&
        gl.getParameter(gl.DEPTH_FUNC) === gl.LEQUAL &&
        gl.getParameter(gl.DEPTH_WRITEMASK) &&
        !gl.isEnabled(gl.BLEND) &&
        !gl.isEnabled(gl.POLYGON_OFFSET_FILL) &&
        gl.getParameter(gl.FRONT_FACE) === gl.CCW,
      "Depth or winding " + id
    );
    check(gl.isEnabled(gl.CULL_FACE) === (m.side !== T.DoubleSide), "Cull state " + id);
    check(same(get("projectionMatrix"), camera.projectionMatrix.toArray().map(Math.fround)), "Projection " + id);
    check(same(get("modelViewMatrix"), o.modelViewMatrix.toArray().map(Math.fround)), "Model view " + id);
    const position = g.getAttribute("position"),
      indices = g.index.array;
    if (id === 12) {
      check(m.side === T.FrontSide && gl.getParameter(gl.CULL_FACE_MODE) === gl.BACK, "Unexpected ocean side");
      check(
        indices instanceof Uint16Array &&
          position.array instanceof Float32Array &&
          position.itemSize === 3 &&
          type === gl.UNSIGNED_SHORT &&
          offset === 0 &&
          count === 153600 &&
          indices.length === count,
        "Ocean topology"
      );
      check(loc("oceanFFTEnabled") === null, "FFT water is outside the current study");
      const uniforms = renderer.properties.get(m).uniforms;
      const current = { model: o.matrixWorld.toArray(), side: m.side, depthWrite: m.depthWrite, depthTest: m.depthTest, fft: false };
      for (const name of ["pacificTime", "oceanWaveCount", "oceanWindTurn", "surfBounds", "surfSize", "surfEnabled", "surfPoolCount"])
        current[name] = get(name);
      for (const name of ["oceanWaveA", "oceanWaveB", "oceanWaveScale"]) current[name] = array(name, current.oceanWaveCount);
      current.surfPool = array("surfPool", 4);
      check(current.surfEnabled > 0.5 && current.surfPool.length === 16 && current.surfPoolCount === 2, "Unexpected swash state");
      if (ocean) check(same(ocean, current), "Ocean uniforms changed under frozen clock");
      else {
        ocean = current;
        files["ocean-vertices"] = position.array.slice();
        files["ocean-indices"] = indices.slice();
      }
      for (const name of ["line", "atlas"]) {
        const texture = uniforms[name === "line" ? "surfLine" : "surfAtlas"].value;
        const { data, width, height } = texture.image,
          [lanes, cells] = current.surfSize;
        check(
          data instanceof Uint16Array &&
            texture.type === T.HalfFloatType &&
            texture.minFilter === T.LinearFilter &&
            texture.magFilter === T.LinearFilter &&
            !texture.flipY &&
            texture.wrapS === T.ClampToEdgeWrapping &&
            texture.wrapT === T.ClampToEdgeWrapping,
          "Sampler " + name
        );
        check(
          name === "line"
            ? width === lanes && height === 1 && data.length === lanes
            : width === cells && height === lanes && data.length === 4 * cells * lanes,
          "Texture size " + name
        );
        const stored = files["ocean-" + name];
        if (stored) check(stored.length === data.length && data.every((v, k) => v === stored[k]), "Changed " + name);
        else files["ocean-" + name] = data.slice();
      }
    } else {
      check(m.side === T.DoubleSide && same(o.matrixWorld.toArray(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), "Changed rock " + id);
      if (!frames.length) {
        const start = offset / indices.BYTES_PER_ELEMENT;
        files[id + "-idx"] = Uint32Array.from(indices.subarray(start, start + count));
        const xyz = new Float32Array(position.count * 3);
        for (let j = 0; j < position.count; j++) xyz.set([position.getX(j), position.getY(j), position.getZ(j)], 3 * j);
        files[id + "-position"] = xyz;
      }
    }
    order.push(id);
    gl.uniform1f(loc("flightOwner"), id);
    try {
      return draw.apply(this, arguments);
    } finally {
      gl.uniform1f(loc("flightOwner"), 0);
    }
  };
  try {
    shadow.autoUpdate = shadow.needsUpdate = false;
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    const image = new Float32Array(w * h * 4);
    for (const [i, pose] of [null, ...poses].entries()) {
      camera = pose ? moveCamera(T, beauty.camera.clone(), pose) : beauty.camera;
      order = [];
      renderer.clear();
      renderer.render(scene, camera);
      check(order.length === 12 && new Set(order).size === 12, "Wrong draw set " + order);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, image);
      check(!gl.getError() && !gl.isContextLost(), "GL error");
      const owners = new Uint8Array(w * h),
        depth = new Float32Array(w * h),
        counts = Array(13).fill(0);
      for (let k = 0; k < owners.length; k++) {
        const id = image[4 * k + 3],
          z = image[4 * k];
        check(Number.isInteger(id) && id >= 0 && id <= 12 && z >= 0 && z <= 1, "Invalid native ownership/depth");
        owners[k] = id;
        depth[k] = id ? z : 1;
        counts[id]++;
      }
      check(counts[12] > 0 && counts.slice(1, 12).some(Boolean), "No water or land visible");
      files[i + "-gl-id"] = owners;
      files[i + "-gl-depth"] = depth;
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
        order,
        counts,
      });
    }
    window.toSave = files;
    return { ocean, frames, gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL) };
  } finally {
    gl.drawElements = draw;
    renderer.renderBufferDirect = direct;
    shadow.autoUpdate = auto;
    shadow.needsUpdate = needs;
    scene.background = background;
    renderer.setClearColor(prior, alpha);
    renderer.setRenderTarget(before);
    target.dispose();
  }
}
async function finish(scene, page, collectFrame, browser, source) {
  const keys = baseline.frames[0].draws.map((d) => d.key);
  assert.equal(keys.length, 11);
  const record = await scene.evaluate(captureScene, { w, h, keys, poses: views });
  const { ocean, frames, gpu } = record;
  assert(/nvidia/i.test(gpu));
  assert.equal(ocean.pacificTime, 3);
  assert.equal(frames.length, 7);
  const files = await collectFrame(),
    assets = {};
  for (const [name, b] of Object.entries(files)) {
    if (/^\d+-(idx|position)$/.test(name)) {
      assert.equal(hash(b), baseline.assets[name].hash, name);
      continue;
    }
    assets[name] = { bytes: b.length, hash: hash(b) };
    save(name, b);
  }
  assert.equal(Object.keys(assets).length, 18);
  for (const [i, f] of frames.entries()) {
    for (const k of ["w", "h", "view", "proj", "pose", "eye", "near", "far", "fov"])
      assert.deepEqual(f[k], baseline.frames[i][k], "Changed camera " + i + " " + k);
    console.log("Pacific", i, f.counts[12], "pixels, order", f.order.join(" "));
  }
  for (const key of ["gl-depth", "gl-id"]) assert(files["1-" + key].equals(files["6-" + key]), "Repeat " + key);
  await page.close();
  assert.deepEqual(errors, []);
  save("ocean.json", json(ocean));
  save(
    "inputs.json",
    json({ w, h, frames, assets, gpu, browser: browser.version(), source: hash(source), cliffs: hash(JSON.stringify(baseline.assets)) })
  );
}
const header = part("// Three external camera", "// The older port");
const visit = part("// Move large views", "    const record = await scene.evaluate(grab,").replace(
  'const frames = process.argv.includes("--pilot") ? [0] : [0, 1, 2, 2]',
  "const frames = [0]"
);
assert(visit.includes("const frames = [0]"));
const grab = captureScene
  .toString()
  .replace(/^(function captureScene[^\n]*\)\s*\{)/, (start) => start + "\nconst moveCamera=" + moveCamera.toString() + ";\n");
assert(grab.includes("const moveCamera="));
const launch = `
     await finish(scene,page,collectFrame,browser,source);
   }
 }
 (async()=>{
   fs.mkdirSync(out);
   const browser=await chromium.launch({channel:"chromium",args:["--use-angle=d3d11","--ignore-gpu-blocklist"]});
   try{await capture(browser)}finally{await browser.close()}
 })().catch(e=>{console.error(e);process.exitCode=1});
`;
const run = new Function(
  "require",
  "views",
  "baseline",
  header + install.toString() + "\n" + grab + "\n" + finish.toString() + "\n" + visit + launch
);
if (process.argv.includes("--check")) {
  assert.equal(baseline.frames.length, 7);
  assert.equal(baseline.frames[0].w, Number(process.env.CLIFF_WIDTH || 1280));
  for (const [i, p] of views.entries()) assert.deepEqual(p, baseline.frames[i + 1].pose);
  console.log("Native capture ready, frame width", baseline.frames[0].w);
} else run(require, views, baseline);
