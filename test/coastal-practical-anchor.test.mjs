import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { PRACTICAL_SOURCES, practicalSourcesFor, createWarmPracticals } from "../assets/js/home-scene/warm-practicals.mjs";
import { roomLightSources } from "../assets/js/home-scene/light-installations.mjs";
import { createStaticLightField, staticLightRegions } from "../assets/js/home-scene/static-light-field.mjs";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";

test("the lounge bulb sits inside the shipped paper globe and the west lamp stands beside the olive", async () => {
  const base = new URL("../assets/models/home/", import.meta.url);
  const config = JSON.parse(readFileSync(new URL("manifest.json", base)));
  const sources = practicalSourcesFor(config);
  const source = (id) => sources.find((lamp) => lamp.id === id);
  const bulb = new THREE.Vector3(...source("lounge").position);
  const room = await nativeHouseGeometry("room-lounge.glb", config, base);
  const globe = new THREE.Box3();
  const v = new THREE.Vector3();
  room.traverse((mesh) => {
    if (mesh.material?.name !== "washi lantern paper") return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (v.x > 0) continue; // The reading light shares this batch.
      globe.expandByPoint(v);
      assert.ok(v.distanceTo(bulb) <= source("lounge").emitterRadius);
    }
  });
  assert.ok(!globe.isEmpty() && globe.getCenter(v).distanceTo(bulb) < 0.01);

  const kitchen = await nativeHouseGeometry("room-kitchen.glb", config, base);
  const [x, y, z] = source("terrace-west").position;
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  // Check the topmost surface under the centre and rim of the brass foot.
  for (let i = 0; i <= 48; i++) {
    const angle = (i * Math.PI) / 24;
    const radius = i === 48 ? 0 : 0.135;
    ray.set(v.set(x + radius * Math.cos(angle), y + 0.16, z + radius * Math.sin(angle)), down);
    const [hit] = ray.intersectObject(kitchen);
    assert.equal(hit?.object.material.name, "pale oak");
    assert.ok(Math.abs(hit.point.y - (y - 0.1675)) < 0.001);
  }
});

const position = [-5.770000457763672, 2.330000162124634, 5.950000524520874];
const region = { min: [-8.53, 1.45, 3.3], max: [-5.15, 5.25, 8.62] };
const fixture = () => ({ id: "sleep", lightRegion: structuredClone(region), practicalSource: { position: [...position], emitterRadius: 0.2 } });

test("the native sleep anchor is already world-space and changes only that fixture's position and radius", () => {
  const legacy = { retreat: { setbackMetres: 8, workstationNativeTranslation: [-10.4, 6.7, -2.6] } };
  const config = { ...legacy, rooms: [fixture(), { id: "study", practicalSource: { position: [999, 999, 999] } }] };
  const baseline = practicalSourcesFor(legacy);
  const actual = practicalSourcesFor(config);
  assert.equal(actual.length, baseline.length);
  for (let i = 0; i < baseline.length; i++) {
    if (actual[i].id !== "sleep") assert.deepEqual(actual[i], baseline[i]);
    else assert.deepEqual(actual[i], { ...baseline[i], position, emitterRadius: 0.2 });
  }
  actual.find((source) => source.id === "sleep").position[0] = 0;
  assert.deepEqual(config.rooms[0].practicalSource.position, position);
  assert.deepEqual(practicalSourcesFor({}), PRACTICAL_SOURCES);
});

