import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { growCoastalScrub } from "../assets/js/home-scene/hinterland.mjs";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";

function clump(x, red = 24000) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([x, 8, 20, x, 8, 21, x + 1, 8, 20], 3));
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new THREE.Uint16BufferAttribute(Array(3).fill([red, 23000, 12000, 65535]).flat(), 4, true));
  geometry.setIndex([0, 1, 2]);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: "hinterland scrub canopy", vertexColors: true }));
  mesh.name = "hinterland_flora_10_09_source-bound_cleared_mesh";
  return mesh;
}

test("the walk sees the same sprays each time, sharing the shrub's indexed, opaque draw", () => {
  const mesh = clump(8),
    g = mesh.geometry,
    twin = clump(8);
  const sprays = growCoastalScrub(mesh);
  assert.ok(sprays > 0);
  assert.equal(sprays, growCoastalScrub(twin));
  assert.equal(growCoastalScrub(mesh), 0);
  assert.equal(mesh.geometry, g);
  assert.equal(mesh.children.length, 0);
  assert.deepEqual(g.attributes.position.array, twin.geometry.attributes.position.array);
  assert.equal(g.index.count, 3 + 9 * sprays);
  assert.ok(Math.max(...g.index.array) < g.attributes.position.count);
  assert.ok(g.boundingBox.max.y > 8.04 && g.boundingBox.max.y < 8.31);
  assert.equal(g.attributes.color.normalized, true);
  assert.equal(g.attributes.color.array.constructor, Uint16Array);
  for (let i = 0; i < g.attributes.position.count; i++) {
    assert.ok(Number.isFinite(g.attributes.position.getY(i)));
    assert.equal(g.attributes.color.getW(i), 1);
    assert.ok(g.attributes.color.getX(i) > g.attributes.color.getZ(i));
    assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i).length() - 1) < 1e-5);
  }
});

test("the arrival cut, pines and remote terrain keep their source geometry", () => {
  const distant = clump(8);
  distant.name = "hinterland_flora_12_11";
  for (const mesh of [clump(0), clump(8, 15000), clump(32), distant]) {
    assert.equal(growCoastalScrub(mesh), 0);
    assert.equal(mesh.geometry.index.count, 3);
  }
});

