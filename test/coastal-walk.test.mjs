import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BODY, createWalkField, createWalkFieldBuilder, isWater, walkKind, WATER_BLOCK } from "../assets/js/home-scene/colliders.mjs";
import * as THREE from "../assets/js/three.module.min.js";
import {
  dragLook,
  easeVelocity,
  keyAxes,
  keyCode,
  integrateVelocity,
  mouseLook,
  roomAt,
  spawnPlan,
  unitDisc,
  waterStatus,
  walkDirection,
  walkQuaternion,
  walkSpeed,
  WALK,
} from "../assets/js/home-scene/walk-controls.mjs";
import { createGamepads, radialDeadzone, readGamepad } from "../assets/js/home-scene/gamepad.mjs";
import { stickVector } from "../assets/js/home-scene/virtual-joysticks.mjs";

test("the public movement caption follows the water rather than announcing a walk under the Pacific", () => {
  const shore = { wet: true, grounded: true, x: -6, z: -22 };
  const afloat = { ...shore, grounded: false };
  assert.equal(waterStatus(shore), "Wading · Pacific");
  assert.equal(waterStatus(afloat), "Swimming · Pacific");
  assert.equal(waterStatus(afloat, { mode: "dive", depth: 0.58 }), "Diving · Pacific");
  assert.equal(waterStatus(shore, { mode: "surface" }), "Surfacing · Pacific");
  assert.equal(waterStatus({ ...afloat, z: -3 }), "Swimming");
  assert.equal(waterStatus({ ...shore, wet: false }), null);
});

test("the recessed two-storey library stays indoors beyond the old facade", () => {
  const config = {
    facade: { planeZ: -4.5 },
    rooms: [0, 2.6].map((floor, i) => ({
      id: i ? "library-upper" : "library",
      floor,
      target: [-10.5, floor + 1.2, -7],
      library: { floorBounds: { min: [-12.55, floor, -12.15], max: [-8.55, floor + 2.4, -2.5] } },
    })),
  };
  assert.equal(roomAt(config, -10.5, -10, 0), "library");
  assert.equal(roomAt(config, -10.5, -7, 2.6), "library-upper");
  assert.equal(roomAt(config, -9.3, -5, 0.975), "library");
  assert.equal(roomAt(config, -9.3, -7, 2.275), "library-upper");
  assert.equal(roomAt(config, 0, -10, 0), "outside");
});

test("the delivered tall library and study stay indoors until the visitor crosses their actual patio threshold", () => {
  const config = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  const study = config.rooms.find((room) => room.id === "study");
  const reading = config.rooms.find((room) => room.id === "library");
  assert.equal(roomAt(config, study.walkActor[0], study.walkActor[2], study.floor), "study", "working side of the shared enclosed floor");
  assert.equal(roomAt(config, reading.target[0], reading.target[2], reading.floor), "library", "the sea-facing reading nook is still indoors");
  assert.equal(roomAt(config, -9.41, 2.55, 0), "library", "approaching the actual east patio leaf remains an indoor visit");
  assert.equal(roomAt(config, -7.95, 2.55, 0, "library"), "outside", "crossing its east wall reaches the dry terrace");
  assert.equal(roomAt(config, -9.41, 2.55, 0, "outside"), "library", "the complete return recovers the indoor room");
  assert.equal(roomAt(config, -10, 0.2, 0, "library"), "outside", "a future apron beyond the fixed front glazing remains outside");
});

// A small world built from boxes, the way the loaded meshes reach the field: as triangles.
function box(field, [x0, y0, z0], [x1, y1, z1], extrude = 0) {
  const p = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];
  const faces = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [3, 2, 6, 7],
    [0, 3, 7, 4],
    [1, 2, 6, 5],
  ];
  for (const [a, b, c, d] of faces) {
    field.addTriangle(...p[a], ...p[b], ...p[c], extrude);
    field.addTriangle(...p[a], ...p[c], ...p[d], extrude);
  }
}
// A 10 x 10 m room on a slab at y = 0, walled to 2.6 m, a 15-riser stair up its east side to a 2.6 m
// gallery, a table, a sunken pit 0.42 m deep, a pool of water and a cliff edge on the south.
function room() {
  const field = createWalkField({ min: [-6, -2, -8], max: [6, 6, 6] });
  box(field, [-5, -0.2, -5], [5, 0, 5]); // floor
  box(field, [-5.2, 0, -5.2], [-5, 2.6, 5.2]); // west wall
  box(field, [5, 0, -5.2], [5.2, 2.6, 5.2]); // east wall
  box(field, [-5.2, 0, 5], [5.2, 2.6, 5.2]); // north wall
  // The south side opens onto a 3 m terrace that ends at a cliff (nothing below).
  box(field, [-5, -0.2, -8], [5, 0, -5]);
  // Stair: 15 risers of 0.1733 m, 0.26 m treads running north along x 3.5-4.5, from z -1.
  for (let i = 0; i < 15; i++) box(field, [3.5, 0, -1 + i * 0.26], [4.5, (i + 1) * 0.1733, -1 + (i + 1) * 0.26]);
  // The gallery the stair reaches: a slab at 2.6 m north of z 2.9, open to the room below.
  box(field, [-5, 2.4, 2.9], [5, 2.6, 5]);
  box(field, [-1, 0.72, -3], [0.6, 0.76, -2.2]); // a table top
  box(field, [-0.95, 0, -2.95], [-0.9, 0.72, -2.9]); // one of its legs
  // A conversation pit: the floor drops 0.42 m inside x -4..-2, z -4..-2.
  box(field, [-4, -0.62, -4], [-2, -0.42, -2]);
  return field;
}
// The pit needs its floor removed where it is sunken; build that room without the main slab there.
function pitRoom() {
  const field = createWalkField({ min: [-6, -2, -6], max: [6, 4, 6] });
  box(field, [-5, -0.2, -5], [-4, 0, 5]);
  box(field, [-4, -0.2, -5], [-2, 0, -4]);
  box(field, [-4, -0.2, -2], [-2, 0, 5]);
  box(field, [-2, -0.2, -5], [5, 0, 5]);
  box(field, [-4, -0.62, -4], [-2, -0.42, -2]); // the pit floor, 0.42 m down
  box(field, [-3.4, -0.42, -3.4], [-3.0, 0.3, -3.0]); // a suspended fireplace's base and flue stand-in
  return field;
}

