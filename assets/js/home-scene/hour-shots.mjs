// The hour's shot: what full screen shows while the visitor is following Sirui.
// Each activity has a wide and tall composition. Only change it for a drawing
// when the light, silhouette or an important object calls for another angle.
//
// Web axes: x north, y up, z inland (the sea is toward -z). A camera is { eye, target, fov }, fov the
// vertical lens in degrees, used exactly as written (the tall versions are composed for 390 by 844).
// A shot names what is in its frame only when the routine's own label would not (`caption`, shown
// in the status while the shot is up): the whiskey is in the library, not before the Pacific.
const shot = (eye, target, fov) => ({ eye, target, fov });

// A visitor exploring an unoccupied room needs a line of sight past the bath
// screen, the raised bed and the study chair. Keep the resident's own framing
// when he is there. These initial orbits still pass through the collision arm.
const bath = { target: [3.1, 3.15, 11.15], yaw: 3.59, pitch: 0.49, radius: 2.08, fov: 72 };
const emptyRooms = new Map([
  ["onsen", bath],
  ["sleep", { target: [-6.8, 2.02, 6.92], yaw: 2.7, pitch: 0.32, radius: 2.9, fov: 64 }],
  ["library", { target: [-10.5, 1, 2.9], yaw: 3.14, pitch: 0.21, radius: 2.3, fov: 64 }],
]);
// Fit the moving lifter and both ends of the bar. The lounge angle looks
// past the hanging chimney, with the flame still at the edge of the shot.
const occupiedRooms = new Map([
  ["gym", { target: [8.75, 1.17, 7], yaw: 3, pitch: 0.22, radius: 2.7, fov: 48 }],
  ["lounge", { target: [0.32, 0.55, 7.96], yaw: 3.29, pitch: 0.24, radius: 3.8, fov: 39 }],
  ["onsen", bath],
]);
// The bed can become occupied while the visitor stays in the room.
// Leave room on the pillow side for the largest of the five heads.
const narrowBedroom = { target: [-7, 2.12, 6.9], yaw: 2.9, pitch: 0.39, radius: 2.94, fov: 64 };
// Look diagonally along the bath tray from inside the glazed corner. A wider
// vertical lens on tall phones keeps the lantern beside the seated figure.
const narrowBath = { target: [3.43, 3.16, 10.86], yaw: 3.92, pitch: 0.65, radius: 2.15, fov: 72, portrait: { minAspect: 0.66, max: 102 } };
export function roomArrival(room, residentRoom, portrait = false) {
  if (portrait && room === "sleep") return narrowBedroom;
  if (portrait && room === "onsen") return narrowBath;
  return (room === residentRoom ? occupiedRooms : emptyRooms).get(room) ?? null;
}

// At the desk: his profile at the screens, the brass lamp and the shelves of records above (the
// study is a cave room; its light is the lamp's at every hour).
const desk = {
  room: "study",
  wide: shot([-10.72, 1.82, 2.71], [-11.14, 0.96, 4.94], 54),
  // Side of the chair, just before the lampshade crosses the keyboard.
  // Both hands and the open book clear the head at phone width.
  tall: shot([-10.58, 1.87, 2.66], [-10.93, 1, 4.88], 59),
  looks: {
    // Keep a strip of indigo between the profile and the two hot screens.
    thermal: {
      wide: shot([-10.81, 1.82, 2.71], [-11.25, 0.91, 4.94], 63),
      tall: shot([-10.72, 1.82, 2.71], [-10.93, 1, 4.88], 62),
    },
    // Give the tools and lamp their own space on the drawing.
    "field-guide": { wide: shot([-10.58, 1.87, 2.66], [-11.28, 0.99, 4.86], 58) },
    pencil: { wide: shot([-10.89, 1.34, 2.77], [-11.12, 0.96, 4.87], 53) },
  },
};
// Across the round table, below the paper shade and inside the window
// post. Leave room for the glass to travel from the near rim to the lips.
const table = {
  room: "kitchen",
  wide: shot([-2.58, 0.88, 3.84], [-4.16, 0.68, 5.05], 50),
  tall: shot([-2.58, 0.88, 3.84], [-4.09, 0.57, 5.1], 63),
  looks: {
    thermal: { wide: shot([-2.58, 0.88, 3.84], [-4.37, 0.65, 4.93], 59) },
    "field-guide": { wide: shot([-2.51, 1.07, 3.76], [-4.19, 0.66, 4.96], 55) },
  },
};

