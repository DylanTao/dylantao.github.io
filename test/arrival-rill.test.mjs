import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createArrivalRill } from "../assets/js/home-scene/arrival-rill.mjs";
import { loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { readFileSync } from "node:fs";

function fixture() {
  const root = new THREE.Group();
  for (const name of ["arrival flowing spring water", "arrival spring rill spill"]) {
    const m = new THREE.MeshPhysicalMaterial({ name });
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m));
  }
  return root;
}
const descriptor = () => ({ origin: [0, 17.3], direction: [0.8, 0.6], speed: 0.16, depth: 0.01 });

test("arrival water retains native geometry and the shared clock while chaining its real shader", () => {
  const root = fixture(),
    time = { value: 0 };
  let chained = 0;
  root.children[0].material.onBeforeCompile = (shader) => {
    chained++;
    shader.uniforms.existing = { value: 3 };
  };
  const positions = root.children.map((m) => [...m.geometry.attributes.position.array]);
  const water = createArrivalRill(root, descriptor(), time);
  water.setPencil(true);
  assert.equal(water.evidence().pencil, false, "the drawing only belongs to the garden");
  assert.equal(water.evidence().meshes.length, 2);
  for (const mesh of root.children) {
    const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "#include <normal_fragment_maps>" };
    mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.rillTime, time);
    assert.equal(shader.uniforms.rillKind.value, 0);
    assert.equal(shader.uniforms.rillPencil.value, false);
    assert.match(shader.fragmentShader, /rillPhase/);
    assert.match(shader.vertexShader, /vRillWorld/);
    assert.equal(mesh.userData.walk, "through");
    assert.equal(mesh.userData.fixedMaterial, true);
    assert.equal(mesh.material.ior, 1.333);
  }
  assert.equal(chained, 1);
  assert.deepEqual(
    root.children.map((m) => [...m.geometry.attributes.position.array]),
    positions
  );
  time.value = 7;
  assert.equal(water.evidence().time, 7);
  water.dispose();
  for (const mesh of root.children) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test("arrival water rejects missing surfaces, nonphysical finishes and invalid surveyed flow", () => {
  const time = { value: 0 };
  assert.equal(createArrivalRill(new THREE.Group(), null, time), null);
  assert.throws(() => createArrivalRill(new THREE.Group(), descriptor(), time));
  for (const edit of [(d) => (d.direction = [0, 0]), (d) => (d.origin = [Infinity, 0]), (d) => (d.speed = 0)]) {
    const root = fixture(),
      d = descriptor();
    edit(d);
    assert.throws(() => createArrivalRill(root, d, time), TypeError);
    for (const mesh of root.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  const root = fixture();
  root.children[0].material.dispose();
  root.children[0].material = new THREE.MeshStandardMaterial({ name: "arrival flowing spring water" });
  assert.throws(() => createArrivalRill(root, descriptor(), time), TypeError);
  for (const mesh of root.children) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test("terrace water distinguishes the catching basin from the falling sheet in one shared physical program", () => {
  const root = fixture(),
    names = ["garden collecting water", "garden falling water"];
  root.children.forEach((mesh, i) => {
    mesh.material.name = names[i];
  });
  const time = { value: 1.25 };
  const rill = createArrivalRill(root, { origin: [10.66, 0.34], direction: [-1, 0], speed: 0.26 }, time, names);
  const shaders = root.children.map(({ material }) => {
    const shader = { ...THREE.ShaderLib.physical, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.rillTime, time);
    for (const source of [shader.vertexShader, shader.fragmentShader]) {
      assert.match(source, /float rillFlight\(float drop\)[\s\S]*19.62\*drop/);
      assert.match(source, /rillFlutter\(/);
    }
    assert.match(shader.fragmentShader, /float flight = rillFlight\(drop\)/);
    assert.match(shader.vertexShader, /if \(rillKind > 1.5\)[\s\S]*transformed\.xz/);
    assert.match(shader.fragmentShader, /offset.*clamp/);
    assert.match(shader.fragmentShader, /transmission_fragment>[\s\S]*totalDiffuse = mix\(totalDiffuse, aerated, rillAir\)/);
    return shader;
  });
  assert.deepEqual(
    shaders.map((s) => s.uniforms.rillKind.value),
    [1, 2]
  );
  assert.equal(shaders[0].fragmentShader, shaders[1].fragmentShader);
  const encoder = shaders[1].fragmentShader.match(/gl_FragColor.a = -([\d.]+)\*min\(1\.,rillPressure\)/);
  const pencil = readFileSync(new URL("../assets/js/home-scene/pencil-world.mjs", import.meta.url), "utf8");
  const decoder = pencil.match(/cascade = clamp\(-colour.a\/([\d.]+),0\.,1\.\)/);
  assert.ok(encoder && decoder, "the drawing reads the signed pressure of the visible water");
  assert.ok(Number(encoder[1]) >= 64, "one unit of additive bloom alpha shifts pressure by at most 1/64");
  assert.equal(Number(encoder[1]), Number(decoder[1]));
  assert.equal(shaders[0].uniforms.rillPencil, shaders[1].uniforms.rillPencil);
  const versions = root.children.map(({ material }) => material.version);
  assert.equal(shaders[1].uniforms.rillPencil.value, false);
  rill.setPencil(true);
  assert.equal(shaders[1].uniforms.rillPencil.value, true);
  assert.equal(rill.evidence().pencil, true);
  rill.setPencil(false);
  assert.equal(shaders[0].uniforms.rillPencil.value, false);
  assert.equal(rill.evidence().pencil, false);
  assert.deepEqual(
    root.children.map(({ material }) => material.version),
    versions,
    "switching looks leaves the programs intact"
  );
  assert.deepEqual(
    root.children.map(({ material }) => material.transmission),
    [0.91, 0.96]
  );
  assert.equal(shaders[0].vertexShader, shaders[1].vertexShader);
  assert.equal(root.children[0].material.customProgramCacheKey(), root.children[1].material.customProgramCacheKey());
  assert.equal(rill.evidence().sourceWaterlineUnchanged, true);
  rill.dispose();
  root.children.forEach(({ geometry, material }) => {
    geometry.dispose();
    material.dispose();
  });
});

test("the terrace contraction fits the delivered bronze lip, and its last row ends inside the water", async () => {
  const { scene } = await loadNativeModel("home-shell.glb");
  const { gardenRill } = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).estateOutdoors;
  assert.deepEqual(gardenRill.direction, [-1, 0]);
  const names = ["garden collecting water", "garden falling water"];
  const pool = scene.getObjectByName("core_workout_garden_rill__garden_collecting_water");
  const sheet = scene.getObjectByName("core_workout_garden_fall_sheet__garden_falling_water");
  scene.updateMatrixWorld();
  assert.ok(sheet.matrixWorld.equals(new THREE.Matrix4()), "the shader works in world metres");
  for (const surface of [pool, sheet]) surface.material = new THREE.MeshPhysicalMaterial({ name: surface.material.name });
  const shader = { ...THREE.ShaderLib.physical, uniforms: {} };
  const rill = createArrivalRill(scene, gardenRill, { value: 0 }, names);
  sheet.material.onBeforeCompile(shader);
  const constant = (name) => Number(shader.vertexShader.match(new RegExp("const float " + name + " = ([^;]+)"))[1]);
  const center = gardenRill.origin[1] + constant("rillCenter");
  const halfMouth = constant("halfMouth"),
    halfFoot = constant("halfFoot");
  const spout = new THREE.Box3().setFromObject(sheet);
  const basin = new THREE.Box3().setFromObject(pool);
  const edge = (name) => Number(shader.fragmentShader.match(new RegExp("const float " + name + " = ([^;]+)"))[1]);
  const inner = 0.002;
  assert.ok(Math.abs(gardenRill.origin[0] - edge("front") - (basin.min.x + inner)) < 0.0001);
  const middle = gardenRill.origin[1] + edge("middle");
  assert.ok(Math.abs(middle - edge("ends") - (basin.min.z + inner)) < 0.0001);
  assert.ok(Math.abs(middle + edge("ends") - (basin.max.z - inner)) < 0.0001);
  const basalt = scene.getObjectByName("core_workout_garden_rill__garden_flamed_basalt");
  const probe = new THREE.Raycaster(new THREE.Vector3(10.4, basin.max.y, 0.3), new THREE.Vector3(0, -1, 0));
  const floor = probe.intersectObject(basalt, false)[0];
  assert.ok(Math.abs(floor.distance - pool.material.thickness) < 0.0001, "receiver thickness follows the basin floor");
  assert.ok(Math.abs(spout.min.z - (center - halfMouth)) < 0.0001 && Math.abs(spout.max.z - (center + halfMouth)) < 0.0001);
  assert.ok(halfFoot < halfMouth && halfFoot > halfMouth * 0.9);
  assert.ok(basin.min.z < center - halfFoot && basin.max.z > center + halfFoot);
  assert.ok(Math.abs(spout.max.y - 0.618) < 0.0001 && Math.abs(spout.min.y - 0.115) < 0.0001);
  const landing = spout.min.y - Number(shader.vertexShader.match(/transformed\.y -= ([.\d]+)\*smoothstep/)[1]);
  assert.ok(landing > basin.min.y && landing < basin.max.y);
  assert.ok(spout.min.x - 0.008 > basin.min.x && spout.max.x + 0.008 < basin.max.x, "full flutter stays inside");
  rill.dispose();
  for (const surface of [pool, sheet]) surface.material.dispose();
});
