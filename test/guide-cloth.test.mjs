import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { shirtFor } from "../assets/js/home-scene/guide-cloth.mjs";
import { createStructure, PUBLIC_DRAWN_LOOKS } from "../assets/js/home-scene/print-look.mjs";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";

test("every drawing has a distinct shirt and the bath always uses its plain opaque textile", () => {
  const designs = new Set(PUBLIC_DRAWN_LOOKS.map((look) => shirtFor(look, "reading")));
  assert.equal(designs.size, PUBLIC_DRAWN_LOOKS.length);
  assert.ok(!designs.has(0));
  for (const look of PUBLIC_DRAWN_LOOKS) assert.equal(shirtFor(look, "soak"), 0);
  assert.equal(shirtFor("realistic", "reading"), 0);
  assert.equal(shirtFor("unknown", "reading"), 0);
});

test("the same live print reaches the lit shirt and its ink without staining other surfaces", () => {
  const design = { value: shirtFor("pencil", "reading") };
  const structure = createStructure(design);
  const shirt = new THREE.MeshStandardMaterial({ name: "Sirui shirt" });
  const skin = new THREE.MeshStandardMaterial({ name: "Sirui skin" });
  const figure = new THREE.SkinnedMesh(new THREE.BufferGeometry(), [shirt, skin]);
  const lit = finishPhysicalMaterial(shirt, figure, null, design);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  lit.onBeforeCompile(shader);
  const draw = (object, materialIndex) => {
    structure.material.onBeforeRender(null, null, null, null, object, { materialIndex });
    return structure.material.uniforms.structureShirt.value;
  };
  for (const look of [...PUBLIC_DRAWN_LOOKS, "realistic"]) {
    design.value = shirtFor(look, "reading");
    assert.equal(shader.uniforms.shirtPrint.value, design.value);
    assert.equal(draw(figure, 0), design.value);
    assert.equal(draw(figure, 1), 0);
    assert.equal(draw(new THREE.Mesh(figure.geometry, shirt), 0), 0);
  }
  structure.dispose();
});
