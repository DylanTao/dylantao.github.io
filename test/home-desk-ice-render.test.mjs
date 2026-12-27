import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { CUBE_SIDES, DRINKS, ICE_EXITS, PEARL_EXITS, PEARL_SIDES, drinkToppings, fallenIce } from "../assets/js/home-desk/drinks.mjs";
import { createIce } from "../assets/js/home-desk/ice.mjs";
import { CUP, FORM, coffeeLevel, liquidFrame, surfaceDistance } from "../assets/js/home-desk/mug-physics.mjs";

function room() {
  const scene = new THREE.Scene();
  // The mug supplies its own prefiltered room. No renderer needed to exercise
  // the transforms and transmission inputs for each draw.
  scene.environment = new THREE.Texture({ width: 768, height: 1024 });
  return scene;
}

const cube = { x: 0, y: 8, z: 0, rx: 0, ry: 0.4, rz: 0, size: 16, initial: 16, grounded: true };

test("preparing the shadow leaves the desk clear and reuses the same batch through a drink change", () => {
  const scene = room();
  const draw = fallenIce(THREE, scene);
  const shadow = draw.shadow();
  assert.equal(scene.children.length, 1);
  assert.equal(shadow.visible, false);
  draw([cube], DRINKS.iced);
  assert.equal(shadow.count, 1);
  assert.equal(shadow.visible, true);
  draw([], DRINKS.berry);
  assert.equal(shadow.visible, false);
  draw([cube, { ...cube, x: 30 }], DRINKS.berry);
  assert.equal(draw.shadow(), shadow);
  assert.equal(shadow.count, 2);
});

test("the drink clinging to a pearl or cube survives the last dry strip without a colour jump at the lip", () => {
  for (const drink of [DRINKS.iced, DRINKS.berry]) {
    const scene = room();
    const draw = fallenIce(THREE, scene);
    const sample = (p) => {
      draw([{ ...cube, wetting: 0.63, ...p }], drink, { at: () => 0 });
      const attributes = scene.children[0].geometry.attributes;
      return drink.pearls ? attributes.pearl.getX(0) : attributes.ice.getY(0);
    };
    const before = sample({});
    assert.ok(Math.abs(before - 0.63) < 1e-6);
    assert.equal(sample({ grounded: false, y: 12 }), before);
    assert.equal(sample({ grounded: false, falling: true }), before);
    assert.ok(sample({ grounded: false, falling: true, y: -25 }) < before);
  }
});

for (const [label, drink, paths, sizes] of [
  ["cube", DRINKS.iced, ICE_EXITS, CUBE_SIDES],
  ["tapioca pearl", DRINKS.berry, PEARL_EXITS, PEARL_SIDES],
  ["agar pearl", DRINKS.mango, PEARL_EXITS, PEARL_SIDES],
]) {
  test(`each ${label} stays full sized through horizontal and clears the rolled lip in its launch pose`, () => {
    const scene = room(),
      ice = createIce(),
      radius = 58;
    const place = drinkToppings(THREE, new THREE.Group(), scene, radius, 1);
    const matrix = new THREE.Matrix4(),
      size = new THREE.Vector3(),
      position = new THREE.Vector3(),
      rotation = new THREE.Quaternion();
    const lip = new THREE.Vector3(13, 84, 21),
      serving = 0.87;
    for (const [order, path] of paths.entries()) {
      const tilt = 1.32 + (0.78 * order) / (paths.length - 1);
      const axis = new THREE.Vector3(0.3 * Math.sin(tilt), Math.cos(tilt), Math.sqrt(0.91) * Math.sin(tilt));
      const frame = liquidFrame(axis.toArray(), [0.08, -0.11]);
      const normal = new THREE.Vector3(...frame.normal),
        left = new THREE.Vector3(...frame.tangent);
      const down = new THREE.Vector3(...frame.rim),
        across = new THREE.Vector3().crossVectors(axis, down);
      const point = lip.clone().addScaledVector(axis, -radius * 0.8);
      for (const remaining of [path.fraction + 0.14, path.fraction + 0.04, path.fraction]) {
        place(drink, serving * remaining, axis, point, left, new THREE.Vector3().crossVectors(normal, left), normal, order, null, {
          lip,
          frame,
          serving,
          inner: FORM.lip.r,
        });
        const batch = scene.children[0];
        assert.ok(batch.visible);
        assert.equal(batch.count, sizes.length - order);
        for (let i = 0; i < batch.count; i++) {
          batch.getMatrixAt(i, matrix);
          matrix.decompose(position, rotation, size);
          assert.ok(size.distanceTo(new THREE.Vector3().setScalar(sizes[i] * radius)) < 1e-5);
        }
      }
      const expected = lip
        .clone()
        .addScaledVector(axis, radius * path.clear)
        .addScaledVector(down, radius * FORM.lip.r)
        .addScaledVector(across, radius * path.offset);
      assert.ok(expected.distanceTo(position) < 1e-5);
      const pearl = !!drink.pearls;
      const clearance = ((pearl ? 1 : Math.sqrt(3)) * size.x) / 2;
      assert.ok(position.clone().sub(lip).dot(axis) >= clearance - 1e-5);
      assert.equal(path.size, sizes[sizes.length - order - 1]);
      assert.ok(ice.release({ pearl, x: position.x, y: position.y, z: position.z, size: size.x }));
      const launched = ice.pieces[order];
      assert.equal(launched.size, size.x);
      if (!pearl) {
        const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(launched.rx, launched.ry, launched.rz));
        assert.ok(rotation.normalize().angleTo(facing) < 1e-5);
      }
    }
  });
}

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

