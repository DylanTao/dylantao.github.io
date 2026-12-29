import * as THREE from "../three.module.min.js";

// Return the time to give the face. Cosmic cel holds the entire drawing on
// twos. Other drawn looks keep their own continuous eye and head motion.
export function advanceCharacterMixer(mixer, elapsed, delta, drawn, look) {
  const step = drawn ? Math.floor(elapsed * 12) / 12 : undefined;
  const bodyDelta = drawn ? Math.max(0, step - (mixer.userDataStep ?? step)) : delta;
  mixer.update(bodyDelta);
  mixer.userDataStep = step;
  return look === "cosmic" ? bodyDelta : delta;
}

// The typing keys put nearly a half-turn at the wrist. Linear skinning
// then collapses the ring of vertices shared by hand and forearm. Share
// a quarter-turn with the forearm instead. The palm sits on its local Y
// axis, so the inverse on the hand preserves finger poses between keys
// too. Adjust the mixer's copy, never the source animation.
export function fitTyping(clip) {
  if (clip.name !== "typing") return clip;
  const tracks = clip.tracks.slice();
  const q = new THREE.Quaternion();
  for (const [side, sign] of [
    ["L", 1],
    ["R", -1],
  ]) {
    const f = tracks.findIndex((t) => t.name === "Forearm" + side + ".quaternion");
    const h = tracks.findIndex((t) => t.name === "Hand" + side + ".quaternion");
    if (f < 0 || h < 0 || Math.abs(tracks[h].values[1]) < 0.85) return clip;
    const roll = new THREE.Quaternion(0, sign * Math.SQRT1_2, 0, Math.SQRT1_2);
    tracks[f] = tracks[f].clone();
    tracks[h] = tracks[h].clone();
    const forearm = tracks[f].values,
      hand = tracks[h].values;
    for (let i = 0; i < forearm.length; i += 4) q.fromArray(forearm, i).multiply(roll).toArray(forearm, i);
    roll.invert();
    for (let i = 0; i < hand.length; i += 4) q.fromArray(hand, i).premultiply(roll).toArray(hand, i);
  }
  // The exported sweep centres 0.48 radians to one side, sometimes
  // missing the glass. Leave 0.11 toward the end of the current line.
  // The code is 751 mm ahead of the neck and the upper lines are 130 mm
  // higher. Account for the different eye heights above that pivot.
  const h = tracks.findIndex((t) => t.name === "Head.quaternion");
  const eye = tracks.find((t) => t.name === "EyeL.position");
  if (h >= 0 && eye) {
    const pitch = Math.asin(eye.values[1] / Math.hypot(0.751, 0.13)) - Math.atan2(0.13, 0.751);
    if (pitch > 0 && pitch < 0.5) {
      const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.37);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch - 0.12);
      tracks[h] = tracks[h].clone();
      const head = tracks[h].values;
      for (let i = 0; i < head.length; i += 4) q.fromArray(head, i).premultiply(yaw).multiply(tilt).toArray(head, i);
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (v) => {
  const t = clamp(v, 0, 1);
  return t * t * t * (10 + t * (-15 + 6 * t));
};
const blinkCurve = (age) => (age < 0 ? 0 : age < 0.085 ? smooth(age / 0.085) : age < 0.125 ? 1 : age < 0.285 ? 1 - smooth((age - 0.125) / 0.16) : 0);
const protectedClip = (clip) => /sleep|pullup|dip|workout|coffee-prep|carry|walk/.test(clip);
const faceContactClip = (clip) => /^(drink|eat)$/.test(clip);
const gazeRange = [0.2, 0.12];

// The visitor's screen point is a ray through the real camera. Its target lies
// halfway between the eyes and the visitor, rather than in the eye plane (which
// would demand a 90-degree turn). Resolve it in the authored head's optical +Z
// frame: screen-right is not always character-right in an inhabited room.
export function cameraAttentionTarget(x, y, camera, origin, headRotation) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  camera.updateWorldMatrix(true, false);
  const visitor = camera.getWorldPosition(new THREE.Vector3());
  if (visitor.distanceToSquared(origin) < 0.0001) return null;
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), visitor.clone().lerp(origin, 0.5));
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(clamp(x, -1, 1), clamp(y, -1, 1)), camera);
  const target = ray.ray.intersectPlane(plane, new THREE.Vector3());
  if (!target) return null;
  const worldDirection = target.sub(origin).normalize();
  const direction = worldDirection.clone().applyQuaternion(headRotation.clone().invert());
  if (direction.z <= 0) return null; // A rear view cannot invite a visible gaze.
  const requested = [Math.atan2(direction.x, direction.z), Math.atan2(direction.y, Math.hypot(direction.x, direction.z))];
  return {
    direction: direction.toArray(),
    worldDirection: worldDirection.toArray(),
    requested,
    angles: requested.map((v, i) => clamp(v, -gazeRange[i], gazeRange[i])),
  };
}

