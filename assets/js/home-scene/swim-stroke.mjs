import * as THREE from "../three.module.min.js";

// A breaststroke in the visitor's rig. Each arm is a chain of three
// directions in the eye frame (+Z forward). One full cycle spans four
// beats of the wet footfall sound.
const CYCLE = 2.36;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const forward = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2);
const smooth = THREE.MathUtils.smoothstep;

export function createSwimStroke(body) {
  const arms = ["L", "R"].map((side) => ["Arm", "Forearm", "Hand"].map((name) => body.getObjectByName(name + side)));
  if (arms.flat().some((bone) => !bone?.isBone)) return null;
  const saved = arms.flat().map((bone) => [bone, new THREE.Quaternion()]);
  const dir = new THREE.Vector3(),
    joint = new THREE.Quaternion(),
    parent = new THREE.Quaternion(),
    lean = new THREE.Quaternion();
  let phase = 0,
    effort = 0;
  function aim(bone, x, y, roll) {
    dir.set(x, y, Math.sqrt(1 - x * x - y * y));
    joint.setFromUnitVectors(Z, dir).multiply(forward);
    if (roll) joint.multiply(lean.setFromAxisAngle(Y, roll));
    bone.quaternion.copy(parent).invert().multiply(joint);
    parent.copy(joint);
  }
  return {
    get phase() {
      return phase;
    },
    get effort() {
      return effort;
    },
    reset() {
      phase = effort = 0;
    },
    // Restore the animation mixer's last values even when a stationary
    // frame will skip writing identical transforms on its next update.
    restore() {
      body.position.set(0, 0, 0);
      body.rotation.set(0, 0, 0);
      for (const [bone, q] of saved) bone.quaternion.copy(q);
    },
    apply({ pitch, eye, offset, distance, dt, reduced, surface = null }) {
      for (const [bone, q] of saved) q.copy(bone.quaternion);
      if (distance > 1e-5) {
        phase = (phase + distance / CYCLE) % 1;
        effort = Math.min(1, effort + distance / 0.32);
      } else {
        effort *= reduced ? 0 : Math.exp(-9 * dt);
        if (effort < 0.004) phase = effort = 0;
      }
      // Send the fingers forward together, let the elbows lead the
      // outsweep, then fold both hands back in below the chin.
      const reach = effort * smooth(phase, 0, 0.14) * (1 - smooth(phase, 0.39, 0.68));
      const pull = effort * smooth(phase, 0.26, 0.61) * (1 - smooth(phase, 0.62, 0.93));
      const scoop = effort * smooth(phase, 0.49, 0.71) * (1 - smooth(phase, 0.72, 1));
      // At the surface the shoulders ride the wave and the hands skim it independently of gaze.
      const floating = surface !== null;
      body.rotation.x = floating ? 0.62 + effort * 0.39 : 1.31 - pitch;
      const tilt = floating ? body.rotation.x - 0.04 : 1.31;
      if (floating) body.position.set(0, surface - 0.02, -0.38);
      else body.position.set(0, -0.185, -0.14).applyAxisAngle(X, -pitch);
      body.position.y += eye - 1.275 * Math.cos(body.rotation.x);
      body.position.z += offset - 1.275 * Math.sin(body.rotation.x);
      for (const [upper, lower, hand] of arms) {
        const sign = Math.sign(upper.position.x);
        const inward = (Math.abs(upper.position.x) - 0.09) / (lower.position.y + hand.position.y);
        parent.setFromAxisAngle(X, tilt);
        aim(upper, sign * (0.33 - (inward + 0.18) * reach + 0.36 * pull), -0.53 + 0.63 * reach + 0.24 * pull, 0);
        aim(lower, sign * (-0.46 + (0.31 - inward) * reach + 0.35 * pull - 0.25 * scoop), -0.36 + 0.55 * reach - 0.11 * pull + 0.28 * scoop, 0);
        aim(hand, sign * (-0.09 + 0.18 * pull - 0.19 * scoop), -0.18 + 0.19 * reach - 0.35 * pull, sign * (0.54 - 0.89 * pull));
      }
    },
  };
}
