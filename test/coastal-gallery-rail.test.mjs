import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createLightInstallations, roomLightSources, MAX_LINES } from "../assets/js/home-scene/light-installations.mjs";
import { practicalSourcesFor } from "../assets/js/home-scene/warm-practicals.mjs";
const config = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const noon = { minute: 840, daylight: 1, activity: "lunch" };
const dusk = { minute: 1142, daylight: 0, activity: "dinner" };
function gallery(t, world = config) {
  const lights = createLightInstallations(world);
  t.after(() => lights.dispose());
  lights.update(noon);
  return lights;
}
test("the picture rail anchors to the solid strip of limestone above all three arches", async (t) => {
  const lights = gallery(t);
  const lens = lights.root.getObjectByName("Gallery opal lenses");
  const bar = lights.root.getObjectByName("Gallery picture rail");
  assert.ok(bar && lens && !bar.visible && !lens.visible);
  const { scene } = await loadNativeModel("home-shell.glb");
  scene.updateMatrixWorld(true);
  const wall = scene.getObjectByName("core_finish_corridor_niche_wall__chalk_limestone");
  assert.ok(wall);
  scene.visible = false;
  lights.bindModel(scene);
  lights.tick(0, false);
  assert.equal(bar.visible, false);
  scene.visible = true;
  lights.tick(0, false);
  assert.ok(bar.visible && lens.visible);
  const { normal, position } = lens.geometry.attributes;
  assert.equal(position.count, 12);
  const anchors = lights.lines.filter((l) => l.id === "galleryRail");
  for (const [i, line] of anchors.entries()) {
    const centre = line.a.clone().lerp(line.b, 0.5);
    for (const j of [0, 1, 2, 3]) {
      const idx = 4 * i + j;
      assert.ok(normal.getY(idx) < -0.999 && Math.abs(position.getY(idx) - line.a.y) < 1e-5);
      assert.ok(Math.abs(position.getX(idx) - (j % 2 === 0 ? line.a.x : line.b.x)) < 1e-5);
    }
    // Sample the contact patch of each support on the actual delivered wall.
    for (const dx of [-0.031, 0, 0.031])
      for (const dy of [-0.021, 0, 0.021]) {
        const origin = centre.clone().add(new THREE.Vector3(dx, 0.012 + dy, 0));
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 0, 1), 0, 0.46);
        const hit = ray.intersectObject(wall, false)[0];
        const mount = ray.intersectObject(bar, false).at(-1);
        assert.ok(hit && mount);
        assert.ok(Math.abs(hit.point.z - 9.52) < 0.001 && Math.abs(hit.point.z - (mount.point.z + 0.013)) < 0.001);
      }
  }
  assert.ok(new THREE.Box3().setFromObject(bar).min.y > 2.26);
  wall.visible = false;
  lights.tick(0, false);
  assert.ok(!bar.visible && !lens.visible);
});
test("the gallery spends its three bounce channels on the rail and keeps the recessed lights on their own dimmer", (t) => {
  const lights = gallery(t);
  const channels = roomLightSources(config);
  const rail = lights.lines.filter((l) => l.id === "galleryRail");
  assert.equal(rail.length, 3);
  assert.equal(practicalSourcesFor(config).length + channels.length, 28);
  assert.ok(!channels.some((c) => c.id.includes("corridor-niche")));
  for (const p of Object.values(lights.evidence().receiverPacks)) assert.ok(p.lines <= MAX_LINES);
  for (const [time, level] of [
    [noon, 0.72],
    [dusk, 0.84],
  ]) {
    lights.update(time);
    assert.ok(Math.abs(lights.levels.galleryRail - level) < 1e-6);
    assert.equal(lights.levels.steps, time === noon ? 0 : 0.45);
    const lens = lights.root.getObjectByName("Gallery opal lenses");
    assert.ok(Math.abs(lens.material.emissiveIntensity - 1.7 * level) < 1e-6);
    for (const l of rail) {
      const index = channels.findIndex((c) => c.id === "installation:" + l.source);
      assert.deepEqual(channels[index].position, l.a.clone().lerp(l.b, 0.5).toArray());
      assert.ok(Math.abs(lights.indirectPowers()[index] - 0.14 * 1.08 * level) < 1e-6);
    }
  }
});
test("the west jamb softens the kitchen lights without darkening the kitchen or lighting through the gallery wall", (t) => {
  const all = gallery(t);
  const original = gallery(t, { ...config, installationLines: config.installationLines.filter((l) => l.schedule !== "galleryRail") });
  const face = new THREE.Vector3(1, 0, -1).normalize(),
    toward = new THREE.Vector3(0, 0.2, -1).normalize();
  const red = (l, x, y, z, n) => l.irradianceAt(new THREE.Vector3(x, y, z), n, "gallery").r;
  for (const x of [-7.66, -6.51, -5.36]) {
    assert.ok(red(all, x, 1.6, 9.05, face) > 0.016);
    assert.ok(red(all, x, 1.6, 9.52, toward) > red(original, x, 1.6, 9.52, toward) + 0.08);
    for (const [y, z] of [
      [1.6, 9.73],
      [1.6, 8.59],
      [2.29, 9.51],
    ])
      assert.equal(red(all, x, y, z, toward), red(original, x, y, z, toward));
  }
  let last;
  for (let i = 0; i <= 100; i++) {
    const v = red(all, -5.6 + i * 0.01, 1.6, 9.05, face);
    if (i) assert.ok(Math.abs(v - last) < 0.01, "no abrupt cut across a centimetre");
    last = v;
  }
  assert.equal(last, red(original, -4.6, 1.6, 9.05, face));
  assert.ok(last > 0.2);
});
