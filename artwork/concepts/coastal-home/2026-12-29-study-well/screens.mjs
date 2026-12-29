// Run from the repository root. Check first-surface reflections of the ceiling opening.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const source = (file) => import(pathToFileURL(resolve(file)).href);
const { Vector3, Triangle, Plane, Box3 } = await source("assets/js/three.module.min.js");
const { nativeHouseGeometry } = await source("test/helpers/coastal-native-geometry.mjs");
const manifest = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const chair = manifest.furniture.find((item) => item.id === "study-aeron");
const room = await nativeHouseGeometry("room-study.glb", manifest);
const { geometry: glass, matrixWorld: model } = room.getObjectByName("study__monitor screen glass primitive 0");
const vertex = (i) => new Vector3().fromBufferAttribute(glass.attributes.position, glass.index.getX(i)).applyMatrix4(model);
const opening = new Box3(new Vector3(-10.76, 5.65, 4.94), new Vector3(-10.04, 5.65, 6.06));
const eyes = new Box3(...[-1, 1].map((s) => new Vector3(...chair.position).add(new Vector3(0.12 * s, 1.35 + 0.25 * s, 0.12 * s))));
function corners(box) {
  const v = [];
  for (const x of new Set([box.min.x, box.max.x]))
    for (const y of new Set([box.min.y, box.max.y])) for (const z of new Set([box.min.z, box.max.z])) v.push(new Vector3(x, y, z));
  return v;
}
// Reflect the eye through the face. Intersect the segment to the light with the screen plane.
function project(plane, eye, light) {
  const d = plane.distanceToPoint(eye),
    l = plane.distanceToPoint(light);
  assert(d > 0 && l > 0);
  const virtual = eye.clone().addScaledVector(plane.normal, -2 * d);
  return virtual.lerp(light, d / (d + l));
}
const faces = [];
for (let i = 0; i < glass.index.count; i += 3) {
  const tri = new Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
  const plane = tri.getPlane(new Plane());
  if (tri.getArea() < 0.02 || plane.distanceToPoint(eyes.getCenter(new Vector3())) <= 0) continue;
  const center = tri.getMidpoint(new Vector3());
  // A point source at the mirror image of the eye direction must return to the triangle centre.
  const eye = eyes.getCenter(new Vector3());
  const control = center.clone().add(center.clone().sub(eye).reflect(plane.normal));
  assert(project(plane, eye, control).distanceTo(center) < 1e-9);
  // Each coordinate of the intersection is linear-fractional in either endpoint with
  // the other fixed. With both distances positive its extrema occur at box corners.
  const lowest = Math.min(...corners(eyes).flatMap((eye) => corners(opening).map((light) => project(plane, eye, light).y)));
  const top = Math.max(tri.a.y, tri.b.y, tri.c.y);
  faces.push({ z: center.z, top, lowest });
}
assert.equal(faces.length, 6);
faces.sort((a, b) => a.z - b.z);
for (const [i, name] of ["Laptop", "Main monitor", "Side monitor"].entries()) {
  const pair = faces.slice(2 * i, 2 * i + 2);
  const top = Math.max(...pair.map((p) => p.top)),
    low = Math.min(...pair.map((p) => p.lowest));
  console.log(name, "top", top.toFixed(3), "m, lowest reflection", low.toFixed(3), "m, clearance", (low - top).toFixed(3), "m");
  assert(low > top);
}
