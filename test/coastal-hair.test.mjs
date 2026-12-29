import assert from "node:assert/strict";
import { test } from "node:test";
import { loadNativeAvatar, THREE } from "./helpers/coastal-native-avatar.mjs";
import { prepareGuideHair } from "../assets/js/home-scene/realism.mjs";

async function hairFor(avatar) {
  const { scene } = await loadNativeAvatar(avatar);
  let found;
  scene.traverse((o) => {
    if (o.isSkinnedMesh && o.material.name === "long black hair") found = o;
  });
  assert.ok(found, avatar);
  return found;
}

test("Lizard keeps the skinned scalp and both nape layers, omitting only the 24 narrow flow ribbons", async () => {
  const mesh = await hairFor("lizard"),
    geometry = mesh.geometry;
  const { position, normal, skinWeight, skinIndex } = geometry.attributes;
  const source = geometry.index;
  const rawNormal = normal.array.slice();
  const untouched = [position, skinWeight, skinIndex].map((a) => a.array.slice());
  const bounds = (index) => {
    const box = new THREE.Box3(),
      point = new THREE.Vector3();
    for (const id of index.array) box.expandByPoint(point.fromBufferAttribute(position, id));
    return box;
  };
  const before = bounds(source);
  prepareGuideHair(mesh);
  assert.equal((source.count - geometry.index.count) / 3, 24 * 248);
  assert.equal(new Set(geometry.index.array).size, 3680 + 2 * 2254);
  const after = bounds(geometry.index);
  assert.ok(before.equals(after), "retain the exact model bounds");
  assert.deepEqual([geometry.attributes.position.array, geometry.attributes.skinWeight.array, geometry.attributes.skinIndex.array], untouched);
  assert.equal(geometry.attributes.normal, normal);
  let blended = 0;
  const n = new THREE.Vector3(),
    stored = new THREE.Vector3();
  for (const i of new Set(geometry.index.array)) {
    n.fromBufferAttribute(normal, i);
    stored.fromArray(rawNormal, 3 * i);
    if (n.equals(stored)) continue;
    blended++;
    assert.ok(Math.abs(n.length() - 1) < 1e-5 && n.dot(stored) >= 0, "the blended normal remains a unit vector facing the same side");
    assert.ok(position.getY(i) > 1.53 && position.getY(i) < 1.822 && position.getZ(i) < -0.012, "only the crown to nape transition");
  }
  assert.ok(blended > 0);
  const kept = geometry.index;
  prepareGuideHair(mesh);
  assert.equal(geometry.index, kept, "changing looks must not rebuild the draw index");
});

test("Likeness meshes keep their whole hair, including the brows that share its material", async () => {
  for (const id of ["south-park", "simpsons", "ghibli", "rick-and-morty"]) {
    const mesh = await hairFor(id);
    const index = mesh.geometry.index;
    prepareGuideHair(mesh);
    assert.equal(mesh.geometry.index, index, id);
  }
});

test("A different hair topology with the same vertex and triangle counts is left alone", async () => {
  const mesh = await hairFor("lizard"),
    geometry = mesh.geometry;
  const index = geometry.index;
  const normals = geometry.attributes.normal.array.slice();
  // Bridge two formerly separate sheets. Their combined signature no longer matches.
  index.array[0] = index.array[Math.floor(index.count / 2)];
  prepareGuideHair(mesh);
  assert.equal(geometry.index, index);
  assert.deepEqual(geometry.attributes.normal.array, normals);
});
