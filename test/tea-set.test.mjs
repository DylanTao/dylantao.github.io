import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { createTeaSet, OLD_SET, TABLE, teaSetGeometries, teaSetParts } from "../assets/js/home-scene/tea-set.mjs";

// The tea garden's turned tea set (W19, December 11). It replaces the house file's three cylinders
// on the low table, so it has to stand on that table, inside its rim, under the garden's soffit.
const SOFFIT = 1.34;
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, ...extra });

function built() {
  const room = new THREE.Group();
  const old = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), material(0xffffff));
  old.name = THREE.PropertyBinding.sanitizeNodeName(OLD_SET);
  room.add(old);
  const set = createTeaSet({ room, material });
  room.updateMatrixWorld(true);
  return { room, old, set };
}

test("the set replaces the house file's cylinders, and gives them back when it goes", () => {
  const { room, old, set } = built();
  assert.ok(set, "the set is made when the old one is found");
  assert.equal(old.visible, false, "the three cylinders are hidden");
  assert.ok(room.children.includes(set.group));
  set.dispose();
  assert.equal(old.visible, true);
  assert.ok(!room.children.includes(set.group));
  assert.equal(createTeaSet({ room: new THREE.Group(), material }), null, "no garden, no set");
});

test("everything stands on the table, inside its rim, under the soffit", () => {
  const { set } = built();
  const box = new THREE.Box3().setFromObject(set.group);
  assert.ok(Math.abs(box.min.y - TABLE.top) < 1e-6, `the tray rests on the table top: ${box.min.y}`);
  assert.ok(box.max.y < TABLE.top + 0.12, `nothing taller than a teapot: ${box.max.y}`);
  assert.ok(box.max.y < SOFFIT);
  const corners = [
    [box.min.x, box.min.z],
    [box.min.x, box.max.z],
    [box.max.x, box.min.z],
    [box.max.x, box.max.z],
  ];
  for (const [x, z] of corners) assert.ok(Math.hypot(x - TABLE.x, z - TABLE.z) < TABLE.radius, `inside the table's rim at ${x}, ${z}`);
  set.group.traverse((o) => {
    if (!o.isMesh) return;
    assert.equal(o.userData.walk, "through", "a walker is not stopped by a cup");
    assert.equal(o.material.userData.installationGroup, "exterior", "the lantern lights it with the rest of the garden");
  });
});

test("the heat look reads the tea hot, and the pot and cups warm, while the garden is lit for tea", async () => {
  const { thermalSurface } = await import("../assets/js/home-scene/deferred/thermal-world.mjs");
  const { set } = built();
  const read = (name) => {
    const mesh = set.group.getObjectByName(name);
    assert.ok(mesh, name);
    return thermalSurface(mesh, mesh.material);
  };
  assert.equal(read("tea-garden-tea-1").channel, "tea");
  assert.equal(read("tea-garden-tea-1").temperature[0], 38);
  for (const name of ["tea-garden-kyusu", "tea-garden-kyusu-lid", "tea-garden-kyusu-spout", "tea-garden-yunomi-2"])
    assert.equal(read(name).channel, "tea", name);
  assert.equal(read("tea-garden-tray").hold, 60, "the walnut tray holds a touch as wood does");
});

test("the pot, lid, cups and tea fit together", () => {
  const g = teaSetGeometries();
  const parts = teaSetParts();
  for (const geometry of Object.values(g)) geometry.computeBoundingBox();
  // The pot and the cups stand on the tray's floor, inside its rim.
  const trayRim = g.tray.boundingBox.max.x;
  for (const item of [parts.pot, ...parts.cups]) assert.equal(item.y, 0.007);
  assert.ok(Math.hypot(parts.pot.x, parts.pot.z) + g.pot.boundingBox.max.x < trayRim, "the pot is on the tray");
  for (const cup of parts.cups) assert.ok(Math.hypot(cup.x, cup.z) + g.cup.boundingBox.max.x < trayRim, "a cup is on the tray");
  // The two cups do not touch each other or the pot.
  const [a, b] = parts.cups;
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2 * g.cup.boundingBox.max.x);
  for (const cup of parts.cups) assert.ok(Math.hypot(cup.x - parts.pot.x, cup.z - parts.pot.z) > g.cup.boundingBox.max.x + g.pot.boundingBox.max.x);
  // The lid closes the mouth and stands proud of it; the tea is below the cup's lip.
  assert.ok(g.lid.boundingBox.min.y < g.pot.boundingBox.max.y && g.lid.boundingBox.max.y > g.pot.boundingBox.max.y);
  assert.ok(g.tea.boundingBox.max.y < g.cup.boundingBox.max.y - 0.01);
  let triangles = 0;
  for (const geometry of Object.values(g)) triangles += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
  assert.ok(triangles < 4000, `${triangles} triangles`);
});
