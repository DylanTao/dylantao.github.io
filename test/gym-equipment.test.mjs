import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCardioStations } from "../assets/js/home-scene/gym-cardio.mjs";
import { createLiftRig } from "../assets/js/home-scene/lift-rig.mjs";
import { dressGymEquipment } from "../assets/js/home-scene/deferred/gym-equipment.mjs";
import { loadNativeModel, loadNativeAvatar, repo, THREE } from "./helpers/coastal-native-avatar.mjs";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { tailVertexIndices } from "./helpers/coastal-tail-contact.mjs";

const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const room = async () => (await loadNativeModel("room-gym.glb")).scene;

function apply(root) {
  const text = [];
  const context = {
    fillText(value) {
      text.push(value);
    },
    fillRect() {},
    beginPath() {},
    arc() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
  };
  const old = globalThis.document;
  globalThis.document = {
    createElement() {
      return { getContext: () => context };
    },
  };
  try {
    return { ok: dressGymEquipment(root), text };
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
}

test("all four pendant stems and the rims of their fittings reach the stone over the gym", async () => {
  const root = await room();
  const shell = await nativeHouseGeometry(config.shell, config, new URL("assets/models/home/", repo));
  const roof = shell.getObjectByName("core_section_gym__golden coastal sandstone");
  const wire = root.getObjectByName("gym__charcoal");
  const p = wire.geometry.attributes.position,
    original = p.clone();
  assert.ok(apply(root).ok);
  const cap = root.getObjectByName("Equipment finish").geometry.attributes.position;
  const point = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);
  let tips = 0,
    plates = 0;
  for (const a of [p, cap]) {
    for (let i = 0; i < a.count; i++) {
      if (a === p) {
        assert.equal(p.getX(i), original.getX(i));
        assert.equal(p.getZ(i), original.getZ(i));
        if (p.getY(i) === original.getY(i)) continue;
        assert.ok(original.getY(i) >= 2.95 && original.getY(i) < 3.4);
        point.fromBufferAttribute(p, i).applyMatrix4(wire.matrixWorld);
        tips++;
      } else {
        point.fromBufferAttribute(a, i);
        if (point.y < 3.699) continue;
        plates++;
      }
      ray.set(new THREE.Vector3(point.x, 3.5, point.z), up);
      const hit = ray.intersectObject(roof, true)[0];
      assert.ok(hit && Math.abs(hit.point.y - point.y) < 0.0001);
    }
  }
  assert.equal(tips, 72);
  assert.ok(plates >= 48);
});

test("an unrecognized pendant assembly is left intact without adding floating fittings", async () => {
  const root = await room();
  const wire = root.getObjectByName("gym__charcoal");
  wire.position.x += 0.05;
  const p = wire.geometry.attributes.position,
    before = p.clone();
  assert.ok(apply(root).ok);
  assert.deepEqual(p.array, before.array);
  const finish = root.getObjectByName("Equipment finish");
  assert.ok(new THREE.Box3().setFromObject(finish).max.y < 3);
});

test("the bike has one saddle, with no second cushion breaking through it", async () => {
  const root = await room();
  assert.equal(apply(root).ok, true);
  root.updateMatrixWorld(true);
  const finish = root.getObjectByName("Equipment finish");
  // The station model includes its own tapered saddle. The finish pass
  // carries its rails but must not push another cushion through the leather.
  const bike = root.getObjectByName("gym_cardio_bike");
  let saddle;
  bike.traverse((o) => {
    if (o.material?.name === "cardio saddle leather") saddle = o;
  });
  assert.ok(saddle);
  const leather = new THREE.Box3().setFromObject(saddle);
  const point = new THREE.Vector3();
  const mid = leather.getCenter(new THREE.Vector3()).y;
  let raised = 0;
  for (let i = 0; i < finish.geometry.attributes.position.count; i++) {
    point.fromBufferAttribute(finish.geometry.attributes.position, i).applyMatrix4(finish.matrixWorld);
    if (
      point.x >= leather.min.x &&
      point.x <= leather.max.x &&
      point.z >= leather.min.z &&
      point.z <= leather.max.z &&
      point.y > mid &&
      point.y < leather.max.y + 0.04
    )
      raised++;
  }
  assert.equal(raised, 0, "extra upholstery crosses the top half of the native saddle");
});

