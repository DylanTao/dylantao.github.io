// Compare a longer pull with the current seat position without changing the motion on the site.
import { loadNativeModel, loadNativeAvatar, repo, THREE } from "../../../../test/helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "../../../../assets/js/home-scene/lift-rig.mjs";
import { createCardioStations } from "../../../../assets/js/home-scene/gym-cardio.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const room = (await loadNativeModel("room-gym.glb")).scene;
const stations = createCardioStations(room);
console.log("figure,travelCm,kneeDegrees,footGapMm,palmTargetGapMm");
for (const { id } of config.avatars) {
  const actor = (await loadNativeAvatar(id)).scene;
  room.add(actor);
  fitLizardCuffs(actor, id);
  const rig = createLiftRig(actor, id);
  const point = (name) => actor.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  for (const extra of [-0.11, -0.06, -0.01, 0, 0.04]) {
    rig.release();
    const p = stations.update("rowing", 0.95, 1 / 48, { moving: true, reduced: false, avatar: id });
    assert.equal(p.rowingDrive, 1);
    p.hips.z += extra;
    p.hands.forEach((h) => (h.z += extra));
    actor.position.copy(p.origin);
    actor.rotation.y = p.facing;
    actor.updateMatrixWorld(true);
    const result = rig.applyStation(p);
    room.updateMatrixWorld(true);
    const a = point("ThighL"),
      b = point("ShinL"),
      c = point("FootL");
    const angle = THREE.MathUtils.radToDeg(a.sub(b).angleTo(c.sub(b)));
    console.log(
      [
        id,
        Math.round(45 + extra * 100),
        angle.toFixed(1),
        (Math.max(...result.feet) * 1000).toFixed(2),
        (Math.max(...result.hands) * 1000).toFixed(2),
      ].join(",")
    );
  }
  rig.release();
  actor.removeFromParent();
}
