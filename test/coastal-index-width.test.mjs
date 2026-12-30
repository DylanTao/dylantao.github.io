import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { compactFreshModelIndices, configureStaticModelIndices } from "../assets/js/home-scene/static-triangle-index.mjs";
import { joinBeachSand, joinShoreStones, seatShorePortal, seatTidePools, settleNorthCap, fitPoolRims } from "../assets/js/home-scene/north-cap.mjs";
import { fitTerraceTracks } from "../assets/js/home-scene/terrace-tracks.mjs";
import { shadeIceplant } from "../assets/js/home-scene/iceplant.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));

test("fresh Draco buffers respect WebGL 2's fixed restart index and skip mutable or invalid data", () => {
  for (const [positions, numbers, mutable, lower] of [
    [65535, [0, 2, 65534], false, true],
    [65536, [0, 2, 65535], false, false],
    [65537, [0, 2, 65536], false, false],
    [3, [0, 2, 3], false, false],
    [3, [0, 2, 1], true, false],
  ]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions * 3), 3));
    const index = new THREE.BufferAttribute(new Uint32Array(numbers), 1);
    if (mutable) index.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(index);
    const root = new THREE.Group();
    root.add(new THREE.Mesh(g), new THREE.Mesh(g));
    assert.equal(compactFreshModelIndices(root), lower ? 6 : 0);
    assert.equal(g.index, index);
    assert.deepEqual([...index.array], numbers);
    assert.equal(index.array.BYTES_PER_ELEMENT, lower ? 2 : 4);
    assert.equal(compactFreshModelIndices(root), 0);
  }
});

for (const key of ["coast", "shell", "flora"]) {
  test("index width preserves every post-fit triangle and vertex attribute in " + manifest[key], async (t) => {
    const { scene } = await loadNativeModel(manifest[key]);
    if (key === "shell") {
      assert(fitTerraceTracks(scene));
      assert(seatShorePortal(scene));
    } else if (key === "coast") {
      settleNorthCap(scene);
      joinShoreStones(scene);
      joinBeachSand(scene);
      assert(seatTidePools(scene));
      assert(fitPoolRims(scene, manifest.terrain.tidePools));
    } else {
      assert(shadeIceplant(scene.getObjectByName("core_flora_red_iceplant"), new THREE.Texture()));
    }
    scene.updateMatrixWorld(true);
    const source = new Map();
    const originals = new Map();
    let bytes = 0;
    let maxIndex = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      originals.set(o, g);
      if (source.has(g)) return;
      const { index } = g;
      assert(index.array instanceof Uint32Array);
      bytes += index.count * 2;
      for (const k of index.array) maxIndex = Math.max(maxIndex, k);
      source.set(g, { index, data: index.array, version: index.version, attributes: { ...g.attributes }, groups: structuredClone(g.groups) });
    });
    assert(bytes > 0);
    assert.equal(compactFreshModelIndices(scene), bytes);
    assert.equal(compactFreshModelIndices(scene), 0);
    for (const [geometry, before] of source) {
      assert.equal(geometry.index, before.index);
      assert.equal(geometry.index.version, before.version);
      assert(geometry.index.array instanceof Uint16Array);
      assert.deepEqual(new Uint32Array(geometry.index.array), before.data);
      assert.deepEqual(geometry.groups, before.groups);
      for (const [name, a] of Object.entries(before.attributes)) assert.equal(geometry.attributes[name], a);
    }
    configureStaticModelIndices(scene, "realistic");
    const controls = new Set();
    for (const [o, g] of originals)
      if (o.geometry !== g) {
        assert(o.geometry.index.array instanceof Uint16Array);
        controls.add(o.geometry);
      }
    configureStaticModelIndices(scene, "ink");
    for (const [o, g] of originals) assert.equal(o.geometry, g);
    const disposed = new Set();
    for (const g of controls) g.addEventListener("dispose", () => disposed.add(g));
    for (const g of source.keys()) g.dispose();
    assert.equal(disposed.size, controls.size);
    assert(controls.size > 0);
    t.diagnostic(
      JSON.stringify({ key, objects: originals.size, geometries: source.size, indices: bytes / 2, maxIndex, bytes, controls: controls.size })
    );
  });
}
