import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import {
  BED,
  createRakedGravel,
  OLD_BED,
  PLANTER,
  RAKE,
  rakedGravelData,
  rakeHeight,
  RINGED,
  STONE,
  stoneGeometry,
} from "../assets/js/home-scene/raked-gravel.mjs";

// The tea garden's raked gravel (W19, December 11). The stone and the maple's planter have to sit in
// open gravel with their rings: not on the deck (x -7.417..-5.503, z 4.150..6.050 in web metres)
// and not on the pool stair, which comes down into the bay's west front corner (x -8.375..-7.145,
// z 2.13..4.01; bin/coastal_sunken_tea.py).
const DECK = { minX: -7.417, maxX: -5.503, minZ: 4.15, maxZ: 6.05 };
const POOL_STAIR = { minX: -8.375, maxX: -7.145, minZ: 2.13, maxZ: 4.01 };
const ringReach = (thing) => thing.radius + RAKE.clear + RAKE.rings * RAKE.spacing;
const clear = (thing, reach, box, margin) =>
  thing.x + reach + margin < box.minX ||
  thing.x - reach - margin > box.maxX ||
  thing.z + reach + margin < box.minZ ||
  thing.z - reach - margin > box.maxZ;
const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, ...extra });

test("the stone and the planter lie in open gravel with their rings, clear of the deck and the pool stair", () => {
  assert.deepEqual(RINGED, [STONE, PLANTER]);
  for (const thing of RINGED) {
    const reach = ringReach(thing);
    assert.ok(thing.x - reach > BED.minX + 0.05 && thing.x + reach < BED.maxX - 0.05, "the rings inside the bed, off the walls");
    assert.ok(thing.z - reach > BED.minZ + 0.05 && thing.z + reach < BED.maxZ - 0.05, "the rings inside the bed, off the window wall");
    assert.ok(clear(thing, reach, DECK, 0.03), "the outer ring short of the deck's edge");
  }
  assert.ok(clear(STONE, STONE.radius, POOL_STAIR, 0.4), "a step's width from the foot of the pool stair");
  const apart = Math.hypot(STONE.x - PLANTER.x, STONE.z - PLANTER.z);
  assert.ok(apart > STONE.radius + PLANTER.radius + 0.2, "the stone and the planter stand apart; their rings meet between them");
});

test("rings close around each thing and give way to straight lines away from them", () => {
  // Along a ring the height holds; along a straight line it holds too, but the two families differ.
  for (const thing of RINGED) {
    const around = [0, 1, 2, 3, 4, 5].map((k) => {
      const a = (k * Math.PI) / 3,
        r = thing.radius + 0.05;
      return rakeHeight(thing.x + r * Math.cos(a), thing.z + r * Math.sin(a));
    });
    for (const h of around) assert.ok(Math.abs(h - around[0]) < 1e-6, "one ring is one height all the way round");
    assert.equal(rakeHeight(thing.x, thing.z), 0, "no rake under it");
  }
  const along = [-8.2, -7.8, -7.0].map((x) => rakeHeight(x, 6.2));
  for (const h of along) assert.ok(Math.abs(h - along[0]) < 1e-6, "a straight line holds its height along x");
  for (let z = BED.minZ; z < BED.maxZ; z += 0.003) {
    const h = rakeHeight(-8.3, z);
    assert.ok(h >= 0 && h <= RAKE.depth + 1e-4, `groove depth stays within the rake's ${h}`);
  }
});

test("the stone is split, not domed: a low stone whose footprint stays inside its first ring", () => {
  const geometry = stoneGeometry();
  const p = geometry.attributes.position;
  let top = -Infinity,
    reach = 0;
  const tops = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    top = Math.max(top, y);
    if (y >= 0) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
  }
  for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.004) tops.push(Math.hypot(p.getX(i), p.getZ(i)));
  assert.ok(top > 0.09 && top < 0.14, `about 11 cm out of the gravel (${top})`);
  assert.ok(reach < STONE.radius + RAKE.clear, `the rake's margin is clear of the stone (${reach})`);
  assert.ok(Math.max(...tops) > 0.4 * STONE.radius, "a broad split top, not a dome's single crown");
  geometry.dispose();
});

test("the textures are whole and the normals point up", () => {
  const size = 64;
  const { colour, normal } = rakedGravelData(size);
  assert.equal(colour.length, size * size * 4);
  assert.equal(normal.length, size * size * 4);
  for (let k = 0; k < size * size; k++) {
    assert.ok(normal[k * 4 + 2] > 200, "a groove tilts the surface only a little");
    assert.ok(colour[k * 4] > 150 && colour[k * 4] <= 255, "pale gravel");
  }
});

test("the raked surface lies a millimetre over the old bed and leaves the bed in place", () => {
  const room = new THREE.Group();
  const old = new THREE.Mesh(new THREE.BoxGeometry(1, 0.013, 1), material(0xffffff));
  old.name = THREE.PropertyBinding.sanitizeNodeName(OLD_BED);
  room.add(old);
  const gravel = createRakedGravel({ room, material, size: 32 });
  assert.ok(gravel);
  assert.equal(old.visible, true, "the bed still carries the Walk sole");
  room.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gravel.surface);
  assert.ok(Math.abs(box.min.y - (BED.top + 0.001)) < 1e-6 && Math.abs(box.max.y - box.min.y) < 1e-6, "flat, one millimetre up");
  assert.ok(Math.abs(box.min.x - BED.minX) < 1e-6 && Math.abs(box.max.z - BED.maxZ) < 1e-6, "the bed's whole footprint");
  for (const object of [gravel.surface, gravel.stone]) {
    assert.equal(object.userData.walk, "through");
    assert.equal(object.userData.dynamic, true, "out of the baked static light");
    assert.equal(object.material.userData.installationGroup, "exterior");
    assert.match(object.material.name, /travertine|cut stone/, "the heat look reads both as stone");
  }
  gravel.dispose();
  assert.ok(!room.children.includes(gravel.surface));
  assert.equal(createRakedGravel({ room: new THREE.Group(), material }), null);
});