test("floors carry the walker at their exact height; walls and furniture stop it", () => {
  const field = room();
  assert.equal(field.standAt(0, 0, 0), 0);
  // A wall's faces block; its core is never reached (the field records surfaces, not interiors).
  assert.ok(Number.isNaN(field.standAt(-4.95, 0, 0)), "the west wall's face");
  assert.ok(Number.isNaN(field.standAt(-0.2, -2.6, 0)), "under the table top: something at head height");
  // Walking west stops a capsule radius short of the wall's face (x -5), conservative by at most one
  // 10 cm column (a face on a column boundary blocks that column).
  let s = { x: 0, z: 0, foot: 0 };
  s = field.move(s.x, s.z, s.foot, -10, 0);
  assert.ok(s.blocked);
  assert.ok(s.x >= -5 + BODY.radius - 1e-6 && s.x <= -5 + BODY.radius + field.cell + 1e-3, `${s.x}`);
  // A table is walked around, not through.
  const t = field.move(-0.2, -1.5, 0, 0, -2);
  assert.ok(t.blocked && t.z > -2.2 + BODY.radius - 0.06, `${t.z}`);
});

// The movement audit of November 17 asked whether a walker stops dead against a wall met at an
// angle. It slides: the push out of the wall removes only the part of each step that goes into it.
test("walking into a wall at an angle slides along it, keeping the along-wall speed", () => {
  const field = room(),
    angle = (30 * Math.PI) / 180,
    speed = 2,
    dt = 1 / 60,
    start = { x: -4, z: -3, foot: 0 };
  for (const how of ["move", "sweepBody"]) {
    let s = { ...start },
      stuck = 0;
    for (let frame = 0; frame < 120; frame++) {
      const dx = -Math.sin(angle) * speed * dt,
        dz = Math.cos(angle) * speed * dt,
        next = how === "move" ? field.move(s.x, s.z, s.foot, dx, dz) : field.sweepBody(s, { dx, dz, grounded: true });
      if (Math.hypot(next.x - s.x, next.z - s.z) < 1e-4) stuck++;
      s = { x: next.x, z: next.z, foot: next.foot };
    }
    assert.ok(s.x <= -5 + BODY.radius + field.cell + 1e-3, `${how}: reached the wall, ${s.x}`);
    assert.ok(Math.abs(s.z - start.z - 2 * speed * Math.cos(angle)) < 0.05, `${how}: kept the along-wall speed, ${s.z - start.z}`);
    assert.equal(stuck, 0, `${how}: never stopped dead`);
    assert.equal(s.foot, 0);
  }
});

test("a long step is broken into short ones: nothing a column thick is tunnelled", () => {
  const field = createWalkField({ min: [-3, -1, -3], max: [3, 3, 3] });
  box(field, [-3, -0.2, -3], [3, 0, 3]);
  box(field, [0.5, 0, -3], [0.55, 2.5, 3]); // a 5 cm partition
  const s = field.move(0, 0, 0, 2, 0);
  assert.ok(s.blocked);
  assert.ok(s.x < 0.5 - BODY.radius + 0.06, `${s.x}`);
});

test("stairs climb tread by tread to the gallery, and the gallery's open edge holds the walker", () => {
  const field = room();
  let s = { x: 4, z: -1.4, foot: 0 };
  const heights = new Set();
  for (let i = 0; i < 140 && s.z < 3.5; i++) {
    s = field.move(s.x, s.z, s.foot, 0, 0.05);
    heights.add(Math.round(s.foot * 1000));
  }
  assert.ok(s.foot > 2.59 && s.foot <= 2.6001, `reached the gallery at ${s.foot}`);
  assert.ok(heights.size >= 15, `climbed tread by tread (${heights.size} heights)`);
  for (let i = 0; i < 140 && s.z > -1.4; i++) s = field.move(s.x, s.z, s.foot, 0, -0.05);
  assert.equal(s.foot, 0, "the same treads descend back to the ground floor");
  assert.ok(s.z < -1.35, `the return route is continuous at ${s.z}`);
  // On the gallery, walking south toward the open edge over the room stops at the edge.
  let g = { x: 0, z: 4, foot: 2.6 };
  g = field.move(g.x, g.z, g.foot, 0, -3);
  assert.ok(g.blocked);
  assert.ok(g.z > 2.9 && g.z < 2.9 + BODY.radius + 0.1, `${g.z}`);
});

