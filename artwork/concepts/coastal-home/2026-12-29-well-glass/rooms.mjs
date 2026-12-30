// Run at the checkout root. Read the same authored route and delivered materials
// as the visitor. This check never opens a renderer.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const here = resolve("assets/js/home-scene");
const source = (name) => readFileSync(resolve(here, name), "utf8");
const { roomAt, onArrivalStair, WALK } = await import(pathToFileURL(resolve(here, "walk-controls.mjs")));
const models = resolve("assets/models/home");
const plan = JSON.parse(readFileSync(resolve(models, "manifest.json"), "utf8"));
const mirror = source("interior-reflections.mjs").match(/const MIRROR = "(.*?)"/)[1];
function hasMirror({ file }) {
  const buf = readFileSync(resolve(models, file));
  assert.equal(buf.toString("ascii", 0, 4), "glTF");
  assert.equal(buf.toString("ascii", 16, 20), "JSON");
  const model = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
  return model.meshes.some((mesh) => mesh.primitives.some((part) => model.materials[part.material]?.name === mirror));
}
const mirrors = [...plan.rooms, ...plan.streamedDetails].filter(hasMirror).map((room) => room.room || room.id);
assert.deepEqual(mirrors.sort(), ["bath-bedroom", "bath-living"]);
// Guard against applying the same inference after the render paths change.
const controller = source("controller.mjs");
assert(controller.includes('currentRoom === "outside" && labSettings.reflection'));
assert(controller.includes("interiorReflections?.update(camera, { room: currentRoom"));
assert(source("interior-reflections.mjs").includes("const record = mirrors.get(room)"));
assert.deepEqual(source("environment.mjs").match(/capture\.add\(.*\);/g), ["capture.add(sky.clone());"]);
const rows = ["station,offset_m,eye_x,eye_y,eye_z,route_foot,room,sea_enabled,room_mirror"];
for (const station of [17, 16.5, 16]) {
  const f = (station - 15) / 5,
    z = 27.6 - 2.3 * f;
  const eye = 8.25 - 1.29 * f + 0.2;
  const route = plan.walk.mainEntryRoute;
  const i = route.findIndex((p) => p[2] < z);
  const [a, b] = route.slice(i - 1, i + 1);
  const foot = a[1] + ((b[1] - a[1]) * (z - a[2])) / (b[2] - a[2]);
  for (const offset of [-0.4, 0, 0.4]) {
    const x = 0.2 + offset;
    // Test the tread itself and the raised camera used in the preceding return study.
    const room = roomAt(plan, x, z, foot);
    for (const h of [foot, eye - WALK.eyeHeight]) {
      assert(onArrivalStair(plan, x, z, h));
      assert.equal(roomAt(plan, x, z, h), room);
    }
    assert.equal(room, "lounge");
    rows.push(
      [station, offset, +x.toFixed(3), +eye.toFixed(4), +z.toFixed(4), +foot.toFixed(6), room, room === "outside", mirrors.includes(room)].join(",")
    );
  }
}
console.log({ mirrors, views: rows.length - 1 });
writeFileSync(resolve(process.argv[2], "route.csv"), rows.join("\n") + "\n");
