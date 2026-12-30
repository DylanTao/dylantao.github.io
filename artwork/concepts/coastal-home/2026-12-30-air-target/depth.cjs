// Run from repository root. Requires Docker preview; writes only to the supplied external directory.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const repo = process.cwd(),
  base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
const out = path.resolve(process.argv[2]);
assert(!out.toLowerCase().startsWith(repo.toLowerCase() + path.sep) && out !== repo);
const file = "assets/js/home-scene/realism.mjs",
  read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const git = (...args) => require("node:child_process").execFileSync("git", args, { cwd: repo, encoding: "utf8" }).replaceAll("\r\n", "\n");
const baseline = "14c2dc13fb5a3516f437a6ad42dcdcbd111d6ad2";
const original = git("show", baseline + ":" + file);
const live = process.argv.includes("--live");
const candidate = live ? read(path.join(repo, file)) : null;
const hash = (x) => createHash("sha256").update(x).digest("hex");
assert.equal(hash(original), "06bc026a8af7a9dbc62a2588474865c472f759d00df5d81619484097ec6db638");
const modes = live ? ["control", "live"] : ["control", "depth"];
if (!live && process.argv.includes("--single")) modes.push("single");
const full = process.argv.includes("--full");
function source(mode) {
  let src = mode === "live" ? candidate : original;
  function patch(x, y) {
    assert.equal(src.split(x).length, 2, "Missing or ambiguous anchor " + x);
    src = src.replace(x, () => y);
  }
  if (mode === "depth" || mode === "single") {
    const anchor = "if (target.depthTexture) composer.renderTarget2.depthTexture = new THREE.DepthTexture(1, 1);";
    patch(
      anchor,
      anchor +
        "\n  composer.renderTarget1.depthTexture = null;\n  composer.renderTarget1.depthBuffer = false;" +
        (mode === "single" ? "\n  composer.renderTarget1.samples = 0;" : "")
    );
    patch(
      "        composer.render();",
      "        composer.readBuffer = composer.renderTarget2;\n        composer.writeBuffer = composer.renderTarget1;\n        composer.render();"
    );
    if (mode === "single")
      patch("for (const renderTarget of [composer.renderTarget1, composer.renderTarget2])", "for (const renderTarget of [composer.renderTarget2])");
  }
  const key = "  if (print) composer.addPass(print.pass);";
  patch(key, key + "\n  globalThis.__transport = {composer,beauty,output,print,haze,bloom};");
  return src;
}
async function run({ mode, full }) {
  const T = await import("/assets/js/three.module.min.js");
  const { createFinish } = await import("/assets/js/home-scene/realism.mjs?depth-test=" + mode);
  const { createAtmosphere } = await import("/assets/js/home-scene/atmosphere.mjs");
  const { createHaze } = await import("/assets/js/home-scene/haze.mjs");
  const { createPrintLook } = await import("/assets/js/home-scene/print-look.mjs");
  const { UnrealBloomPass } = await import("/assets/js/vendor/three-r164/postprocessing/UnrealBloomPass.js");
  const ensure = (x, label) => {
    if (!x) throw Error(mode + ": " + label);
  };
  const renderer = new T.WebGLRenderer({ alpha: false, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const gl = renderer.getContext();
  const hardware = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  ensure(/NVIDIA/i.test(hardware) && /D3D11/i.test(hardware), "adapter " + hardware);
  function check(label) {
    const err = gl.getError();
    ensure(!gl.isContextLost() && !err, label + " GL " + err);
  }
  const camera = new T.PerspectiveCamera(45, 1, 0.05, 300);
  camera.position.set(0.35, 0.45, 6.05);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const world = new T.Scene();
  const sun = new T.DirectionalLight(0xffd9b4, 2.3);
  sun.position.set(4, 2, -4);
  world.add(sun);
  world.add(new T.HemisphereLight(0xe3efff, 0x997055, 1.4));
  function mesh(geo, mat, x, y, z) {
    const o = new T.Mesh(geo, mat);
    o.position.set(x, y, z);
    world.add(o);
    return o;
  }
  const standard = (color, roughness) => new T.MeshStandardMaterial({ color, roughness });
  mesh(new T.SphereGeometry(0.92, 47, 29), standard(0x43839a, 0.47), -0.52, -0.42, 0.38);
  const stone = mesh(new T.BoxGeometry(0.78, 2.5, 0.64), standard(0xc59568, 0.79), 0.43, -0.3, 0.65);
  stone.rotation.set(0.13, -0.37, 0.31);
  mesh(new T.BoxGeometry(35, 0.3, 28), standard(0x96714d, 0.65), 0, -1.49, -5);
  mesh(new T.SphereGeometry(0.21, 25, 19), new T.MeshBasicMaterial({ color: new T.Color(14, 6, 2) }), -0.55, 0.94, 0.2);
  mesh(new T.BoxGeometry(0.045, 3, 0.05), standard(0x434548, 0.33), 0.91, 0.16, 0.1).rotation.z = -0.08;
  mesh(new T.BoxGeometry(4, 3, 3), standard(0x899b93, 0.6), 2, 0.1, -13);
  const dry = new T.Fog(0x9cafa8, 4, 34),
    wet = new T.Fog(0x32637a, 2.5, 11);
  const atm = createAtmosphere(renderer, { weather: { cloudCover: 0.15, cirrus: 0.12, rain: 0 } });
  const state = atm.update({
    daylight: { direction: sun.position.clone().normalize().toArray(), offset: -7, altitude: 20 },
    dateKey: "2026-06-21",
    minute: 930,
  });
  const haze = createHaze(atm, world, sun);
  const print = createPrintLook();
  const finish = createFinish(renderer, world, camera, {
    bloom: { Pass: UnrealBloomPass, strength: 0.28, radius: 0.42, threshold: 1.6 },
    print,
    haze,
  });
  const { composer, beauty, output, bloom } = window.__transport;
  const id = (t) => (t === composer.renderTarget2 ? "rt2" : t === composer.renderTarget1 ? "rt1" : "?");
  let beautySource, input, post, linear;
  for (const [pass, set] of [
    [beauty, (r) => (beautySource = r)],
    [output, (r) => (input = r)],
    [print.pass, (r) => (input = r)],
    [bloom, (r) => (post = r)],
  ]) {
    const draw = pass.render.bind(pass);
    pass.render = (ren, w, r, ...rest) => {
      set(r);
      if (pass === bloom) {
        linear = new Uint16Array(r.width * r.height * 4);
        ren.readRenderTargetPixels(r, 0, 0, r.width, r.height, linear);
        check("linear input");
      }
      return draw(ren, w, r, ...rest);
    };
  }
  function attachments(t) {
    const p = renderer.properties.get(t);
    const buffers = [p.__webglFramebuffer, p.__webglMultisampledFramebuffer].filter(Boolean);
    ensure(buffers.length > 0, "missing framebuffer");
    const oldRead = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
      oldDraw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    try {
      return buffers.map((b) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, b);
        ensure(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, "incomplete " + id(t));
        const get = (a, k) => gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl[a], gl["FRAMEBUFFER_ATTACHMENT_" + k]);
        const type = get("DEPTH_ATTACHMENT", "OBJECT_TYPE");
        const depth = type === gl.NONE ? "none" : type === gl.TEXTURE ? "texture" : "renderbuffer";
        const bits = type === gl.NONE ? 0 : get("DEPTH_ATTACHMENT", "DEPTH_SIZE");
        const samples = gl.getParameter(gl.SAMPLES);
        const colorBits = ["RED", "GREEN", "BLUE", "ALPHA"].reduce((n, ch) => n + get("COLOR_ATTACHMENT0", ch + "_SIZE"), 0);
        ensure(colorBits === 64, "expected RGBA16F");
        return { depth, bits, samples, colorBits, bytes: (t.width * t.height * Math.max(samples, 1) * (bits + colorBits)) / 8 };
      });
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, oldRead);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, oldDraw);
      check("attachment query");
    }
  }
  async function digest(buffer) {
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
    return Array.from(bytes, (v) => v.toString(16).padStart(2, "0")).join("");
  }
  const rows = [];
  async function frame(label, w, h, samples, sub = false, printed = false, exterior = true) {
    const name = printed ? "cosmic" : "realistic";
    world.background = new T.Color(sub ? 0x17455b : 0x263547);
    world.fog = sub ? wet : dry;
    camera.userData.pacificSubmerged = sub;
    camera.userData.pacificDepth = sub ? 1.4 : -2;
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    finish.setDetail({ samples, contactLongSide: 480 });
    finish.resize(w, h);
    ensure(print.setLook(name) === name && print.ready(name), "look");
    print.prepare(camera, {
      scene: world,
      minute: 930,
      day: 1,
      seconds: 3,
      still: true,
      key: sun,
      sky: state,
      outdoors: exterior,
      sea: -7.35,
    });
    haze.advance(3);
    beautySource = input = post = null;
    finish.render(camera, exterior);
    check("finish");
    ensure(input && input === post && beautySource && input.width === w && input.height === h, label + " output");
    ensure(haze.pass.enabled === !sub && print.pass.enabled === printed, label + " state");
    ensure(beautySource.depthTexture && beautySource.samples === samples, label + " beauty");
    ensure(sub ? input === beautySource : input !== beautySource, label + " swap");
    if (mode !== "control") ensure(id(beautySource) === "rt2", label + " lost beauty assignment");
    const screen = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, screen);
    check("screen");
    const pixels = new Uint16Array(w * h * 4);
    renderer.readRenderTargetPixels(input, 0, 0, w, h, pixels);
    check("HDR");
    ensure(
      pixels.some((v, i) => i % 4 !== 3 && v > 0),
      "empty HDR"
    );
    const hdr = await digest(pixels),
      beforeBloom = await digest(linear);
    linear = null;
    let sum = 0,
      bright = 0;
    for (let i = 0; i < screen.length; i += 4) {
      sum += screen[i];
      if (screen[i] > 220) bright++;
    }
    ensure(sum > 0 && sum < 255 * w * h, "empty display");
    const scene = attachments(beautySource),
      air = sub ? null : attachments(input);
    ensure(scene[0].depth === "texture" && scene[0].bits > 0, "scene depth");
    if (air)
      ensure(
        air.every((a) => (mode === "control" ? a.bits > 0 : a.bits === 0)),
        "depth mismatch"
      );
    const final = await digest(screen);
    rows.push({
      label,
      w,
      h,
      samples,
      sub,
      printed,
      exterior,
      beauty: id(beautySource),
      post: id(input),
      scene,
      air,
      bright,
      beforeBloom,
      hdr,
      final,
    });
  }
  // Same buffer across look and submersion changes. Each transition matters independently.
  await frame("day", 544, 460, 4);
  await frame("day-repeat", 544, 460, 4);
  await frame("under", 544, 460, 4, true);
  await frame("surfaced", 544, 460, 4);
  await frame("print", 544, 460, 4, false, true);
  await frame("print-repeat", 544, 460, 4, false, true);
  await frame("print-under", 544, 460, 4, true, true);
  await frame("reset", 544, 460, 4);
  await frame("phone", 585, 1266, 2);
  await frame("room", 640, 360, 0, false, false, false);
  await frame("no-msaa", 640, 360, 0);
  await frame("desktop", 1440, 900, 4);
  if (full) {
    await frame("wide", 2560, 1440, 2);
    await frame("4k", 3840, 2160, 0);
  }
  await frame("returned", 544, 460, 4);
  finish.dispose();
  atm.dispose();
  renderer.dispose();
  check("dispose");
  return { hardware, revision: T.REVISION, rows };
}
async function main() {
  fs.mkdirSync(out, { recursive: true });
  const sources = Object.fromEntries(modes.map((m) => [m, source(m)]));
  for (const [k, v] of Object.entries(sources)) fs.writeFileSync(path.join(out, k + ".mjs"), v);
  if (process.argv.includes("--generate")) return;
  const proof = { baseline, original: hash(original), injected: Object.fromEntries(modes.map((k) => [k, hash(sources[k])])) };
  if (live) {
    const response = await fetch(base + "/" + file, { redirect: "error", cache: "no-store" });
    assert(response.ok, "could not verify served candidate");
    const body = await response.text();
    proof.candidate = {
      module: file,
      head: git("rev-parse", "HEAD").trim(),
      disk: hash(candidate),
      diskRaw: hash(fs.readFileSync(path.join(repo, file))),
      served: hash(body.replaceAll("\r\n", "\n")),
      servedRaw: hash(body),
      committed: hash(git("show", "HEAD:" + file)),
    };
    if (proof.candidate.disk !== proof.candidate.served) {
      // Jekyll compresses JS modules. Verify both halves of the build record.
      const modules = await fetch(base + "/assets/js/module-build.json", { redirect: "error", cache: "no-store" });
      assert(modules.ok);
      const receipt = (await modules.json()).modules[file];
      assert.equal(receipt.sourceSha256, proof.candidate.disk, "preview compiled a different source");
      assert.equal(receipt.outputSha256, proof.candidate.servedRaw, "preview is serving a different module");
      proof.candidate.compiled = receipt;
    }
    assert.notEqual(proof.candidate.disk, proof.original, "candidate is still the control");
  }
  fs.writeFileSync(path.join(out, "proof.json"), JSON.stringify(proof, null, 2) + "\n");
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const record = { source: hash(original), proof, cases: {}, summary: [], failed: [] };
  try {
    for (const mode of modes) {
      console.log("Starting", mode);
      const page = await b.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      let served = 0;
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(base).origin) return route.abort();
        if (url.pathname === "/__depth")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><link rel="icon" href="data:,"><title>Framebuffer test</title>',
          });
        if (url.pathname === "/" + file && url.searchParams.get("depth-test") === mode) {
          served++;
          return route.fulfill({ contentType: "text/javascript", body: sources[mode] });
        }
        return route.continue();
      });
      await page.goto(base + "/__depth");
      let data;
      try {
        data = await page.evaluate(run, { mode, full });
      } catch (e) {
        console.error(errors);
        throw e;
      }
      assert.equal(served, 1);
      assert.deepEqual(errors, []);
      record.cases[mode] = data;
      fs.writeFileSync(path.join(out, mode + ".json"), JSON.stringify(data, null, 2) + "\n");
      await page.close();
      console.log(mode, data.hardware, data.revision);
      const compare = (a, c, context) => {
        for (const key of ["beforeBloom", "hdr", "final"]) if (a[key] !== c[key]) record.failed.push(mode + "/" + context + "/" + key);
      };
      const rows = data.rows;
      for (const label of ["day-repeat", "surfaced", "reset", "returned"])
        compare(
          rows[0],
          rows.find((v) => v.label === label),
          label + " vs day"
        );
      compare(rows[4], rows[5], "print vs repeat");
      assert.notEqual(rows[4].final, rows[0].final);
      assert.notEqual(rows[2].final, rows[0].final);
      for (const [i, sample] of rows.entries()) {
        const ref = record.cases.control.rows[i];
        assert.equal(ref.label, sample.label);
        assert.deepEqual(ref.scene, sample.scene);
        if (mode === "control") continue;
        compare(ref, sample, sample.label);
        if (sample.air) {
          const bytes = (layers) => layers.reduce((a, b) => a + b.bytes, 0);
          const before = bytes(ref.air),
            after = bytes(sample.air);
          const count = (a) => a.at(-1).samples;
          if (mode === "depth") assert.equal(count(sample.air), count(ref.air));
          if (mode === "single" || mode === "live") assert.equal(count(sample.air), 0);
          assert.ok(before > after);
          record.summary.push({
            mode,
            label: sample.label,
            w: sample.w,
            h: sample.h,
            requested: sample.samples,
            actual: count(ref.air),
            saved: before - after,
          });
        }
      }
    }
    console.table(record.summary);
    fs.writeFileSync(path.join(out, "comparison.json"), JSON.stringify(record, null, 2) + "\n");
    assert.deepEqual(record.failed, []);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