test("a diagonal walk glides along a wall without alternating stops or crossing it", () => {
  const field = room();
  let state = { x: -4.5, z: -1.5, foot: 0 };
  const distances = [];
  for (let i = 0; i < 60; i++) {
    const before = state;
    state = field.move(state.x, state.z, state.foot, -0.035, 0.035);
    distances.push(state.z - before.z);
    assert.ok(state.x >= -5 + BODY.radius - 1e-4, `stays outside the wall: ${state.x}`);
  }
  assert.ok(
    distances.every((distance) => Math.abs(distance - 0.035) < 1e-5),
    "tangential movement remains smooth at every step"
  );
});

test("the cliff is a wall: the walker can never step off the property", () => {
  const field = room();
  const s = field.move(0, -6, 0, 0, -5);
  assert.ok(s.blocked);
  assert.ok(s.z > -8 && s.z < -8 + BODY.radius + 0.1, `${s.z}`);
});

test("a sunken pit's 0.42 m edge is a step down and back up; the fireplace inside it is a block", () => {
  const field = pitRoom();
  let s = { x: -3, z: -1.2, foot: 0 };
  s = field.move(s.x, s.z, s.foot, 0, -0.9);
  assert.ok(Math.abs(s.foot - -0.42) < 1e-6, `stepped into the pit: ${s.foot}`);
  // The fireplace stands in the pit's middle.
  const blocked = field.move(-3.2, -2.3, -0.42, 0, -1);
  assert.ok(blocked.blocked && blocked.z > -3.0 + BODY.radius - 0.06, `${blocked.z}`);
  // And back out over the edge.
  s = field.move(-3, -2.5, -0.42, 0, 1.5);
  assert.equal(s.foot, 0);
  assert.ok(BODY.maxStep >= 0.45 && BODY.maxDrop > BODY.maxStep, "pit edges and nooks of 0.40-0.45 m are steps");
});

test("water is raised into a block: walked around, never on or into", () => {
  const field = createWalkField({ min: [-4, -2, -4], max: [4, 4, 4] });
  box(field, [-4, -0.2, -4], [4, 0, 4]);
  box(field, [-1, -1.4, -1], [1, -1.2, 1]); // the pool's floor, deep below
  // The water's surface, 0.1 m below the deck, extruded as colliders.mjs does for water.
  field.addTriangle(-1, -0.1, -1, 1, -0.1, -1, 1, -0.1, 1, WATER_BLOCK);
  field.addTriangle(-1, -0.1, -1, 1, -0.1, 1, -1, -0.1, 1, WATER_BLOCK);
  assert.ok(Number.isNaN(field.standAt(0, 0, 0)));
  const s = field.move(-2.5, 0, 0, 4, 0);
  assert.ok(s.blocked && s.x < -1 - BODY.radius + 0.06, `${s.x}`);
  assert.equal(isWater({ material: { transmission: 1 } }), true);
  assert.equal(isWater({ name: "onsen_water", material: {} }), true);
  assert.equal(isWater({ name: "infinity pool water", material: { name: "pool" } }), true);
  assert.equal(isWater({ name: "kitchen waterfall island", material: { name: "milky veined marble" } }), false);
});

test("walkKind keeps glass and static cutaway roofs, skips doors, props and characters, and honours userData.walk", () => {
  const mesh = (userData = {}, material = { opacity: 1 }, extra = {}) => ({
    isMesh: true,
    geometry: { attributes: { position: {} } },
    material,
    userData,
    visible: true,
    parent: null,
    ...extra,
  });
  assert.equal(walkKind(mesh()), "solid");
  for (const name of ["sleep_fit_niche_trailing_leaves", "sleep_fit_niche_trailing_stem"]) {
    assert.equal(walkKind(mesh({ name })), null);
    assert.equal(walkKind(mesh({}, undefined, { name: name + " primitive 0" })), null);
    assert.equal(walkKind(mesh({ name, walk: "solid" })), "solid");
  }
  for (const name of ["sleep_fit_niche_planter", "sleep_fit_niche_sill", "sleep_fit_reading_book_ledge"])
    assert.equal(walkKind(mesh({ name })), "solid");
  assert.equal(walkKind(mesh({ glazing: true, noOcclusion: true })), "solid");
  assert.equal(walkKind(mesh({ glazing: true }, { transmission: 1 })), "solid", "transmissive glass is a surface, not extruded pool water");
  for (const tag of ["facadeDoor", "shadowOnly", "activityProp", "action"]) assert.equal(walkKind(mesh({ [tag]: true })), null, tag);
  assert.equal(walkKind(mesh({ caveRoof: true })), "solid", "the real roof carries outdoor visitors");
  assert.equal(walkKind(mesh({ caveRoof: true }, { opacity: 1 }, { visible: false })), "solid", "hiding a cutaway never removes its support");
  const roof = { visible: false, userData: { caveRoof: true }, parent: null };
  assert.equal(walkKind(mesh({}, { opacity: 1 }, { parent: roof })), "solid", "a hidden native roof node retains its child triangles");
  roof.parent = { visible: false, userData: {}, parent: null };
  assert.equal(walkKind(mesh({}, { opacity: 1 }, { parent: roof })), null, "a hidden ancestor room still removes the whole assembly");
  assert.equal(walkKind(mesh({ caveRoof: true, walk: "through" })), null, "an explicit authored exception remains possible");
  assert.equal(walkKind(mesh({}, { opacity: 1 }, { isSkinnedMesh: true })), null);
  assert.equal(walkKind(mesh({ noOcclusion: true })), null, "effects that skip the contact pass");
  assert.equal(walkKind(mesh({}, { transparent: true, opacity: 0.2 })), null);
  assert.equal(walkKind(mesh({ walk: "through" })), null);
  assert.equal(walkKind(mesh({ walk: "water" })), "water");
  const parent = { visible: false, userData: {}, parent: null };
  assert.equal(walkKind(mesh({}, { opacity: 1 }, { parent })), null, "a hidden room is not walked yet");
});

