// Run at site root. Node only. Measure posed sleeves before choosing a deformation trial.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const local = (path) => import(pathToFileURL(resolve(path)));
const { loadNativeAvatar, THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const { createLiftRig } = await local("assets/js/home-scene/lift-rig.mjs");
const { REP_SECONDS } = await local("assets/js/home-scene/training.mjs");
const { gymLayout } = await local("assets/js/home-scene/gym-session.mjs");
const {
  avatars,
  equipment: { gym },
} = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const spots = gymLayout(gym).spots;
const lifts = [
  ["pullup", spots.pullup, { bar: gym.pullup.bar, grip: gym.pullup.grip }],
  ["dip", spots.dip, { handY: gym.dip.hands[0][1], handHalf: Math.abs(gym.dip.hands[1][0] - gym.dip.hands[0][0]) / 2 }],
  ["ohp", spots.rackPress, { hooks: gym.rack.bar }],
  ["front-squat", spots.rackPress, { hooks: gym.rack.bar }],
  ["squat", spots.rackSquat, { hooks: gym.rack.bar }],
  ["curl", spots.curl, {}],
];
const v = () => new T.Vector3();
function meshSource(mesh) {
  const { position, skinWeight: w, skinIndex: index } = mesh.geometry.attributes;
  const arms = new Map();
  for (let i = 0; i < position.count; i++) {
    let k = 0;
    for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, k)) k = j;
    const name = mesh.skeleton.bones[index.getComponent(i, k)].name;
    if (/^(Arm|Forearm)[LR]$/.test(name)) arms.set(i, v().fromBufferAttribute(position, i));
  }
  const faces = [],
    ids = mesh.geometry.index.array;
  for (let j = 0; j < ids.length; j += 3) {
    const f = [ids[j], ids[j + 1], ids[j + 2]];
    if (f.every((i) => arms.has(i))) faces.push(f);
  }
  return {
    faces,
    arms,
    pose() {
      mesh.skeleton.update();
      for (const [i, p] of arms) mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
    },
  };
}
// Split triangles once in bind coordinates. Refit the boxes after each pose.
const line = new T.Ray(),
  hit = v(),
  box = new T.Box3();
