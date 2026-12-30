// CPU visibility check, from the repository root. No WebGL.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { createRequire } from "node:module";
const local = (p) => import(pathToFileURL(resolve(p)));
const { loadNativeAvatar, loadNativeModel, THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const { REP_SECONDS } = await local("assets/js/home-scene/training.mjs");
const { createLiftRig } = await local("assets/js/home-scene/lift-rig.mjs");
const { ORBIT_DIRECTION, tripodLook } = await local("assets/js/home-scene/camera.mjs");
const { PNG } = createRequire(resolve("package.json"))("pngjs");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const room = cfg.rooms.find((r) => r.id === "gym"),
  pull = cfg.equipment.gym.pullup;
const gym = (await loadNativeModel(room.file)).scene;
gym.updateMatrixWorld(true);
const V = (...a) => new T.Vector3(...a),
  frames = [0, 0.125, 0.25, 0.275, 0.335, 0.375, 0.5, 0.565, 0.625, 0.75, 0.875];
const dot = new T.Ray(),
  hit = V();
function surfaces(root) {
  const meshes = [];
  root.traverseVisible((m) => {
    if (!m.isMesh || m.material.transparent || m.userData.shadowOnly) return;
    if (m.isSkinnedMesh) m.skeleton.update();
    const shirt = m.material.name === "Sirui shirt";
    const body = m.material.name === "skin" && m.geometry.attributes.position.count > 5000;
    const { position, skinIndex, skinWeight } = m.geometry.attributes;
    const vertices = Array.from({ length: position.count }, (_, i) => {
      let arm = false;
      if (shirt || body) {
        let k = 0;
        for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k)) k = j;
        arm = /^(Arm|Forearm)[LR]$/.test(m.skeleton.bones[skinIndex.getComponent(i, k)].name);
      }
      return { p: m.getVertexPosition(i, V()).applyMatrix4(m.matrixWorld), arm };
    });
    const triangles = [],
      ids = m.geometry.index.array;
    for (let i = 0; i < ids.length; i += 3) {
      const a = vertices[ids[i]],
        b = vertices[ids[i + 1]],
        c = vertices[ids[i + 2]];
      const limb = a.arm && b.arm && c.arm;
      triangles.push({ a, b, c, type: shirt ? 1 : body && limb ? 2 : root === gym ? 3 : 4, edge: shirt && limb });
    }
    meshes.push({ vertices, triangles });
  });
  return meshes;
}
const fixed = surfaces(gym);
const colors = [
  [230, 228, 225],
  [38, 56, 74],
  [209, 122, 66],
  [205, 200, 193],
  [115, 126, 128],
];
function view(actor, posed, kind, id, phase) {
  const tripod = kind === "tripod";
  const w = tripod ? 1440 : 540,
    h = tripod ? 1000 : 420;
  const target = new T.Box3();
  actor.traverse((o) => {
    if (o.isBone && /^(Head|HandL|HandR|FootL|FootR)$/.test(o.name)) target.expandByPoint(o.getWorldPosition(V()));
  });
  const center = target.getCenter(V()),
    aim = tripodLook({ target: room.target, ...room.camera }, center.toArray());
  const cam = new T.PerspectiveCamera(tripod ? room.camera.fov : 27, w / h, 0.01, 20);
  if (tripod) cam.position.copy(center).addScaledVector(V(...ORBIT_DIRECTION(aim.yaw, aim.pitch)), aim.radius);
  else {
    actor.getObjectByName("ForearmR").getWorldPosition(center);
    cam.position.copy(center).add(V(0.24, -0.24, -0.78));
  }
  cam.lookAt(center);
  cam.updateMatrixWorld(true);
  const matrix = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const project = (p) => {
    const v = p.clone().applyMatrix4(matrix);
    v.x = (1 + v.x) * w * 0.5;
    v.y = (1 - v.y) * h * 0.5;
    return v;
  };
  const tile = 12,
    nx = Math.ceil(w / tile),
    bins = Array.from({ length: nx * Math.ceil(h / tile) }, () => []),
    pix = new Uint8Array(w * h),
    depth = new Float64Array(w * h).fill(2);
  const points = [],
    seen = new Set(),
    cut = [];
  const bin = (p) => Math.floor(p.y / tile) * nx + Math.floor(p.x / tile);
  for (const { triangles, vertices } of [...fixed, ...posed]) {
    for (const v of vertices) v.q = project(v.p);
    for (const t of triangles) {
      const {
        a: { q: a },
        b: { q: b },
        c: { q: c },
      } = t;
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, c.x))),
        y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
      if (Math.max(a.z, b.z, c.z) > 1 || Math.min(a.z, b.z, c.z) < -1) {
        if (Math.min(a.z, b.z, c.z) <= 1 && Math.max(a.z, b.z, c.z) >= -1) cut.push(t);
        continue;
      }
      if (x0 > x1 || y0 > y1) continue;
      for (let y = Math.floor(y0 / tile); y <= Math.floor(y1 / tile); y++)
        for (let x = Math.floor(x0 / tile); x <= Math.floor(x1 / tile); x++) bins[y * nx + x].push(t);
      const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(den) < 1e-10) continue;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const u = ((b.y - c.y) * (x + 0.5 - c.x) + (c.x - b.x) * (y + 0.5 - c.y)) / den;
          if (u < 0 || u > 1) continue;
          const s = ((c.y - a.y) * (x + 0.5 - c.x) + (a.x - c.x) * (y + 0.5 - c.y)) / den;
          if (s < 0 || s + u > 1) continue;
          const d = u * a.z + s * b.z + (1 - u - s) * c.z,
            k = x + y * w;
          if (d < depth[k]) {
            depth[k] = d;
            pix[k] = t.type;
          }
        }
    }
  }
  // For each visible tile, cast arm-bound sleeve edges through the actual skin.
  // The camera ray to an intersection must clear every triangle in the same tile.
  for (const group of bins) {
    const skin = group.filter((t) => t.type === 2);
    if (!skin.length) continue;
    for (const t of group)
      if (t.edge)
        for (const [a, b] of [
          [t.a, t.b],
          [t.b, t.c],
          [t.c, t.a],
        ]) {
          dot.origin.copy(a.p);
          dot.direction.subVectors(b.p, a.p).normalize();
          const len = a.p.distanceToSquared(b.p);
          for (const f of skin) {
            if (!dot.intersectTriangle(f.a.p, f.b.p, f.c.p, false, hit)) continue;
            if (hit.distanceToSquared(a.p) <= 1e-12 || hit.distanceToSquared(a.p) >= len - 1e-12) continue;
            const q = project(hit);
            if (q.x < 0 || q.x >= w || q.y < 0 || q.y >= h || bins[bin(q)] !== group) continue;
            const token = hit
              .toArray()
              .map((a) => Math.round(a * 1e6))
              .join(",");
            if (seen.has(token)) continue;
            seen.add(token);
            const distance = cam.position.distanceTo(hit),
              ray = new T.Ray(cam.position, hit.clone().sub(cam.position).normalize()),
              p = V();
            const blocked = (k) => ray.intersectTriangle(k.a.p, k.b.p, k.c.p, false, p) && p.distanceTo(cam.position) < distance - 0.00001;
            if (group.some(blocked) || cut.some(blocked)) continue;
            points.push(q);
          }
        }
  }
  // Require screen-space separation as well. Both skin and cloth must be visible within a 3x3 footprint.
  const pixels = new Set();
  for (const p of points) {
    const i = Math.floor(p.x) + Math.floor(p.y) * w;
    const adj = [-w - 1, -w, -w + 1, -1, 0, 1, w - 1, w, w + 1].map((d) => pix[i + d]);
    if (adj.includes(1) && adj.includes(2)) pixels.add(i);
  }
  const checked = new Uint8Array(w * h),
    islands = [];
  for (let i = 0; i < w * h; i++)
    if (!checked[i] && pix[i] === 2) {
      checked[i] = 1;
      const stack = [i];
      let enclosed = true,
        overlap = false;
      for (let k = 0; k < stack.length; k++) {
        const j = stack[k];
        if (!j || j % w === 0 || j % w === w - 1 || j < w || j >= w * (h - 1)) {
          enclosed = false;
          continue;
        }
        for (const delta of [-w - 1, -w, -w + 1, -1, 0, 1, w - 1, w, w + 1]) {
          const u = j + delta;
          if (pixels.has(u)) overlap = true;
          if (pix[u] === 1) continue;
          if (pix[u] !== 2) {
            enclosed = false;
            continue;
          }
          if (!checked[u]) {
            checked[u] = 1;
            stack.push(u);
          }
        }
      }
      if (enclosed && overlap) islands.push(stack.length);
    }
  if (phase === 0.5 || (!tripod && phase === 0.625)) {
    const cw = tripod ? 340 : w,
      ch = tripod ? 400 : h,
      x0 = (w - cw) / 2,
      y0 = (h - ch) / 2,
      im = new PNG({ width: cw * 2, height: ch });
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const i = (y + y0) * w + x + x0;
        const rgb = colors[pix[i]];
        const j = 4 * (y * 2 * cw + x);
        im.data.set([...rgb, 255], j);
        im.data.set([...(pixels.has(i) ? [255, 0, 67] : rgb), 255], j + cw * 4);
      }
    writeFileSync(resolve(process.env.OUT, id + "-" + kind + "-" + phase + ".png"), PNG.sync.write(im));
  }
  console.log(
    [
      id,
      phase,
      kind,
      seen.size,
      points.length,
      pixels.size,
      islands.reduce((a, b) => a + b, 0),
      Math.max(0, ...islands),
      islands.filter((n) => n >= 4).length,
      pix.filter((v) => v === 2).length,
      ...cam.position.toArray().map((v) => v.toFixed(4)),
    ].join(",")
  );
}
console.log("id,phase,camera,intersections,firstHits,pairedPixels,enclosed,largest,patches4,armPixels,x,y,z");
for (const { id } of cfg.avatars) {
  if (id !== "lizard") continue;
  const { scene: actor, animations } = await loadNativeAvatar(id);
  new T.Group().add(actor);
  const rig = createLiftRig(actor, id),
    mixer = new T.AnimationMixer(actor);
  mixer.clipAction(animations.find((a) => a.name === "idle")).play();
  actor.position.fromArray(pull.actor);
  actor.rotation.y = pull.facing;
  for (const phase of frames) {
    rig.release();
    mixer.setTime(phase * REP_SECONDS.pullup);
    actor.updateMatrixWorld(true);
    rig.apply("pullup", phase, pull, 1);
    actor.updateMatrixWorld(true);
    const posed = surfaces(actor);
    for (const kind of ["tripod", "inspection"]) view(actor, posed, kind, id, phase);
  }
}