test("a supplied native sleep anchor must be finite, small, and contained by its room cage", () => {
  for (const update of [
    { practicalSource: false },
    { practicalSource: { position: [NaN, 2.33, 5.95], emitterRadius: 0.2 } },
    { practicalSource: { position: [1, 2], emitterRadius: 0.2 } },
    { practicalSource: { position: [-4.13, 3.47, 10.47], emitterRadius: 0.2 } },
    { practicalSource: { position, emitterRadius: 0 } },
    { practicalSource: { position, emitterRadius: Infinity } },
    { practicalSource: { position, emitterRadius: 0.251 } },
    { lightRegion: { min: region.max, max: region.min } },
    { lightRegion: null },
  ])
    assert.throws(() => practicalSourcesFor({ rooms: [{ ...fixture(), ...update }] }), RangeError);
  assert.deepEqual(practicalSourcesFor({ rooms: [{ id: "sleep" }] }), PRACTICAL_SOURCES);
});

test("the delivered native lamp uses the same point-light counts, routine powers, and emitter budgets", () => {
  const config = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  const baseline = practicalSourcesFor(config);
  Object.assign(
    config.rooms.find((room) => room.id === "sleep"),
    fixture()
  );
  const actual = practicalSourcesFor(config);
  const before = createWarmPracticals(new THREE.Scene(), (material) => material, { sources: baseline });
  const after = createWarmPracticals(new THREE.Scene(), (material) => material, { sources: actual });
  const field = createStaticLightField({ regions: staticLightRegions(config), practicalSources: [...actual, ...roomLightSources(config)] });
  try {
    assert.equal(field.evidence().regions.length, 16);
    assert.equal(field.evidence().probes.length, 128);
    assert.equal(field.evidence().practicalEnergy.length, 28);
    assert.equal(after.lights.length, before.lights.length);
    assert.deepEqual(after.lights[1].position.toArray(), position);
    for (const daylight of [0, 1]) {
      for (const minute of [360, 600, 1200]) {
        const routine = {
          minute,
          id: "sleep",
          schedule: [
            [0, "sleep"],
            [480, "breakfast"],
          ],
        };
        before.update(daylight, routine);
        after.update(daylight, routine);
        assert.deepEqual(after.evidence().levels, before.evidence().levels);
        assert.deepEqual(
          after.lights.map((light) => light.intensity),
          before.lights.map((light) => light.intensity)
        );
        assert.deepEqual(
          after.lights.map((light) => light.distance),
          before.lights.map((light) => light.distance)
        );
      }
    }
  } finally {
    before.dispose();
    after.dispose();
    field.dispose();
  }
});

test("only the native bedside diffuser follows the existing sleep power, including a style-material replacement", () => {
  const room = new THREE.Group();
  const geometry = new THREE.SphereGeometry(0.14, 8, 6);
  const material = new THREE.MeshStandardMaterial({ name: "sleep bedside linen diffuser", emissiveIntensity: 0, roughness: 0.65 });
  material.userData.practicalSourceId = "sleep";
  const globe = new THREE.Mesh(geometry, material);
  const mattress = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: "linen", emissiveIntensity: 0 }));
  const wrongRole = new THREE.Mesh(geometry, material.clone());
  wrongRole.material.userData.practicalSourceId = "study";
  room.add(globe, mattress, wrongRole);
  const lamps = createWarmPracticals(new THREE.Scene());
  const before = { positions: room.children.map((mesh) => mesh.position.toArray()), color: material.color.toArray(), roughness: material.roughness };
  let replacement;
  try {
    assert.equal(lamps.bindModel(room), 1);
    assert.equal(lamps.bindModel(room), 1);
    assert.equal(lamps.evidence().nativeDiffuserMeshes, 1);
    for (const minute of [360, 600, 1200]) {
      lamps.update(0, {
        minute,
        id: "sleep",
        schedule: [
          [0, "sleep"],
          [480, "breakfast"],
        ],
      });
      const power = lamps.evidence().sources[1].intensity;
      assert.ok(Math.abs(globe.material.emissiveIntensity - (0.65 * power) / PRACTICAL_SOURCES[1].night) < 1e-12);
      assert.equal(mattress.material.emissiveIntensity, 0);
      assert.equal(wrongRole.material.emissiveIntensity, 0);
      assert.deepEqual(material.color.toArray(), before.color);
      assert.equal(material.roughness, before.roughness);
      assert.deepEqual(
        room.children.map((mesh) => mesh.position.toArray()),
        before.positions
      );
    }
    replacement = material.clone();
    replacement.emissiveIntensity = 0;
    globe.material = replacement;
    lamps.update(1, {
      minute: 600,
      id: "work",
      schedule: [
        [0, "sleep"],
        [480, "breakfast"],
      ],
    });
    assert.ok(replacement.emissiveIntensity > 0);
    assert.equal(mattress.material.emissiveIntensity, 0);
    assert.equal(lamps.lights.length, PRACTICAL_SOURCES.length);
  } finally {
    lamps.dispose();
    geometry.dispose();
    material.dispose();
    mattress.material.dispose();
    wrongRole.material.dispose();
    replacement?.dispose();
  }
});