test("each weight faces its own peg and the heaviest two pairs share the low level", async (t) => {
  const root = await room();
  let count = 0;
  root.traverse((o) => {
    if (o.isMesh) count++;
  });
  const result = apply(root);
  assert(result.ok);
  assert(!apply(root).ok);
  const graphics = root.getObjectByName("Plate weights and standby keys");
  const { position, uv, normal } = graphics.geometry.attributes;
  // Read the actual atlas and face normals of both marks, front and rear.
  for (const [i, [weight, y, direction]] of [
    ["25", 0.29, 1],
    ["20", 0.29, -1],
    ["15", 0.77, 1],
    ["10", 0.77, -1],
    ["2.5", 1.09, 1],
  ].entries()) {
    for (const [n, label] of [weight, "KG"].entries()) {
      const v = i * 8 + 4 * n;
      const slot = Math.floor(uv.getX(v) * 4) + 4 * (1 - Math.floor(uv.getY(v) * 2));
      assert.equal(result.text[slot], label);
      assert.equal(Math.sign(normal.getZ(v)), direction);
      assert.equal(Math.sign(position.getY(v) - y), n === 0 ? 1 : -1);
    }
  }
  const finish = root.getObjectByName("Equipment finish");
  const triangles = (finish.geometry.index.count + graphics.geometry.index.count) / 3;
  let final = 0;
  root.traverse((o) => {
    if (o.isMesh) final++;
  });
  assert.equal(count - final, 3);
  assert.ok(triangles < 15000);
  assert.ok(finish.geometry.attributes.position.array.every(Number.isFinite));
  t.diagnostic(JSON.stringify({ count, final, triangles }));
  const proxy = finish.staticLightProxy();
  const faces = proxy.geometry.index.count / 3;
  assert.ok(faces > 300 && faces < 2500);
  const bounds = (g) => {
    g.computeBoundingBox();
    return g.boundingBox;
  };
  const outer = bounds(finish.geometry),
    reduced = bounds(proxy.geometry);
  t.diagnostic(JSON.stringify({ outer, reduced, faces }));
  for (const edge of ["min", "max"]) assert.ok(outer[edge].distanceTo(reduced[edge]) < 0.02);
  assert.equal(proxy.geometry.groups.length, proxy.material.length);
  assert.ok(proxy.material.every((m) => m.color.isColor && m.color.r < 1));
  let released = 0;
  graphics.material.map.addEventListener("dispose", () => released++);
  graphics.material.dispose();
  assert.equal(released, 1);
});

test("a revised assembly or a missing canvas keeps the original equipment", async () => {
  const root = await room();
  const bike = root.getObjectByName("gym_cardio_bike");
  const n = root.children.length;
  assert(!dressGymEquipment(root));
  bike.position.y += 0.1;
  assert(!apply(root).ok);
  assert.equal(n, root.children.length);
});

test("the new consoles and cases leave the authored wrist and ankle targets clear", async (t) => {
  const root = await room();
  assert(apply(root).ok);
  const stations = createCardioStations(root);
  const triangles = [];
  for (const name of ["Equipment finish", "Plate weights and standby keys"]) {
    const { index, attributes } = root.getObjectByName(name).geometry;
    for (let i = 0; i < index.count; i += 3) {
      const tri = new THREE.Triangle().setFromAttributeAndIndices(attributes.position, index.getX(i), index.getX(i + 1), index.getX(i + 2));
      if (tri.a.x > 8) triangles.push(tri);
    }
  }
  const nearest = new THREE.Vector3();
  for (const id of ["rowing", "riding"]) {
    const gap = { hands: Infinity, feet: Infinity };
    for (let i = 0; i < 96; i++) {
      const pose = stations.update(id, i / 24, 1 / 24, { moving: true, reduced: false });
      for (const key of ["hands", "feet"]) {
        for (const p of pose[key])
          for (const tri of triangles) {
            gap[key] = Math.min(gap[key], tri.closestPointToPoint(p, nearest).distanceToSquared(p));
          }
      }
    }
    t.diagnostic(JSON.stringify({ id, handGap: Math.sqrt(gap.hands), footGap: Math.sqrt(gap.feet) }));
    assert.ok(Math.sqrt(gap.hands) > 0.06);
    assert.ok(Math.sqrt(gap.feet) > 0.03);
  }
});

test("all five figures keep their hands and feet on the two furnished machines", async (t) => {
  const root = await room();
  const original = root.getObjectByName("gym_cardio_heavy_bag").children.map((o) => o.material);
  assert(apply(root).ok);
  const stations = createCardioStations(root);
  assert.deepEqual(
    root.getObjectByName("gym_cardio_heavy_bag").children.map((o) => o.material),
    original
  );
  const max = { hands: 0, feet: 0 };
  for (const { id } of config.avatars) {
    const actor = (await loadNativeAvatar(id)).scene;
    root.add(actor);
    const rig = createLiftRig(actor, id);
    for (const activity of ["riding", "rowing"]) {
      // Both the seated and standing pedalling phases, plus a complete drive.
      for (let i = 0; i < 96; i++) {
        const seconds = (activity === "riding" ? 17 : 0) + i / 24;
        const state = { moving: true, reduced: false, avatar: id };
        const pose = stations.update(activity, seconds, 1 / 24, state);
        actor.position.copy(pose.origin);
        actor.rotation.y = pose.facing;
        actor.updateMatrixWorld(true);
        const contacts = rig.applyStation(pose);
        for (const key of ["hands", "feet"]) {
          const error = Math.max(...contacts[key]);
          assert.ok(error < 0.025, activity + " " + id + " " + key);
          max[key] = Math.max(max[key], error);
        }
      }
      stations.update(null, 0, 0, { moving: false, reduced: true });
    }
    actor.removeFromParent();
  }
  t.diagnostic(JSON.stringify(max));
});

