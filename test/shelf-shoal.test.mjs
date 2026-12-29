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