test("soft clifftop planting permits walking while tree trunks and authored plant barriers stay solid", () => {
  const plant = (name, data = { flora: true }) => ({ isMesh: true, geometry: { attributes: { position: {} } }, material: { name }, userData: data });
  for (const name of ["sage stem wood", "coastal sage leaf", "dry coastal grass leaf", "prickly pear pad", "daisy flower"])
    assert.equal(walkKind(plant(name)), null, name);
  for (const name of ["torrey pine bark wood", "canary palm trunk"]) assert.equal(walkKind(plant(name)), "solid", name);
  assert.equal(walkKind(plant("hinterland scrub canopy", {})), null);
  assert.equal(walkKind(plant("prickly pear pad", { flora: true, walk: "solid" })), "solid");
});

test("a field rebuilt during the lower bathroom cutaway retains its hidden upper floor and roof", async () => {
  const world = new THREE.Group(),
    material = new THREE.MeshStandardMaterial(),
    floor = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 4), material),
    upper = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 4), material),
    roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), material);
  floor.position.y = -0.1;
  upper.position.y = 2.525;
  upper.userData.bathroomCeilingFor = "bath-living";
  upper.visible = false;
  roof.position.y = 5.05;
  roof.userData.caveRoof = true;
  roof.visible = false;
  world.add(floor, upper, roof);
  let complete;
  const ready = new Promise((resolve) => {
    complete = resolve;
  });
  const builder = createWalkFieldBuilder({ bounds: { min: [-3, -1, -3], max: [3, 8, 3] }, onReady: complete });
  try {
    assert.equal(builder.addRoots([world], world), 3, "a first build while the slab is hidden still collects all three supports");
    await ready;
    for (const height of [0, 2.6, 5.2]) {
      assert.ok(Math.abs(builder.field.standAt(0, 0, height) - height) < 1e-5, `support at ${height}`);
      const moved = builder.field.move(0, 0, height, 0.6, 0);
      assert.equal(moved.blocked, false, `walking remains possible at ${height}`);
      assert.ok(Math.abs(moved.foot - height) < 1e-5);
    }
    const hiddenRoom = new THREE.Group();
    hiddenRoom.visible = false;
    world.add(hiddenRoom);
    hiddenRoom.add(upper);
    assert.equal(walkKind(upper, world), null, "a hidden ancestor room still removes the full assembly");
    hiddenRoom.visible = true;
    upper.userData.walk = "through";
    assert.equal(walkKind(upper, world), null, "an explicit authored exception still takes precedence");
  } finally {
    builder.dispose();
    for (const object of [floor, upper, roof]) object.geometry.dispose();
    material.dispose();
  }
});

test("moving neighbours: Sirui and a closed sliding door push the capsule aside", () => {
  const field = createWalkField({ min: [-4, -1, -4], max: [4, 3, 4] });
  box(field, [-4, -0.2, -4], [4, 0, 4]);
  const sirui = field.move(0, -2, 0, 0, 3, BODY, [{ x: 0, z: 0, radius: 0.42 }]);
  assert.ok(sirui.blocked && sirui.z < -(0.42 + BODY.radius) + 0.06, `${sirui.z}`);
  const door = { min: [-2, -0.05], max: [2, 0.05], bottom: 0, top: 2.2 };
  const closed = field.move(0, -1, 0, 0, 2, BODY, [door]);
  assert.ok(closed.blocked && closed.z < -0.05 - BODY.radius + 0.06, `${closed.z}`);
  // A door parked high above the walker's head is no obstacle.
  assert.equal(field.move(0, -1, 0, 0, 2, BODY, [{ ...door, bottom: 2.5, top: 3 }]).blocked, false);
});

test("findStand finds the nearest place a capsule fits on the wanted floor", () => {
  const field = room();
  const spot = field.findStand(-5.05, 0, 0);
  assert.ok(spot && spot.x >= -5 + BODY.radius - 1e-6 && spot.foot === 0, JSON.stringify(spot));
  const gallery = field.findStand(0, 4, 2.6);
  assert.ok(gallery && Math.abs(gallery.foot - 2.6) < 1e-6);
  assert.equal(field.findStand(0, -9, 0, { reach: 0.3 }), null, "outside the field");
  assert.ok(Math.abs(field.floorBelow(0, 4, 4) - 2.6) < 1e-6);
  assert.equal(field.floorBelow(0, 0, 1), 0);
});

