import { BLOCKING, INSIDE } from "./camera.mjs";

const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => (x = clamp(x)) * x * (3 - 2 * x);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function verifiedRoomTransfer(room, avatarId) {
  return !room?.bedTransfer || Boolean(room.bedTransfer.verifiedTransferAvatars?.includes(avatarId));
}

// Parameterize the existing supported polyline by time without changing its
// geometry. A riser gets a whole, slower step; flat walking keeps its own pace.
export function timeSupportedRoute(route, { flatSpeed = 1.1, stairSpeed = 0.45, minimumStairSeconds = 0.8 } = {}) {
  if (!route?.points || route.points.length < 2 || [flatSpeed, stairSpeed, minimumStairSeconds].some((v) => !(v > 0)))
    throw new TypeError("A supported route and positive gait timings are required");
  const segments = [],
    times = [0];
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1],
      b = route.points[i],
      length = distance(a, b),
      onStairs = Math.abs(b[1] - a[1]) > 0.01;
    if (!Number.isFinite(length) || length < 1e-8) throw new TypeError("A route must contain finite, distinct consecutive points");
    const seconds = Math.max(onStairs ? minimumStairSeconds : 0.15, length / (onStairs ? stairSpeed : flatSpeed));
    segments.push({ a, b, seconds, onStairs, speed: length / seconds });
    times.push(times.at(-1) + seconds);
  }
  return {
    duration: times.at(-1),
    times,
    pose(seconds) {
      const time = Math.max(0, Math.min(times.at(-1), seconds));
      let i = times.findIndex((v, i) => i > 0 && v >= time);
      if (i < 1) i = segments.length;
      const segment = segments[i - 1],
        u = clamp((time - times[i - 1]) / segment.seconds);
      return {
        position: mix(segment.a, segment.b, u),
        facing: Math.atan2(segment.b[0] - segment.a[0], segment.b[2] - segment.a[2]),
        onStairs: segment.onStairs,
        walkingSpeed: segment.speed,
        clip: "walk",
        phase: segment.onStairs ? "taking the stairs" : "walking to the next room",
        segment: i - 1,
      };
    },
  };
}

// Authored transfers are distinct from a supported walking route. In
// particular, a lying root is never projected onto the floor inside the bed.
// The caller fits seatedRoot to the delivered cloth and binds avatar contacts
// to the actual GLB bytes before constructing this timeline.
export function roomTransfer(room, clip, { seatedRoot, avatarId } = {}) {
  if (!room?.walkActor) return null;
  const spec = room.bedTransfer;
  if (spec && clip === "sleep") {
    if (!seatedRoot?.every(Number.isFinite)) throw new TypeError("Bed transfer requires the measured, cloth-fitted seated root");
    const feet = spec.feetByAvatar?.[avatarId] || spec.feet,
      duration = 6.2,
      rollSeconds = 2.8,
      pauseSeconds = 1,
      riseSeconds = duration - rollSeconds - pauseSeconds,
      facing = spec.seat.facing;
    if (!feet?.L?.position || !feet?.R?.position) throw new TypeError("Bed transfer requires actual per-side floor contacts");
    return {
      duration,
      length: distance(spec.lyingActor, seatedRoot) + distance(seatedRoot, spec.standingActor),
      pose(seconds) {
        const t = Math.max(0, Math.min(duration, seconds));
        if (t < rollSeconds) {
          const u = smooth(t / rollSeconds);
          return {
            position: mix(spec.lyingActor, seatedRoot, u),
            facing: angle(room.facing, facing, u),
            blend: { from: "sleep", to: "lounge", weight: u },
            feet,
            plantedWeight: smooth((t / rollSeconds - 0.88) / 0.12),
            phase: "turning to sit at the bed edge",
          };
        }
        if (t < rollSeconds + pauseSeconds)
          return {
            position: [...seatedRoot],
            facing,
            clip: "lounge",
            feet,
            plantedWeight: 1,
            phase: "seated with feet on the floor",
          };
        const progress = (t - rollSeconds - pauseSeconds) / riseSeconds,
          u = smooth(progress);
        return {
          position: mix(seatedRoot, spec.standingActor, u),
          facing,
          blend: { from: "lounge", to: "idle", weight: u },
          feet,
          plantedWeight: 1 - smooth((progress - 0.25) / 0.45),
          phase: "standing beside the bed",
        };
      },
    };
  }
  // This is the room's seated visit spot, never a different furniture station
  // that happens to belong to the same room.
  if (distance(room.actor, room.walkActor) < 0.01 || /walk|idle/.test(clip)) return null;
  return {
    duration: 2.2,
    length: distance(room.actor, room.walkActor),
    pose(seconds) {
      const u = smooth(seconds / 2.2);
      return {
        position: mix(room.actor, room.walkActor, u),
        facing: room.facing,
        blend: { from: clip, to: "idle", weight: u },
        phase: "leaving the chair",
      };
    },
  };
}