// Pick the gesture once, when a visitor gets the figure's attention. The same
// camera ray and eye limits apply in every world. Timings are seconds, turns are
// a share of the requested yaw, and pitch and tilt are in radians.
function greeting(look) {
  switch (look) {
    case "cosmic":
      return { cels: true, release: returnFrame / 12 };
    case "field-guide": // Tip the head toward the find.
      return { rise: 0.5, release: 1.5, tail: 0.97, turn: 0.34, pitch: -0.024, tilt: -0.095, rate: 6 };
    case "silkscreen": // One level turn, held in register.
      return { rise: 0.33, release: 1.28, tail: 0.64, turn: 0.56, pitch: 0, tilt: 0, rate: 8 };
    case "pencil": // A sidelong glance under a lowered chin.
      return { rise: 0.58, release: 1.1, tail: 1.25, turn: 0.12, pitch: -0.066, tilt: 0.02, rate: 5 };
    case "paint": // Let the neck follow in a slow arc.
      return { rise: 0.78, release: 1.45, tail: 1.05, turn: 0.4, pitch: 0.022, tilt: 0.083, rate: 4 };
    case "thermal": // A quick lift that takes longer to cool.
      return { rise: 0.26, release: 0.68, tail: 1.85, turn: 0.46, pitch: 0.065, tilt: -0.028, rate: 8 };
    default:
      return null;
  }
}

// The mixer holds a drawing for two film frames. Give the additive joints their
// own exposure sheet relative to the invitation, so a dropped frame skips to
// the right pose. Eyes lead, the chin dips, then the tilt catches the turn.
// [gaze, share of yaw, chin lift in radians, roll in radians]
const glanceCels = [
  [0, 0, 0, 0],
  [0.53, 0, 0, 0],
  [1, 0.09, -0.022, 0],
  [1, 0.23, -0.059, -0.009],
  [1, 0.36, -0.059, -0.009],
  [1, 0.48, -0.032, 0.008],
  [1, 0.56, 0.071, 0.032],
  [1, 0.51, 0.05, 0.062],
  [1, 0.51, 0.05, 0.046],
];
const returnFrame = 11;
const glanceReturn = [
  [0.91, 0.51, 0.05, 0.046],
  [0.62, 0.44, 0.043, 0.041],
  [0.27, 0.27, 0.016, 0.034],
  [0.08, 0.09, -0.008, 0.017],
  [0, 0, -0.007, 0.005],
  [0, 0, 0, 0],
];

// The left page is the coast, the right a pressed frond. The eyes pick out
// the next mark first. The neck follows over the rest of the move. Each
// stop gives seconds from the start, then horizontal and vertical angles.
const coast = [0.16, 0.008];
const notes = [0.1, -0.105];
const tip = [-0.15, 0.045];
const stem = [-0.125, -0.108];
const fold = [0, 0];
const readingPaths = {
  realistic: [
    [0, fold],
    [0.85, coast],
    [2, coast],
    [2.68, notes],
    [4, notes],
    [4.8, tip],
    [5.4, tip],
    [6.9, stem],
    [8, stem],
    [8.7, fold],
  ],
  cosmic: [
    [0, fold],
    [0.33, coast],
    [2, coast],
    [2.33, tip],
    [3.67, tip],
    [4, stem],
    [5.4, stem],
    [5.83, fold],
  ],
  "field-guide": [
    [0, fold],
    [0.7, notes],
    [1.7, notes],
    [2.5, tip],
    [3.9, stem],
    [4.9, stem],
    [5.6, notes],
    [6.15, notes],
    [7, stem],
    [8.1, fold],
  ],
  silkscreen: [
    [0, fold],
    [0.6, coast],
    [2.7, coast],
    [3.55, [-0.16, 0.008]],
    [5.65, [-0.16, 0.008]],
    [6.25, fold],
  ],
  pencil: [
    [0, fold],
    [1.2, notes],
    [2.4, notes],
    [3.2, stem],
    [5, stem],
    [5.9, notes],
    [7.6, notes],
    [8.7, fold],
  ],
  paint: [
    [0, fold],
    [1.4, coast],
    [3.55, tip],
    [5.8, stem],
    [7.9, notes],
    [9.4, fold],
  ],
  thermal: [
    [0, fold],
    [0.45, tip],
    [1.35, tip],
    [2.45, coast],
    [3.55, coast],
    [6.85, fold],
  ],
};

