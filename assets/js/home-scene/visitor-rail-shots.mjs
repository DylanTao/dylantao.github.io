import { ORBIT_DIRECTION } from "./camera.mjs";
import { coastalDaylight } from "./daylight.mjs";
import { pacificClock } from "./routine.mjs?v=day-20261229";
import { SEA_LEVEL } from "./sea-optics.mjs";

const anchor = (name, offset) => ({ anchor: name, offset });
const lookAtSea = (eye) => [eye[0] + 12, -6.2, eye[2] - 56];
// The near headland masks the living-room arch from offshore. A level track
// along the water uncovers it. At dusk the returning phrase takes the way back.
const wideCoast = { eye: [-52, 5.8, -64], target: [18, 1.9, -14], fov: 41 };
const houseAcrossWater = { eye: [-18, 5.8, -66], target: [1, 2.1, 0], fov: 34 };
// The lighting studies were made on this La Jolla date. An evening minute from
// that shoot is still broad daylight in June. Match the sun for these exteriors.
const lightStudyDate = "2026-11-20";
const sunlitCuts = new Set(["coast-dawn", "training", "glass-lift", "coast-dusk", "boat-west", "boat-east"]);

function matchSun(dateKey, studyMinute) {
  if (dateKey === lightStudyDate || !Number.isFinite(studyMinute) || studyMinute < 0 || studyMinute >= 1440) return studyMinute;
  const altitude = coastalDaylight(lightStudyDate, studyMinute).altitude;
  const morning = studyMinute < 720;
  let lo = morning ? 240 : 840;
  let hi = morning ? 660 : 1380;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const height = coastalDaylight(dateKey, mid).altitude;
    const earlier = morning ? height < altitude : height > altitude;
    if (earlier) lo = mid;
    else hi = mid;
  }
  return Math.abs(coastalDaylight(dateKey, lo).altitude - altitude) < Math.abs(coastalDaylight(dateKey, hi).altitude - altitude) ? lo : hi;
}
const keys = (eyes, target) =>
  eyes.map((eye, i) => ({
    at: eyes.length === 1 ? 0 : i / (eyes.length - 1),
    eye,
    target: typeof target === "function" ? target(eye, i) : target,
  }));

function roomTripod(config, roomId) {
  const room = config.rooms?.find((entry) => entry.id === roomId);
  if (!room?.camera || !room.target) return null;
  const direction = ORBIT_DIRECTION(room.camera.yaw, room.camera.pitch);
  return { point: room.target.map((value, i) => value + room.camera.radius * direction[i]), target: room.target };
}

const fixed = (config, room, id, caption, minute, eye, target, { look, activity, fov = 33 } = {}) => {
  const authored = roomTripod(config, room);
  return {
    id,
    caption,
    duration: 5,
    minute,
    room,
    fov,
    look,
    activity,
    keys: keys([eye ?? authored?.point], target ?? authored?.target),
  };
};

// The player owns the cleared path, time and score. Re-aim a few of the
// tripods for the actual canvas and ink, including a drawing chosen mid-cut.
// The film controls cover more of the foreground than the hour's caption.
export function frameFilmShot(pose, aspect, look, still = false) {
  const tall = aspect > 0 && aspect < 1;
  const heat = look === "thermal";
  switch (pose.shot) {
    case "coast-night":
      // The moving film matches the end of the dusk track. In the independent
      // portrait still, keep both the warm windows and their reflection in view.
      if (still && tall) return { ...pose, target: [6, -2.65, 0], fov: 24 };
      break;
    case "desk":
      if (tall) return { ...pose, target: [-10.94, 0.96, 4.88] };
      if (heat) return { ...pose, target: [-11.26, 0.84, 4.87], fov: 62 };
      break;
    case "breakfast":
      if (tall) return { ...pose, target: [-4.08, 0.54, 5.1] };
      if (heat) return { ...pose, target: [-4.35, 0.54, 4.94], fov: 58 };
      break;
    case "training":
      // The sunset and the rowing stroke fall on opposite sides of the bike.
      return { ...pose, target: tall ? [10.17, 0.76, 2.83] : [9.55, 0.81, 2.83], fov: look === "cosmic" ? 64 : 59 };
    case "onsen":
      if (tall) return { ...pose, target: [3.12, 3.13, 11.1] };
      if (heat) return { ...pose, target: [3.46, 3.12, 10.87], fov: 73 };
      break;
    case "listening-room":
      if (look === "pencil") return { ...pose, target: [-12.17, 1.27, -7.49], fov: 53 };
      break;
  }
  return pose;
}

