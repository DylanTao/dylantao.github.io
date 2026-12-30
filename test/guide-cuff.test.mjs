import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fitLizardCuffs } from "../assets/js/home-scene/lift-rig.mjs";
import { loadNativeAvatar } from "./helpers/coastal-native-avatar.mjs";

test("the inner cuff follows the upper arm once, only on the measured lizard shirt", async () => {
  const { avatars } = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  for (const { id } of avatars) {
    const { scene } = await loadNativeAvatar(id);
    const skins = [];
    scene.traverse((mesh) => {
      if (mesh.isSkinnedMesh) skins.push({ mesh, before: mesh.geometry.attributes.skinWeight.array.slice() });
    });
    assert.equal(fitLizardCuffs(scene, id), id === "lizard" ? 2241 : 0, id);
    assert.equal(fitLizardCuffs(scene, id), 0, "no second transfer on reuse");
    for (const { mesh, before } of skins) {
      const weights = mesh.geometry.attributes.skinWeight.array;
      if (id !== "lizard" || mesh.material.name !== "Sirui shirt") {
        assert.deepEqual(weights, before);
        continue;
      }
      // Exact buffer used in the paired CPU and illuminated WebGL checks.
      assert.equal(createHash("sha256").update(weights).digest("hex"), "c45c11784f75e8169885a7ab3321464f2956eb99b7155bdb6cb87c940ed900d4");
      for (let i = 0; i < weights.length; i += 4) {
        let change = 0;
        for (let k = i; k < i + 4; k++) {
          assert.ok(weights[k] >= 0 && weights[k] <= 1);
          change += weights[k] - before[k];
        }
        assert.ok(Math.abs(change) < 1e-7);
      }
    }
  }
});