// Breakfast and training use the room orbit. One fixed frame cannot hold
// the walk between stations (December 8, F9).
export const HOUR_SHOTS = {
  coding: desk,
  work: desk,
  reading: desk,
  lunch: table,
  dinner: table,
  // Just inside the timber screen. Frame the lantern and the pool together
  // on a wide screen. On a phone, look past the spout toward his face.
  soak: {
    room: "onsen",
    wide: shot([2.24, 4.14, 9.55], [3.36, 3.22, 10.9], 62),
    tall: shot([2.54, 3.93, 9.5], [3.16, 3.18, 10.96], 70),
    looks: {
      thermal: {
        wide: shot([2.24, 4.14, 9.55], [3.53, 3.22, 10.79], 69),
        tall: shot([2.24, 4.14, 9.55], [3.12, 3.23, 11], 70),
      },
      paint: { wide: shot([2.05, 3.95, 9.64], [3.12, 3.22, 11.03], 58) },
      cosmic: { wide: shot([2.54, 3.93, 9.5], [3.41, 3.18, 10.8], 67) },
    },
  },
  // From the sea side of the sunken lounge, where the view he is watching would be: his face, the hanging fire, the stair behind.
  lounge: {
    room: "lounge",
    wide: shot([-0.28, 1.33, 5.45], [0.82, 0.52, 8.13], 52),
    tall: shot([-0.3, 1.5, 5.6], [0.1, 0.25, 8.6], 62),
    looks: {
      // Leave the chimney beyond the plate when its solid ink would dominate.
      silkscreen: { wide: shot([-1.6, 1.3, 5.9], [-0.18, 0.38, 8.6], 44) },
      thermal: {
        wide: shot([-0.28, 1.33, 5.45], [0.85, 0.53, 8.13], 61),
        tall: shot([-0.28, 1.33, 5.45], [0.14, 0.51, 8.33], 63),
      },
    },
  },
  // Whiskey nights on the library loveseat (the study-whiskey-lounge station), facing the fire,
  // framed by the library's doorway; the tall shot is his profile against the fire.
  "lounge:library": {
    room: "library",
    caption: "A whiskey by the fire",
    wide: shot([-10.5, 1.55, 0.56], [-10.87, 0.9, 2.82], 61),
    tall: shot([-9.47, 1.57, 0.93], [-11.06, 0.82, 3.04], 70),
    looks: {
      thermal: { wide: shot([-10.72, 1.61, 0.63], [-11.13, 0.94, 2.81], 65) },
      paint: { wide: shot([-10.72, 1.61, 0.63], [-10.89, 0.94, 2.81], 65) },
    },
  },
  // Asleep: not in his bed but the house he sleeps in, from the water at a respectful distance, its
  // upper floor where the bedroom is (at night a few lamps, in the morning the sun on the cliff).
  sleep: {
    room: "outside",
    caption: "Asleep upstairs",
    wide: shot([-11, 2.5, -40], [0, 2.1, 0], 38),
    tall: shot([-14, 3, -36], [-2.5, 3.1, 3], 68),
    looks: {
      thermal: {
        wide: shot([-24, 3.5, -46], [-1.7, 3.6, 0], 36),
        tall: shot([-24, 3.5, -46], [-1.7, 3.6, 0], 65),
      },
      pencil: { wide: shot([-14, 3, -36], [-2.5, 3.1, 3], 40) },
    },
  },
};

// A screen narrower than it is tall takes the tall version.
export const shotShape = (aspect) => (aspect > 0 && aspect < 1 ? "tall" : "wide");

// The coffee route goes from the recessed seat over the step and along
// the counter. Use the actual feet on each leg, in either direction.
// Beside the chair the lens stays under the shade. At the grinder it
// looks along the worktop so the working hand clears the shoulder.
export function breakfastOrbit(coffee, position = coffee.seat) {
  const [x, , z] = position;
  const step = coffee.approach[1][2];
  const stand = Math.min(1, Math.max(0, (z - coffee.seat[2]) / (step - coffee.seat[2])));
  const grinder = coffee.grinder[2] - 0.2;
  const along = Math.min(1, Math.max(0, (z - step) / (grinder - step)));
  // Move a little farther along the worktop for the reach into the brewer.
  const reach = Math.min(1, Math.max(0, (z - grinder) / (coffee.actor[2] - 0.2 - grinder)));
  const target = [x - 0.12 * stand, 0.66 + 0.35 * stand, z - 0.11 + 0.22 * stand];
  const dx = -2.58 + 0.06 * stand - 0.88 * along - 0.38 * reach - target[0];
  const dy = 1.36 + 0.19 * stand + 0.51 * along - 0.23 * reach - target[1];
  // Keep the entire move in front of the pendant, including the return.
  const dz = 4.13 - 0.2 * stand + 1.26 * along + 0.21 * reach - target[2];
  const radius = Math.hypot(dx, dy, dz);
  return { target, yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / radius), radius };
}

// The shot for this minute of his day. `routine` is resolveRoutine()'s result. Null when the
// activity has no composed shot, or a station moved him to a room the shot does not show (the
// visitor then keeps the card's own framing of where he is).
export function hourShotFor(routine, aspect, { shots = HOUR_SHOTS, look = "realistic" } = {}) {
  if (!routine?.id) return null;
  // A station can seat him in another room (the whiskey on the library loveseat): its own shot first.
  const id = shots[`${routine.id}:${routine.room}`] ? `${routine.id}:${routine.room}` : routine.id;
  const entry = shots[id];
  if (!entry) return null;
  // An exterior shows the house he is in; every other shot shows the room he is in.
  if (entry.room !== "outside" && entry.room !== routine.room) return null;
  const shape = shotShape(aspect);
  const camera = entry.looks?.[look]?.[shape] ?? entry[shape] ?? entry.wide;
  return { id, shape, look, room: entry.room, caption: entry.caption ?? null, eye: [...camera.eye], target: [...camera.target], fov: camera.fov };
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