// The straight arrival's public Walk route owns its eye positions. Meter-based
// keys keep the longer landings and stair treads at the same physical speed.
export const FILM_STAIR_EYE = 1.5;
const arrivalPoint = ([x, floor, z], height) => [x, floor + height, z];
const span = (a, b) => Math.hypot(...a.map((n, i) => n - b[i]));

function straightArrivalEyes(config) {
  return config.entrance?.straightDescent && config.walk?.mainEntryRoute?.length > 1
    ? config.walk.mainEntryRoute.map((point) => arrivalPoint(point, FILM_STAIR_EYE))
    : null;
}

// Where the eye rests on the way down the opened stair hall (December 7), composed by eye at the
// film's minute like the hour shots (hour-shots.mjs): each aim is held from its station (the web z
// of the eye) and eased into the next. Web axes: x north, y up, z inland; the stair runs down
// toward -z along x 0.195, the bed and the maple are on its west side under the open slot.
export const ARRIVAL_AIMS = [
  // From the top of the stair: down the court flight and through the gate, to the slot's light on the bed.
  { z: 31.4, target: [-0.9, 6.6, 20.6] },
  // Through the gate: the maple and the bed under the slot, beside the hall flight.
  { z: 24.4, target: [-2.1, 5.0, 18.7] },
  // Down the hall flight beside the bed, the maple's crown at the landing.
  { z: 21.2, target: [-1.8, 3.8, 17.4] },
  // The landing turns the eye down the first flight to the passage.
  { z: 19.2, target: [0.195, 1.2, 13.4] },
  // Down the first flight under the passage lintel, the eye on the treads and the passage floor so the
  // lintel's soffit stays above the frame.
  { z: 16.2, target: [0.195, 0.5, 11.6] },
  // Along the passage, level again, to the pivot door and the living floor beyond.
  { z: 13.4, target: [0.195, 1.3, 9.2] },
];
const ease = (t) => t * t * (3 - 2 * t);

function arrivalAim(z) {
  const aims = ARRIVAL_AIMS;
  if (z >= aims[0].z) return aims[0].target.slice();
  for (let i = 1; i < aims.length; i++)
    if (z >= aims[i].z) {
      const t = ease((aims[i - 1].z - z) / (aims[i - 1].z - aims[i].z));
      return aims[i - 1].target.map((value, axis) => value + (aims[i].target[axis] - value) * t);
    }
  return aims.at(-1).target.slice();
}

function straightArrivalKeys(eyes) {
  if (!eyes) return null;
  let total = 0;
  const offsets = eyes.map((p, i) => (total += i ? span(p, eyes[i - 1]) : 0));
  if (!(total > 0)) return null;
  return eyes.map((eye, i) => ({ at: offsets[i] / total, eye, target: arrivalAim(eye[2]) }));
}

export function visitorRailRegions(config) {
  const previous = config.visitorFilm?.collisionRegions ?? [];
  const eyes = straightArrivalEyes(config);
  const hall = config.entrance?.hall;
  if (!eyes || !hall) return previous;
  // The local field now follows the full live hall from clifftop to the foyer.
  // Its small cell and the same collision classification still protect the near plane.
  return [
    {
      min: [hall.min[0] - 0.3, hall.min[1] - 0.3, Math.min(hall.min[2], eyes.at(-1)[2]) - 0.5],
      max: hall.max.map((value) => value + 0.3),
      cell: 0.1,
      air: eyes.filter((_, i) => i % 8 === 0 || i === eyes.length - 1),
    },
    ...previous.slice(1),
  ];
}

