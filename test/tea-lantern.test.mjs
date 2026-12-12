import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { ORBIT_DIRECTION, standingYaw } from "../assets/js/home-scene/camera.mjs";
import { createTeaLantern, lanternGeometries } from "../assets/js/home-scene/tea-lantern.mjs";
import { TABLE, teaSetParts } from "../assets/js/home-scene/tea-set.mjs";
import { WALK } from "../assets/js/home-scene/walk-controls.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
const lamp = manifest.installationPoints.find((p) => p.id === "tea-garden-lantern");
const material = (color, options) => new THREE.MeshStandardMaterial({ color, ...options });

test("the shade encloses the lamp, clears the tray and keeps its hoops on the stand", () => {
  const { shade, bamboo } = lanternGeometries();
  shade.computeBoundingBox();
  bamboo.computeBoundingBox();
  const box = shade.boundingBox;
  assert.ok(box.containsPoint(new THREE.Vector3()));
  const diffuse = shade.attributes.color;
  assert.equal(diffuse.count, shade.attributes.position.count);
  assert.ok(diffuse.normalized && diffuse.array.every((v) => v === 255), "the unlit shade keeps the paper's diffuse colour");
  assert.ok(Math.abs(bamboo.boundingBox.min.y + lamp.position[1] + 0.522) < 1e-6);
  assert.ok(box.max.x + lamp.position[0] < TABLE.x - TABLE.radius);
  assert.ok((shade.index.count + bamboo.index.count) / 3 < 3200);
  for (const geometry of [shade, bamboo]) {
    const p = geometry.attributes.position;
    const face = new THREE.Triangle();
    const indices = geometry.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      face.setFromAttributeAndIndices(p, indices[i], indices[i + 1], indices[i + 2]);
      assert.ok(face.getArea() > 1e-9);
    }
    geometry.dispose();
  }
});

test("the lantern gives the full beam to the opening and a softer glow to the paper", () => {
  const { bamboo, shade } = lanternGeometries();
  const p = bamboo.attributes.position;
  let aperture = 0;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
    aperture = Math.max(aperture, v.y);
  }
  assert.deepEqual(lamp.cone.slice(0, 3), [0, 1, 0]);
  assert.ok(Math.abs(lamp.cone[3] - aperture) < 0.001, "the cone clears the inside of the top collar");
  assert.ok(lamp.shadeTransmission > 0 && lamp.shadeTransmission < 1);
  assert.ok(Math.abs(lamp.intensity * lamp.shadeTransmission - 2.4) < 0.01, "keep the original side light on the cups");
  bamboo.dispose();
  shade.dispose();
});

test("the stand keeps the table in the same batch and returns the original meshes and scheduled paper on unload", () => {
  const room = new THREE.Group();
  const origin = new THREE.Vector3(...lamp.position);
  const add = (name, geometry) => {
    const mesh = new THREE.Mesh(geometry, material(0xffffff));
    mesh.name = THREE.PropertyBinding.sanitizeNodeName(`kitchen_garden__${name}`);
    mesh.position.copy(origin);
    room.add(mesh);
    return mesh;
  };
  const old = add("garden lantern paper", new THREE.BoxGeometry(0.2, 0.342, 0.2));
  old.material.emissive.set(0xcb9561);
  const initial = old.material.emissive.clone();
  // One tall post, the upper stretcher and the table foot, in shared local coordinates.
  const positions = [
    0.1, -0.57, 0, 0.12, -0.57, 0, 0.1, 0.209, 0, 0, 0.18, 0, 0.1, 0.18, 0, 0, 0.18, 0.1, 0.5, -0.5, 0, 0.5, -0.36, 0, 0.6, -0.36, 0,
  ];
  const batch = new THREE.BufferGeometry();
  batch.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  batch.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const frame = add("honey ash", batch);
  const lantern = createTeaLantern({ room, material });
  assert.ok(!old.visible && !frame.visible);
  assert.equal(frame.geometry, batch);
  const stand = lantern.group.getObjectByName("tea-garden-ash-stand").geometry;
  assert.deepEqual([...stand.index.array], [0, 1, 2, 6, 7, 8]);
  assert.ok(Math.abs(stand.attributes.position.getY(2) + 0.173) < 1e-6);
  assert.deepEqual(stand.attributes.position.array.slice(-9), batch.attributes.position.array.slice(-9));
  const shade = lantern.group.getObjectByName("tea-garden-lantern-paper");
  assert.equal(shade.material, old.material);
  assert.ok(shade.getWorldPosition(new THREE.Vector3()).distanceTo(origin) < 1e-6);
  assert.ok(lantern.group.children.every((m) => m.userData.dynamic && m.userData.walk === "through"));
  const map = shade.material.emissiveMap;
  const data = map.image.data;
  assert.ok(data[0] < data[data.length / 2], "the gathered ends transmit less light");
  let disposed = false;
  map.addEventListener("dispose", () => (disposed = true));
  lantern.dispose();
  assert.ok(disposed && old.visible && frame.visible && !lantern.group.parent);
  assert.ok(old.material.emissive.equals(initial));
  assert.equal(old.material.emissiveMap, null);
});

test("the Tea garden arrival shows the lamp, pot and both cups above the controls from the walk landing", () => {
  const place = manifest.walk.places["tea-garden"];
  const parts = teaSetParts();
  for (const aspect of [1.44, 1.6, 0.75, 0.39]) {
    const camera = new THREE.PerspectiveCamera(place.fov, aspect, 0.01, 50);
    camera.position.fromArray(place.position);
    camera.position.y += WALK.eyeHeight;
    camera.lookAt(camera.position.clone().add(new THREE.Vector3(...ORBIT_DIRECTION(standingYaw(place, aspect), place.pitch))));
    camera.updateMatrixWorld();
    const project = (p) => new THREE.Vector3(...p).project(camera);
    const light = project(lamp.position);
    const tea = [parts.pot, ...parts.cups].map((p) => project([TABLE.x + p.x, TABLE.top + p.y, TABLE.z + p.z]));
    for (const p of [light, ...tea]) {
      assert.ok(p.z < 1 && p.z > -1 && Math.abs(p.x) < 0.89 && p.y > -0.68 && p.y < 0.9, `${aspect}: ${p.toArray()}`);
    }
    assert.ok(light.y < tea[0].y && light.x < tea[0].x);
  }
});
