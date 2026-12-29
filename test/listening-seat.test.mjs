import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { dressListeningSeat } from "../assets/js/home-scene/deferred/listening-seat.mjs";

test("the listening banquette keeps the aisle, light bake and neighbouring finishes", async () => {
  const { scene } = await loadNativeModel("detail-listening-bar.glb");
  const meshes = scene.getObjectsByProperty("isMesh", true);
  const seats = meshes.filter((m) => m.material.name === "listening room olive mohair");
  assert.equal(seats.length, 4);
  const find = (name) => meshes.find((m) => m.name.startsWith("core_speakeasy_" + name + "__"));
  const box = (name) => new THREE.Box3().setFromObject(find(name));
  const table = box("small_tables").union(
    new THREE.Box3().setFromObject(meshes.find((m) => m.name.includes("small_tables__listening_room_quarter")))
  );
  const stool = box("loggia_saddle_backs");
  assert.ok(table.min.x - stool.max.x > 0.69);
  const originals = meshes.map(({ geometry, material }) => ({
    vertices: geometry.attributes.position.array.slice(),
    light: geometry.attributes.color_1?.array.slice(),
    surface: material.color.clone(),
    color: geometry.attributes.color?.array.slice(),
  }));
  assert.equal(dressListeningSeat(scene), true);
  assert.equal(dressListeningSeat(scene), false);
  meshes.forEach(({ geometry, material }, i) => {
    assert.deepEqual(geometry.attributes.position.array, originals[i].vertices);
    assert.deepEqual(geometry.attributes.color_1?.array, originals[i].light);
    if (!seats.includes(meshes[i])) {
      assert.deepEqual(material.color, originals[i].surface);
      assert.deepEqual(geometry.attributes.color?.array, originals[i].color);
    }
  });
  const channels = find("sofa_channels").geometry.attributes.color;
  const cushion = find("sofa_seat").geometry.attributes.color;
  const shades = Array.from({ length: cushion.count }, (_, i) => cushion.getX(i));
  assert.ok(channels.getX(0) < Math.min(...shades));
  assert.ok(Math.max(...shades) - Math.min(...shades) > 0.3);
  assert.ok(seats.every((m) => !m.material.map && m.material.vertexColors));
});