test("walk triangles keep the same sweep whichever edge is longest, including at the split threshold", () => {
  // At a 12.5 cm pitch the split is strictly above 2.5 m. Both diagonals
  // exceed it even though each axis spans only 2 m. Include a vertical wall.
  const origin = [0, 0, 0];
  for (const [b, c, samples] of [
    [[1, 0, 0], [0.5, 0, 0.5], 82],
    // Slivers, the exact one-row boundary, and the next representable
    // height above it. Changing the row count can move a stair edge.
    [[1, 0, 0], [0.5, 0.001, 0], 19],
    [[1, 0, 0], [0.5, 0.0625, 0], 19],
    [[1, 0, 0], [0.5, 0.0625 + 2 ** -56, 0], 28],
    [[2.5, 0, 0], [1.25, 0, 1], 362],
    [[2, 0, 2], [1, 0, 1.5], 208],
    [[0, 2, 2], [0, 1, 1.5], 208],
    [origin, origin, 4],
  ]) {
    let reference;
    for (const vertices of [
      [origin, b, c],
      [b, c, origin],
      [c, origin, b],
    ]) {
      const field = createWalkField({ min: [-1, -1, -1], max: [3, 4, 3], cell: 0.125 });
      field.addTriangle(...vertices.flat(), 0, 2);
      const map = field.snapshot();
      assert.equal(map.stats.samples, samples);
      const [[bottom, top]] = field.column(0, 0);
      assert.equal(bottom, 0);
      assert.equal(field.supportMaterial(0, 0, top), "oak");
      if (reference) assert.deepEqual(map, reference);
      reference = map;
    }
  }
});

test("the field crosses to the page as a transferable snapshot", () => {
  const built = room(),
    copy = createWalkField({ min: [-6, -2, -8], max: [6, 6, 6] });
  assert.equal(copy.load(built.snapshot()), true);
  assert.deepEqual(copy.column(4, -0.9), built.column(4, -0.9));
  assert.equal(copy.load({ lo: new Float32Array(3), hi: new Float32Array(3), count: new Uint8Array(1) }), false);
  const evidence = built.evidence();
  assert.ok(evidence.triangles > 100 && evidence.columns === 120 * 140);
});

test("keys become axes; diagonals are no faster; speeds and eases follow the input", () => {
  const axes = keyAxes(new Set(["KeyW", "KeyD", "ShiftLeft", "ArrowLeft"]));
  assert.deepEqual(axes, { strafe: 1, forward: 1, turn: 1, pitch: 0, run: true });
  const [x, y] = unitDisc(1, 1);
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-12);
  assert.equal(keyCode({ code: "", key: "W" }), "KeyW", "on-screen keyboards without codes");
  assert.equal(keyCode({ code: "", key: "e" }), "KeyE", "the cliff lift also works without a physical key code");
  assert.equal(walkSpeed(1, false), WALK.walkSpeed, "full keys walk; Shift runs");
  assert.equal(walkSpeed(1, true), WALK.runSpeed);
  assert.ok(walkSpeed(0.4, false) < WALK.walkSpeed, "a half-pushed stick walks slower");
  assert.equal(walkSpeed(0.9, false), WALK.walkSpeed);
  assert.equal(easeVelocity(0, 2, 0.016, WALK.accelTau, true), 2, "reduced motion has no inertia");
  const eased = easeVelocity(0, 2, 0.016);
  assert.ok(eased > 0 && eased < 2);
});

test("starting and releasing movement cover equal distances at phone and desktop frame rates", () => {
  const run = (hz) => {
    let velocity = 0,
      distance = 0;
    for (const wanted of [WALK.walkSpeed, 0]) {
      for (let i = 0; i < hz; i++) {
        const next = integrateVelocity(velocity, wanted, 1 / hz);
        velocity = next.velocity;
        distance += next.distance;
      }
    }
    return { velocity, distance };
  };
  const baseline = run(120);
  for (const hz of [24, 30, 60]) {
    const value = run(hz);
    assert.ok(Math.abs(value.distance - baseline.distance) < 1e-12, `${hz} Hz: ${value.distance}`);
    assert.ok(Math.abs(value.velocity - baseline.velocity) < 1e-12);
  }
  assert.deepEqual(integrateVelocity(0, 2, 0.05, WALK.accelTau, true), { velocity: 2, distance: 0.1 });
});

test("directions, mouse and drag look follow the characters' facing convention", () => {
  // Facing +z (yaw 0), forward is +z and the right hand is -x, as three's camera sees it.
  assert.deepEqual(
    walkDirection(0, 0, 1).map((v) => Math.round(v * 1e9) / 1e9),
    [0, 1]
  );
  assert.deepEqual(
    walkDirection(0, 1, 0).map((v) => Math.round(v * 1e9) / 1e9),
    [-1, 0]
  );
  // The camera looks down its -z axis: at yaw 0 it must look along +z.
  const q = walkQuaternion(0, 0),
    forward = [0, 0, -1];
  const [qx, qy, qz, qw] = [q.x, q.y, q.z, q.w];
  // Rotate (0, 0, -1) by q.
  const ix = qw * forward[0] + qy * forward[2] - qz * forward[1],
    iy = qw * forward[1] + qz * forward[0] - qx * forward[2],
    iz = qw * forward[2] + qx * forward[1] - qy * forward[0],
    iw = -qx * forward[0] - qy * forward[1] - qz * forward[2];
  const rz = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  assert.ok(Math.abs(rz - 1) < 1e-9, `${rz}`);
  // Mouse right turns right (yaw falls); up looks up.
  const [yaw, pitch] = mouseLook(100, -50);
  assert.ok(yaw < 0 && pitch > 0);
  // Dragging a full canvas width turns by the horizontal field of view, the world under the hand.
  const [turn] = dragLook(1600, 0, 62, 16 / 9, 900);
  const horizontal = 2 * Math.atan(Math.tan((62 * Math.PI) / 360) * (16 / 9));
  assert.ok(Math.abs(turn - horizontal) < 1e-9);
});

