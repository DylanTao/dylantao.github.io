import { readFileSync } from "node:fs";
import { loadNativeAvatar, loadNativeModel, repo, THREE } from "../../../../test/helpers/coastal-native-avatar.mjs";

const { createCardioStations } = await import("../../../../assets/js/home-scene/gym-cardio.mjs");
const { createLiftRig, fitLizardCuffs } = await import("../../../../assets/js/home-scene/lift-rig.mjs");
const { avatars } = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const root = (await loadNativeModel("room-gym.glb")).scene;
const stations = createCardioStations(root);
const deg = (d) => (d * 180) / Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

for (const { id } of avatars) {
  const actor = (await loadNativeAvatar(id)).scene;
  root.add(actor);
  fitLizardCuffs(actor, id);
  const rig = createLiftRig(actor, id);
  const local = (b) => actor.worldToLocal(actor.getObjectByName(b).getWorldPosition(V()));
  const axial = (name, axis) =>
    axis
      .clone()
      .applyQuaternion(actor.getObjectByName(name).getWorldQuaternion(new THREE.Quaternion()))
      .applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()).invert())
      .normalize();
  console.log(
    id,
    "elbow to wrist",
    actor.getObjectByName("HandL").position.toArray(),
    "base",
    actor.getObjectByName("HandFinger10L")?.position.toArray()
  );
  for (const t of [0]) {
    rig.release();
    const pose = stations.update("rowing", t, 1 / 48, { moving: true, reduced: false, avatar: id });
    actor.position.copy(pose.origin);
    actor.rotation.y = pose.facing;
    actor.updateMatrixWorld(true);
    rig.applyStation(pose);
    root.updateMatrixWorld(true);
    for (const s of ["L", "R"]) {
      const wrist = local("Hand" + s),
        fore = local("Forearm" + s),
        shoulder = local("Arm" + s);
      const a = wrist.clone().sub(fore).normalize();
      const palm = axial("Hand" + s, V(0, 1, 0));
      const bend = deg(a.angleTo(palm));
      const axis = wrist.clone().sub(shoulder).normalize();
      const center = shoulder.clone().addScaledVector(axis, fore.clone().sub(shoulder).dot(axis));
      const vec = fore.clone().sub(center);
      let loose = 180,
        outside = 180,
        best = 180,
        best3 = 180,
        bestX = 0;
      for (let i = 0; i < 7200; i++) {
        const elbow = center.clone().add(vec.clone().applyAxisAngle(axis, (i * Math.PI) / 3600));
        const arm = wrist.clone().sub(elbow).normalize();
        const angle = deg(arm.angleTo(palm));
        const proj = deg(arm.clone().setX(0).angleTo(palm.clone().setX(0)));
        const sideways = Math.abs(deg(Math.asin(arm.x)));
        if (angle < loose) {
          loose = angle;
          bestX = Math.abs(elbow.x);
        }
        if (Math.abs(elbow.x) < Math.abs(shoulder.x)) continue;
        outside = Math.min(outside, angle);
        if (proj > 12) continue;
        best = Math.min(best, sideways);
        best3 = Math.min(best3, angle);
      }
      if (s === "L")
        console.log(
          "LIMIT",
          id,
          "free",
          loose.toFixed(1),
          "freeX",
          Math.round(bestX * 1000),
          "shoulder",
          Math.round(Math.abs(shoulder.x) * 1000),
          "outside",
          outside.toFixed(1),
          "outside side",
          best.toFixed(1),
          "outside 3D",
          best3.toFixed(1),
          "measured",
          bend.toFixed(1)
        );
    }
  }
  root.remove(actor);
}
