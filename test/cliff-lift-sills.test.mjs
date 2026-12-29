import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { bindCliffLift } from "../assets/js/home-scene/cliff-lift.mjs";
import { walkKind } from "../assets/js/home-scene/colliders.mjs";
import { nativeGeometry } from "./helpers/coastal-native-geometry.mjs";

test("the fixed lift sills cover the shaft edge but clear the delivered car, gates and Walk", async () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  const root = await nativeGeometry(manifest.shell);
  // The position-only reader wraps each mesh in a group. GLTFLoader puts the
  // sanitized node name directly on the single material primitive.
  const frame = root.getObjectByName("core_cliff_lift_stone_door_jamb__listening room brushed copper");
  const jamb = frame.children[0];
  jamb.name = THREE.PropertyBinding.sanitizeNodeName(frame.name);
  const lift = bindCliffLift(root, manifest.cliffLift);
  const bounds = (o) => new THREE.Box3().setFromObject(o, true);
  const baseline = {};
  const inspect = () => {
    root.updateMatrixWorld(true);
    for (const id of ["top", "beach"]) {
      const sill = root.getObjectByName("cliff-lift-" + id + "-sill");
      const fixed = bounds(sill);
      const floor = manifest.cliffLift.stops[id].height;
      assert.ok(Math.abs(fixed.max.y - floor - 0.004) < 0.0001);
      baseline[id] ??= fixed;
      assert.ok(fixed.equals(baseline[id]));
      assert.equal(walkKind(sill, root), null);
      assert.equal(sill.material, jamb.material);
      assert.equal(sill.geometry.attributes.color.itemSize, 4);
      assert.ok(sill.geometry.attributes.color.normalized);
      assert.ok(sill.geometry.attributes.position.count <= 72 * 3);
      let nearest = Infinity,
        gate = Infinity;
      root.traverse((o) => {
        const part = o.userData.cliffLiftPart;
        if (part?.startsWith("cab")) {
          const car = bounds(o);
          nearest = Math.min(nearest, id === "top" ? fixed.min.x - car.max.x : car.min.z - fixed.max.z);
        } else if (part === id + "Gate") gate = Math.min(gate, bounds(o).min.y - fixed.max.y);
      });
      assert.ok(nearest > 0.0095 && nearest < 0.0105, "10 mm to the outermost moving element");
      assert.ok(gate > 0.015, "at least 15 mm under the door");
      const [x, z] = manifest.cliffLift.center;
      for (const offset of [-0.52, 0, 0.52]) {
        const origin =
          id === "top"
            ? new THREE.Vector3(x + manifest.cliffLift.size[0] / 2 - 0.04, floor + 0.05, z + offset)
            : new THREE.Vector3(x + offset, floor + 0.05, z - manifest.cliffLift.size[1] / 2 + 0.04);
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0), 0, 0.06);
        assert.ok(ray.intersectObject(sill).length, "covered across the clear opening");
      }
    }
  };
  inspect();
  for (const step of [0, 0.5, 1]) {
    assert.ok(lift.stageFilm(step));
    inspect();
  }
  lift.releaseFilm();
  inspect();
});
