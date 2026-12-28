import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createGlazing, glaze } from "../assets/js/home-scene/glazing.mjs";
import { walkKind } from "../assets/js/home-scene/colliders.mjs";
import { createLightInstallations, lineIrradiance } from "../assets/js/home-scene/light-installations.mjs";

const config = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const source = config.installationLines.find((l) => l.id === "entry-b-apron-wash");
const up = new THREE.Vector3(0, 1, 0);

test("the four canopy leaves carry a filtered grain without moving the glass or changing the other windows", async () => {
  const { scene } = await loadNativeModel("detail-entry-art.glb");
  const pane = scene.getObjectByName("core_entry_leaf_laminated_glass__facade_low-iron_glass");
  const base = createGlazing();
  const g = pane.geometry;
  const original = g.clone();
  const bounds = new THREE.Box3().setFromObject(pane);
  glaze(pane, base);
  assert.equal(pane.geometry, g);
  for (const name of ["position", "normal"]) assert.deepEqual(g.attributes[name].array, original.attributes[name].array);
  assert.deepEqual(g.index.array, original.index.array);
  assert.deepEqual(new THREE.Box3().setFromObject(pane), bounds);
  const { leafSheet, position } = g.attributes;
  assert.equal(leafSheet.count, position.count);
  const centres = new Set();
  for (let i = 0; i < leafSheet.count; i++) {
    const u = leafSheet.getX(i),
      v = leafSheet.getY(i);
    assert.ok(Math.hypot(u, v) < 1.003);
    const j = Math.round((31.8 - position.getZ(i) - v * 0.92) / 1.3);
    assert.ok(Math.abs(position.getZ(i) - (31.8 - 1.3 * j - 0.92 * v)) < 0.0001);
    if (Math.hypot(u, v) < 0.001) centres.add(j);
  }
  assert.deepEqual(centres, new Set([0, 1, 2, 3]));
  const overhead = pane.material;
  assert.notEqual(base.customProgramCacheKey(), overhead.customProgramCacheKey());
  assert.equal(pane.castShadow, false);
  assert.equal(pane.userData.noVolumeDepth, true);
  assert.equal(walkKind(pane), "solid");
  assert.equal(overhead.transmission, 0);
  assert.equal(overhead.depthWrite, false);
  const compile = (m) => {
    const shader = { ...THREE.ShaderLib.physical, uniforms: {} };
    m.onBeforeCompile(shader);
    return shader;
  };
  const shader = compile(overhead);
  assert.match(shader.vertexShader, /vLeafSheet=leafSheet/);
  assert.match(shader.fragmentShader, /fwidth\(period\)/);
  assert.doesNotMatch(compile(base).fragmentShader, /leafStrip/);
  const other = new THREE.Mesh(original);
  glaze(other, base);
  assert.equal(other.material, base);
  assert.equal(other.geometry.attributes.leafSheet, undefined);
  other.name = pane.name;
  other.geometry.attributes.position.setY(0, 0);
  glaze(other, base);
  assert.equal(other.material, base, "an unfamiliar canopy falls back to clear glass");
  assert.equal(other.geometry.attributes.leafSheet, undefined);
  let releases = 0;
  overhead.addEventListener("dispose", () => releases++);
  glaze(pane, base);
  assert.equal(pane.material, overhead);
  assert.equal(g.attributes.leafSheet, leafSheet);
  base.dispose();
  assert.equal(releases, 1);
});

test("the entrance diffuser follows the tilted bronze rim, clear of the rain glass", async (t) => {
  const lights = createLightInstallations(config);
  t.after(() => lights.dispose());
  const lens = lights.root.getObjectByName("Entrance canopy diffuser");
  assert.ok(lens);
  const { scene } = await loadNativeModel("detail-entry-art.glb");
  scene.updateMatrixWorld(true);
  const rim = scene.getObjectByName("core_entry_leaf_rims__dark_bronze");
  const glass = scene.getObjectByName("core_entry_leaf_laminated_glass__facade_low-iron_glass");
  assert.ok(rim && glass);
  for (const mesh of [rim, glass]) mesh.material.side = THREE.DoubleSide;
  lens.updateMatrixWorld();
  const { position, normal } = lens.geometry.attributes;
  assert.equal(position.count, 4);
  const v = (i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(lens.matrixWorld);
  for (const i of [0, 1, 2, 3]) assert.ok(normal.getY(i) < -0.99);
  for (let i = 0; i <= 8; i++) {
    const a = v(0).lerp(v(1), i / 8),
      b = v(2).lerp(v(3), i / 8);
    for (const j of [0, 0.5, 1]) {
      const ray = new THREE.Raycaster(a.clone().lerp(b, j), up, 0, 0.04);
      const hits = ray.intersectObjects([rim, glass], false);
      assert.equal(hits[0]?.object.name, rim.name);
      assert.ok(hits[0].distance > 0.001 && hits[0].distance < 0.005);
      // The glass ends at the rim centre. The outside lip has bronze alone.
      const pane = hits.find((h) => h.object === glass);
      if (ray.ray.origin.z < 32.715) assert.ok(pane);
      if (pane) assert.ok(pane.distance > hits[0].distance);
    }
  }
  lights.update({ minute: 14 * 60, daylight: 1, activity: "work" });
  assert.equal(lens.visible, false);
  lights.update({ minute: 21 * 60, daylight: 0, activity: "lounge" });
  assert.equal(lens.visible, false, "no light floating ahead of the canopy download");
  scene.visible = false;
  lights.bindModel(scene);
  lights.tick(0, false);
  assert.equal(lens.visible, false);
  scene.visible = true;
  lights.tick(0, false);
  assert.equal(lens.visible, true);
  assert.equal(lights.levels.steps, 0.45);
  assert.equal(lens.material.emissiveIntensity, 3 * 0.45);
});

test("the canopy light fades across the apron and stays inside its receiving area", (t) => {
  const scene = { terrace: {}, entrance: { straightDescent: true }, navigation: { stairs: [] }, installationLines: [source] };
  const lights = createLightInstallations(scene);
  t.after(() => lights.dispose());
  lights.update({ minute: 21 * 60, daylight: 0, activity: "lounge" });
  const line = lights.lines.find((l) => l.source === source.id);
  const index = lights.lines.indexOf(line);
  assert.ok(index >= 0);
  const low = lights.uniforms.installLineMin.value;
  for (const [i, l] of lights.lines.entries()) {
    assert.deepEqual([...low.slice(i * 4, i * 4 + 4)], [...l.region.min.toArray(), l.edgeFade ?? 0].map(Math.fround));
  }
  const point = new THREE.Vector3(-0.1, 8.3, 32.38);
  const expected = (p) => source.intensity * 0.45 * lineIrradiance(p, up, line.a, line.b);
  const energy = (p) => lights.irradianceAt(p, up).r;
  assert.ok(energy(point) > 0.1);
  assert.ok(Math.abs(energy(point) - expected(point)) < 1e-6);
  point.z = line.region.max.z - line.edgeFade * 0.5;
  assert.ok(Math.abs(energy(point) - expected(point) * 0.5) < 1e-6);
  point.z = line.region.max.z;
  assert.equal(energy(point), 0);
  point.z += 0.02;
  assert.equal(energy(point), 0);
  assert.throws(() => createLightInstallations({ ...scene, installationLines: [{ ...source, edgeFade: -1 }] }), /Invalid installation edge fade/);
});
