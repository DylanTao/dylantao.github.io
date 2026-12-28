import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createEntranceCull } from "../assets/js/home-scene/entrance-cull.mjs";

function prepare(name = "core_arrival_hall__golden_coastal_sandstone") {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.05, 1000);
  camera.position.set(0, 10, 35);
  camera.updateMatrixWorld();
  const scene = new THREE.Scene();
  const list = { opaque: [], transparent: [], transmissive: [] };
  const prior = [];
  const original = () => {
    prior.push(list.opaque.map((item) => item.object));
  };
  const renderer = {
    shadowMap: { render: original },
    renderLists: {
      get(s, depth) {
        assert.equal(s, scene);
        assert.equal(depth, 0);
        return list;
      },
    },
  };
  const cull = createEntranceCull(renderer, scene);
  const wallGeometry = new THREE.BufferGeometry();
  wallGeometry.setAttribute("position", new THREE.Float32BufferAttribute([-2, 8, 30, 2, 8, 30, 0, 12, 30], 3));
  wallGeometry.setIndex([0, 1, 2]);
  const wall = new THREE.Mesh(wallGeometry, new THREE.MeshStandardMaterial());
  wall.name = name;
  cull.register(wall);
  function cube(x = 0, y = 10, z = 25, size = 0.1, modify) {
    const object = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial());
    object.geometry.computeBoundingBox();
    object.position.set(x, y, z);
    object.updateMatrixWorld();
    modify?.(object);
    cull.register(object);
    return object;
  }
  const draw = (objects, pass = camera) => {
    list.opaque = objects.map((object) => ({ object, material: object.material, geometry: object.geometry, group: null }));
    renderer.shadowMap.render([], scene, pass);
    return list.opaque.map((item) => item.object);
  };
  cull.begin(camera);
  return { wall, cube, list, original, renderer, draw, prior, cull, scene, camera };
}

test("only a whole box inside the wall triangle disappears, after shadows and in the original order", () => {
  const { wall, cube, list, draw, prior, cull } = prepare();
  const hidden = cube(),
    near = cube(0, 10, 32),
    edge = cube(1.99),
    sliver = cube(1.75, 10, 25, 0.5),
    above = cube(0, 14.1),
    touching = cube(0, 10, 29.94);
  const objects = [near, hidden, wall, edge, sliver, above, touching];
  list.transparent = [hidden];
  list.transmissive = [hidden];
  assert.deepEqual(draw(objects), [near, wall, edge, sliver, above, touching]);
  assert.deepEqual(prior, [objects]);
  assert.equal(cull.evidence().hidden, 1);
  assert.deepEqual(list.transparent, [hidden]);
  assert.deepEqual(list.transmissive, [hidden]);
  assert.equal(hidden.visible, true);
  assert.deepEqual(draw([hidden]), [hidden]);
  assert.equal(cull.evidence().hidden, 0);
});

test("a sealed panel covers its diagonal but keeps the outer edge and the depth margin", () => {
  const { wall, cube, draw, cull, prior } = prepare();
  const g = wall.geometry;
  // Distinct vertex records along the diagonal, as at a UV seam.
  g.setAttribute("position", new THREE.Float32BufferAttribute([-2, 8, 30, 2, 8, 30, 2, 12, 30, 2, 12, 30, -2, 12, 30, -2, 8, 30], 3));
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const diagonal = cube(0, 10, 25, 1),
    edge = cube(3.85, 10, 25, 0.4),
    near = cube(0, 10, 29.95, 0.02);
  const all = [wall, diagonal, edge, near];
  assert.deepEqual(draw(all), [wall, edge, near]);
  assert.deepEqual(prior[0], all, "the shadow pass still sees the diagonal");
  assert.equal(cull.evidence().faces, 1);
  g.setDrawRange(0, 3);
  assert.deepEqual(draw(all), all, "a partial panel cannot cover the diagonal");
  g.setDrawRange(0, Infinity);
  g.attributes.position.setY(3, 12.001);
  g.attributes.position.needsUpdate = true;
  assert.deepEqual(draw(all), all, "even a subpixel gap leaves both triangles separate");
  assert.equal(cull.evidence().faces, 2);
  g.attributes.position.setY(3, 12);
  g.attributes.position.needsUpdate = true;
  assert.deepEqual(draw(all), [wall, edge, near]);
  g.setIndex([0, 1, 2, 5, 4, 3]);
  assert.deepEqual(draw(all), all, "a reversed neighbour cannot fill a missing face");
});

test("a folded or concave pair keeps its own edge tests", () => {
  const { wall, cube, draw, cull } = prepare();
  const g = wall.geometry;
  const shape = (d) => {
    g.setAttribute("position", new THREE.Float32BufferAttribute([-2, 8, 30, 2, 8, 30, 2, 12, 30, ...d], 3));
    g.setIndex([0, 1, 2, 2, 3, 0]);
    const all = [wall, cube()];
    assert.deepEqual(draw(all), all);
    assert.equal(cull.evidence().faces, 2);
  };
  shape([-2, 12, 29.5]);
  shape([-6, 7, 30]);
});

