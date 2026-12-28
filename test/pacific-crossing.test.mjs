import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createCrossing } from "../assets/js/home-scene/undersea/crossing.mjs";

function fixture() {
  const scene = new THREE.Group();
  const crossing = createCrossing(scene);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 500);
  const overlay = scene.children[0];
  const sun = new THREE.Vector3(0, 0.6, -0.8);
  const water = new THREE.Color(0x345f58);
  function draw(depth, seconds, style = "realistic", reduced = false) {
    camera.updateMatrixWorld();
    crossing.update(depth == null ? null : { depth, submerged: depth > 0 }, seconds, camera, 0.82, sun.y, style, sun, water, reduced);
  }
  return { camera, crossing, overlay, sun, water, draw, uniforms: overlay.material.uniforms };
}

test("Pacific lens coordinates give round droplets on portrait and landscape screens", () => {
  const { camera, draw, overlay, uniforms, sun, water, crossing } = fixture();
  for (const [width, height] of [
    [390, 884],
    [884, 390],
    [768, 1024],
    [1440, 1000],
  ]) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw(0.08, 0);
    const extent = uniforms.extent.value;
    assert.ok(Math.abs(width / extent.x - height / extent.y) < 1e-8);
    assert.equal(Math.min(extent.x, extent.y), 1);
    assert.ok(overlay.visible && !overlay.material.depthWrite);
  }
  assert.ok(uniforms.seaTint.value.equals(water));
  assert.notEqual(uniforms.seaTint.value, water);
  assert.ok(uniforms.sunRay.value.distanceTo(sun) < 1e-8);
  camera.rotation.y = Math.PI;
  draw(-0.2, 0.2);
  assert.ok(uniforms.sunRay.value.distanceTo(new THREE.Vector3(0, 0.6, 0.8)) < 1e-8);
  assert.equal(sun.z, -0.8);
  crossing.dispose();
});

test("a reduced-motion swim keeps the waterline but clears the lens even when the wave clock never advances", () => {
  const { draw, overlay, uniforms, crossing } = fixture();
  for (const depth of [1, 0.06, -0.05, -0.46, -0.6]) {
    draw(depth, 0, "realistic", true);
    assert.equal(overlay.visible, Math.abs(depth) < 0.3);
    assert.equal(uniforms.drops.value, 0);
  }
  draw(1, 1);
  draw(-0.46, 2);
  assert.equal(uniforms.drops.value, 1);
  draw(-0.46, 2.2, "realistic", true);
  draw(-0.46, 2.3);
  assert.equal(overlay.visible, false);
  assert.equal(uniforms.drops.value, 0);
  crossing.dispose();
});

test("a drop pattern is fixed on pause, drains once and cannot follow a room or look change", () => {
  const { draw, overlay, uniforms, crossing } = fixture();
  draw(1, 1);
  draw(-0.6, 2);
  const release = uniforms.release.value;
  assert.equal(uniforms.drops.value, 1);
  for (let i = 0; i < 3; i++) {
    draw(-0.6, 2.8);
    assert.equal(uniforms.release.value, release);
    assert.ok(Math.abs(uniforms.drops.value - 0.5) < 1e-8);
  }
  draw(-0.6, 3.61);
  assert.equal(overlay.visible, false);
  draw(0.1, 4);
  draw(-0.6, 4.5);
  assert.notEqual(uniforms.release.value, release);
  draw(null, 5);
  draw(-0.6, 5.1);
  assert.equal(overlay.visible, false);
  draw(0.1, 6, "illustrated");
  draw(-0.6, 6.1);
  assert.equal(overlay.visible, false);
  draw(0.1, 7);
  draw(-0.6, 7.1);
  draw(-0.6, 1);
  assert.equal(overlay.visible, false);
  crossing.dispose();
});

test("only a wet sample tints emerging drops and a later approach follows the new daylight", () => {
  const { draw, water, uniforms, crossing } = fixture();
  const shallow = water.clone();
  draw(0.01, 1);
  water.set(0x080a0b);
  draw(-0.4, 1.4);
  assert.ok(uniforms.seaTint.value.equals(shallow));
  draw(-0.12, 3.1);
  assert.ok(!uniforms.seaTint.value.equals(shallow));
  assert.ok(!uniforms.seaTint.value.equals(water));
  assert.equal(uniforms.drops.value, 0);
  crossing.dispose();
});