function followPage(pose, look, seconds, weight, typing) {
  const path = readingPaths[look] || readingPaths.realistic;
  const t = seconds % path.at(-1)[0];
  let i = 1;
  while (path[i][0] < t) i++;
  const [from, a] = path[i - 1],
    [to, b] = path[i];
  const u = (t - from) / (to - from);
  const eyes = smooth(u * (look === "paint" ? 1.3 : 2.6));
  const follow = smooth(u);
  for (let axis = 0; axis < 2; ++axis) {
    const diff = b[axis] - a[axis];
    // At the desk the mixer already turns the neck. Scan a line, drop
    // a row or two and backtrack in the same rhythm as the printed page.
    const turn = typing ? 0 : weight * (a[axis] + follow * diff) * 0.38;
    const extent = typing && axis === 1 ? 0.6 : 1;
    const gaze = weight * (a[axis] + eyes * diff) * extent;
    pose.head[axis] += turn;
    pose.eye[axis] = clamp(pose.eye[axis] + gaze - turn, -gazeRange[axis], gazeRange[axis]);
  }
}

// A local authored attention score, not person detection. Eyes acknowledge an
// invitation before the head; a short hold and habituation protect the routine.
export function createCharacterMotion(seed = 0) {
  let time = 0,
    nextBlink = 2.8 + (seed % 7) * 0.17,
    blinkStart = -10,
    blinkCount = 0;
  let lastClip,
    readTime = 0,
    pageWeight = 0;
  let episode = null,
    cooldown = 0,
    eyeX = 0,
    eyeY = 0,
    headX = 0,
    headY = 0,
    headZ = 0;
  let pose = { blink: [0, 0], eye: [0, 0], head: [0, 0, 0], breath: 0, phase: "routine", seconds: 0 };
  return {
    canNotice: () => time >= cooldown && !episode,
    notice(x, y, look) {
      if (time < cooldown || episode || !Number.isFinite(x) || !Number.isFinite(y)) return false;
      episode = { start: time, x: clamp(x, -1, 1) * gazeRange[0], y: clamp(y, -1, 1) * gazeRange[1], gesture: greeting(look) };
      cooldown = time + 8.5 + (seed % 3) * 0.9;
      // An occasional blink bridges an intentional change of attention.
      if (blinkCount % 2 === 0) nextBlink = Math.min(nextBlink, time + 0.1);
      return true;
    },
    advance(delta, { active = true, clip = "idle", look = "realistic" } = {}) {
      if (!active || clip !== lastClip) readTime = pageWeight = 0;
      lastClip = clip;
      if (!active) {
        episode = null;
        eyeX = eyeY = headX = headY = headZ = 0;
        blinkStart = -10;
        nextBlink = time + 3.2;
        pose = { blink: clip === "sleep" ? [1, 1] : [0, 0], eye: [0, 0], head: [0, 0, 0], breath: 0, phase: "still", seconds: time };
        return pose;
      }
      const dt = Math.max(0, Number.isFinite(delta) ? delta : 0);
      time += dt;
      if (time >= nextBlink) {
        blinkStart = episode?.gesture?.cels ? nextBlink : time;
        blinkCount++;
        const intervals = [4.1, 5.8, 3.7, 6.3, 4.9];
        nextBlink = time + intervals[(blinkCount + seed) % intervals.length];
      }
      const protectedPose = protectedClip(clip);
      const headLocked = protectedPose || faceContactClip(clip);
      if (protectedPose) {
        episode = null;
        eyeX = eyeY = headX = headY = headZ = 0;
      }
      const ageAttention = episode ? time - episode.start : -1;
      const cue = episode?.gesture;
      const release = cue?.release ?? 1.35;
      const frame = cue?.cels ? Math.floor(ageAttention * 12 + 1e-8) : -1;
      const cel = frame < 0 ? null : frame < returnFrame ? glanceCels[Math.min(frame, glanceCels.length - 1)] : glanceReturn[frame - returnFrame];
      const age = (cel ? episode.start + frame / 12 : time) - blinkStart;
      const blink = Math.max(blinkCurve(age), blinkCount % 4 === 0 ? blinkCurve(age - 0.34) * 0.88 : 0);
      if (cel) {
        const [gaze, turn, lift, tilt] = cel;
        eyeX = episode.x * gaze;
        eyeY = episode.y * gaze;
        headX = headLocked ? 0 : episode.x * turn;
        headY = headLocked ? 0 : clamp(episode.y * turn * 0.55 + lift, eyeY - gazeRange[1], eyeY + gazeRange[1]);
        headZ = headLocked ? 0 : tilt * clamp(episode.x / 0.1, -1, 1);
      } else if (frame >= 0) {
        eyeX = eyeY = headX = headY = headZ = 0;
        episode = null;
      } else {
        const hold =
          ageAttention < 0
            ? 0
            : ageAttention < release
              ? smooth(ageAttention / 0.15)
              : 1 - smooth((ageAttention - release) / (cue ? cue.tail - 0.15 : 1.1));
        const headHold =
          ageAttention < 0.15
            ? 0
            : ageAttention < release
              ? smooth((ageAttention - 0.15) / (cue?.rise ?? 0.48))
              : 1 - smooth((ageAttention - release) / (cue?.tail ?? 1.25));
        const targetX = protectedPose ? 0 : (episode?.x || 0) * hold;
        const targetY = protectedPose ? 0 : (episode?.y || 0) * hold;
        eyeX += (targetX - eyeX) * (1 - Math.exp(-dt * 22));
        eyeY += (targetY - eyeY) * (1 - Math.exp(-dt * 22));
        if (headLocked) headX = headY = headZ = 0;
        else {
          const follow = 1 - Math.exp(-dt * (cue?.rate ?? 5));
          headX += ((episode?.x || 0) * headHold * (cue?.turn ?? 0.42) - headX) * follow;
          // Keep enough of the eyes' vertical range in reserve to meet a high or low invitation.
          const lift = cue ? clamp(cue.pitch, episode.y * 0.7 - gazeRange[1], episode.y * 0.7 + gazeRange[1]) : 0;
          headY += ((episode?.y || 0) * headHold * 0.3 + lift * headHold - headY) * follow;
          const tilt = cue ? cue.tilt * clamp(episode.x / 0.1, -1, 1) : 0;
          headZ += (tilt * headHold - headZ) * follow;
        }
        if (ageAttention > 2.65) episode = null;
      }
      // Submillimeter breath and a slight neck settle add overlap without
      // touching Spine, Root or the fitted wrists, fingers and feet.
      const breath = headLocked || cel ? 0 : Math.sin((time * Math.PI * 2) / 4.7 + seed * 0.31);
      pose = {
        blink: clip === "sleep" ? [1, 1] : [blink, Math.max(blinkCurve(age - 0.012), blinkCount % 4 === 0 ? blinkCurve(age - 0.352) * 0.88 : 0)],
        eye: [eyeX - headX, clamp(eyeY - headY, -gazeRange[1], gazeRange[1])],
        head: [headX, headY + breath * 0.006, headLocked || cel ? headZ : headZ + Math.sin(time * 0.61) * 0.003],
        breath: breath * 0.00065,
        phase: protectedPose ? "routine" : episode ? (ageAttention < 0.25 ? "glance" : ageAttention < release ? "acknowledge" : "return") : "routine",
        seconds: time,
      };
      if (clip === "reading" || clip === "typing") {
        // Keep the place on the page while he acknowledges a visitor.
        const lookingUp = ageAttention >= 0;
        if (!lookingUp) readTime += dt;
        pageWeight = clamp(pageWeight + (lookingUp ? -dt / 0.15 : dt / 0.55), 0, 1);
        if (pageWeight) followPage(pose, look, readTime, smooth(pageWeight), clip === "typing");
      }
      return pose;
    },
    evidence: () => ({
      ...pose,
      blink: [...pose.blink],
      eye: [...pose.eye],
      head: [...pose.head],
      blinkCount,
      cooldownRemaining: Math.max(0, cooldown - time),
    }),
  };
}

