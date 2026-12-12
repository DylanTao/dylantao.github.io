import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { CANOPY, createGardenMaple, mapleGeometries, mapleSkeleton } from "../assets/js/home-scene/garden-maple.mjs";
import { BED, OLD_BED, PLANTER } from "../assets/js/home-scene/raked-gravel.mjs";
import { thermalSurface } from "../assets/js/home-scene/deferred/thermal-world.mjs";

// The tea garden's potted maple (W19, December 11): the November 21 painting's tree. Web metres, from
// the house as built: the garden's walls (bin/coastal_sunken_tea.py) and the futon
// (kitchen_garden__linen). Its shadow on the wall is still open: on December afternoons the library
// and the study keep the sun out of the court (W19 in docs/todo.md).
const NORTH_WALL = -5.464;
const FUTON = { minZ: 4.35 };
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, ...extra });

function plant() {
  const room = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1, 0.013, 1), material(0xffffff));
  bed.name = THREE.PropertyBinding.sanitizeNodeName(OLD_BED);
  room.add(bed);
  const maple = createGardenMaple({ room, material });
  room.updateMatrixWorld(true);
  return { room, maple };
}

function worldPoints(mesh, every = 1) {
  const p = mesh.geometry.attributes.position;
  const points = [];
  for (let i = 0; i < p.count; i += every) points.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  return points;
}

test("the canopy keeps inside the garden: off the window wall and the north wall, short of the futon, under the soffit", () => {
  assert.ok(CANOPY.minZ > 3.45 && CANOPY.maxX < NORTH_WALL && CANOPY.maxZ <= FUTON.minZ && CANOPY.maxY < 1.34);
  const { maple } = plant();
  for (const mesh of maple.group.children) {
    if (!/leaves|bark/.test(mesh.name)) continue;
    for (const p of worldPoints(mesh)) {
      assert.ok(p.x >= CANOPY.minX - 1e-6 && p.x <= CANOPY.maxX + 1e-6, `${mesh.name} x ${p.x}`);
      assert.ok(p.z >= CANOPY.minZ - 1e-6 && p.z <= CANOPY.maxZ + 1e-6, `${mesh.name} z ${p.z}`);
      assert.ok(p.y <= CANOPY.maxY && p.y > BED.top, `${mesh.name} y ${p.y}`);
    }
  }
});

test("the maple stands in its planter on the gravel, where the rake rings it", () => {
  const { maple } = plant();
  const pot = maple.group.getObjectByName("tea-garden-maple-pot");
  const box = new THREE.Box3().setFromObject(pot);
  assert.ok(box.min.y < BED.top && box.min.y > BED.top - 0.02, "set a centimetre into the gravel");
  const centre = box.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(centre.x - PLANTER.x) < 1e-3 && Math.abs(centre.z - PLANTER.z) < 1e-3);
  assert.ok(Math.abs((box.max.x - box.min.x) / 2 - PLANTER.radius) < 0.01, "as wide as the rings allow for");
  const bark = new THREE.Box3().setFromObject(maple.group.getObjectByName("tea-garden-maple-bark"));
  assert.ok(bark.min.y > box.min.y && bark.min.y < box.max.y, "the trunk rises out of the pot");
});

test("the maple is one tree every visit, light enough to stay out of the baked light", () => {
  const a = mapleGeometries(mapleSkeleton());
  const b = mapleGeometries(mapleSkeleton());
  assert.deepEqual(Array.from(a.leaves.attributes.position.array.slice(0, 60)), Array.from(b.leaves.attributes.position.array.slice(0, 60)));
  const triangles = Object.values(a).reduce((sum, geometry) => sum + geometry.index.count / 3, 0);
  assert.ok(triangles < 8000, `${triangles} triangles`);
  const { room, maple } = plant();
  for (const mesh of maple.group.children) {
    assert.equal(mesh.userData.dynamic, true, "out of the baked static light");
    assert.equal(mesh.userData.walk, "through");
    assert.equal(mesh.castShadow, true);
    assert.equal(mesh.material.userData.installationGroup, "exterior", "the lantern lights it");
  }
  const leaf = maple.group.getObjectByName("tea-garden-maple-leaves");
  assert.equal(leaf.material.side, THREE.DoubleSide);
  assert.equal(thermalSurface(leaf, leaf.material).hold, 20, "the heat look reads a plant");
  maple.dispose();
  assert.ok(!room.children.includes(maple.group));
  assert.equal(createGardenMaple({ room: new THREE.Group(), material }), null);
});
