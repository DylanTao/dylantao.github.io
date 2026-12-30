import * as T from "/assets/js/three.module.min.js";
import { GLTFLoader } from "/assets/js/vendor/three-r164/loaders/GLTFLoader.js";
import { DRACOLoader } from "/assets/js/vendor/three-r164/loaders/DRACOLoader.js";
import { makePlayer, unpack } from "./player.mjs";
const read = async (name) => (await fetch("/lizard" + name)).arrayBuffer();
const clock = () => performance.now();
function check(value, msg) {
  if (!value) throw Error(msg);
}
export async function trial() {
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({
      preserveDrawingBuffer: true,
      antialias: true,
    });
  renderer.setSize(720, 540);
  const gl = renderer.getContext(),
    gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  check(/nvidia/i.test(gpu), gpu);
  const draco = new DRACOLoader().setDecoderPath("/assets/js/vendor/three-r164/libs/draco/");
  const model = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/assets/models/home/sirui-lizard.glb");
  scene.add(model.scene);
  let shirt, body;
  model.scene.traverse((o) => {
    if (o.material?.name === "Sirui shirt") shirt = o;
    if (o.material?.name === "skin" && o.geometry.attributes.position.count > 5000) body = o;
  });
  const clip = model.animations.find((c) => c.name === "typing"),
    mixer = new T.AnimationMixer(model.scene);
  mixer.clipAction(clip).play();
  function pose(frame) {
    mixer.setTime(frame / 24);
    scene.updateMatrixWorld(true);
    shirt.skeleton.update();
    body.skeleton.update();
  }
  pose(0);
  const bytes = new Uint8Array(await read(".dat")),
    ref = new Float32Array([...new Float32Array(await read("-typing-R.ref")), ...new Float32Array(await read("-typing-L.ref"))]);
  const begin = clock();
  const clips = unpack(bytes).filter((c) => c.track === "typing");
  const decode = clock() - begin;
  const player = makePlayer(shirt, clips);
  const setup = clock() - begin - decode;
  const { position, normal } = shirt.geometry.attributes;
  const rest = position.array.slice(),
    norm = normal.array.slice();
  const reset = () => {
    position.array.set(rest);
    normal.array.set(norm);
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
  const frames = clips[0].frames,
    camera = new T.PerspectiveCamera(32, 4 / 3, 0.01, 20);
  camera.position.set(0.84, 1.16, 0.38);
  camera.lookAt(0.247, 0.986, 0.092);
  scene.background = new T.Color(0xe7ded1);
  scene.add(new T.HemisphereLight(0xfff7ec, 0xbbd1e7, 1.5));
  const sun = new T.DirectionalLight(0xffdeb8, 3.75);
  sun.position.set(1.2, 3, -1.1);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xc5e0ff, 2.5);
  rim.position.set(0.2, 1, 2);
  scene.add(rim);
  const images = {};
  const render = () => renderer.render(scene, camera);
  const samples = [];
  const limbs = new Set(["ArmL", "ArmR", "ForearmL", "ForearmR"]);
  const { skinIndex } = body.geometry.attributes,
    triangles = [],
    bones = body.skeleton.bones,
    idx = body.geometry.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const ids = [idx[i], idx[i + 1], idx[i + 2]];
    if (ids.every((id) => limbs.has(bones[skinIndex.getX(id)].name))) triangles.push(ids);
  }
  const skin = Array.from(new Set(triangles.flat()));
  const point = (mesh, id) => mesh.localToWorld(mesh.getVertexPosition(id, new T.Vector3()));
  const ray = new T.Ray(),
    hit = new T.Vector3(),
    delta = new T.Vector3();
  let maxNormal = 0,
    crossings = 0,
    largest = 0,
    seam = 0,
    last = null,
    first = null,
    stepPeak = 0;
  const at = (f, i) => 3 * ((i >= 39 ? frames : 0) * 39 + f * 39 + (i % 39));
  for (let f = 0; f < frames; f++) {
    pose(f);
    reset();
    const points = player.supports.map((id) => point(shirt, id));
    const verts = new Map(skin.map((i) => [i, point(body, i)]));
    if (f === 31) {
      render();
      images.original = renderer.domElement.toDataURL();
    }
    player.tick(f);
    player.normals();
    if (f === 31) {
      render();
      images.local = renderer.domElement.toDataURL();
    }
    const sparse = normal.array.slice();
    shirt.geometry.computeVertexNormals();
    for (const i of player.slots) {
      maxNormal = Math.max(
        maxNormal,
        Math.hypot(sparse[i] - normal.array[i], sparse[i + 1] - normal.array[i + 1], sparse[i + 2] - normal.array[i + 2])
      );
    }
    const frame = [];
    for (let i = 0; i < points.length; i++) {
      const from = points[i],
        to = point(shirt, player.supports[i]);
      const d = to.clone().sub(from);
      frame.push(d);
      const err = delta.fromArray(ref, at(f, i)).distanceTo(d.clone().multiplyScalar(1000));
      largest = Math.max(err, largest);
      if (last) stepPeak = Math.max(stepPeak, d.distanceTo(last[i]) * 1e3);
      ray.set(from, d.clone().normalize());
      if (
        triangles.some(
          ([a, b, c]) => ray.intersectTriangle(verts.get(a), verts.get(b), verts.get(c), false, hit) && hit.distanceTo(from) < d.length()
        )
      )
        crossings++;
    }
    if (!first) first = frame;
    last = frame;
    if (f === 31) {
      render();
      images.playback = renderer.domElement.toDataURL();
      reset();
      shirt.geometry.computeVertexNormals();
      render();
      images.normals = renderer.domElement.toDataURL();
    }
  }
  for (let i = 0; i < first.length; i++) seam = Math.max(seam, first[i].distanceTo(last[i]) * 1e3);
  console.log("check", largest, frames, crossings, triangles.length, player.vertices);
  check(largest < 1, "max error " + largest);
  check(maxNormal < 1e-5, "sparse normal error " + maxNormal);
  const px = new Uint8Array(4);
  function measure(mode, count) {
    reset();
    const start = clock();
    for (let i = 0; i < count; i++) {
      const f = i % frames;
      pose(f);
      if (mode !== "original") player.tick(f);
      if (mode === "normal") shirt.geometry.computeVertexNormals();
      if (mode === "local") player.normals();
      render();
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return (clock() - start) / count;
  }
  const modes = ["original", "position", "normal", "local"];
  for (const m of modes) measure(m, 24);
  for (let r = 0; r < 12; r++)
    for (const m of r % 2 === 0 ? modes : modes.slice().reverse()) samples.push({ mode: m, run: r, time: measure(m, frames) });
  check(gl.getError() === gl.NO_ERROR, "gl");
  const median = {};
  for (const m of modes) {
    const a = samples
      .filter((s) => s.mode === m)
      .map((s) => s.time)
      .sort((a, b) => a - b);
    median[m] = (a[5] + a[6]) / 2;
  }
  player.closeQuietLoop();
  let midpointPeak = 0,
    midpointError = 0;
  for (let f = 0; f < frames; f++) {
    reset();
    pose(f);
    const points = player.supports.map((id) => point(shirt, id));
    player.tick(f);
    player.normals();
    if (f === 31) {
      render();
      images.midpoint = renderer.domElement.toDataURL();
    }
    for (let i = 0; i < points.length; i++) {
      const offset = point(shirt, player.supports[i]).sub(points[i]).multiplyScalar(1000);
      if (!f) first[i] = offset;
      midpointPeak = Math.max(midpointPeak, first[i].distanceTo(offset));
      midpointError = Math.max(midpointError, offset.distanceTo(delta.fromArray(ref, at(f, i))));
    }
  }
  check(midpointError < 1, "midpoint error " + midpointError);
  draco.dispose();
  renderer.dispose();
  return {
    gpu,
    decode,
    setup,
    midpointPeak,
    midpointError,
    maxNormal,
    normalSlots: player.slots.length,
    frames,
    vertices: player.vertices,
    crossings,
    armTriangles: triangles.length,
    largest,
    seam,
    stepPeak,
    median,
    samples,
    images,
  };
}
