import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { CUBE_SIDES, DRINKS, PEARL_SIDES, drinkToppings, fallenIce } from "../assets/js/home-desk/drinks.mjs";

function room() {
  const scene = new THREE.Scene();
  // The mug supplies its own prefiltered room. No renderer needed to exercise
  // the transforms and transmission inputs for each draw.
  scene.environment = new THREE.Texture({ width: 768, height: 1024 });
  return scene;
}

const cube = { x: 0, y: 8, z: 0, rx: 0, ry: 0.4, rz: 0, size: 16, initial: 16, grounded: true };

test("the last floating cube is the first to land, with the same inclusions and a new waterline", () => {
  const scene = room();
  const radius = 58;
  const float = drinkToppings(THREE, new THREE.Group(), scene, radius, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const place = (released) =>
    float(DRINKS.icedMatcha, 0.8, up, new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), up, released);
  place(0);
  const suspended = scene.children[0];
  const index = CUBE_SIDES.length - 1;
  const seed = suspended.geometry.attributes.ice.getX(index);
  assert.ok(suspended.geometry.attributes.ice.getW(index) < 0);
  place(1);
  assert.equal(suspended.count, index);
  const landed = fallenIce(THREE, scene);
  const initial = radius * CUBE_SIDES[index];
  const piece = { ...cube, initial, size: initial / 2, y: initial / 4 };
  landed([piece], DRINKS.icedMatcha, { at: () => 1 });
  const batch = scene.children[1];
  const state = batch.geometry.attributes.ice;
  assert.equal(state.getX(0), seed);
  assert.equal(state.getY(0), 1);
  assert.equal(state.getZ(0), 0.5);
  assert.ok(Math.abs(state.getW(0) * piece.size - (piece.y - 1)) < 1e-6);
  assert.equal(batch.material.uniforms.room.value, scene.environment);
  assert.deepEqual(batch.material.uniforms.liquid.value.toArray(), DRINKS.icedMatcha.pool);
});

test("only desk contact casts a shadow, including when an earlier piece falls off the edge", () => {
  const scene = room();
  const draw = fallenIce(THREE, scene);
  const pieces = [
    { ...cube, falling: true, y: -5, wetting: 0.9 },
    { ...cube, x: 32 },
    { ...cube, y: 80, grounded: false },
  ];
  draw(pieces, DRINKS.iced, {
    at: (x) => {
      assert.equal(x, 32);
      return 0;
    },
  });
  const [batch, shade] = scene.children;
  assert.equal(batch.count, 3);
  assert.equal(shade.count, 1);
  const { belowLip, ice } = batch.geometry.attributes;
  assert.ok(belowLip.getX(0) > 0.68 && ice.getY(0) > 0);
  assert.equal(belowLip.getX(1), 0);
  assert.equal(belowLip.getX(2), 0);
  draw([{ ...pieces[0], y: -125 }, pieces[1], pieces[2]], DRINKS.iced);
  assert.ok(ice.getY(0) < 0.5);
  const matrix = new THREE.Matrix4();
  shade.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[12] - 32) < 2);
  draw([], DRINKS.latte);
  assert.equal(batch.count, 0);
  assert.equal(shade.count, 0);
});

test("every pearl leaves a gap in the cup, keeps its diameter and rolls out of the light at the lip", () => {
  const scene = room();
  const body = new THREE.Group();
  const float = drinkToppings(THREE, body, scene, 58, 1);
  const draw = fallenIce(THREE, scene);
  const up = new THREE.Vector3(0, 1, 0),
    x = new THREE.Vector3(1, 0, 0),
    z = new THREE.Vector3(0, 0, -1);
  const place = (count, wave) => float(DRINKS.berry, 0.81, up, new THREE.Vector3(), x, z, up, count, wave);
  place(0);
  const inside = scene.children[0],
    m = new THREE.Matrix4();
  assert.equal(inside.count, PEARL_SIDES.length);
  inside.getMatrixAt(2, m);
  const y = m.elements[13];
  place(0, new THREE.Vector3(0.16, 0, 1 / 45 ** 2));
  inside.getMatrixAt(2, m);
  assert.ok(m.elements[13] > y, "a pearl on the raised side follows the crest");
  const pieces = [];
  for (let n = 1; n <= PEARL_SIDES.length; n++) {
    const i = PEARL_SIDES.length - n;
    inside.getMatrixAt(i, m);
    const size = PEARL_SIDES[i] * 58;
    assert.ok(Math.abs(m.getMaxScaleOnAxis() - size) < 1e-5);
    pieces.push({ ...cube, size, pearl: true, y: size / 2 });
    place(n);
    draw(pieces, DRINKS.berry);
    const outside = scene.children[1];
    assert.equal(outside.count + inside.count, PEARL_SIDES.length);
    outside.getMatrixAt(n - 1, m);
    assert.ok(Math.abs(m.getMaxScaleOnAxis() - size) < 1e-5);
  }
  assert.equal(inside.visible, false);
  const [, outside, shadow] = scene.children;
  draw([{ ...pieces[0], falling: true, y: -143 }], DRINKS.mango);
  const opacity = outside.geometry.attributes.pearl.getZ(0);
  assert.ok(opacity > 0 && opacity < 1);
  assert.equal(shadow.count, 0);
  assert.equal(outside.material.uniforms.tapioca.value, 0);
  draw([], DRINKS.americano);
  float(DRINKS.americano, 0, up);
  assert.equal(outside.count, 0);
  assert.equal(body.children[0].visible, false);
});
