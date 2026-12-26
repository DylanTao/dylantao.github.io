import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createDynamicCover, updateDuvetNormals } from "../assets/js/home-scene/bedding-breath.mjs";

function checkNormals(geometry) {
  const n = geometry.attributes.normal;
  const candidate = n.array.slice();
  THREE.BufferGeometry.prototype.computeVertexNormals.call(geometry);
  let max = 0;
  for (let i = 0; i < candidate.length; i++) max = Math.max(max, Math.abs(candidate[i] - n.array[i]));
  assert.equal(max, 0, "maximum absolute normal difference from pinned Three.js");
  assert.equal(Buffer.compare(Buffer.from(candidate.buffer), Buffer.from(n.array.buffer, n.array.byteOffset, n.array.byteLength)), 0);
}

for (const Index of [Uint16Array, Uint32Array]) {
  test("indexed weighted faces, isolated vertices and degenerate triangles agree for " + Index.name, () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 4, 0, 0, 0, 0, 1, 2, 0, 0, 1, 2, 3], 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(18).fill(1), 3));
    g.setIndex(new THREE.BufferAttribute(new Index([0, 1, 2, 0, 3, 1, 1, 1, 2, 0, 2, 4]), 1));
    const n = g.attributes.normal;
    g.computeVertexNormals = () => assert.fail("packed data took the fallback");
    updateDuvetNormals(g);
    assert.equal(n.version, 1);
    assert.deepEqual([...n.array.slice(-6)], [0, 0, 0, 0, 0, 0]);
    checkNormals(g);
  });
}

test("unsupported drape layouts delegate to the geometry method", () => {
  for (const change of [
    (g) => g.setIndex(null),
    (g) => g.deleteAttribute("normal"),
    (g) => g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(16), 4)),
    (g) => g.setAttribute("position", new THREE.BufferAttribute(new Float64Array(12), 3)),
    (g) => g.setAttribute("normal", new THREE.Int16BufferAttribute(new Int16Array(12), 3, true)),
    (g) => g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(24), 6), 3, 3)),
    (g) => g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1]), 1)),
  ]) {
    const g = new THREE.PlaneGeometry();
    change(g);
    let calls = 0;
    g.computeVertexNormals = () => calls++;
    updateDuvetNormals(g);
    assert.equal(calls, 1);
  }
});

test("the fitted drapes agree with Three through a breath, pause and reset", async (t) => {
  const config = JSON.parse(fs.readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  for (const [id, file] of Object.entries(config.streamedBedding)) {
    if (id === "empty") continue;
    const model = await loadNativeModel(file);
    let mesh;
    model.scene.traverse((o) => {
      if (o.isMesh && /duvet/i.test(o.name)) mesh = o;
    });
    assert(mesh, id);
    const g = mesh.geometry,
      p = g.attributes.position,
      rest = p.array.slice();
    const cover = createDynamicCover(mesh);
    assert(cover.solver);
    const chest = g.boundingSphere.center;
    g.computeVertexNormals = () => assert.fail("delivered cover took fallback: " + id);
    updateDuvetNormals(g);
    checkNormals(g);
    for (const value of [0, 0.25, 0.8, 1, 0.75, 0.3, 0]) {
      assert(cover.update(chest, value, 1 / 30));
      checkNormals(g);
    }
    const before = g.attributes.normal.version;
    assert.equal(cover.update(chest, 1, 0), false);
    assert.equal(g.attributes.normal.version, before);
    cover.reset();
    assert.equal(g.attributes.normal.version, before + 1);
    assert(rest.every((value, i) => value === p.array[i]));
    checkNormals(g);
    t.diagnostic(id + " " + p.count + " vertices, " + g.index.count / 3 + " triangles, max absolute difference 0");
  }
});