export function createRoomJourney({ route, departure = null, arrival = null }) {
  const walking = timeSupportedRoute(route),
    departureSeconds = departure?.duration || 0,
    arrivalSeconds = arrival?.duration || 0,
    duration = departureSeconds + walking.duration + arrivalSeconds;
  return {
    duration,
    walkingSeconds: walking.duration,
    walking,
    departureSeconds,
    length: route.length + (departure?.length || 0) + (arrival?.length || 0),
    pose(seconds) {
      if (departure && seconds < departureSeconds) return { ...departure.pose(seconds), transfer: "departure", done: false };
      if (arrival && seconds >= departureSeconds + walking.duration) {
        const pose = arrival.pose(Math.max(0, duration - seconds)),
          phase =
            {
              "standing beside the bed": "sitting down at the bed edge",
              "turning to sit at the bed edge": "lying down from the bed edge",
              "leaving the chair": "sitting at the desk",
            }[pose.phase] || pose.phase;
        return {
          ...pose,
          phase,
          transfer: "arrival",
          done: seconds >= duration,
        };
      }
      return { ...walking.pose(seconds - departureSeconds), transfer: null, done: seconds >= duration };
    },
  };
}

// The static field deliberately omits sliding doors. Test the centre of
// the picture against the same live leaf bounds as the guided tours.
function crossesLeaf(eye, target, box) {
  let near = 0,
    far = 1;
  for (let i = 0; i < 3; i++) {
    const lo = box.min[i] - 0.08 - eye[i],
      hi = box.max[i] + 0.08 - eye[i],
      d = target[i] - eye[i];
    if (Math.abs(d) < 1e-7) {
      if (lo > 0 || hi < 0) return false;
    } else {
      near = Math.max(near, (d > 0 ? lo : hi) / d);
      far = Math.min(far, (d > 0 ? hi : lo) / d);
      if (near > far) return false;
    }
  }
  return true;
}

// A stationary eye can pan across several metres of walking. Follow the
// route, not the bob of the head or feet. A cut at a blind corner keeps
// the camera out of the walls and avoids chasing the person around a bend.
export function createJourneyCamera(walk, grid, leaves = []) {
  function target(time) {
    const [x, y, z] = walk.pose(time).position;
    return [x, y + 1.02, z];
  }
  function visible(eye, at) {
    const dx = at[0] - eye[0],
      dz = at[2] - eye[2],
      depth = Math.hypot(dx, dz);
    if (depth < 1.52 || depth > 6.15 || Math.abs(eye[1] - at[1]) > 1.6) return false;
    // Stop short of the walker. The camera must see the face and chest,
    // including when the feet are behind the edge of the kitchen island.
    for (const height of [0.47, 0.1]) {
      const dy = at[1] + height - eye[1],
        length = Math.hypot(depth, dy);
      // A bathing pose begins inside the rim of the tub. Cast outwards
      // only from an occupied target voxel, letting that first surface clear.
      const from = [at[0], at[1] + height, at[2]];
      const hit =
        grid.flagAt(...from) & BLOCKING
          ? grid.march(from, [-dx / length, -dy / length, -dz / length], length, BLOCKING | INSIDE)
          : grid.march(eye, [dx / length, dy / length, dz / length], length - 0.17, BLOCKING | INSIDE);
      if (hit.blocked) return false;
    }
    return !leaves.some((box) => crossesLeaf(eye, at, box));
  }
  function select(time, at) {
    const span = Math.min(6.4, walk.duration - time);
    const future = Array.from({ length: Math.ceil(span / 0.2) }, (_, i) => target(time + Math.min((i + 1) * 0.2, span)));
    const center = target(time + span * 0.38);
    let choice = null,
      best = -Infinity;
    // Cover both sides of the turn. Only score a new set of eyes on a cut.
    for (const [ref, radius, height] of [
      [center, 2.45, 0.56],
      [center, 3.4, 0.72],
      [at, 2.1, 0.64],
      [at, 3.8, 0.4],
      [at, 4.65, 0.25],
      [center, 1.9, 0.3],
    ]) {
      if (height < 0.4 && choice?.until - time > 2) break;
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const eye = [ref[0] + Math.sin(angle) * radius, ref[1] + height, ref[2] + Math.cos(angle) * radius];
        if (grid.flagAt(...eye) !== 0 || !visible(eye, at)) continue;
        let score = 0,
          until = time,
          closest = Math.hypot(eye[0] - at[0], eye[2] - at[2]);
        for (const p of future) {
          if (!visible(eye, p)) break;
          const distance = Math.hypot(eye[0] - p[0], eye[2] - p[2]);
          closest = Math.min(closest, distance);
          score += 1 - 0.16 * Math.abs(distance - 2.65);
          until += 0.2;
        }
        if (score > best) {
          // Fit the nearest pass once. Keep the lens fixed for the shot.
          const fov = (2 * Math.atan(1.24 / closest) * 180) / Math.PI;
          choice = { eye, until, fov: Math.min(70, Math.max(42, fov)) };
          best = score;
        }
      }
    }
    return choice;
  }
  let current = null,
    nextCut = 0;
  return (time, aspect) => {
    if (!grid?.ready) return null;
    const at = target(time);
    const clear = current && grid.flagAt(...current.eye) === 0 && visible(current.eye, at);
    if (!clear || time >= nextCut) {
      const view = select(time, at);
      if (!clear || (view && view.until > current.until + 1.2)) current = view;
      if (current) nextCut = current.until >= walk.duration - 0.01 ? Infinity : Math.max(time + 1.4, current.until - 0.15);
    }
    if (!current) return null;
    return { target: at, eye: current.eye, fov: aspect < 0.7 ? Math.min(76, current.fov + 10) : current.fov };
  };
}
