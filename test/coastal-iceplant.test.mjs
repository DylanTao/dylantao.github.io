import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { shadeIceplant } from "../assets/js/home-scene/iceplant.mjs";

function patch() {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([28, 12, -13, 27, 12, -13, 28, 13, -13], 3));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0.8, 0], 2));
  g.setAttribute("color", new THREE.Uint8BufferAttribute([255, 255, 255, 255, 255, 255, 255, 170, 255, 255, 255, 85], 4, true));
  g.setAttribute("color_1", new THREE.Uint16BufferAttribute(new Uint16Array(12).fill(127), 4, true));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: "iceplant red leaf", vertexColors: true }));
  mesh.name = "core_flora_red_iceplant";
  return mesh;
}

test("the leaf study keeps the silhouette, authored alpha, sway and occlusion intact", () => {
  const mesh = patch(),
    original = mesh.geometry.clone(),
    tile = new THREE.Texture();
  assert.ok(shadeIceplant(mesh, tile));
  const { geometry, material } = mesh;
  assert.deepEqual(geometry.index.array, original.index.array);
  for (const key of ["normal", "position", "uv", "color_1"]) assert.deepEqual(geometry.attributes[key].array, original.attributes[key].array);
  const { uv1, color } = geometry.attributes;
  assert.deepEqual(
    [0, 1, 2].map((i) => color.array[i * 4 + 3]),
    [255, 170, 85]
  );
  assert.notEqual(color.getX(0), color.getX(1));
  assert.equal(uv1.getX(0), uv1.getX(2));
  assert.equal(uv1.getY(0), uv1.getY(2));
  assert.ok([...uv1.array].every(Number.isFinite));
  assert.equal(tile.channel, 1);
  assert.equal(tile.wrapS, THREE.RepeatWrapping);
  assert.equal(tile.wrapT, THREE.RepeatWrapping);
  assert.equal(material.map, tile);
  assert.equal(material.bumpMap, tile);
  assert.ok(material.bumpScale > 0 && !material.transparent && !material.alphaTest);
  assert.equal(shadeIceplant(mesh, new THREE.Texture()), false);
  assert.equal(material.map, tile);
});

test("other plants and occupied texture channels are left alone", () => {
  for (const change of [
    (m) => (m.name = "core_flora_iceplant"),
    (m) => (m.material.name = "iceplant leaf"),
    (m) => m.geometry.deleteAttribute("color"),
    (m) => m.geometry.setAttribute("uv1", m.geometry.attributes.uv),
    (m) => (m.material.bumpMap = new THREE.Texture()),
  ]) {
    const mesh = patch();
    change(mesh);
    const before = mesh.toJSON();
    assert.equal(shadeIceplant(mesh, new THREE.Texture()), false);
    assert.deepEqual(mesh.toJSON(), before);
  }
});