test("the bedside shade keeps the linen UVs and its own light profile through relighting and disposal", () => {
  const material = new THREE.MeshStandardMaterial({ name: "sleep bedside linen diffuser" });
  material.userData.practicalSourceId = "sleep";
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 12).scale(1, 0.19 / 0.14, 1).translate(0, 0.4, 0), material);
  const { geometry } = mesh;
  const uv = geometry.attributes.uv.array.slice();
  const lamps = createWarmPracticals(new THREE.Scene());
  lamps.bindModel(mesh);
  const profile = material.emissiveMap;
  assert.equal(profile.channel, 1);
  assert.equal(profile.generateMipmaps, true);
  const samples = profile.image.data;
  assert.ok(samples[128 * 4] > 2 * samples[0], "the middle lets more light through than the cap");
  assert.ok(Math.abs(samples.at(-4) - samples[0]) < 2);
  assert.equal(geometry.attributes.uv1.count, geometry.attributes.position.count);
  assert.deepEqual(geometry.attributes.uv.array, uv);
  const version = material.version;
  const schedule = [
    [0, "sleep"],
    [480, "breakfast"],
  ];
  const light = (minute) => {
    lamps.update(0, { minute, id: "sleep", schedule });
    return material.emissiveIntensity * material.emissive.r;
  };
  const day = light(600),
    sleeping = light(360),
    wake = light(480);
  assert.ok(day > 0 && day < sleeping && sleeping < wake);
  assert.equal(light(480), wake);
  assert.equal(material.version, version, "no shader recompile on dimmer changes");
  mesh.material = material.clone();
  mesh.material.emissiveMap = null;
  lamps.bindModel(mesh);
  assert.equal(mesh.material.emissiveMap, profile);
  let releases = 0;
  profile.addEventListener("dispose", () => releases++);
  lamps.dispose();
  assert.equal(releases, 1);
  assert.equal(material.emissiveMap, null);
  assert.equal(mesh.material.emissiveMap, null);
  assert.equal(geometry.attributes.uv1, undefined);
  assert.deepEqual(geometry.attributes.uv.array, uv);
  geometry.dispose();
  material.dispose();
  mesh.material.dispose();
});

test("the shade preserves an authored second UV set or emission map", () => {
  const lamps = createWarmPracticals(new THREE.Scene());
  for (const channel of ["uv1", "map"]) {
    const geometry = new THREE.SphereGeometry();
    const material = new THREE.MeshStandardMaterial({ name: "sleep bedside linen diffuser" });
    material.userData.practicalSourceId = "sleep";
    if (channel === "uv1") geometry.setAttribute("uv1", geometry.getAttribute("uv").clone());
    else material.emissiveMap = new THREE.Texture();
    const secondary = geometry.attributes.uv1,
      map = material.emissiveMap;
    lamps.bindModel(new THREE.Mesh(geometry, material));
    assert.equal(geometry.attributes.uv1, secondary);
    assert.equal(material.emissiveMap, map);
    material.dispose();
    geometry.dispose();
    map?.dispose();
  }
  lamps.dispose();
});
