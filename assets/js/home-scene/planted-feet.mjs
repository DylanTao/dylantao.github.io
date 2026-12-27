import * as THREE from "../three.module.min.js";

// A full XYZ two-bone solve for an authored transfer's measured sole contacts.
// Bone lengths never change. An unreachable request remains visible in the
// evidence instead of silently stretching a leg to satisfy a contact claim.
export function createPlantedFeet(actor, reference) {
  const finite = (values, length) => Array.isArray(values) && values.length === length && values.every(Number.isFinite);
  const named = new Map();
  actor.traverse((object) => {
    if (object.isBone) named.set(object.name.replaceAll(".", ""), object);
  });
  const legs = ["L", "R"].map((side) => ({
    side,
    hip: named.get("Thigh" + side),
    knee: named.get("Shin" + side),
    foot: named.get("Foot" + side),
    reference: reference?.[side],
  }));
  if (
    legs.some(
      (leg) => !leg.hip || !leg.knee || !leg.foot || !finite(leg.reference?.soleCenterOffsetXYZ, 3) || !finite(leg.reference.footQuaternion, 4)
    )
  )
    throw new TypeError("Planted transfers require both actual leg chains and a model-bound sole reference");
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    r = new THREE.Vector3(),
    goal = new THREE.Vector3(),
    direction = new THREE.Vector3(),
    bend = new THREE.Vector3(),
    kneeGoal = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    soleOffset = new THREE.Vector3(),
    rotation = new THREE.Quaternion(),
    parentRotation = new THREE.Quaternion(),
    worldRotation = new THREE.Quaternion(),
    footRotation = new THREE.Quaternion(),
    shoe = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  let last = [];
  const aim = (bone, child, target) => {
    bone.getWorldPosition(a);
    child.getWorldPosition(b).sub(a).normalize();
    a.subVectors(target, a).normalize();
    rotation.setFromUnitVectors(b, a);
    bone.getWorldQuaternion(worldRotation);
    rotation.multiply(worldRotation);
    bone.parent.getWorldQuaternion(parentRotation).invert();
    bone.quaternion.copy(parentRotation.multiply(rotation));
    actor.updateMatrixWorld(true);
  };
  return {
    apply(feet, weight = 1) {
      const w = Math.max(0, Math.min(1, weight));
      last = [];
      if (!w) return last;
      actor.updateMatrixWorld(true);
      actor.getWorldQuaternion(worldRotation);
      forward.set(0, 0, 1).applyQuaternion(worldRotation);
      const actorRotation = worldRotation.clone();
      for (const leg of legs) {
        const contact = feet?.[leg.side]?.position;
        if (!finite(contact, 3)) throw new TypeError("A planted foot requires its exported actual floor point");
        leg.hip.getWorldPosition(p);
        leg.knee.getWorldPosition(q);
        leg.foot.getWorldPosition(r);
        leg.foot.getWorldQuaternion(footRotation);
        const l1 = p.distanceTo(q),
          l2 = q.distanceTo(r);
        goal.fromArray(contact);
        // A walking shoe can stay on its original bearing as the body turns.
        const facing = feet[leg.side].facing;
        if (Number.isFinite(facing)) shoe.setFromAxisAngle(up, facing);
        else shoe.copy(actorRotation);
        soleOffset.fromArray(leg.reference.soleCenterOffsetXYZ).applyQuaternion(shoe);
        goal.sub(soleOffset);
        goal.lerpVectors(r, goal, w);
        direction.subVectors(goal, p);
        const asked = direction.length(),
          limit = l1 + l2 - 0.0001,
          length = Math.max(Math.abs(l1 - l2) + 0.0001, Math.min(asked, limit)),
          reachViolation = Math.max(0, asked - limit, Math.abs(l1 - l2) + 0.0001 - asked);
        direction.normalize();
        goal.copy(p).addScaledVector(direction, length);
        const along = (l1 * l1 - l2 * l2 + length * length) / (2 * length),
          height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
        bend.copy(forward).addScaledVector(direction, -forward.dot(direction));
        // A nearly straight leg still keeps the authored knee plane.
        if (bend.lengthSq() < 1e-10) bend.subVectors(q, p).addScaledVector(direction, -q.clone().sub(p).dot(direction));
        bend.normalize();
        kneeGoal.copy(p).addScaledVector(direction, along).addScaledVector(bend, height);
        aim(leg.hip, leg.knee, kneeGoal);
        aim(leg.knee, leg.foot, goal);
        rotation.fromArray(leg.reference.footQuaternion).premultiply(shoe);
        footRotation.slerp(rotation, w);
        leg.foot.parent.getWorldQuaternion(parentRotation).invert();
        leg.foot.quaternion.copy(parentRotation.multiply(footRotation));
        actor.updateMatrixWorld(true);
        leg.foot.getWorldPosition(r);
        last.push({
          side: leg.side,
          weight: w,
          ankle: r.toArray(),
          goal: goal.toArray(),
          drift: r.distanceTo(goal),
          reachViolation,
          reachSlack: limit - asked,
        });
      }
      return last;
    },
    evidence: () => last.map((entry) => ({ ...entry })),
  };
}

