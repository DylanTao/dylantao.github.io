import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createPacificUnderwater } from "../assets/js/home-scene/pacific-underwater.mjs";
import { SEA_LEVEL } from "../assets/js/home-scene/sea-optics.mjs";
import { leopardBody, leopardSeason, moveLeopard } from "../assets/js/home-scene/undersea/leopard.mjs";

// A shelf with the shallow approach, then enough depth for the nearby kelp.
const bedAt = (_x, z) => ({ height: SEA_LEVEL - Math.max(0.9, 1.5 - 0.135 * (z + 33.5)), rock: 0, reach: 10 });
const open = () => false;
const newTrack = () => ({ pose: { value: new THREE.Matrix4() }, turn: { value: 0 }, rotation: new THREE.Euler() });

test("the visitor follows the Pacific calendar, including the month on either side of the visibility peak", () => {
  for (const day of [undefined, "2026-06-20", "2026-12-06", "2027-02-14"]) assert.equal(leopardSeason(day), false);
  for (const day of ["2026-06-21", "2026-08-19", "2026-10-30", "2026-12-05"]) assert.equal(leopardSeason(day), true);
});

for (const compact of [true, false]) {
  test(`the shark shares the opaque draw, leaving the winter reef and the kelp intact (${compact ? "compact" : "full"})`, () => {
    const root = new THREE.Group();
    const reef = createPacificUnderwater(root, { bedAt, excluded: open, compact });
    const column = { submerged: true, depth: 0.58, floor: -9, surface: SEA_LEVEL };
    const eye = new THREE.Vector3(-6, -8, -33);
    const frame = (dateKey, under = column) => reef.view(under, { eye, seconds: 30, dateKey });
    const hot = "2026-08-19",
      cold = "2026-12-28";
    frame(hot, null);
    assert.equal(root.children[0].children.length, 0);
    frame(cold);
    const stand = () => root.children[0].children[1].geometry;
    const base = stand(),
      first = base.attributes.position.count;
    assert.equal(reef.evidence().leopard, false);
    frame(hot);
    const joined = stand();
    assert.equal(reef.evidence().leopard, true);
    assert.equal(reef.evidence().draws, 6);
    assert.equal(joined.userData.plantIndices, base.index.count);
    assert.deepEqual(joined.index.array.subarray(0, base.index.count), base.index.array);
    for (const attr of ["position", "color", "normal", "diveMotion"]) {
      const plant = base.attributes[attr].array;
      assert.deepEqual(joined.attributes[attr].array.subarray(0, plant.length), plant);
    }
    const body = leopardBody(compact);
    assert.equal(joined.drawRange.count, base.index.count + body.indices.length);
    assert.equal(joined.attributes.position.count, first + body.coords.length / 3);
    assert.ok(body.coords.length / 3 <= (compact ? 850 : 1320));
    assert.ok(body.indices.length / 3 <= (compact ? 1400 : 2340));
    for (const i of body.indices) assert.ok(i >= 0 && 3 * i < body.coords.length);
    for (let i = first; i < joined.attributes.position.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(joined.attributes.normal, i);
      assert.ok(Math.abs(n.length() - 1) < 1e-5);
      assert.ok(joined.attributes.diveMotion.getY(i) < 0);
    }
    // With no clock change the camera alone can move outside fog range and return.
    eye.z = -60;
    frame(hot);
    assert.equal(joined.drawRange.count, base.index.count);
    assert.equal(reef.evidence().leopard, false);
    eye.z = -33;
    frame(hot);
    assert.equal(stand(), joined);
    assert.equal(reef.evidence().leopard, true);
    frame(hot, null);
    assert.equal(reef.evidence().leopard, false);
    assert.equal(reef.evidence().draws, 0);
    frame(cold);
    assert.equal(reef.evidence().leopard, false);
    assert.equal(stand().index.count, base.index.count);
    reef.dispose();
    assert.equal(root.children.length, 0);
  });
}

test("a complete circuit follows sand, closes smoothly and rejects pools, exposed shelves and rock", () => {
  const a = newTrack(),
    p = new THREE.Vector3(),
    prev = new THREE.Vector3();
  for (let i = 0; i <= 2400; i++) {
    assert.ok(moveLeopard(a, i / 60, null, bedAt, open));
    p.setFromMatrixPosition(a.pose.value);
    const gap = p.y - bedAt(p.x, p.z).height;
    assert.ok(gap > 0.34 && gap < 0.4);
    assert.ok(p.y < SEA_LEVEL - 0.73);
    if (i) {
      const speed = 60 * p.distanceTo(prev);
      assert.ok(speed > 0.42 && speed < 0.7);
      assert.ok(p.clone().sub(prev).normalize().dot(new THREE.Vector3().setFromMatrixColumn(a.pose.value, 0)) > 0.99);
    }
    prev.copy(p);
  }
  assert.ok(Math.hypot(p.x - 1.2, p.z + 31.5) < 1e-6);
  for (const sample of [null, { height: SEA_LEVEL - 0.4 }, { height: SEA_LEVEL - 3 }, { height: SEA_LEVEL - 1.5, rock: 0.95 }]) {
    assert.equal(
      moveLeopard(a, 0, null, () => sample, open),
      false
    );
  }
  assert.equal(
    moveLeopard(a, 0, null, bedAt, () => true),
    false
  );
});

test("a swimmer can wait, cross, overtake or move with the waves paused without clipping the tail", () => {
  const eye = new THREE.Vector3(),
    p = new THREE.Vector3(),
    last = new THREE.Vector3();
  for (let i = 0; i < 24; i++) {
    const t = (i * 40) / 24;
    const init = newTrack();
    moveLeopard(init, t, null, bedAt, open);
    const point = new THREE.Vector3().setFromMatrixPosition(init.pose.value);
    const across = new THREE.Vector3().setFromMatrixColumn(init.pose.value, 2);
    const along = new THREE.Vector3().setFromMatrixColumn(init.pose.value, 0);
    for (const [path, pace, frozen] of [
      [across, 0, false],
      [across, 1.42, false],
      [along, -1.32, false],
      [along, 1.31, false],
      [across, 1.42, true],
    ]) {
      const a = newTrack();
      for (let j = -360; j <= 360; j++) {
        const dt = j / 60;
        eye.copy(point).addScaledVector(path, dt * pace);
        assert.ok(moveLeopard(a, t + (frozen ? 0 : dt), eye, bedAt, open));
        p.setFromMatrixPosition(a.pose.value);
        // The furthest tail vertex is 82 cm aft. Leave room for its lateral sweep.
        assert.ok(Math.hypot(p.x - eye.x, p.z - eye.z) >= 1.2799);
        if (j > -360) assert.ok(p.distanceTo(last) < 0.05);
        last.copy(p);
      }
    }
  }
});
