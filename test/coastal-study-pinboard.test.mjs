import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadNativeHouseModel, THREE } from "./helpers/coastal-native-avatar.mjs";

const cfg = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const [shell, study, library] = await Promise.all(
  [cfg.shell, "room-study.glb", "room-library.glb"].map(async (file) => {
    const { scene } = await loadNativeHouseModel(file, cfg);
    scene.updateMatrixWorld(true);
    return scene;
  })
);
const track = study.getObjectByName("study__pale_oak"),
  paper = study.getObjectByName("study__sketch_paper"),
  brass = library.getObjectByName("library_refined_hearth__brushed_brass");
const wall = [];
shell.traverse((item) => {
  if (item.isMesh && item.name.startsWith("core_retreat_library__chalk_limestone")) wall.push(item);
});
for (const mesh of [track, paper, brass, ...wall]) mesh.material.side = THREE.DoubleSide;
const cast = (position, dir, objects) =>
  new THREE.Raycaster(new THREE.Vector3(...position), new THREE.Vector3(...dir), 0, 1).intersectObjects(objects, false);

test("both oak rails land on limestone, and the brass fitting stands on the top rail", () => {
  for (const y of [1.57, 2.07])
    for (const z of [4.15, 4.74]) {
      const along = (mesh) => cast([-11.9, y, z], [-1, 0, 0], mesh);
      const [, back] = along([track]);
      const [surface] = along(wall);
      assert.ok(Math.abs(surface.point.x - back.point.x) < 0.002, `rail at ${y}, ${z}`);
    }
  for (const z of [4.26, 4.64]) {
    const down = (object) => cast([-12.535, 2.14, z], [0, -1, 0], [object])[0].point.y;
    assert.ok(Math.abs(down(track) - down(brass)) < 0.002);
  }
  assert.equal(cast([-11.9, 1.45, 3.95], [-1, 0, 0], [brass]).length, 0, "no loose stem beside the fireplace");
});
test("all six pinned studies have distinct, upright ink on the paper faces", () => {
  const map = paper.material.map;
  const { width, height, data } = map.image;
  const cells = new Set();
  for (const [z, y, h] of [
    [4.7, 1.92, 0.12],
    [4.5, 1.94, 0.16],
    [4.28, 1.91, 0.13],
    [4.65, 1.7, 0.11],
    [4.4, 1.72, 0.13],
    [4.2, 1.69, 0.1],
  ]) {
    const hit = (a, b, mesh = paper) => cast([-12.1, a, b], [-1, 0, 0], [mesh])[0];
    const center = hit(y, z).uv;
    assert.ok(hit(y + 0.017, z).uv.y < center.y && hit(y, z - 0.017).uv.x > center.x, "glTF texture origin at top left");
    const col = Math.floor(center.x * 3),
      row = Math.floor(center.y * 2);
    cells.add(3 * row + col);
    const tack = hit(y + h / 2 - 0.016, z, brass);
    assert.ok(tack && tack.distance < hit(y, z).distance && hit(y, z).distance - tack.distance < 0.006);
    let ink = 0;
    for (let b = (row * height) / 2; b < ((row + 1) * height) / 2; b++)
      for (let a = (col * width) / 3; a < ((col + 1) * width) / 3; a++) if (data[(b * width + a) * 4] < 168) ink++;
    assert.ok(ink > (width * height) / 600, "at least one percent ink in each drawing");
  }
  assert.equal(cells.size, 6);
});