// The shipped walk repeats twice. playClip advances it 2.4 seconds per
// metre, so each quarter of the clip covers one step. Mid-stance lines up with
// the arms crossing. Plan from distance, independent of frame rate.
export const WALK_SECONDS_PER_METRE = 2.4;
const smooth = (t) => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

function levelRuns(points, step) {
  // Stop at a short switchback. The two longer legs then each have
  // their own take-off and landing, with the authored pivot between.
  function switchback(i) {
    const a = points[i - 2],
      b = points[i - 1],
      c = points[i],
      d = points[i + 1];
    if (!a || !d || Math.hypot(c[0] - b[0], c[2] - b[2]) >= step * 2) return false;
    const incoming = Math.atan2(b[0] - a[0], b[2] - a[2]),
      outgoing = Math.atan2(d[0] - c[0], d[2] - c[2]);
    return Math.cos(outgoing - incoming) < -0.5;
  }
  const segments = [];
  let run;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (a[1] !== b[1] || switchback(i)) {
      run = null;
      continue;
    }
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      length = Math.hypot(dx, dz);
    if (!run || dx * run.dx + dz * run.dz < -0.5 * length) run = { segments: [], length: 0 };
    const segment = { a, start: run.length, run, length, dx: dx / length, dz: dz / length };
    run.length += length;
    run.dx = segment.dx;
    run.dz = segment.dz;
    run.segments.push(segment);
    segments[i - 1] = segment;
  }
  return segments;
}

function point(run, d) {
  const distance = Math.max(0, Math.min(d, run.length));
  const s = run.segments.find((s) => s.start + s.length >= distance) ?? run.segments.at(-1);
  return [s.a[0] + s.dx * (distance - s.start), s.a[2] + s.dz * (distance - s.start)];
}

function bearing(run, d) {
  d = Math.max(0, Math.min(d, run.length));
  const a = point(run, d - 0.32),
    b = point(run, d + 0.32);
  return Math.atan2(b[0] - a[0], b[1] - a[1]);
}

function footprint(run, d, side) {
  const [x, z] = point(run, d),
    facing = bearing(run, d);
  return { x: x + side * Math.cos(facing), z: z - side * Math.sin(facing), facing };
}

