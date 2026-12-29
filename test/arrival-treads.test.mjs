import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";
import { nativeGeometry } from "./helpers/coastal-native-geometry.mjs";

function finish(mesh) {
  const material = finishPhysicalMaterial(mesh.material, mesh);
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  return { material, shader };
}

test("the grip strip follows all 48 downhill edges and skips both long landings", async () => {
  const root = await nativeGeometry("home-shell.glb");
  const boards = root.getObjectByName("core_arrival_B_treads__pale oak");
  const mesh = boards.children[0];
  mesh.name = THREE.PropertyBinding.sanitizeNodeName(boards.name);
  const { position } = mesh.geometry.attributes;
  const levels = new Map();
  for (let i = 0; i < position.count; i++) {
    const level = Math.round(position.getY(i) * (48 / 8.3));
    if (!levels.has(level)) levels.set(level, []);
    levels.get(level).push(position.getZ(i));
  }
  assert.equal(levels.size, 48);
  for (let i = 1; i <= 48; i++) {
    const z = levels.get(i);
    const nose = 14.422 + 0.28 * (i - 1) + 1.4 * (Number(i > 15) + Number(i > 31));
    const run = i === 15 || i === 31 ? 1.676 : 0.276;
    assert.ok(Math.abs(Math.min(...z) - nose) < 0.001, "leading edge " + i);
    assert.ok(Math.abs(Math.max(...z) - nose - run) < 0.001, "back edge " + i);
  }

  const { material, shader } = finish(mesh);
  assert.equal(shader.uniforms.arrivalTread.value, true);
  assert.match(shader.vertexShader, /surfacePoint = vec3\(position\.z-lip, position\.y, position\.x\)/);
  assert.match(shader.fragmentShader, /fwidth\(p\.x\)/);
  assert.equal(mesh.geometry.attributes.position, position);
  const other = mesh.clone();
  other.name = "study chair";
  const oak = finish(other);
  assert.equal(oak.shader.uniforms.arrivalTread.value, false);
  assert.equal(oak.material.customProgramCacheKey(), material.customProgramCacheKey());
  assert.equal(oak.shader.vertexShader, shader.vertexShader);
  assert.equal(oak.shader.fragmentShader, shader.fragmentShader);
  other.material = new THREE.MeshStandardMaterial({ name: "warm cut stone" });
  const stone = finish(other).shader;
  assert.equal(stone.uniforms.arrivalTread, undefined);
  assert.doesNotMatch(stone.vertexShader + stone.fragmentShader, /arrivalTread/);
});
