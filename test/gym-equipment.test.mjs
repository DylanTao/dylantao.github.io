import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCardioStations } from "../assets/js/home-scene/gym-cardio.mjs";
import { createLiftRig } from "../assets/js/home-scene/lift-rig.mjs";
import { dressGymEquipment } from "../assets/js/home-scene/deferred/gym-equipment.mjs";
import { loadNativeModel, loadNativeAvatar, repo, THREE } from "./helpers/coastal-native-avatar.mjs";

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
    const rig = createLiftRig(actor);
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