export function visitorRailShots(config, dateKey = pacificClock(new Date(), config.timeZone).dateKey) {
  const extra = config.visitorFilm ?? {};
  const landmarks = extra.landmarks ?? {};
  const shots = [
    {
      id: "coast-dawn",
      caption: "The coast at dawn",
      duration: 12,
      minute: 425,
      room: "outside",
      keys: [
        { ...wideCoast, at: 0 },
        { ...houseAcrossWater, at: 1 },
      ],
    },
    {
      id: "living-floor",
      caption: "The living floor",
      duration: 15,
      minute: 557,
      room: "lounge",
      fov: 39,
      activity: "lounge",
      keys: keys(
        [
          [2.09, 1.602618, 4.44],
          [0.64, 1.602618, 4.44],
        ],
        [-0.2, 0.95, 7.5]
      ),
    },
    fixed(config, "kitchen", "breakfast", "Breakfast", 486, [-2.58, 0.88, 3.84], [-4.16, 0.54, 5.05], { activity: "breakfast", fov: 53 }),
    fixed(config, "study", "desk", "At the desk", 736, [-10.72, 1.82, 2.71], [-11.14, 0.9, 4.94], { look: "paint", activity: "work", fov: 54 }),
    fixed(config, "gym", "training", "Training at dusk", 998, [9.31, 1.61793, 4.16], [9.48, 1.3, 2.8], {
      look: "paint",
      activity: "rowing",
      fov: 47,
    }),
    fixed(config, "onsen", "onsen", "The upper bath at night", 1295, [2.215, 4.202397, 9.847], [3.38, 3.07, 10.94], {
      look: "paint",
      activity: "soak",
      fov: 69,
    }),
    {
      id: "section",
      caption: "The cliff in section",
      duration: 10,
      minute: 725,
      room: "overview",
      fov: 33,
      look: "paint",
      keys: keys(
        [
          [0, 10.2, -8.6],
          [0, 17.5, -8.6],
        ],
        [0.35, 2.7, 6.9]
      ),
    },
    {
      id: "coast-dusk",
      caption: "Dusk from the sea",
      duration: 14,
      minute: [993, 1035],
      room: "outside",
      look: "paint",
      keys: [
        { ...houseAcrossWater, at: 0 },
        { ...wideCoast, at: 1 },
      ],
    },
    { id: "coast-night", caption: "Night on the coast", duration: 6, minute: 1275, room: "outside", keys: [{ ...wideCoast, at: 0 }] },
  ];
  if (config.estateOutdoors?.pavilion?.coveredKitchen) {
    shots.splice(
      2,
      0,
      fixed(config, "outside", "dining-terrace", "Dining under the study roof", 581, [-9.61, 1.601, 0.32], [-10.55, 0.94, -3.55], { fov: 52 })
    );
  }
  const arrival =
    straightArrivalKeys(straightArrivalEyes(config)) ??
    (Array.isArray(extra.arrivalKeys) && extra.arrivalKeys.length
      ? extra.arrivalKeys
      : extra.arrival === true && landmarks.arrivalReveal
        ? keys(
            [
              ...(config.walk?.mainEntryRoute ?? []).slice(0, -3).map(([x, floor, z]) => [x, floor + 1.6, z]),
              ...(landmarks.arrivalThreshold ? [anchor("arrivalThreshold")] : []),
            ],
            (_eye, i) => {
              const point = config.walk?.mainEntryRoute?.[i + 3];
              return point && i + 3 < config.walk.mainEntryRoute.length - 3 ? [point[0], point[1] + 1.35, point[2]] : anchor("arrivalReveal");
            }
          )
        : null);
  if (arrival?.length) {
    shots.splice(1, 0, {
      id: "arrival",
      caption: "Down the arrival stair",
      // The midpoint is a wall at the turn. From the top flight a single
      // still can show the treads, the gate and the light on the maple.
      stillAt: 0.25,
      stillTarget: [-0.9, 3.05, 19.8],
      duration: 14,
      minute: 530,
      room: config.entrance?.straightDescent ? "lounge" : "library",
      fov: 50,
      keys: arrival,
    });
  }
  const insertAt = shots.findIndex((shot) => shot.id === "coast-dusk");
  if (landmarks.listeningSeat && landmarks.soundCabinet) {
    const standing = config.walk?.places?.speakeasy?.position;
    shots.splice(insertAt, 0, {
      id: "listening-room",
      caption: "Behind the bookcase",
      duration: 10,
      minute: 1188,
      room: "study",
      fov: 58,
      look: "paint",
      // Optional authored approach must follow the actual opened door and clear the bench.
      keys: keys(extra.listeningApproach ?? [standing ? arrivalPoint(standing, 1.6) : anchor("listeningSeat")], anchor("soundCabinet")),
    });
  }
  const cab = config.cliffLift;
  const dockMatches = (eye, dock) =>
    Array.isArray(eye) &&
    Array.isArray(cab?.center) &&
    Math.abs(eye[0] - cab.center[0]) <= 0.25 &&
    Math.abs(eye[2] - cab.center[1]) <= 0.25 &&
    Math.abs(eye[1] - (cab.stops?.[dock]?.height + 1.6)) <= 0.09;
  if (extra.stageLift === true && dockMatches(landmarks.liftCabTop, "top") && dockMatches(landmarks.liftCabBeach, "beach")) {
    shots.splice(
      shots.findIndex((shot) => shot.id === "coast-dusk"),
      0,
      {
        id: "glass-lift",
        caption: "The glass lift down",
        duration: 12,
        minute: 1006,
        room: "outside",
        fov: 53,
        lift: true,
        keys: keys(
          [anchor("liftCabTop"), anchor("liftCabBeach")],
          (_, i) => extra.liftTargets?.[i] ?? anchor(i ? "liftCabBeach" : "liftCabTop", [0, -0.12, -8])
        ),
      }
    );
  }
  const y = SEA_LEVEL + 1.72;
  const boatEyes = [
    [-28, y, -27.6],
    [-16, y, -27.8],
    [2, y, -28.5],
    [17, y, -30.2],
    [31, y, -31.0],
  ];
  const boatTargets = [
    [-17, 1.0, 4],
    [-8.5, 1.1, 1.5],
    [1.5, 0.1, 1.0],
    [7, 0.8, 0.4],
    [12, 1.6, 2.5],
  ];
  const boat = [
    {
      id: "boat-west",
      caption: "Along the bluff",
      duration: 17,
      minute: 985,
      room: "outside",
      kind: "boat",
      fov: 53,
      keys: keys(boatEyes.slice(0, 3), (_, i) => boatTargets[i]),
    },
    {
      id: "boat-east",
      caption: "Past the house",
      duration: 16,
      minute: 985,
      room: "outside",
      kind: "boat",
      fov: 53,
      keys: keys(boatEyes.slice(2), (_, i) => boatTargets[i + 2]),
    },
  ];
  const timed = (shot) => {
    let minute = extra.minutes?.[shot.id] ?? shot.minute;
    if (sunlitCuts.has(shot.id)) minute = Array.isArray(minute) ? minute.map((at) => matchSun(dateKey, at)) : matchSun(dateKey, minute);
    return { ...shot, minute, keys: extra.shotKeys?.[shot.id] ?? shot.keys };
  };
  return { shots: shots.map(timed), boat: boat.map(timed), landmarks };
}
