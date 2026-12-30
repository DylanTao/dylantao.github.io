import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createSeaReflection } from "../assets/js/home-scene/reflection.mjs";
import { createSurfMaterials } from "../assets/js/home-scene/coastal-surf-material.mjs";
import { SEA_LEVEL } from "../assets/js/home-scene/sea-optics.mjs";
import { OCEAN_WAVES } from "../assets/js/home-scene/ocean-spectrum.mjs";

function fixture(t, surface = {}) {
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 250);
  camera.position.set(2, SEA_LEVEL + 1.65, -40);
  const scene = new THREE.Scene(),
    ocean = new THREE.Mesh();
  ocean.position.y = SEA_LEVEL;
  scene.add(ocean);
  let draws = 0,
    time = 0;
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget() {
      return null;
    },
    setRenderTarget() {},
    clear() {},
    render() {
      draws++;
    },
  };
  const mirror = createSeaReflection(renderer, scene, ocean, ocean.material, surface);
  t.after(() => mirror.dispose());
  function aim(pitch, roll = 0) {
    camera.rotation.set(pitch, 0, roll);
    time += 10;
    mirror.update(camera, true, time);
    return mirror.evidence().active;
  }
  return { camera, mirror, aim, draws: () => draws };
}

test("walking under an empty sky skips the ocean mirror and refreshes immediately on return", (t) => {
  const { aim, draws, mirror } = fixture(t);
  assert.equal(aim(0), true);
  assert.equal(aim(0), true);
  assert.equal(mirror.evidence().reuses, 1);
  for (const pitch of [1, 1.03, 1.06, 1.09]) assert.equal(aim(pitch), false);
  assert.equal(draws(), 1);
  // Same camera and pose, within the normal 90 ms reuse window.
  assert.equal(aim(0), true);
  assert.equal(draws(), 2);
});

test("at the waterline a crest can still enter the view from below", (t) => {
  const { camera, aim } = fixture(t);
  const peak = OCEAN_WAVES.reduce((sum, wave) => sum + wave.amplitude, 0);
  camera.position.y = SEA_LEVEL + peak - 0.03;
  assert.equal(aim(0.56), true);
  camera.position.y = SEA_LEVEL + peak + 0.005;
  assert.equal(aim(1), true);
  camera.position.y = SEA_LEVEL + peak + 0.1;
  assert.equal(aim(1), false);
  assert.equal(aim(THREE.MathUtils.degToRad(31)), true);
  // A displacement field without a known upper bound (FFT) is always rendered.
  assert.equal(fixture(t, null).aim(1.35), true);
});

test("high swash changes the ceiling on the very next texture upload", (t) => {
  const surf = { atlas: new Float32Array(16), lines: new Float32Array(2), cells: 2, lanes: 2, bounds: { minX: 0, maxX: 1, minS: 0, maxS: 1 } };
  const materials = createSurfMaterials(surf, []);
  t.after(() => materials.dispose());
  const atlas = materials.uniforms.surfAtlas.value;
  const { camera, aim, draws } = fixture(t, { atlas });
  camera.position.y = SEA_LEVEL + 1;
  surf.atlas[13] = 2; // depth channel, not the height
  materials.upload(true);
  assert.equal(aim(1), false);
  surf.atlas[12] = 1.2;
  materials.upload();
  assert.equal(aim(1), true);
  surf.atlas[12] = 0;
  materials.upload();
  assert.equal(aim(1), false);
  assert.equal(draws(), 1);
});

test("water-facing frames never read the atlas, and sky frames check each upload just once", (t) => {
  let reads = 0;
  const atlas = {
    version: 0,
    get image() {
      reads++;
      return { data: new Uint16Array(4) };
    },
  };
  const { aim } = fixture(t, { atlas });
  for (const pitch of [-0.5, 0, 0.3, 0.48]) assert.equal(aim(pitch), true);
  assert.equal(reads, 0);
  for (const pitch of [0.8, 1, 1.1]) assert.equal(aim(pitch), false);
  assert.equal(reads, 1);
  atlas.version++;
  assert.equal(aim(0), true);
  assert.equal(reads, 1);
  assert.equal(aim(1), false);
  assert.equal(reads, 2);
});

test("a cropped, rolled or portrait camera never skips a frustum that can see the water", (t) => {
  const { camera, aim } = fixture(t);
  let skipped = 0,
    visible = 0;
  for (const aspect of [390 / 884, 1, 1.6, 2.5]) {
    for (const offset of [null, 0, 500]) {
      camera.clearViewOffset();
      camera.aspect = aspect;
      if (offset != null) camera.setViewOffset(1000 * aspect, 1000, 0, offset, 1000 * aspect, 500);
      for (const near of [0.02, 0.25]) {
        camera.near = near;
        camera.updateProjectionMatrix();
        for (const roll of [0, 0.37, 1.5, -1.2]) {
          for (const pitch of [-0.35, 0, 0.3, 0.52, 0.55, 0.6, 0.77, 1, 1.35]) {
            const active = aim(pitch, roll);
            if (!active) skipped++;
            let low = Infinity;
            for (const x of [-1, 1])
              for (const y of [-1, 1])
                for (const z of [-1, 1]) {
                  low = Math.min(low, new THREE.Vector3(x, y, z).unproject(camera).y);
                }
            if (low <= SEA_LEVEL + 0.46) {
              visible++;
              assert.equal(active, true, JSON.stringify({ low, aspect, offset, near, pitch, roll }));
            }
          }
        }
      }
    }
  }
  assert.ok(skipped > 100 && visible > 100);
});