export function createRoomStride(actor, reference, route, duration) {
  if (!reference || !Number.isFinite(duration) || duration <= 0) return null;
  const solver = createPlantedFeet(actor, reference),
    step = duration / (4 * WALK_SECONDS_PER_METRE);
  const segments = levelRuns(route.points, step);
  // Each landing is shared by the preceding and following swing. Keep
  // the surveyed left and right ankle spacing even on the inside bend.
  for (const segment of segments) {
    if (!segment || segment.start !== 0) continue;
    const run = segment.run;
    run.prints = Array.from({ length: Math.ceil(run.length / step) + 4 }, (_, i) => {
      const d = (i - 1) * step;
      return { L: footprint(run, d, -0.11), R: footprint(run, d, 0.11) };
    });
  }
  const hips = actor.getObjectByName("Hips"),
    bones = [];
  actor.traverse((o) => {
    if (o.isBone && /^(Thigh|Shin|Foot)[.]?[LR]$/.test(o.name)) bones.push([o, new THREE.Quaternion()]);
  });
  if (!hips || bones.length !== 6) return null;
  let height = null;
  return {
    // Restore before the mixer runs. It can skip writing a stationary
    // joint on consecutive frames, particularly in the drawn looks.
    restore() {
      if (height === null) return;
      hips.position.y = height;
      for (const [bone, rotation] of bones) bone.quaternion.copy(rotation);
      height = null;
    },
    apply(sample) {
      const s = segments[sample.segment];
      if (!s || sample.onStairs || sample.transfer || s.run.length < step) return null;
      const { run } = s;
      const d = s.start + Math.hypot(sample.position[0] - s.a[0], sample.position[2] - s.a[2]);
      const weight = smooth(Math.min(d, run.length - d) / step);
      if (weight < 0.001) return null;
      const phase = d / step;
      const yaw = turn(actor.rotation.y, bearing(run, d), weight);
      const feet = {};
      // The foot at the outside of a bend needs a little more reach.
      // Lower the pelvis enough to keep both knees free to bend.
      const before = bearing(run, d - step),
        after = bearing(run, d + step);
      const bend = Math.min(1, Math.abs(turn(before, after, 1) - before));
      let drop = 0.016 + 0.033 * Math.sin(Math.PI * phase) ** 2 + bend * 0.017;
      for (const side of ["L", "R"]) {
        const left = side === "L",
          offset = left ? -0.11 : 0.11,
          lag = left ? 0 : 1;
        const k = 2 * Math.floor((phase - lag + 0.5) / 2) + lag;
        // Hold the support foot through half the cycle. At mid-swing
        // pass beside it, avoiding a diagonal cut across a corner.
        const a = run.prints[k + 1][side],
          mid = run.prints[k + 2][side],
          b = run.prints[k + 3][side];
        const u = Math.max(0, phase - k - 0.5),
          t = smooth(u);
        const arc = 4 * t * (1 - t);
        const x = a.x + (b.x - a.x) * t + arc * (mid.x - (a.x + b.x) * 0.5);
        const z = a.z + (b.z - a.z) * t + arc * (mid.z - (a.z + b.z) * 0.5);
        const facing = t < 0.5 ? turn(a.facing, mid.facing, t * 2) : turn(mid.facing, b.facing, t * 2 - 1);
        const [ox, oy, oz] = reference[side].soleCenterOffsetXYZ;
        const y = 0.001 + 0.055 * Math.sin(Math.PI * u) ** 2;
        feet[side] = {
          position: [x + ox * Math.cos(facing) + oz * Math.sin(facing), s.a[1] + y, z + oz * Math.cos(facing) - ox * Math.sin(facing)],
          facing,
        };
        const dx = x - sample.position[0] - offset * Math.cos(yaw);
        const dz = z - sample.position[2] + offset * Math.sin(yaw);
        const limit = reference[side].upperLength + reference[side].lowerLength - 0.004;
        drop = Math.max(drop, hips.position.y - y + oy - Math.sqrt(Math.max(0, limit * limit - dx * dx - dz * dz)));
      }
      if (drop > 0.1) return null;
      actor.rotation.y = yaw;
      height = hips.position.y;
      // Compensate for the mixer's share of the ankle displacement
      // during the first and last step of a level stretch.
      for (const foot of [feet.L, feet.R]) foot.position[1] += (1 - weight) * drop;
      hips.position.y -= drop * weight;
      for (const [bone, rotation] of bones) rotation.copy(bone.quaternion);
      return solver.apply(feet, weight);
    },
  };
}