for (const drink of [DRINKS.iced, DRINKS.berry]) {
  test(`${drink.label} pieces slide, meet and settle on the moving surface`, () => {
    const float = drinkToppings(THREE, new THREE.Group(), room(), 58, 1.8);
    const coffee = { volume: 0.9, rate: [0, 0] };
    const parts = float.surface;
    const start = parts.read(drink, coffee.volume, 0).map(({ x, z }) => [x, z]);
    const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b);
    let maxChange = 0;
    for (let frame = 0; frame < 260; frame++) {
      // A sideways reversal, then hold still. Distances in the moving
      // tangent plane distinguish a real rearrangement from a tilt.
      coffee.rate[0] = frame < 12 ? 4 : frame < 32 ? -4 : 0;
      parts.step(drink, coffee, 0, 1 / 120);
      const group = parts.read(drink, coffee.volume, 0);
      for (const [i, a] of group.entries()) {
        assert.ok(Math.hypot(a.x, a.z) + a.radius <= 0.8 + 1e-6);
        for (let j = 0; j < i; j++) {
          const b = group[j];
          const gap = Math.hypot(a.x - b.x, a.z - b.z);
          assert.ok(gap >= a.radius + b.radius - 0.001);
          maxChange = Math.max(maxChange, Math.abs(gap - distance(start[i], start[j])));
        }
      }
    }
    assert.ok(maxChange > 0.03);
    assert.equal(parts.moving, false);
    parts.step(drink, { volume: 0.9, rate: [0, 4] }, 0, 1 / 120);
    assert.ok(parts.moving);
    parts.settle();
    assert.equal(parts.moving, false);
    assert.ok(parts.read(drink, 0.9, 0).every((p) => p.vx === 0 && p.vz === 0));
    parts.reset();
    assert.deepEqual(
      parts.read(drink, coffee.volume, 0).map(({ x, z }) => [x, z]),
      start
    );
  });

  test(`${drink.label} at 20:00 keeps each piece above the floor and clear of its neighbours`, () => {
    const scene = room(),
      radius = 58;
    const place = drinkToppings(THREE, new THREE.Group(), scene, radius, 1.8);
    const up = new THREE.Vector3(0, 1, 0);
    const level = coffeeLevel(1200);
    const lip = up.clone().multiplyScalar((CUP.depth / FORM.metres) * radius);
    const point = up.clone().multiplyScalar((surfaceDistance(level, 0) / FORM.metres) * radius);
    place(drink, level, up, point, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), up, 0, null, { lip });
    const batch = scene.children[0];
    const centres = [];
    for (let i = 0; i < batch.count; i++) {
      const matrix = new THREE.Matrix4();
      batch.getMatrixAt(i, matrix);
      const pos = new THREE.Vector3().setFromMatrixPosition(matrix);
      const size = matrix.getMaxScaleOnAxis();
      const y = matrix.elements;
      const support = drink.pearls ? size / 2 : 0.15 * size + 0.35 * (Math.abs(y[1]) + Math.abs(y[5]) + Math.abs(y[9]));
      assert.ok(pos.y >= support - 1e-4);
      if (!drink.pearls) {
        assert.ok(Math.abs(batch.geometry.attributes.ice.getW(i) * size - (pos.y - point.y)) < 1e-4);
      } else {
        const strawX = -0.11 * radius - Math.tan(0.26) * Math.max(0, pos.y - 0.1 * radius);
        assert.ok(Math.hypot(pos.x - strawX, pos.z + 0.26 * radius) > 0.098 * radius + size / 2);
      }
      for (const other of centres) assert.ok(pos.distanceTo(other.pos) >= (size + other.size) / 2);
      centres.push({ pos, size });
    }
    assert.equal(centres.length, drink.pearls ? 12 : 5);
  });
}