test("the lizard carries the whole tail above the moving rower and releases it at the next station", async (t) => {
  const root = await room();
  assert(apply(root).ok);
  const stations = createCardioStations(root);
  const chair = root.getObjectByName("gym_cardio_rower_seat");
  const moving = ["fan", "handle", "cord"].map((name) => root.getObjectByName("gym_cardio_rower_" + name));
  const actor = (await loadNativeAvatar("lizard")).scene;
  root.add(actor);
  const rig = createLiftRig(actor, "lizard");
  const bones = ["Tail", "TailTip"].map((name) => actor.getObjectByName(name));
  const bind = bones.map((b) => b.quaternion.clone());
  const skin = actor.getObjectByName("Sphere002");
  const indices = new Set(tailVertexIndices(skin));
  assert.equal(indices.size, 416);
  // Include the neighbouring vertices where the tail meets the rest of the skin.
  const faces = [];
  const points = new Map();
  const index = skin.geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((k) => index.getX(i + k));
    if (!face.some((id) => indices.has(id))) continue;
    for (const id of face) if (!points.has(id)) points.set(id, new THREE.Vector3());
    faces.push(new THREE.Triangle(...face.map((id) => points.get(id))));
  }
  const bounds = new THREE.Box3();
  const tail = new THREE.Box3();
  const hardware = new THREE.Box3();
  const seat = new THREE.Box3();
  const phases = new Set();
  const state = { moving: true, reduced: false, avatar: "lizard" };
  function move(id, time) {
    const pose = stations.update(id, time, 1 / 48, state);
    actor.position.copy(pose.origin);
    actor.rotation.y = pose.facing;
    actor.updateMatrixWorld(true);
    rig.applyStation(pose);
    root.updateMatrixWorld(true);
    return pose.phase;
  }
  // 24 strokes per minute. Finish at the next catch to check for accumulated turns.
  let start;
  for (let i = 0; i <= 120; i++) {
    phases.add(move("rowing", i / 48));
    seat.setFromObject(chair).expandByScalar(0.005);
    tail.makeEmpty();
    for (const [id, p] of points) tail.expandByPoint(skin.getVertexPosition(id, p).applyMatrix4(skin.matrixWorld));
    bounds.union(tail);
    for (const part of moving) assert.ok(!tail.intersectsBox(hardware.setFromObject(part, true).expandByScalar(0.005)), part.name);
    assert.ok(!faces.some((tri) => seat.intersectsTriangle(tri)), "tail inside the seat margin at sample " + i);
    if (i === 0) start = bones.map((b) => b.quaternion.clone());
    if (i === 46) assert.ok(bones.every((b, k) => b.quaternion.angleTo(start[k]) > 0.03));
    if (i === 120) assert.ok(bones.every((b, k) => b.quaternion.angleTo(start[k]) < 1e-6));
  }
  assert.deepEqual([...phases], ["catch", "drive", "finish", "recovery"]);
  t.diagnostic(JSON.stringify({ bounds, faces: faces.length, vertices: points.size }));
  // Check the swept box against the delivered furniture and the new finishes.
  // The carriage travels inside this volume and was measured at each sample.
  bounds.expandByScalar(0.005);
  const tri = new THREE.Triangle();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isSkinnedMesh || chair.getObjectById(mesh.id) || moving.some((part) => part.getObjectById(mesh.id))) return;
    const {
      index,
      attributes: { position },
    } = mesh.geometry;
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      tri.setFromAttributeAndIndices(position, index ? index.getX(i) : i, index ? index.getX(i + 1) : i + 1, index ? index.getX(i + 2) : i + 2);
      tri.a.applyMatrix4(mesh.matrixWorld);
      tri.b.applyMatrix4(mesh.matrixWorld);
      tri.c.applyMatrix4(mesh.matrixWorld);
      assert.ok(!bounds.intersectsTriangle(tri), mesh.name);
    }
  });
  move("riding", 0);
  assert.ok(bones.every((b, k) => b.quaternion.angleTo(bind[k]) < 1e-6));
  move("rowing", 1);
  rig.release();
  assert.ok(bones.every((b, k) => b.quaternion.angleTo(bind[k]) < 1e-6));
});
