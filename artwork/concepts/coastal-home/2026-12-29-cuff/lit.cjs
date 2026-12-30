// Run from the repository root. Playwright fulfils all requests in memory.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { chromium } = require("playwright");
const out = path.resolve(process.argv[2]),
  cuff = path.resolve(process.argv[3] || path.join(__dirname, "cuff.mjs"));
fs.mkdirSync(out);
const src = fs.readFileSync(cuff, "utf8");
assert(src.includes("0.11 * smooth("));
const csv = fs.readFileSync("artwork/concepts/coastal-home/2026-12-29-shoulder/views.csv", "utf8").trim().split(/\r?\n/).slice(1);
const expected = Object.fromEntries(
  csv.map((line) => {
    const a = line.split(",");
    return [a[2] + a[1], a.slice(-3).map(Number)];
  })
);
async function trial(expected) {
  const [T, { GLTFLoader }, { DRACOLoader }, { ORBIT_DIRECTION, tripodLook }, { createLiftRig }, { REP_SECONDS }, { easeCuff }] = await Promise.all(
    [
      "/assets/js/three.module.min.js",
      "/assets/js/vendor/three-r164/loaders/GLTFLoader.js",
      "/assets/js/vendor/three-r164/loaders/DRACOLoader.js",
      "/assets/js/home-scene/camera.mjs",
      "/assets/js/home-scene/lift-rig.mjs",
      "/assets/js/home-scene/training.mjs",
      "/candidate.mjs",
    ].map((s) => import(s))
  );
  const draco = new DRACOLoader().setDecoderPath("/assets/js/vendor/three-r164/libs/draco/");
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const cfg = await (await fetch("/assets/models/home/manifest.json")).json(),
    room = cfg.rooms.find((x) => x.id === "gym"),
    pull = cfg.equipment.gym.pullup;
  const [{ scene: actor, animations }, { scene: gym }] = await Promise.all(
    ["sirui-lizard.glb", room.file].map((f) => loader.loadAsync("/assets/models/home/" + f))
  );
  const scene = new T.Scene(),
    group = new T.Group();
  group.add(actor);
  scene.add(group, gym);
  const V = (...a) => new T.Vector3(...a),
    bg = new T.Color(0xd8d6ce);
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = T.NoToneMapping;
  const gl = renderer.getContext(),
    gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  scene.add(new T.HemisphereLight(0xfff6ed, 0xc9d8ed, 1.6));
  for (const [rgb, strength, pos] of [
    [0xffefda, 2.3, [-2, 4, -4]],
    [0xd4e7ff, 1.3, [3, 2, 2]],
  ]) {
    const lamp = new T.DirectionalLight(rgb, strength);
    lamp.position.set(...pos);
    scene.add(lamp);
  }
  const surfaces = [];
  let shirt;
  scene.traverseVisible((m) => {
    if (!m.isMesh) return;
    if (m.material.transparent || m.userData.shadowOnly) {
      m.visible = false;
      return;
    }
    const top = m.isSkinnedMesh && m.material.name === "Sirui shirt";
    const skin = m.isSkinnedMesh && m.material.name === "skin" && m.geometry.attributes.position.count > 5000;
    if (top) shirt = m;
    const mark = new T.MeshBasicMaterial({ color: top ? 0x00ff00 : skin ? 0xff0000 : 0x0000ff, side: m.material.side });
    surfaces.push({ m, material: m.material, mark });
  });
  const w = shirt.geometry.attributes.skinWeight;
  const original = w.array.slice();
  const changed = easeCuff(actor),
    candidate = w.array.slice();
  if (!changed) throw Error("Missing candidate");
  function weight(fixed) {
    w.array.set(fixed ? candidate : original);
    w.needsUpdate = true;
  }
  weight(false);
  const rig = createLiftRig(actor, "lizard"),
    mixer = new T.AnimationMixer(actor);
  mixer.clipAction(animations.find((a) => a.name === "idle")).play();
  actor.position.fromArray(pull.actor);
  actor.rotation.y = pull.facing;
  const frames = [0, 0.125, 0.25, 0.275, 0.335, 0.375, 0.5, 0.565, 0.625, 0.75, 0.875];
  const rows = [];
  function islands(data, W, H) {
    const count = W * H,
      seen = new Uint8Array(count);
    const arm = (i) => data[4 * i] > 127,
      top = (i) => data[4 * i + 1] > 127;
    const patches = [];
    for (let i = 0; i < count; i++) {
      if (!arm(i) || seen[i]) continue;
      const q = [i];
      seen[i] = 1;
      let closed = true;
      for (let k = 0; k < q.length; k++) {
        const j = q[k];
        if (j < W || j >= count - W || j % W === 0 || j % W === W - 1) {
          closed = false;
          continue;
        }
        for (const step of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) {
          const u = step + j;
          if (top(u)) continue;
          if (!arm(u)) {
            closed = false;
            continue;
          }
          if (!seen[u]) {
            q.push(u);
            seen[u] = 1;
          }
        }
      }
      if (closed) patches.push({ n: q.length, x: i % W, y: H - 1 - Math.floor(i / W) });
    }
    return patches.sort((a, b) => b.n - a.n);
  }
  for (const phase of frames) {
    rig.release();
    mixer.setTime(phase * REP_SECONDS.pullup);
    actor.updateMatrixWorld(true);
    rig.apply("pullup", phase, pull, 1);
    actor.updateMatrixWorld(true);
    for (const kind of ["tripod", "inspection"]) {
      const tripod = kind === "tripod",
        W = tripod ? 1440 : 540,
        H = tripod ? 1000 : 420;
      const target = new T.Box3();
      actor.traverse((o) => {
        if (o.isBone && /^(Head|HandL|HandR|FootL|FootR)$/.test(o.name)) target.expandByPoint(o.getWorldPosition(V()));
      });
      const center = target.getCenter(V()),
        aim = tripodLook({ target: room.target, ...room.camera }, center.toArray());
      const cam = new T.PerspectiveCamera(tripod ? room.camera.fov : 27, W / H, 0.01, 20);
      if (tripod) cam.position.copy(center).addScaledVector(V(...ORBIT_DIRECTION(aim.yaw, aim.pitch)), aim.radius);
      else {
        actor.getObjectByName("ForearmR").getWorldPosition(center);
        cam.position.copy(center).add(V(0.24, -0.24, -0.78));
      }
      cam.lookAt(center);
      cam.updateMatrixWorld(true);
      const eye = cam.position.toArray();
      if (eye.some((x, j) => Math.abs(x - expected[kind + phase][j]) > 0.000051)) throw Error("Unexpected camera " + [kind, phase, eye]);
      renderer.setSize(W, H, false);
      const save = [0.5, 0.565, 0.625].includes(phase);
      function render(fixed, id, label) {
        weight(fixed);
        scene.background = id ? new T.Color(0x0000ff) : bg;
        for (const { m, mark, material } of surfaces) m.material = id ? mark : material;
        renderer.render(scene, cam);
        const a = new Uint8Array(W * H * 4);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a);
        if (gl.getError() !== gl.NO_ERROR) throw Error("Readback");
        if (label && save) images[kind + "-" + phase + "-" + label] = renderer.domElement.toDataURL().split(",")[1];
        return a;
      }
      const images = {};
      const a = render(false, false, "original"),
        b = render(true, false, "candidate"),
        c = render(false, false);
      const m = render(false, true, "id-before"),
        n = render(true, true, "id-after");
      let any = 0,
        over2 = 0,
        over16 = 0,
        peak = 0,
        repeat = 0,
        shirtPixels = 0,
        skinToShirt = 0,
        shirtToSkin = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k])));
        if (d) any++;
        if (d > 2) over2++;
        if (d > 16) over16++;
        peak = Math.max(peak, d);
        if (a[i] !== c[i] || a[i + 1] !== c[i + 1] || a[i + 2] !== c[i + 2]) repeat++;
        if (m[i + 1] > 127) shirtPixels++;
        if (m[i] > 127 && n[i + 1] > 127) skinToShirt++;
        if (m[i + 1] > 127 && n[i] > 127) shirtToSkin++;
      }
      const row = {
        phase,
        kind,
        eye,
        any,
        over2,
        over16,
        peak,
        repeat,
        shirtPixels,
        skinToShirt,
        shirtToSkin,
        before: islands(m, W, H),
        after: islands(n, W, H),
      };
      if (repeat || !shirtPixels) throw Error("Repeat or visibility " + JSON.stringify(row));
      rows.push(row);
      if (save) await window.save(images);
    }
  }
  draco.dispose();
  renderer.dispose();
  return { gpu, changed, rows };
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    const base = "http://127.0.0.1:4193";
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== base) return r.abort();
      if (u.pathname === "/") return r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Shirt</title>" });
      if (u.pathname === "/candidate.mjs") return r.fulfill({ contentType: "text/javascript", body: src });
      if (!u.pathname.startsWith("/assets/")) return r.abort();
      const file = path.resolve("." + u.pathname);
      if (!file.startsWith(path.resolve("assets") + path.sep)) return r.abort();
      return r.fulfill({ path: file, ...(/\.[mc]?js$/.test(file) ? { contentType: "text/javascript" } : {}) });
    });
    await page.exposeFunction("save", (images) => {
      for (const [k, v] of Object.entries(images)) {
        assert(/^[\w.-]+$/.test(k));
        fs.writeFileSync(path.join(out, k + ".png"), Buffer.from(v, "base64"));
      }
    });
    await page.goto(base);
    const result = await page.evaluate(trial, expected);
    assert.deepEqual(errors, []);
    assert.equal(result.rows.length, 22);
    assert(/nvidia/i.test(result.gpu));
    result.candidateSHA256 = crypto.createHash("sha256").update(src).digest("hex");
    fs.writeFileSync(path.join(out, "lit.json"), JSON.stringify(result, null, 2) + "\n");
    console.log(result.gpu, result.changed);
    for (const r of result.rows)
      console.log(r.phase, r.kind, r.over2, r.over16, r.peak, r.shirtPixels, r.skinToShirt, r.shirtToSkin, r.before[0]?.n || 0, r.after[0]?.n || 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