export function createCharacterPerformance(actor, avatarId = "") {
  const seed = [...avatarId].reduce((value, c) => value + c.charCodeAt(0), 0);
  const motion = createCharacterMotion(seed);
  const bones = [],
    lids = [];
  actor.traverse((o) => {
    if (o.isBone && (o.name === "Head" || /^Eye[._]?[LR]$/.test(o.name)))
      bones.push({ bone: o, rotation: o.quaternion.clone(), position: o.position.clone() });
    if (o.morphTargetDictionary?.BlinkL !== undefined) lids.push(o);
  });
  let applied = false;
  let canAttend = true,
    attentionTarget = null;
  const head = bones.find(({ bone }) => bone.name === "Head"),
    eyes = bones.filter(({ bone }) => bone !== head?.bone);
  const offset = new THREE.Quaternion(),
    euler = new THREE.Euler(),
    origin = new THREE.Vector3(),
    opticalRotation = new THREE.Quaternion(),
    eyePosition = new THREE.Vector3();
  return {
    notice(x, y, camera, look) {
      if (!canAttend || !motion.canNotice()) return false;
      if (!camera) return motion.notice(x, y, look);
      if (!head || !eyes.length) return false;
      actor.updateWorldMatrix(true, true);
      origin.set(0, 0, 0);
      eyes.forEach(({ bone }) => origin.add(bone.getWorldPosition(eyePosition)));
      origin.divideScalar(eyes.length);
      // Exclude our previous additive turn; its authored baseline is retained
      // for restoration before the next mixer/contact update.
      if (head.bone.parent) head.bone.parent.getWorldQuaternion(opticalRotation);
      else opticalRotation.identity();
      opticalRotation.multiply(applied ? head.rotation : head.bone.quaternion);
      attentionTarget = cameraAttentionTarget(x, y, camera, origin, opticalRotation);
      return attentionTarget ? motion.notice(...attentionTarget.angles.map((v, i) => v / gazeRange[i]), look) : false;
    },
    restore() {
      if (!applied) return;
      for (const { bone, rotation, position } of bones) {
        bone.quaternion.copy(rotation);
        bone.position.copy(position);
      }
      applied = false;
    },
    update(delta, { active, clip, look }) {
      canAttend = active && !protectedClip(clip);
      const pose = motion.advance(delta, { active, clip, look });
      if (!canAttend) attentionTarget = null;
      for (const entry of bones) {
        const { bone, rotation, position } = entry;
        rotation.copy(bone.quaternion);
        position.copy(bone.position);
        const isHead = bone.name === "Head";
        const [yaw, pitch] = isHead ? pose.head : pose.eye;
        // Exported optical forward is Three +Z: screen-up is negative X,
        // horizontal attention turns about Y, and only the head rolls about Z.
        euler.set(-pitch, yaw, isHead ? pose.head[2] : 0, "XYZ");
        if (isHead) {
          bone.position.y += pose.breath;
        }
        bone.quaternion.multiply(offset.setFromEuler(euler));
      }
      lids.forEach((mesh) =>
        ["L", "R"].forEach((side, i) => {
          mesh.morphTargetInfluences[mesh.morphTargetDictionary["Blink" + side]] = pose.blink[i];
        })
      );
      applied = true;
    },
    evidence: () => ({
      ...motion.evidence(),
      eyelidMeshes: lids.length,
      headOnly: true,
      attentionTarget: attentionTarget
        ? {
            direction: [...attentionTarget.direction],
            worldDirection: [...attentionTarget.worldDirection],
            requested: [...attentionTarget.requested],
            angles: [...attentionTarget.angles],
          }
        : null,
    }),
    dispose() {
      this.restore();
      canAttend = false;
      attentionTarget = null;
      lids.forEach((mesh) =>
        ["L", "R"].forEach((side) => {
          mesh.morphTargetInfluences[mesh.morphTargetDictionary["Blink" + side]] = 0;
        })
      );
      bones.length = lids.length = 0;
    },
  };
}