const config = {
  rooms: [
    { id: "study", floor: 2.6, target: [-0.35, 4.05, 3.8], camera: { yaw: 2.85, pitch: 0.24, radius: 3.9 } },
    { id: "lounge", floor: 0, target: [0.8, 1, -1.3], camera: { yaw: 3.2, pitch: 0.32, radius: 5.6 } },
    { id: "onsen", floor: 2.6, target: [3.17, 3.35, 2.85], camera: { yaw: 3.5, pitch: 0.36, radius: 3.7 } },
  ],
  facade: { planeZ: -4.48 },
  terrace: { region: { min: [-5.4, -0.6, -7.8], max: [5.4, 3.4, -4.4] } },
};

test("the walk starts in front of what the room view looks at, on that room's floor", () => {
  const plan = spawnPlan(config, { room: "study", routineRoom: "study", camera: [0.73, 4.98, 0.17] });
  assert.equal(plan.floor, 2.6);
  assert.deepEqual(plan.look, config.rooms[0].target);
  const [x, z] = plan.candidates[0];
  assert.ok(Math.abs(Math.hypot(x - -0.35, z - 3.8) - 1.7) < 1e-9, "1.7 m from the target, toward the camera");
  assert.ok(z < 3.8, "on the camera's side");
  // From the coast, the terrace, facing the house's glass front.
  const coast = spawnPlan(config, { room: "outside", routineRoom: "study", camera: [0, 20, -40] });
  assert.equal(coast.yaw, 0);
  assert.equal(coast.searchFrom, 3.4);
  // From the whole house, Sirui's room; a manifest start wins for an entrance.
  assert.equal(spawnPlan(config, { room: "overview", routineRoom: "onsen", camera: [0, 9, -18] }).room, "onsen");
  const entrance = spawnPlan({ ...config, walk: { start: { position: [1, 6.2, 9], yaw: 3.1 } } }, { room: "overview", routineRoom: "onsen" });
  assert.deepEqual(entrance.candidates, [[1, 9]]);
  assert.equal(entrance.floor, 6.2);
});

test("the authored main entrance starts Walk from every orbit view and faces down its native route", () => {
  const arrival = {
    ...config,
    entrance: {
      portal: [3.42, 7.5172, 18.55],
      route: [
        [3.42, 2.6, 8.9],
        [3.42, 7.5172, 17.86],
      ],
    },
  };
  for (const room of ["study", "onsen", "lounge", "outside", "overview", "now"]) {
    const plan = spawnPlan(arrival, { room, routineRoom: "study" });
    assert.deepEqual(plan.candidates, [[3.42, 18.55]], room);
    assert.equal(plan.floor, 7.5172);
    assert.equal(plan.yaw, Math.PI, "looks inland-to-seaward down the actual entry stair");
    assert.ok(plan.pitch < 0, "a slight downward view makes the descent visible");
    const authored = spawnPlan({ ...arrival, walk: { start: { position: [3.4, 7.52, 18.9], yaw: 3, pitch: -0.15 } } }, { room });
    assert.equal(authored.yaw, 3);
    assert.equal(authored.pitch, -0.15);
  }
});

test("a deliberate room destination starts on its floor without changing the ordinary entrance", () => {
  const arrival = { ...config, walk: { start: { position: [3.4, 7.52, 18.9], yaw: 3 } } };
  const view = { room: "study", routineRoom: "onsen", camera: [0.73, 4.98, 0.17] };
  const room = spawnPlan(arrival, view, { entrance: false });
  assert.equal(room.room, "study");
  assert.equal(room.floor, 2.6);
  assert.deepEqual(room.look, config.rooms[0].target);
  assert.ok(room.candidates.every((p) => p.every(Number.isFinite)));
  assert.deepEqual(spawnPlan(arrival, view).candidates, [[3.4, 18.9]]);
  assert.equal(spawnPlan(arrival, { ...view, room: "outside" }, { entrance: false }).searchFrom, 3.4);
});

test("direct Walk and an untouched gate face down the straight stair while a visitor's turn survives", () => {
  const place = { position: [2, 8, 9], yaw: -2.3, pitch: -0.1 };
  const house = {
    entrance: { straightDescent: true, portal: [1, 8, 7], foyer: [1, 0, -14], stairWidth: 2.2 },
    walk: { places: { entrance: place } },
  };
  const first = spawnPlan(house, { room: "study" });
  assert.ok(first.yaw < -3 && first.candidates[0][0] < 2);
  const portrait = spawnPlan(house, {}, { destination: "entrance" });
  assert.deepEqual(portrait, { candidates: [[2, 9]], floor: 8, yaw: place.yaw, pitch: place.pitch, strict: true });
  const gate = { destination: "entrance", yaw: place.yaw, pitch: place.pitch, shownYaw: place.yaw, shownPitch: place.pitch };
  const selected = (config, pose) => spawnPlan(config, { standing: pose }, { destination: "entrance" });
  assert.deepEqual(selected(house, gate), first);
  for (const delta of [{ yaw: -2.1 }, { pitch: -0.15 }, { shownYaw: -2.26 }, { shownPitch: -0.11 }, { yaw: -1, shownYaw: -1 }]) {
    const turned = { ...gate, ...delta };
    assert.deepEqual(selected(house, turned), { ...portrait, yaw: turned.shownYaw, pitch: turned.shownPitch });
  }
  const standing = { destination: "entrance", shownYaw: 0.2, shownPitch: -0.17 };
  assert.deepEqual(spawnPlan(house, { standing }), { ...portrait, yaw: standing.shownYaw, pitch: standing.shownPitch });
  const incomplete = { ...house, entrance: { ...house.entrance, foyer: {} } };
  assert.deepEqual(spawnPlan(incomplete, {}), portrait, "incomplete geometry keeps the authored view");
  assert.deepEqual(selected(incomplete, gate), portrait);
  house.entrance.straightDescent = false;
  assert.deepEqual(spawnPlan(house, {}), portrait, "no shortcut across a bend");
  assert.deepEqual(selected(house, gate), portrait);
});

