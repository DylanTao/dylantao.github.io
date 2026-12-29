import * as T from "../../../../assets/js/three.module.min.js";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { nativeHouseGeometry } from "../../../../test/helpers/coastal-native-geometry.mjs";
import { fitTerraceTracks } from "../../../../assets/js/home-scene/terrace-tracks.mjs";

const home = new URL("../../../../assets/models/home/", import.meta.url);
const m = JSON.parse(readFileSync(new URL("manifest.json", home)));
const shell = await nativeHouseGeometry(m.shell, m, home);
if (!fitTerraceTracks(shell)) throw Error("Unexpected facade");
for (const { node } of m.facade.doors) {
  const door = shell.getObjectByName(node);
  door.position.x += door.userData.slideX;
}
shell.updateMatrixWorld(true);
const parts = [];
shell.traverse((o) => {
  if (!o.isMesh || !(o.name.startsWith("core_facade__dark_bronze") || (o.parent.userData.facadeDoor && o.material.name === "dark bronze"))) return;
  const {
    index,
    attributes: { position },
  } = o.geometry;
  const ps = [],
    fs = [];
  for (let i = 0; i < position.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
    ps.push([v.x, -v.z, v.y]);
  }
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    fs.push(o.matrixWorld.determinant() < 0 ? triangle.reverse() : triangle);
  }
  parts.push([o.name, ps, fs]);
});
if (parts.length !== 3) throw Error(parts.map((p) => p[0]).join(","));
writeFileSync(join(process.argv[2], "tracks.json"), JSON.stringify(parts));
