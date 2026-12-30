import { readFileSync, writeFileSync } from "node:fs";
import { loadNativeAvatar, loadNativeModel, repo, THREE } from "../../../../test/helpers/coastal-native-avatar.mjs";
const rev = process.argv[2] || "after";
const { createCardioStations } = await import("../../../../assets/js/home-scene/gym-cardio.mjs");
const { createLiftRig, fitLizardCuffs } = await import("../../../../assets/js/home-scene/lift-rig.mjs");
const { avatars } = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const root = (await loadNativeModel("room-gym.glb")).scene;
const stations = createCardioStations(root);
const rubber = root.getObjectByName("gym_cardio_rower_handle_2");
const deg = (d) => (d * 180) / Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rows = [];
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
  const f = (v) =>
    v
      .toArray()
      .map((k) => Math.round(k * 1000))
      .join(",");
  const fs = [0, 0.2375, 0.475, 0.7125, 0.95, 1.7];
  for (const t of [...fs, ...Array.from({ length: 121 }, (_, i) => i / 48)]) {
    rig.release();
    const pose = stations.update("rowing", t, 1 / 48, { moving: true, reduced: false, avatar: id });
    actor.position.copy(pose.origin);
    actor.rotation.y = pose.facing;
    actor.updateMatrixWorld(true);
    const sol = rig.applyStation(pose);
    root.updateMatrixWorld(true);
    for (const s of ["L", "R"]) {
      const wrist = local("Hand" + s),
        fore = local("Forearm" + s),
        shoulder = local("Arm" + s);
      const a = wrist.clone().sub(fore).normalize();
      const palm = axial("Hand" + s, V(0, 1, 0));
      const pitch = deg(Math.atan2(a.y, a.z));
      const hand = deg(Math.atan2(palm.y, palm.z));
      const lateral = deg(Math.asin(a.x));
      const bend = deg(a.angleTo(palm));
      const dev = deg(a.clone().setX(0).angleTo(palm));
      if (s === "L" && fs.includes(t) && id === "ghibli")
        console.log(
          t.toFixed(3),
          pose.rowingDrive.toFixed(2),
          "A",
          f(shoulder),
          "E",
          f(fore),
          "W",
          f(wrist),
          "pitch",
          pitch.toFixed(1),
          "hand",
          hand.toFixed(1),
          "lateral",
          lateral.toFixed(1),
          "bend",
          bend.toFixed(1),
          "wrist err",
          (1000 * sol.hands[0]).toFixed(3)
        );
      rows.push({ id, s, t, d: pose.rowingDrive, pitch, hand, lateral, bend, dev, err: 1000 * sol.hands[0] });
    }
  }
  root.remove(actor);
}
writeFileSync(process.argv[3] || "rows-" + rev + ".json", JSON.stringify(rows));
