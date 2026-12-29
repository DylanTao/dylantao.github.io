import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createWarmPracticals, practicalSourcesFor } from "../assets/js/home-scene/warm-practicals.mjs";
import { thermalSurface } from "../assets/js/home-scene/deferred/thermal-world.mjs";

const sources = practicalSourcesFor(JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))));

test("only the study's 32-sided shade leaves the common linen batch", async () => {
  const { scene } = await loadNativeModel("room-study.glb");
  const linen = scene.getObjectByName("study__linen"),
    geometry = linen.geometry;
  const original = geometry.index;
  const room = new THREE.Scene();
  const rig = createWarmPracticals(room, undefined, { sources });
  const light = rig.sources.find((s) => s.id === "study").light;
  scene.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const radius = (i) => point.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(linen.matrixWorld).sub(light.position).length();
  const outside = [...original.array].filter((i) => radius(i) > 0.15);
  rig.bindStudy(scene);
  rig.bindStudy(scene);
  assert.deepEqual([...geometry.index.array], outside, "all of the rug, books and ceramics keep their indices");
  const shade = scene.getObjectByName("Study task lamp");
  assert.equal(shade.getWorldPosition(point).distanceTo(light.position), 0);
  assert.equal(shade.material.transparent, false);
  assert.equal(rig.evidence().fixtureDraws, 3);
  assert.equal(shade.material.emissiveMap.image.data.byteLength, 8);
  assert.equal(shade.geometry.index.count / 3, 1316);
  assert.ok(shade.userData.fixedMaterial);
  assert.equal(thermalSurface(shade, shade.material).temperature[0], 1.5);
  const mesh = shade.geometry;
  mesh.computeBoundingBox();
  const box = mesh.boundingBox;
  assert.ok(Math.abs(box.max.x - 0.13) < 0.0001 && Math.abs(box.min.y + 0.052) < 0.0001);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.05, 0.1, 0).add(light.position), new THREE.Vector3(0, -1, 0));
  assert.equal(ray.intersectObject(shade, false).length, 0, "light can pass through the opening beside the socket");
  const { material } = shade;
  const intensity = () => material.emissiveIntensity;
  rig.update(1, { id: "work", minute: 960 });
  const day = intensity();
  assert.ok(day > 0);
  rig.update(0, { id: "coding", minute: 60 }, null, { ease: true });
  assert.equal(intensity(), day);
  rig.settle(0.05);
  const dimming = intensity();
  assert.ok(dimming > day);
  rig.update(0, { id: "coding", minute: 60 });
  assert.ok(intensity() > dimming);
  const night = intensity();
  rig.update(0, { id: "sleep", minute: 180 });
  assert.ok(intensity() > day && intensity() < night);
  const freed = [];
  for (const resource of [material, mesh, material.emissiveMap]) resource.addEventListener("dispose", () => freed.push(resource));
  rig.dispose();
  assert.equal(freed.length, 3);
});

test("a moved emitter leaves the native geometry intact", async () => {
  const { scene } = await loadNativeModel("room-study.glb");
  const original = scene.getObjectByName("study__linen").geometry.index;
  const rig = createWarmPracticals(new THREE.Scene(), undefined, { sources });
  rig.sources.find((s) => s.id === "study").light.position.y += 0.01;
  rig.bindStudy(scene);
  assert.equal(scene.getObjectByName("Study task lamp"), undefined);
  assert.equal(scene.getObjectByName("study__linen").geometry.index, original);
  rig.dispose();
});
