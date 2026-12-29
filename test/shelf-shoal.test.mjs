import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createPacificUnderwater } from "../assets/js/home-scene/pacific-underwater.mjs";
import { SEA_LEVEL } from "../assets/js/home-scene/sea-optics.mjs";

// A sloping test bed through the three visitor views. The middle of the live
// shelf has about six metres of water, falling away another metre per four.
const bedAt = (x, z) => ({ height: SEA_LEVEL - Math.max(1.5, 6 - (z + 55) * 0.25), rock: 0, reach: 10 });
const column = { submerged: true, depth: 4.3, floor: bedAt(-5, -55).height, surface: SEA_LEVEL };

for (const compact of [true, false]) {
  test(`drift cannot reverse the silver fish mid-turn (${compact ? "compact" : "full"})`, () => {
    // Open water isolates the turn from seabed corrections and swimmer avoidance.
    const root = new THREE.Group();
    const reef = createPacificUnderwater(root, {
      compact,
      bedAt: () => ({ height: SEA_LEVEL - 12, rock: 0, reach: 10 }),
      excluded: () => false,
    });
    reef.view(column, { seconds: 0 });
    const mesh = root.children[0].children.find((m) => m.isInstancedMesh && m.count === reef.evidence().silverFish);
    const directions = Array.from({ length: mesh.count }, () => new THREE.Vector3());
    const positions = directions.map(() => new THREE.Vector3());
    const forward = new THREE.Vector3();
    const point = new THREE.Vector3();
    let worstTurn = 0;
    let slowest = Infinity;
    // At 4.35 s the old drift cancelled the second fish's orbital velocity.
    for (let tick = 0; tick <= 120 * 60; tick++) {
      reef.view(column, { seconds: tick / 60 });
      for (let i = 0; i < mesh.count; i++) {
        forward.fromArray(mesh.instanceMatrix.array, 16 * i).normalize();
        point.fromArray(mesh.instanceMatrix.array, 16 * i + 12);
        if (tick) {
          worstTurn = Math.max(worstTurn, forward.angleTo(directions[i]));
          slowest = Math.min(slowest, 60 * Math.hypot(point.x - positions[i].x, point.z - positions[i].z));
        }
        directions[i].copy(forward);
        positions[i].copy(point);
      }
    }
    reef.dispose();
    assert.ok(worstTurn < THREE.MathUtils.degToRad(3), `turn reached ${THREE.MathUtils.radToDeg(worstTurn)} degrees in 1/60 s`);
    assert.ok(slowest > 0.04, `horizontal speed fell to ${slowest} m/s`);
  });

  test(`silver fish stay within sight at all three reef stops (${compact ? "compact" : "full"})`, () => {
    const root = new THREE.Group();
    const reef = createPacificUnderwater(root, { compact, bedAt, excluded: () => false });
    const frame = (seconds, eye) => reef.view(column, { seconds, eye, season: 0, daylight: 0 });
    frame(0);
    const { silverFish, garibaldi, draws } = reef.evidence();
    assert.equal(draws, 6);
    assert.equal(silverFish, compact ? 12 : 21);
    assert.equal(garibaldi, compact ? 6 : 10);
    const mesh = root.children[0].children.find((m) => m.isInstancedMesh && m.count === silverFish);
    const stops = [
      new THREE.Vector3(-4, SEA_LEVEL - 1.3, -41),
      new THREE.Vector3(-5, SEA_LEVEL - 4.3, -55.6),
      new THREE.Vector3(-6, SEA_LEVEL - 8, -68),
    ];
    const point = (i) => new THREE.Vector3().fromArray(mesh.instanceMatrix.array, 16 * i + 12);
    let middle;
    for (let tick = 0; tick <= 720; tick++) {
      frame(tick / 6, stops[1]);
      const counts = [0, 0, 0];
      for (let i = 0; i < silverFish; i++) {
        const p = point(i);
        assert.ok(p.y >= bedAt(p.x, p.z).height + 0.229 && p.y < SEA_LEVEL);
        assert.ok(p.distanceTo(stops[1]) >= 0.309, "the moving shoal clears a stationary swimmer");
        const index = stops.findIndex((s) => s.distanceTo(p) < reef.visibility());
        assert.ok(index >= 0, "a fish lies outside all three viewing ranges");
        counts[index]++;
        if (index === 1) middle = i;
      }
      assert.ok(
        counts.every((count) => count >= 4),
        "a visitor can find a group at each depth even in short visibility"
      );
    }
    // Hold the water still and swim through one of the new tracks.
    frame(120);
    const center = point(middle);
    for (let step = -60; step <= 60; step++) {
      const eye = center.clone();
      eye.z += step * 0.02;
      frame(120, eye);
      const p = point(middle);
      assert.ok(p.distanceTo(eye) >= 0.309);
      assert.ok(p.y >= bedAt(p.x, p.z).height + 0.229);
    }
    assert.deepEqual(point(middle), center);
    reef.dispose();
  });
}
