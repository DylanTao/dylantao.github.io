// Follow up the two archived frames without drawing. The full renderer also
// applies clipping, weather and levels of detail that this mesh check lacks.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { nativeHouseGeometry } from "../../../../test/helpers/coastal-native-geometry.mjs";
import * as T from "../../../../assets/js/three.module.min.js";

const here = import.meta.url;
const records = readFileSync(new URL("contacts.csv", here), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(","));
const caps = records.filter((row) => row[3] === "76");
assert.equal(caps.length, 63);
const home = new URL("../../../../assets/models/home/", here);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", home), "utf8"));
const geometry = (file) => nativeHouseGeometry(file, manifest, home);
const coast = await geometry(manifest.coast);
// The first primitive in coast.glb also starts the combined draw's index.
const sandstone = coast.children[0].children[0];
assert.equal(sandstone.material.name, "golden coastal sandstone");
const mesh = sandstone.geometry;
const faces = new Set(caps.flatMap((row) => [Number(row[7]), Number(row[9])]));
for (const i of faces)
  for (let j = 0; j < 3; j++) {
    const vertex = mesh.index.getX(i * 3 + j);
    const point = new T.Vector3().fromBufferAttribute(mesh.attributes.position, vertex).applyMatrix4(sandstone.matrixWorld);
    assert.equal(point.x, 76);
  }
console.log(`${faces.size} triangles at x = 76 m across ${caps.length} rays`);
const camera = new T.PerspectiveCamera(37, 16 / 9, 0.5, 200);
camera.position.set(10, -2.6, -29);
camera.lookAt(26, -3.1, -17);
camera.updateMatrixWorld(true);
const ray = new T.Raycaster();
for (const file of [manifest.hinterland.file, manifest.flora, manifest.shell]) {
  const root = await geometry(file);
  root.traverse((o) => {
    if (o.isMesh) o.material.side = T.DoubleSide;
  });
  let intercepted = 0;
  for (const row of caps) {
    const [width, x, y] = row.slice(0, 3).map(Number);
    ray.setFromCamera({ x: (2 * (x + 0.5)) / width - 1, y: 1 - (2 * (y + 0.5)) / ((width * 9) / 16) }, camera);
    ray.far = (76 - camera.position.x) / ray.ray.direction.x;
    if (ray.intersectObject(root, true).length) intercepted++;
  }
  console.log(file, intercepted, "intersections before the end cap");
}
