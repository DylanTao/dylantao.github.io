import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";
import { createSurfMaterials } from "../assets/js/home-scene/coastal-surf-material.mjs";
import { loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { nativeGeometry } from "./helpers/coastal-native-geometry.mjs";

function compile(material) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  return shader;
}

test("the two authored beach primitives share a program, but only dry sand gets loose deposits", async () => {
  const coast = await nativeGeometry("coast.glb");
  const beaches = new Map();
  coast.traverse((mesh) => {
    if (mesh.isMesh && /beach sand|tideline sand/.test(mesh.material.name)) beaches.set(mesh.material.name, mesh);
  });
  const shore = createSurfMaterials({ atlas: new Float32Array(16), lanes: 2, cells: 2, bounds: { minX: -1, maxX: 1, minS: -1, maxS: 1 } }, []);
  const keys = new Set(),
    shaders = new Set();
  for (const [name, dry] of [
    ["dry beach sand", true],
    ["wet tideline sand", false],
  ]) {
    const mesh = beaches.get(name);
    assert.ok(mesh, name);
    const finish = finishPhysicalMaterial(mesh.material, mesh);
    const before = compile(finish);
    assert.equal(before.uniforms.dryBeach.value, dry);
    shore.paintSand(finish);
    shore.paintSand(finish);
    const { fragmentShader, uniforms } = compile(finish);
    assert.equal(uniforms.dryBeach.value, dry);
    assert.equal(uniforms.surfAtlas, shore.uniforms.surfAtlas);
    assert.equal(uniforms.surfLine, shore.uniforms.surfLine);
    keys.add(finish.customProgramCacheKey());
    shaders.add(fragmentShader);
    assert.equal((fragmentShader.match(/uniform bool dryBeach;/g) || []).length, 1);
    assert.match(fragmentShader, /if \(dryBeach\) \{[^}]*smoothstep\(-7\.05,-6\.79/);
    assert.match(fragmentShader, /else \{\s*beachRelief = stoneNoise\(p\*32\.\)\*\.001;/);
    assert.match(fragmentShader, /height = detailFade \* beachRelief;/);
    assert.match(fragmentShader, /smoothstep\(\.003,\.019,shoreStep\)/);
    assert.equal((fragmentShader.match(/vec4 sandWave=/g) || []).length, 1);
    // Both finish hooks used to prepend to the same chunks. That drew the
    // swash first and replaced it with plain sand before any lighting ran.
    for (const [base, surf] of [
      ["diffuseColor.rgb = mix(vec3(.76", "diffuseColor.rgb*=coastalWetSand("],
      ["roughnessFactor = mix(.96", "roughnessFactor=mix(roughnessFactor,.35,sandWet"],
    ]) {
      const baseAt = fragmentShader.indexOf(base);
      const surfAt = fragmentShader.indexOf(surf);
      assert.ok(baseAt >= 0 && baseAt < surfAt && surfAt < fragmentShader.indexOf("#include <lights_physical_fragment>"), name + " " + surf);
    }
    assert.deepEqual(Object.keys(before.uniforms).sort(), ["dryBeach", "surfaceOctaves"]);
    assert.equal(
      (fragmentShader.match(/uniform sampler2D/g) || []).length,
      (THREE.ShaderLib.standard.fragmentShader.match(/uniform sampler2D/g) || []).length + 1
    );
    finish.dispose();
  }
  assert.equal(keys.size, 1);
  assert.equal(shaders.size, 1);
  shore.dispose();
});

test("the neighbouring bluff and the beach landing keep their rock finishes", async () => {
  const [{ scene: shell }, { scene: coast }] = await Promise.all([loadNativeModel("home-shell.glb"), loadNativeModel("coast.glb")]);
  shell.updateMatrixWorld(true);
  const stone = shell.getObjectByName("core_embedded_lift_walk__golden_coastal_sandstone");
  assert.equal(stone.userData.embeddedLiftThreshold, true);
  assert.equal(stone.material.name, "golden coastal sandstone");
  const wall = coast.getObjectByName("coast_continuous_cliff_foundation");
  const bluff = coast.getObjectByName("coast_continuous_cliff_foundation_2");
  assert.equal(bluff.material.name, "La Jolla bluff sandstone");
  assert.ok(wall);
  const programs = new Set();
  for (const mesh of [stone, bluff, wall]) {
    const material = finishPhysicalMaterial(mesh.material, mesh);
    const shader = compile(material);
    assert.equal(shader.uniforms.dryBeach, undefined, mesh.name);
    assert.doesNotMatch(shader.fragmentShader, /beachRelief|dryBeach/, mesh.name);
    assert.equal(shader.uniforms.shellCover.value, mesh === stone ? 0 : 1);
    assert.equal(shader.uniforms.galleryWall.value, mesh === wall ? 1 : 0);
    programs.add(material.customProgramCacheKey());
    if (mesh === stone) {
      // Sample the delivered landing either side of each shader edge. Moving
      // the stairs without their finish would draw a false step in Walk.
      const down = new THREE.Vector3(0, -1, 0);
      const height = (x) => new THREE.Raycaster(new THREE.Vector3(x, -6.15, -12.96), down).intersectObject(stone)[0].point.y;
      const [, split, first, second] = shader.fragmentShader.match(/float front = p\.y > (-[\d.]+) \? (-[\d.]+) : (-[\d.]+);/).map(Number);
      const bottom = Number(shader.fragmentShader.match(/if \(paving > 0\. && p\.y > (-[\d.]+)\)/)[1]);
      for (const edge of [first, second]) {
        const before = height(edge - 0.02);
        const after = height(edge + 0.02);
        assert.ok(Math.abs(before - after - 0.12) < 0.002);
        assert.equal(before > split, edge === first);
        assert.equal(after > bottom, edge === first);
      }
      assert.ok(height(-11.35) < bottom, "no extra band where the last tread meets the sand");
    }
    material.dispose();
  }
  assert.equal(programs.size, 1);
});
