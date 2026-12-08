// The hour's shot: what full screen shows when the visitor has not chosen a view of their own. One
// composed camera for each thing Sirui does in his day (routine.mjs), in a wide version for a
// landscape screen and a tall one for a phone held upright. Each was framed by eye at the hour it
// is used (bin/lab_scene.cjs): he is readable in it, the light of that hour is in it, and the sea
// or the sky where the room has one.
//
// Web axes: x north, y up, z inland (the sea is toward -z). A camera is { eye, target, fov }, fov the
// vertical lens in degrees, used exactly as written (the tall versions are composed for 390 by 844).
// A shot names what is in its frame only when the routine's own label would not (`caption`, shown
// in the status while the shot is up): the whiskey is in the library, not before the Pacific.
const shot = (eye, target, fov) => ({ eye, target, fov });

// At the desk: his profile at the screens, the brass lamp and the shelves of records above (the
// study is a cave room; its light is the lamp's at every hour).
const desk = {
  room: "study",
  wide: shot([-10.2, 1.5, 2.7], [-10.85, 1.05, 4.9], 52),
  tall: shot([-9.4, 1.7, 3.0], [-10.8, 1.0, 4.9], 62),
};
// Coffee at the kitchen counter: him at the machine with the pool, the terrace and the sea behind
// (the tall shot comes round to his face; the wide one looks past him to the water).
const counter = {
  room: "kitchen",
  wide: shot([-2.9, 1.9, 9.3], [-4.1, 0.9, 4.4], 42),
  tall: shot([-4.3, 1.8, 9.6], [-3.8, 1.15, 5.8], 64),
};
// A meal at the round table in the glass nook, seen from across the table: his face, his bowl and the bear on the wall.
const table = {
  room: "kitchen",
  wide: shot([-2.6, 1.35, 3.2], [-4.0, 0.5, 5.1], 50),
  tall: shot([-2.8, 1.3, 3.4], [-4.0, 0.42, 5.1], 62),
};

export const HOUR_SHOTS = {
  coding: desk,
  work: desk,
  reading: desk,
  breakfast: counter,
  lunch: table,
  dinner: table,
  // Between sets: him beside the rack, the session on the screen, the living room's fire beyond.
  workout: {
    room: "gym",
    wide: shot([10.4, 1.7, 5.0], [7.5, 1.15, 6.9], 52),
    tall: shot([9.2, 1.9, 4.6], [7.6, 1.0, 6.8], 64),
  },
  // In the tub, by the lantern and the plants, from the bath's open side.
  soak: {
    room: "onsen",
    wide: shot([1.3, 4.1, 9.6], [3.2, 2.85, 11.1], 52),
    tall: shot([1.5, 4.15, 9.6], [3.25, 2.9, 11.1], 62),
  },
  // From the sea side of the sunken lounge, where the view he is watching would be: his face, the hanging fire, the stair behind.
  lounge: {
    room: "lounge",
    wide: shot([-1.6, 1.3, 5.9], [0.1, 0.25, 8.6], 46),
    tall: shot([-0.3, 1.5, 5.6], [0.1, 0.25, 8.6], 62),
  },
  // Whiskey nights on the library loveseat (the study-whiskey-lounge station), facing the fire,
  // framed by the library's doorway; the tall shot is his profile against the fire.
  "lounge:library": {
    room: "library",
    caption: "A whiskey by the fire",
    wide: shot([-10.5, 1.5, 0.6], [-10.55, 1.0, 2.9], 52),
    tall: shot([-9.2, 1.55, 1.3], [-10.9, 0.8, 3.2], 64),
  },
  // Asleep: not in his bed but the house he sleeps in, from the water at a respectful distance, its
  // upper floor where the bedroom is (at night a few lamps, in the morning the sun on the cliff).
  sleep: {
    room: "outside",
    caption: "Asleep upstairs",
    wide: shot([-9, 3.0, -22], [-6.5, 2.8, 5], 42),
    tall: shot([-9, 3.0, -22], [-6.5, 3.2, 5], 58),
  },
};

// A screen narrower than it is tall takes the tall version.
export const shotShape = (aspect) => (aspect > 0 && aspect < 1 ? "tall" : "wide");

// The shot for this minute of his day. `routine` is resolveRoutine()'s result. Null when the
// activity has no composed shot, or a station moved him to a room the shot does not show (the
// visitor then keeps the card's own framing of where he is).
export function hourShotFor(routine, aspect, { shots = HOUR_SHOTS } = {}) {
  if (!routine?.id) return null;
  // A station can seat him in another room (the whiskey on the library loveseat): its own shot first.
  const id = shots[`${routine.id}:${routine.room}`] ? `${routine.id}:${routine.room}` : routine.id;
  const entry = shots[id];
  if (!entry) return null;
  // An exterior shows the house he is in; every other shot shows the room he is in.
  if (entry.room !== "outside" && entry.room !== routine.room) return null;
  const shape = shotShape(aspect);
  const camera = entry[shape] ?? entry.wide;
  return { id, shape, room: entry.room, caption: entry.caption ?? null, eye: [...camera.eye], target: [...camera.target], fov: camera.fov };
}

// Whether full screen should take the visitor to the hour's shot. Any choice of their own this
// visit (a room, a destination, a drag, a zoom, a walk, a guided visit, an object in focus, the
// lab's free camera) keeps their framing instead.
export function wantsHourShot({ following, followClock, visit, walking, focused, lab }) {
  return Boolean(following && followClock && !visit && !walking && !focused && !lab);
}

// An ease that starts and ends gently and never overshoots (quintic smootherstep).
export function easeShot(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const direction = (from) => {
  const d = from.target.map((v, i) => v - from.eye[i]);
  const length = Math.hypot(...d) || 1;
  return d.map((v) => v / length);
};

// How to get from one view to another: a cut with reduced or paused motion, a dissolve when the
// two are far apart, turned far round or a wall stands between them, otherwise a move.
export const SHOT_MOVE_SECONDS = 1.4;
export const SHOT_DISSOLVE_METRES = 9;
export function shotTransition(from, to, { still = false, blocked = false } = {}) {
  if (still) return "cut";
  if (blocked) return "dissolve";
  if (distance(from.eye, to.eye) > SHOT_DISSOLVE_METRES) return "dissolve";
  const [a, b] = [direction(from), direction(to)];
  if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < -0.2) return "dissolve";
  return "move";
}

// A pose along the move at time fraction t: the eye and the point looked at travel together, so
// the subject stays in frame, and the camera is aimed with the world's up (no roll).
export function sampleShotMove(from, to, t) {
  const k = easeShot(t);
  const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
  return { eye: mix(from.eye, to.eye), target: mix(from.target, to.target), fov: from.fov + (to.fov - from.fov) * k };
}

// Yaw and pitch of a view, in the controller's free-look convention (yaw about +y from +z).
export function lookAngles(view) {
  const [dx, dy, dz] = view.target.map((v, i) => v - view.eye[i]);
  const length = Math.hypot(dx, dy, dz) || 1;
  return { yaw: Math.atan2(dx, dz), pitch: Math.asin(Math.max(-1, Math.min(1, dy / length))) };
}
