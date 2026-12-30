import test from "node:test";
import assert from "node:assert/strict";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { keycapLightProxy } from "../assets/js/home-scene/deferred/keycap-light.mjs";

test("indirect light sees one fitted box per pale key while the keyboard keeps its bevels", async () => {
  const { scene } = await loadNativeModel("room-study.glb");
  const keys = scene.getObjectByName("study__oatmeal_keycap");
  assert.ok(keys);
  const original = keys.geometry;
  const positions = original.attributes.position.array.slice();
  const indices = original.index.array.slice();
  const proxy = keycapLightProxy(keys);
  assert.ok(proxy);
  assert.equal(proxy.material, keys.material);
  assert.equal(keys.geometry, original);
  assert.deepEqual(original.index.array, indices);
  assert.deepEqual(original.attributes.position.array, positions);
  assert.equal(indices.length / 3, 12408);
  const attr = proxy.geometry.attributes.position;
  assert.equal(attr.count / 3, 66 * 12);
  const boxes = [];
  for (let i = 0; i < attr.count; i += 36) {
    const box = new THREE.Box3();
    for (let j = i; j < i + 36; j++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(attr, j));
    assert.ok(boxes.every((other) => !box.intersectsBox(other)));
    boxes.push(box.expandByScalar(0.000002));
  }
  assert.equal(boxes.filter((b) => b.max.z - b.min.z > 0.1).length, 1);
  const counts = boxes.map(() => 0);
  for (let i = 0; i < original.attributes.position.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(original.attributes.position, i);
    const id = boxes.findIndex((b) => b.containsPoint(point));
    assert.ok(id >= 0);
    counts[id]++;
  }
  assert.deepEqual([...new Set(counts)], [96]);
  const changed = keys.clone();
  changed.name = "another keyboard";
  assert.equal(keycapLightProxy(changed), null);
  changed.name = keys.name;
  changed.geometry = original.clone();
  changed.geometry.scale(1, 1, 1.2);
  assert.equal(keycapLightProxy(changed), null);
  changed.geometry = original.clone();
  changed.geometry.setDrawRange(0, 3);
  assert.equal(keycapLightProxy(changed), null);
  changed.geometry.setDrawRange(0, Infinity);
  assert.ok(keycapLightProxy(changed));
});