test("Walk here keeps a visitor's last look at the selected standing place", () => {
  const place = { position: [2, 0, 3], yaw: -1.3, pitch: -0.1, portrait: { yaw: -0.98 } };
  const house = { walk: { places: { speakeasy: place } } };
  const standing = { destination: "speakeasy", shownYaw: 0.4, shownPitch: 0.12 };
  const view = { aspect: 0.49, standing };
  const viewPlan = spawnPlan(house, view, { destination: "speakeasy" });
  assert.deepEqual([viewPlan.yaw, viewPlan.pitch], [standing.shownYaw, standing.shownPitch]);
  view.standing = { ...standing, destination: "entrance" };
  const newPlace = spawnPlan(house, view, { destination: "speakeasy" });
  assert.deepEqual([newPlace.yaw, newPlace.pitch], [place.portrait.yaw, place.pitch]);
});

test("grouped Walk transfers reproduce both collision maps and stop progress at the first", async (t) => {
  const oldWorker = globalThis.Worker,
    oldSelf = globalThis.self;
  const messages = [];
  let replies = [],
    worker,
    builder;
  t.after(() => {
    builder?.dispose();
    globalThis.Worker = oldWorker;
    if (oldSelf === undefined) delete globalThis.self;
    else globalThis.self = oldSelf;
  });
  globalThis.Worker = class {
    constructor(url, options) {
      assert.equal(options.type, "module");
      worker = this;
      this.url = url;
    }
    postMessage(data, transfer) {
      messages.push(structuredClone(data, { transfer }));
    }
    terminate() {}
  };
  globalThis.self = {
    postMessage(data, transfer) {
      replies.push(structuredClone(data, { transfer }));
    },
  };
  builder = createWalkFieldBuilder({ bounds: { min: [-1, -1, -1], max: [23, 3, 1] }, focus: [0, 0] });
  await import(worker.url);
  const root = new THREE.Group();
  const cube = new THREE.BoxGeometry(1, 0.1, 1);
  const plain = cube.toNonIndexed();
  const material = new THREE.MeshStandardMaterial({ name: "oak" });
  for (let i = 0; i < 186; i++) {
    const block = new THREE.Mesh(i % 2 ? cube : plain, material);
    block.position.set(i < 56 ? i * 0.2 : 19 + (i - 56) * 0.02, -0.05, 0);
    root.add(block);
  }
  assert.equal(builder.addRoots([root], root), 186);
  assert.deepEqual(
    messages.map((m) => m.jobs?.length ?? m.type),
    ["init", 56, "snapshot", 64, 64, 2, "snapshot"]
  );
  assert.ok(cube.index.array.byteLength && plain.attributes.position.array.byteLength);
  const feed = (data) => globalThis.self.onmessage({ data });
  messages.forEach(feed);
  const grouped = replies;
  assert.deepEqual(
    grouped.map((r) => (r.type === "progress" ? r.meshes : r.type)),
    [24, 48, "field", "field"]
  );
  replies = [];
  for (const data of messages) {
    if (data.jobs) data.jobs.forEach(feed);
    else feed(data);
  }
  assert.deepEqual(replies, grouped, "legacy single-mesh transfers give identical cells, materials and stats");
  const [near, full] = grouped.filter((m) => m.type === "field");
  assert.equal(builder.ready, false);
  assert.equal(builder.updating, true);
  worker.onmessage({ data: near });
  assert.equal(builder.updating, true, "a room beyond the first map can still acquire a floor");
  assert.equal(builder.ready, true);
  assert.equal(builder.field.supportMaterial(0, 0, 0), "oak");
  assert.ok(Number.isNaN(builder.field.standAt(20, 0, 0)));
  worker.onmessage({ data: full });
  assert.equal(builder.updating, false);
  worker.onmessage({ data: near });
  assert.equal(builder.updating, false, "a stale worker reply cannot restart preparation");
  assert.ok(Math.abs(builder.field.standAt(20, 0, 0)) < 1e-6);
  assert.equal(builder.field.supportMaterial(20, 0, 0), "oak");
});