test("the bluff and the garden share the sandstone program and keep different ground cover", () => {
  const finish = (name, threshold = false) => {
    const mesh = clump(8);
    mesh.userData.embeddedLiftThreshold = threshold;
    mesh.material.name = name;
    const material = finishPhysicalMaterial(mesh.material, mesh);
    const shader = {
      uniforms: {},
      vertexShader: "#include <project_vertex>",
      fragmentShader: "#include <color_fragment>\n#include <normal_fragment_maps>",
    };
    material.onBeforeCompile(shader);
    assert.equal(material.transparent, false);
    return { shader, key: material.customProgramCacheKey() };
  };
  const coast = finish("golden coastal sandstone"),
    garden = finish("Entry garden · sandstone");
  assert.equal(coast.key, garden.key);
  assert.equal(coast.shader.uniforms.coastalSoil.value, 1);
  assert.equal(garden.shader.uniforms.coastalSoil.value, 0);
  const landing = finish("golden coastal sandstone", true);
  assert.equal(landing.key, coast.key);
  assert.equal(landing.shader.fragmentShader, coast.shader.fragmentShader);
  assert.equal(landing.shader.uniforms.shellCover.value, 0);
  assert.equal(coast.shader.uniforms.shellCover.value, 1);
  assert.match(
    landing.shader.fragmentShader,
    /float barnacles = 0\.;\s*if \(p\.y > -6\.95 && p\.y < -6\.15 && sandFoot < \.012\) \{\s*barnacles = shellCover \* smoothstep\(\.71,\.94,grainNoise\(p\*58\.\)\)/
  );
  const stone = coast.shader.fragmentShader;
  // The two faces of the gate rise at the same angle. Only the top can
  // carry soil. Bedding on the exposed edge still uses unsigned steepness.
  const gate = finish("La Jolla bluff sandstone");
  assert.equal(gate.shader.uniforms.coastalSoil.value, 1);
  assert.equal(gate.shader.fragmentShader, stone);
  assert.match(stone, /float sandUp = abs\(sandFlat\.y\)/);
  assert.match(stone, /float ground = smoothstep\(\.72, \.92, sandFlat\.y\) .*coastalSoil/);
  assert.match(stone, /float soffit = smoothstep\(\.72,\.92,-sandFlat\.y\) \* coastalSoil/);
  assert.match(stone, /ground\*\(\.006\*shoots .*rockGrain \+ \.00060\*soffit\*grit/);
  // A detail still contributes until the last of its colour and relief weights vanishes.
  assert.match(stone, /if \(sandUp < \.92\) bedShow = .*stoneNoise/);
  assert.match(stone, /if \(sandUp < \.92\) stain = stoneNoise/);
  assert.match(stone, /steep = 1\. - smoothstep\(\.6, \.92, sandUp\)/);
  assert.match(stone, /if \(sandUp < \.75 && sandFoot < \.045\) tafoniZone = .*stoneNoise/);
  assert.match(stone, /tafoniFade = 1\.-smoothstep\(\.012, \.045, sandFoot\)/);
  assert.match(stone, /if \(sandUp < \.8\) varnish = .*smoothstep\(\.3, \.8, sandUp\)/);
  assert.match(stone, /if \(ground > 0\.\) shoots = \(grainNoise/);
  assert.match(stone, /if \(sandFoot < \.016\) grain = grainNoise/);
  assert.match(landing.shader.fragmentShader, /float tidalFilm = sandWet/);
  assert.match(coast.shader.fragmentShader, /sandUp < \.72 \? mineralFrame .* : p\*95\./);
  assert.match(coast.shader.fragmentShader, /rockGrain = bluff \* coastalSoil \* grain .*smoothstep\(\.005,\.016,sandFoot\)/);
  assert.match(coast.shader.fragmentShader, /float sandHeight = [^;]*rockGrain/);
  // For a spacing adjustment y + a sin(by+c) + d sin(ey), keeping
  // |ab| + |de| below one preserves the order of every layer.
  // Read both frequencies and amplitudes directly from the shader.
  const spacing = stone.match(/bed \+= ([.\d]+)\*sin\(bed\*([.\d]+) \+ [.\d]+\) \+ ([.\d]+)\*sin\(bed\*([.\d]+)\);/);
  assert.ok(spacing);
  const [a, b, d, e] = spacing.slice(1).map(Number);
  assert.ok(a * b + d * e < 1, "the thickness variation cannot reverse the order of the beds");
  assert.match(stone, /bedWidth = max\(sandFoot \/ \.26, fwidth\(bed\)\)/);
  assert.match(stone, /float face = smoothstep\(0\., .*bedDistance\) \* steep \* bedResolved/);
  assert.match(stone, /float iron = .*stain.* \* face/);
  assert.match(stone, /diffuseColor\.rgb \*= .*\*iron/);
  assert.match(stone, /float sandHeight = .*iron/);

  // Surveyed caps and the split between crown and flank all lie in the
  // common pigment range. The original material returns above the shore.
  const mask = stone.match(
    /float ledge = coastalSoil \* shellCover \* smoothstep\(([-.\d]+),([-.\d]+),p\.y\)\s*\* \(1\. - smoothstep\(([-.\d]+),([-.\d]+),p\.y\)\)/
  );
  assert.ok(mask);
  const [low, full, upper, dry] = mask.slice(1).map(Number);
  assert.ok(low < full && full < -6.66 && upper > -6.04 && upper < dry && dry < -5);
  assert.match(stone, /vec3 rounded = inverseTransformDirection\(vNormal, viewMatrix\)/);
  assert.match(stone, /sandFlat = normalize\(mix\(sandFlat,rounded,ledge\)\)/);
  assert.match(stone, /diffuseColor\.rgb \*= mix\(vec3\(1\.\), vec3\([^)]+\)\/max\(diffuse,vec3\(\.01\)\), ledge\)/);
  assert.match(stone, /if \(ledge > 0\. && sandFoot < \.092\) \{[^}]*sandHeight \+= worn/);

  // Only the high cut seen from the sea should gain the wider beds. Check
  // the support against the measured face and the ground above the room.
  const cut = stone.match(
    /float shelf = coastalSoil \* steep \* smoothstep\(([.\d]+), ([.\d]+), p\.y\)\s*\* \(1\. - smoothstep\(([.\d]+), ([.\d]+), abs\(p\.z - ([.\d]+)\)\)\)/
  );
  assert.ok(cut);
  const [bottom, top, flat, fade, plane] = cut.slice(1).map(Number);
  assert.ok(bottom >= 5.7 && bottom < top && top < 8.26);
  assert.ok(Math.abs(16.099 - plane) < flat && flat < fade && fade <= 1.4);
  assert.match(stone, /resolved = 1\. - smoothstep\(\.08,\.32,sandFoot\)/);
  assert.match(stone, /if \(shelf \* resolved > 0\.\) \{[^}]*float seam = grainNoise/);

  assert.doesNotMatch(coast.shader.fragmentShader, /plasterGrain/);
  const scrub = finish("hinterland scrub canopy").shader;
  assert.match(scrub.vertexShader, /modelMatrix \* vec4\(transformed/);
  assert.match(scrub.fragmentShader, /dFdx\(crownPoint\)/);
  assert.doesNotMatch(scrub.fragmentShader, /discard/);
});

test("entrance grass is rooted on both slopes and clears the flags, rill and oak jamb", async () => {
  const { scene } = await loadNativeModel("hinterland.glb");
  const { scene: shell } = await loadNativeModel("home-shell.glb");
  for (const model of [scene, shell]) model.updateMatrixWorld(true);
  const mesh = scene.getObjectByName("hinterland_flora_09_09_1");
  const g = mesh.geometry;
  const vertices = g.attributes.position.count;
  const faces = g.index.count / 3;
  growCoastalScrub(scene);
  const first = vertices + 4 * g.userData.scrubSprays;
  const { position, color } = g.attributes;
  const ground = scene.getObjectsByProperty("isMesh", true).filter((o) => /^hinterland_ground_(10|14)_/.test(o.name));
  const rock = shell.getObjectsByProperty("isMesh", true).filter((o) => o.name.startsWith("core_carved_mainland"));
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  // The blades share the source mesh. Both sides are visible from the stair.
  assert.equal(position.count - first, 25 * 26 * 5);
  assert.equal(g.index.count / 3 - faces - g.userData.scrubSprays * 3, 3900);
  assert.equal(growCoastalScrub(scene), 0);
  for (let i = first; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    assert.equal(color.getW(i), 1);
    // Conservative west edge of the apron in fit_coastal_arrival_garden.py.
    const edge = Math.max(-1.3, -0.92 - 0.21 * Math.max(0, z - 31.85));
    assert.ok(x < edge - 0.015 && z > 30.8, `over paving or rill at ${x}, ${z}`);
    assert.ok(x > -1.422 || z < 31.63 || z > 31.875 || y < 8.3, "oak jamb");
    if ((i - first) % 5 > 1) continue;
    ray.ray.origin.set(x, 9.5, z);
    const hit = ray.intersectObjects(z < 32 ? rock : ground, false)[0];
    assert.ok(hit && hit.point.y > y && hit.point.y < y + 0.16, `root at ${x}, ${y}, ${z}`);
  }
});