function tree(tris, depth = 0) {
  const bounds = new T.Box3();
  if (tris.length < 6)
    return {
      refit() {
        bounds.makeEmpty();
        for (const f of tris) for (const p of f) bounds.expandByPoint(p);
        return bounds;
      },
      crosses(r) {
        return (
          bounds.intersectsBox(box) &&
          tris.some(
            ([a, b, c]) =>
              line.intersectTriangle(a, b, c, false, hit) &&
              hit.distanceToSquared(line.origin) > 1e-12 &&
              hit.distanceToSquared(line.origin) < r - 1e-12
          )
        );
      },
    };
  const axis = ["y", "z", "x"][depth % 3],
    n = tris.length >> 1;
  tris.sort((a, b) => a[0][axis] - b[0][axis]);
  const a = tree(tris.slice(0, n), depth + 1),
    b = tree(tris.slice(n), depth + 1);
  return {
    refit() {
      return bounds.copy(a.refit()).union(b.refit());
    },
    crosses(r) {
      return bounds.intersectsBox(box) && (a.crosses(r) || b.crosses(r));
    },
  };
}
function probe(actor) {
  let body, shirt;
  actor.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    if (m.material.name === "skin" && (!body || m.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = m;
    if (m.material.name === "Sirui shirt") shirt = m;
  });
  const arm = meshSource(body),
    cloth = meshSource(shirt);
  if (!arm.faces.length || !cloth.faces.length) throw Error("Missing limbs");
  const skin = arm.faces.map((f) => f.map((i) => arm.arms.get(i)));
  const treeRoot = tree(skin.slice());
  const rig = shirt.skeleton;
  const elbows = ["ForearmL", "ForearmR"].map((name) =>
    v()
      .setFromMatrixPosition(rig.boneInverses[rig.bones.findIndex((b) => b.name === name)].clone().invert())
      .applyMatrix4(shirt.bindMatrix.clone().invert())
  );
  const edges = new Map();
  for (const f of cloth.faces)
    for (let j = 0; j < 3; j++) {
      const x = f[j],
        y = f[(j + 1) % 3],
        a = cloth.arms.get(x),
        b = cloth.arms.get(y);
      const mid = a.clone().lerp(b, 0.5);
      const left = mid.distanceTo(elbows[0]),
        right = mid.distanceTo(elbows[1]);
      edges.set(Math.min(x, y) * 65536 + Math.max(x, y), {
        a,
        b,
        len: a.distanceTo(b),
        near: Math.min(left, right) < 0.12,
        left: left < right,
      });
    }
  return (check = false) => {
    actor.updateMatrixWorld(true);
    arm.pose();
    cloth.pose();
    treeRoot.refit();
    let crossings = 0,
      stretch = 0,
      peak = 0,
      comp = 0,
      fore = 0,
      side = 0,
      strict = 0;
    for (const { a, b, len, left, near } of edges.values()) {
      const r = a.distanceToSquared(b);
      if (len > 0.003) {
        if (r > 2.25 * len * len) stretch++;
        if (r < 0.25 * len * len) comp++;
        peak = Math.max(peak, Math.sqrt(r) - len);
      }
      line.origin.copy(a);
      line.direction.subVectors(b, a).normalize();
      box.min.copy(a).min(b);
      box.max.copy(a).max(b);
      const found = treeRoot.crosses(r);
      if (check)
        assert.equal(
          found,
          skin.some(
            ([i, j, k]) => line.intersectTriangle(i, j, k, false, hit) && hit.distanceToSquared(a) > 1e-12 && hit.distanceToSquared(a) < r - 1e-12
          )
        );
      if (found) {
        crossings++;
        if (near) fore++;
        if (left) side++;
        // Trim 0.5 mm at each end, then recast, preserving the larger broad-phase box.
        if (r > 1e-6) {
          line.origin.addScaledVector(line.direction, 0.0005);
          if (treeRoot.crosses((Math.sqrt(r) - 0.001) ** 2)) strict++;
        }
      }
    }
    return [edges.size, arm.faces.length, crossings, strict, fore, side, stretch, comp, +(peak * 1000).toFixed(2)];
  };
}
const steps = +(process.argv[2] || 8);
console.log("id,source,action,frameOrPhase,edges,skinFaces,intersections,trimmed,nearElbow,left,stretch50,compress50,maxGainMm");
for (const { id } of avatars) {
  if (process.argv[3] && id !== process.argv[3]) continue;
  const { scene: actor, animations } = await loadNativeAvatar(id),
    rig = createLiftRig(actor, id),
    mixer = new T.AnimationMixer(actor),
    sample = probe(actor);
  new T.Group().add(actor);
  for (const clip of animations) {
    const act = mixer.clipAction(clip).play();
    for (let i = 0; i <= steps; i++) {
      const frame = Math.round((96 * i) / steps);
      mixer.setTime(frame / 24);
      console.log([id, "clip", clip.name, frame, ...sample()].join(","));
    }
    act.stop();
  }
  mixer.clipAction(animations.find((c) => c.name === "idle")).play();
  for (const [lift, spot, ctx] of lifts) {
    rig.release();
    actor.position.fromArray(spot.at);
    actor.rotation.y = spot.facing;
    for (let i = 0; i <= steps; i++) {
      rig.release();
      mixer.setTime((i / steps) * REP_SECONDS[lift]);
      actor.updateMatrixWorld(true);
      rig.apply(lift, i / steps, ctx, 1);
      console.log([id, "rig", lift, i / steps, ...sample(id === "lizard" && lift === "pullup" && (i === 0 || i === steps / 2))].join(","));
    }
  }
}
