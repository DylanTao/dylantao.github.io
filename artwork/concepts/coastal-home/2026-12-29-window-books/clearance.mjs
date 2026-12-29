import { readFileSync } from "node:fs";
import * as T from "../../../../assets/js/three.module.min.js";
import { nativeHouseGeometry } from "../../../../test/helpers/coastal-native-geometry.mjs";
import { BODY, createWalkField, walkKind, surfaceId, WATER_BLOCK } from "../../../../assets/js/home-scene/colliders.mjs";
import { createEstateDoors } from "../../../../assets/js/home-scene/estate-doors.mjs";
import assert from "node:assert/strict";
const base = new URL("../../../../assets/models/home/", import.meta.url);
const m = JSON.parse(readFileSync(new URL("manifest.json", base)));
const source = await Promise.all(
  [m.shell, m.coast, ...m.rooms.filter((r) => r.id === "study" || r.id === "library").map((r) => r.file)].map((f) => nativeHouseGeometry(f, m, base))
);
const world = new T.Group();
world.add(...source);
const doors = createEstateDoors(world, m.estateDoors);
const name = "study-bookcase";
const pivot = m.estateDoors.find((e) => e.id === name).pivot;
assert.equal(pivot.angle, Math.PI / 2);
const moving = doors.objects.filter((n) => n.userData.estateDoor === name);
const makeBox = (a, b) => new T.Box3(new T.Vector3(...a), new T.Vector3(...b));
// Fit to the stationary screen in the reading pocket. These are trial solids.
// Reserve the full swept space for a reader standing. A 480 mm diameter
// body fits at x -10.64 m before the corridor. The final two boxes overlap
// at the knees and deliberately occupy the approach throughout the test.
const sweep = {
  corner: makeBox([-11.805, 0.033, -1.3], [-11.418, 0.475, -0.944]),
  back: makeBox([-11.54, 0.478, -1.291], [-11.412, 0.85, -0.736]),
  bench: makeBox([-11.415, 0.033, -1.3], [-10.955, 0.476, -0.73]),
  body: makeBox([-11.41, 0.477, -1.27], [-10.392, 1.79, -0.76]),
  legs: makeBox([-10.95, 0.05, -1.24], [-10.392, 0.625, -0.78]),
};
const p = new T.Vector3(),
  triangle = new T.Triangle();
// z(angle) = pivot.z + z cos(angle) - x sin(angle). Check both ends
// and the minimum of the circle when it falls inside this quarter turn.
let hits = 0,
  minZ = Infinity,
  maxRadius = 0;
for (const part of moving)
  part.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const x = p.x - pivot.x,
        z = p.z - pivot.z,
        r = Math.hypot(x, z);
      maxRadius = Math.max(maxRadius, r);
      minZ = Math.min(minZ, p.z, pivot.z - x);
      if (x >= 0 && z <= 0) minZ = Math.min(minZ, pivot.z - r);
    }
  });

const field = createWalkField(m.walk.region);
function add(mesh, kind) {
  field.addGeometry({
    material: surfaceId(mesh, mesh.material),
    positions: mesh.geometry.attributes.position.array,
    index: mesh.geometry.index?.array || null,
    matrix: mesh.matrixWorld.elements,
    extrude: kind === "water" ? WATER_BLOCK : 0,
  });
}
for (const root of source)
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (moving.some((n) => n === o || n === o.parent)) return;
    const kind = walkKind(o, root);
    if (kind) add(o, kind);
    const bounds = new T.Box3().setFromObject(o);
    for (const [type, box] of Object.entries(sweep)) {
      if (!bounds.intersectsBox(box)) continue;
      const pos = o.geometry.attributes.position;
      let local = 0;
      for (let i = 0; i < o.geometry.index.count; i += 3) {
        for (let k = 0; k < 3; k++) triangle[["a", "b", "c"][k]].fromBufferAttribute(pos, o.geometry.index.getX(i + k)).applyMatrix4(o.matrixWorld);
        if (box.intersectsTriangle(triangle)) local++;
      }
      if (local) {
        hits += local;
        console.log(type, o.name, local);
      }
    }
  });
console.log("moving", moving.length, "minZ", minZ, "disk", pivot.z - maxRadius, "hits", hits);
assert.equal(hits, 0);
assert.equal(moving.length, 9);
for (const [name, box] of Object.entries(sweep)) {
  const clearance = minZ - box.max.z;
  console.log(name, clearance);
  assert.ok(clearance > 0.26, `${name} is too close to the turning shelves`);
  // Treat the proposed furniture and the seated reader as blockers during the walk.
  const mock = new T.Mesh(new T.BoxGeometry(...box.getSize(p).toArray()));
  box.getCenter(mock.position);
  mock.updateMatrixWorld(true);
  add(mock, "solid");
}
doors.update(0, { walk: { active: true, position: [-10.68, 0.03, 0.96] }, reduced: true });
world.updateMatrixWorld(true);
assert.equal(doors.evidence().doors.find((row) => row.id === name).angle, pivot.angle);
for (const o of moving)
  o.traverse((part) => {
    if (part.isMesh) add(part, "solid");
  });
function go(reverse = false, lane = -10.02) {
  let margin = Infinity;
  const way = [
    [-10.6, 0.03, 1.28],
    [-10.6, 0.03, 0.69],
    [-10.6, 0.03, -0.04],
    [lane, 0.03, -0.58],
    [lane, 0, -1.98],
  ];
  if (reverse) way.reverse();
  let [x, foot, z] = way[0];
  for (const [a, , b] of way.slice(1)) {
    const steps = Math.ceil(Math.hypot(a - x, b - z) / 0.05);
    const dx = (a - x) / steps,
      dz = (b - z) / steps;
    for (let i = 0; i < steps; i++) {
      const step = field.move(x, z, foot, dx, dz, BODY);
      if (Math.hypot(step.x - x - dx, step.z - z - dz) > 0.02 || Math.abs(step.foot) > 0.07) {
        throw Error("obstacle " + JSON.stringify({ x, foot, z, step }));
      }
      x = step.x;
      z = step.z;
      foot = step.foot;
      for (const obstacle of Object.values(sweep)) {
        const distance = Math.hypot(
          x - T.MathUtils.clamp(x, obstacle.min.x, obstacle.max.x),
          z - T.MathUtils.clamp(z, obstacle.min.z, obstacle.max.z)
        );
        margin = Math.min(margin, distance - BODY.radius);
      }
    }
  }
  const target = way.at(-1);
  assert.ok(Math.hypot(x - target[0], z - target[2]) < 0.01);
  assert.ok(margin > 0.13);
  console.log("end", x, foot, z, margin);
}
assert.throws(() => go(false, -10.6), /obstacle/);
go();
go(true);