test("a collision worker failure replays native geometry and restores walking in fallback slices", async () => {
  const previousWorker = globalThis.Worker;
  let worker;
  globalThis.Worker = class {
    constructor(url, options) {
      assert.equal(options.type, "module");
      worker = this;
    }
    postMessage(data, transfer) {
      structuredClone(data, { transfer });
    }
    terminate() {}
  };
  let builder;
  try {
    let ready;
    const finished = new Promise((resolve) => {
      ready = resolve;
    });
    builder = createWalkFieldBuilder({ bounds: { min: [-2, -1, -2], max: [2, 3, 2] }, onReady: ready });
    const root = new THREE.Group(),
      floor = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 4), new THREE.MeshStandardMaterial());
    floor.position.y = -0.05;
    root.add(floor);
    builder.addRoots([root], root);
    assert.equal(builder.ready, false);
    builder.addRoots([new THREE.Group()], root);
    assert.equal(builder.ready, false, "an empty streamed root cannot release a pending native collision snapshot");
    worker.onerror({ preventDefault() {} });
    assert.equal(builder.updating, true);
    await finished;
    assert.equal(builder.updating, false);
    assert.equal(builder.ready, true);
    assert.equal(builder.evidence().worker, false);
    assert.ok(Math.abs(builder.field.standAt(0, 0, 0)) < 1e-6, "the original floor survives detached worker input");
    assert.equal(builder.field.move(0, 0, 0, 0.3, 0).blocked, false);
  } finally {
    builder?.dispose();
    globalThis.Worker = previousWorker;
  }
});

test("the walker's room: storey and nearest room, the terrace, and a little hysteresis", () => {
  assert.equal(roomAt(config, -0.3, 3.5, 2.6), "study");
  assert.equal(roomAt(config, 2.9, 3, 2.6), "onsen");
  assert.equal(roomAt(config, 0.5, -1, 0), "lounge");
  assert.equal(roomAt(config, 0, -6, 0), "outside");
  // Halfway between the study and the onsen, the room already entered holds.
  assert.equal(roomAt(config, 1.45, 3.3, 2.6, "study"), "study");
  assert.equal(roomAt(config, 1.45, 3.3, 2.6, "onsen"), "onsen");
  assert.equal(roomAt(config, 0, 3, 7), "outside", "the clifftop above the house");
});

test("controllers: a radial dead zone, the standard mapping and one toggle per press", () => {
  assert.deepEqual(radialDeadzone(0.1, 0.05), [0, 0]);
  const [x, y] = radialDeadzone(1, 0);
  assert.equal(x, 1);
  assert.equal(y, 0);
  const pad = {
    axes: [0, -1, 0.6, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  pad.buttons[10] = { pressed: true, value: 1 };
  const read = readGamepad(pad);
  assert.deepEqual(read.move, [0, 1], "stick up walks forward");
  assert.ok(read.look[0] > 0.5 && read.run);
  let toggle = false;
  const pads = createGamepads({
    getGamepads: () => [
      {
        connected: true,
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 3 && toggle, value: i === 3 && toggle ? 1 : 0 })),
      },
    ],
  });
  assert.equal(pads.poll().toggled, false);
  toggle = true;
  assert.equal(pads.poll().toggled, true);
  assert.equal(pads.poll().toggled, false, "holding Y is one press");
  assert.equal(pads.connected, 1);
});

test("a controller wake keeps quick button presses and reads the current sticks and connection", () => {
  let devices = [];
  const pads = createGamepads({ getGamepads: () => devices });
  const gone = pads.poll();
  const pad = { axes: [0, -1, 0, 0], buttons: [{ pressed: true }] };
  devices = [null, pad];
  assert.equal(pads.count(), 1);
  const wake = pads.poll(gone);
  assert.equal(wake.connected, 1);
  assert.equal(wake.jumped, true, "checking for another controller did not consume A");
  pad.buttons[0].pressed = false;
  pad.buttons[3] = { pressed: true };
  pad.axes[1] = 0;
  const frame = pads.poll(wake);
  assert.equal(frame.active, false);
  assert.equal(frame.jumped, true);
  assert.equal(frame.toggled, true, "a new press between the wake and the frame");
  assert.equal(pads.poll().jumped, false);
  assert.equal(pads.poll().toggled, false);
});

test("thumb sticks: a dead zone at rest, the rim at full deflection, up is up", () => {
  assert.deepEqual(stickVector(3, 2, 50).vector, [0, 0]);
  const full = stickVector(0, -120, 50);
  assert.deepEqual(full.knob, [0, -50], "the knob stops at the rim");
  assert.ok(Math.abs(full.vector[1] - 1) < 1e-12 && Math.abs(full.vector[0]) < 1e-12);
  const half = stickVector(25, 0, 50);
  assert.ok(half.vector[0] > 0.3 && half.vector[0] < 0.5);
});

test("controllers: jump fires on a new A press, including release and reconnection", () => {
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let connected = true;
  const pads = createGamepads({ getGamepads: () => (connected ? [pad] : []) });
  assert.equal(pads.poll().jumped, false);
  pad.buttons[0].pressed = true;
  assert.equal(pads.poll().jumped, true);
  for (let i = 0; i < 120; i++) assert.equal(pads.poll().jumped, false, "holding A never repeats a jump");
  pad.buttons[0].pressed = false;
  assert.equal(pads.poll().jumped, false);
  pad.buttons[0].value = 1;
  assert.equal(pads.poll().jumped, true, "the standard analog button value is supported");
  assert.equal(pads.poll().toggled, false, "A does not switch walking mode");
  connected = false;
  assert.equal(pads.poll().jumped, false);
  connected = true;
  assert.equal(pads.poll().jumped, true, "a disconnected pad cannot leave a sticky held state");
});