test("a new viewpoint, wall transform, index or vertex data immediately invalidates coverage", () => {
  const { wall, cube, draw, camera } = prepare();
  const pair = [wall, cube()];
  assert.equal(draw(pair).length, 1);
  camera.position.x = 4;
  camera.updateMatrixWorld();
  assert.equal(draw(pair).length, 2);
  camera.position.x = 0;
  camera.updateMatrixWorld();
  assert.equal(draw(pair).length, 1);
  wall.position.x = 5;
  wall.updateMatrixWorld();
  assert.equal(draw(pair).length, 2);
  wall.position.x = 0;
  wall.updateMatrixWorld();
  assert.equal(draw(pair).length, 1);
  wall.geometry.setIndex([0, 2, 1]);
  assert.equal(draw(pair).length, 2);
  wall.geometry.setIndex([0, 1, 2]);
  assert.equal(draw(pair).length, 1);
  wall.geometry.attributes.position.setY(2, 9);
  wall.geometry.attributes.position.needsUpdate = true;
  assert.equal(draw(pair).length, 2);
});

test("cutaways, mirrors, clipping, partial draws, nonstandard materials and changing geometry cannot hide objects", () => {
  const { wall, cube, draw, renderer, scene, cull, camera, original } = prepare();
  const pair = [wall, cube()];
  assert.equal(draw(pair, camera.clone()).length, 2);
  scene.overrideMaterial = new THREE.MeshBasicMaterial();
  assert.equal(draw(pair).length, 2);
  scene.overrideMaterial = null;
  renderer.clippingPlanes = [new THREE.Plane()];
  assert.equal(draw(pair).length, 2);
  renderer.clippingPlanes = [];
  wall.geometry.setDrawRange(0, 0);
  assert.equal(draw(pair).length, 2);
  wall.geometry.setDrawRange(0, 3);
  for (const props of [
    { depthWrite: false },
    { colorWrite: false },
    { transparent: true },
    { opacity: 0.5 },
    { alphaTest: 0.02 },
    { displacementMap: {} },
    { wireframe: true },
    { side: THREE.BackSide },
  ]) {
    const mat = wall.material;
    wall.material = new THREE.MeshStandardMaterial(props);
    assert.equal(draw(pair).length, 2);
    wall.material = mat;
  }
  const living = cube(0, 10, 25, 0.1, (o) => {
    const parent = new THREE.Group();
    parent.userData.dynamic = true;
    parent.add(o);
  });
  const mesh = cube();
  mesh.geometry.attributes.position.needsUpdate = true;
  const guarded = [wall, living, mesh, cube(0, 10, 25, 0.1, (m) => (m.onBeforeRender = () => {}))];
  assert.deepEqual(draw(guarded), guarded);
  assert.equal(draw(pair).length, 1);
  cull.end();
  assert.equal(draw(pair).length, 2);
  cull.begin(null);
  assert.equal(cull.evidence().hidden, 0);
  cull.begin(new THREE.OrthographicCamera());
  assert.equal(draw(pair).length, 2);
  cull.dispose();
  assert.equal(renderer.shadowMap.render, original);
});

test("a script-heavy view tests the extra stair and roof faces only when requested", () => {
  const { wall, cube, cull, draw, camera } = prepare("core_arrival_B_east_wall");
  const pair = [wall, cube()];
  assert.equal(draw(pair).length, 2);
  cull.begin(camera, true);
  assert.equal(draw(pair).length, 1);
  assert.equal(cull.evidence().extended, true);
  wall.material.transparent = true;
  assert.equal(draw(pair).length, 2, "a lifting roof which fades cannot hide another draw");
  cull.begin(null, true);
  assert.equal(cull.evidence().extended, false);
});

test("a triangle crossing the near plane and a reversed or unindexed wall keep the full list", () => {
  const { wall, cube, draw, camera } = prepare();
  const pair = [wall, cube()];
  camera.near = 5;
  assert.equal(draw(pair).length, 2);
  camera.near = 0.05;
  wall.scale.x = -1;
  wall.updateMatrixWorld();
  assert.equal(draw(pair).length, 2);
  wall.scale.x = 1;
  wall.updateMatrixWorld();
  wall.geometry.setIndex(null);
  assert.equal(draw(pair).length, 2);
});

test("only the sea camera can hide a whole box behind the submitted underside of a floor", () => {
  const { wall: slab, cube, draw, prior, cull, camera } = prepare("core_reno_slab_ground");
  const mirror = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  mirror.position.set(0, 0, 35);
  mirror.rotation.x = Math.PI / 2;
  mirror.updateMatrixWorld();
  slab.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-3, 8, 32, 3, 8, 32, 0, 8, 38], 3));
  const behind = cube(0, 10, 35),
    near = cube(0, 6, 35),
    edge = cube(1.9, 10, 35, 0.4);
  const all = [slab, behind, near, edge];
  assert.deepEqual(draw(all, camera), all);
  const entry = cull.evidence();
  assert.deepEqual(draw(all, mirror), all, "no guess from camera position alone");
  mirror.userData.seaClipHeight = 2;
  assert.deepEqual(draw(all, mirror), [slab, near, edge]);
  assert.deepEqual(prior.at(-1), all, "all shadows survive");
  assert.deepEqual(cull.evidence(), entry, "an auxiliary pass leaves entrance statistics alone");
  assert.deepEqual(draw([behind], mirror), [behind], "only faces in this pass can block a mesh");
  mirror.userData.seaClipHeight = 7.96;
  assert.deepEqual(draw(all, mirror), all, "a floor at the waterline may be clipped");
  mirror.userData.seaClipHeight = 2;
  slab.geometry.setDrawRange(0, 0);
  assert.deepEqual(draw(all, mirror), all, "an empty draw does not cast a silhouette");
  slab.geometry.setDrawRange(0, 3);
  assert.deepEqual(draw(all, mirror), [slab, near, edge]);
  assert.deepEqual(draw(all, camera), all, "the original view is intact");
});
