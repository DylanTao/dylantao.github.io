import * as THREE from "../three.module.min.js";
import { BODY, createWalkFieldBuilder, isWater, WALK_CELL, walkKind } from "./colliders.mjs?v=floor-20261230";
import { afterPaint, setBusy } from "./scene-busy.mjs";
import { collisionBounds, ORBIT_DIRECTION, portraitFov, standingYaw } from "./camera.mjs";
import { WALK, keyCode, readPinch, PREPARING, CANCEL_WALK } from "./walk-entry.mjs?v=rotate-20261230";
export { WALK, keyCode };
// A cached controller from before the split still imports this name from here.
export { createWalkMode } from "./walk-entry.mjs?v=rotate-20261230";
import { createVirtualJoysticks } from "./virtual-joysticks.mjs?v=pads-20261229";
import { stepFlight } from "./walk-flight.mjs?v=wade-20261230";
import { canDive, DIVE, diveHasSurfaced, diveTuck, diveWater, insideDiveArea } from "./pacific-diving.mjs";
import { nextWalkDestinationStep, planWalkDestination, TAP_WALK } from "./walk-destination.mjs?v=floor-20261230";

// Walk mode for the full-screen home (Sirui, 2026-10-19: "maybe the navigation in full screen can be a
// bit more game like, like minecraft control that better leverage keyboard ... or joy stick on both
// side for a mobile view"). Orbiting the stations stays the default; V, the Walk switch or a
// controller's Y swaps to the visitor's own eyes and back.
//
//   Keyboard  W A S D or the arrows (Left/Right turn), Shift runs, Page Up/Down look up and down,
//             Home levels the view, + and - zoom the lens.
//   Mouse     drag to look (the world follows the hand), or click to capture the pointer and look
//             with the mouse itself; the first Escape frees it, the next leaves full screen
//             (world-fullscreen.mjs). The wheel zooms the lens.
//   Touch     twin thumb sticks (virtual-joysticks.mjs): left walks, right looks; a free finger drags
//             the view and two pinch the lens.
//   Gamepad   left stick walks, right stick looks, the left stick's click or a left bumper runs.
//
// The body (colliders.mjs BODY) is a capsule that climbs steps and stairs, stops at walls, furniture,
// glass, and can jump or fall off a ledge without damage. Pool water slows and floats the body;
// the actual basin steps lead back out. Its collision field is built from loaded meshes when full
// screen opens. There is no head bob; reduced motion removes every
// ease (velocity, steps, the arrival glide) but keeps every control.
const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "PageUp",
  "PageDown",
  "Space",
]);
// Orbit shortcuts that walking keeps to itself (D strafes; N, digits and Enter do nothing).
const SWALLOWED = /^(KeyN|Digit[0-9]|Enter|NumpadEnter|Equal|Minus|NumpadAdd|NumpadSubtract|Home|KeyV)$/;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Held keys as axes: strafe (right +), forward, turn (left +, so yaw grows), pitch (up +), run.
export function keyAxes(keys) {
  const has = (code) => keys.has(code);
  return {
    strafe: (has("KeyD") ? 1 : 0) - (has("KeyA") ? 1 : 0),
    forward: (has("KeyW") || has("ArrowUp") ? 1 : 0) - (has("KeyS") || has("ArrowDown") ? 1 : 0),
    turn: (has("ArrowLeft") ? 1 : 0) - (has("ArrowRight") ? 1 : 0),
    pitch: (has("PageUp") ? 1 : 0) - (has("PageDown") ? 1 : 0),
    run: has("ShiftLeft") || has("ShiftRight"),
  };
}

// World motion for a local (strafe, forward) input facing `yaw`: forward is (sin yaw, cos yaw), the
// same convention as the characters' facing, and the right hand is (-cos yaw, sin yaw).
export function walkDirection(yaw, strafe, forward, divePitch = 0) {
  // The rest of a forward stroke goes into depth. Keep sideways kicks level,
  // and don't normalise the horizontal projection back to a full stroke.
  if (divePitch) forward *= Math.cos(divePitch);
  return [Math.sin(yaw) * forward - Math.cos(yaw) * strafe, Math.cos(yaw) * forward + Math.sin(yaw) * strafe];
}

export function waterStatus({ wet, grounded, x, z }, swim) {
  if (swim) return swim.mode === "surface" ? "Surfacing · Pacific" : "Diving · Pacific";
  if (!wet) return null;
  if (!insideDiveArea(x, z)) return grounded ? "Wading" : "Swimming";
  return grounded ? "Wading · Pacific" : "Swimming · Pacific";
}

// Input in the unit disc: diagonal keys are not faster than straight ones.
export function unitDisc(x, y) {
  const length = Math.hypot(x, y);
  return length > 1 ? [x / length, y / length] : [x, y];
}

// Exponential approach to the wanted velocity; reduced motion takes it at once.
export function easeVelocity(current, wanted, dt, tau = WALK.accelTau, reduced = false) {
  if (reduced || !(tau > 0)) return wanted;
  const keep = Math.exp(-Math.max(0, dt) / tau);
  return wanted + (current - wanted) * keep;
}

// Integrate the same exponential over the whole frame, rather than travelling at its end speed.
// A 30 Hz phone and a 120 Hz desktop therefore cover the same distance while starting or stopping.
export function integrateVelocity(current, wanted, dt, tau = WALK.accelTau, reduced = false) {
  dt = Math.max(0, dt);
  if (reduced || !(tau > 0)) return { velocity: wanted, distance: wanted * dt };
  const keep = Math.exp(-dt / tau);
  return { velocity: wanted + (current - wanted) * keep, distance: wanted * dt + (current - wanted) * tau * (1 - keep) };
}

// Walking speed for an input of `magnitude` (0-1): full keys or a stick past 85 % walk, a held Shift
// or a controller's run button runs (the touch stick runs at its rim, decided by the caller).
export function walkSpeed(magnitude, run, walk = WALK) {
  if (!(magnitude > 0)) return 0;
  const m = Math.min(1, magnitude);
  return run ? walk.runSpeed * m : walk.walkSpeed * Math.min(1, m / 0.85);
}

// A drag that keeps the world under the hand: the angle the dragged pixels subtend.
export function dragLook(dx, dy, fovDegrees, aspect, heightPixels) {
  const vertical = THREE.MathUtils.degToRad(fovDegrees),
    horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect),
    width = Math.max(1, heightPixels * aspect);
  return [(dx * horizontal) / width, (dy * vertical) / Math.max(1, heightPixels)];
}

// Captured mouse motion: right turns right (yaw falls), up looks up.
export const mouseLook = (movementX, movementY, sensitivity = WALK.mouseSensitivity) => [-movementX * sensitivity, -movementY * sensitivity];

// The camera orientation for a walker's yaw and pitch (three's camera looks down its -z axis).
const lookEuler = new THREE.Euler(0, 0, 0, "YXZ");
export function walkQuaternion(yaw, pitch, out = new THREE.Quaternion()) {
  lookEuler.set(pitch, yaw + Math.PI, 0, "YXZ");
  return out.setFromEuler(lookEuler);
}

function authoredRoomEntry(room, contact) {
  const entry = room.walkEntry,
    point = entry?.position;
  if (
    !entry ||
    typeof entry !== "object" ||
    Array.isArray(entry) ||
    Object.keys(entry).some((key) => !["position", "floor"].includes(key)) ||
    !Array.isArray(point) ||
    point.length !== 3 ||
    !point.every(Number.isFinite) ||
    !Number.isFinite(entry.floor) ||
    !Number.isFinite(room.floor) ||
    Math.abs(entry.floor - room.floor) > 1.4 ||
    Math.abs(point[1] - entry.floor) > 1e-6 ||
    Math.hypot(point[0] - room.target[0], point[2] - room.target[2]) > 3.5 ||
    ![room.exitPath, contact.exitPath].every(
      (path) =>
        Array.isArray(path) &&
        path.some((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && Math.hypot(...p.map((v, i) => v - point[i])) < 1e-6)
    )
  )
    return null;
  const surfaces = room.breakfastNook?.supportSurfaces || room.supportSurfaces;
  if (!Array.isArray(surfaces)) return null;
  const inside = (x, z, polygon) => {
    let hit = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i],
        b = polygon[j];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  };
  if (
    !surfaces.every(
      (surface) =>
        surface !== null &&
        typeof surface === "object" &&
        !Array.isArray(surface) &&
        Number.isFinite(surface.height) &&
        Array.isArray(surface.polygon) &&
        surface.polygon.length >= 3 &&
        surface.polygon.length <= 64 &&
        surface.polygon.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
    )
  )
    return null;
  const support = surfaces.filter((surface) => Math.abs(surface.height - entry.floor) < 1e-6);
  for (const dx of [-BODY.radius, 0, BODY.radius])
    for (const dz of [-BODY.radius, 0, BODY.radius])
      if (!support.some((surface) => inside(point[0] + dx, point[2] + dz, surface.polygon))) return null;
  return { candidates: [[point[0], point[2]]], floor: entry.floor, look: room.target, room: room.id, strict: true };
}

// The garden portrait looks across the doorway. Following that bearing down the straight
// stairs walks into the side wall. Aim through the lower door and keep the capsule plus
// one nominal cell inside the projected stair edges at the gate. No steering on the stairs.
function straightArrival(entry, [x, floor, z]) {
  if (entry?.straightDescent !== true || !Array.isArray(entry.portal) || !Array.isArray(entry.foyer)) return null;
  const [px, , pz] = entry.portal,
    [fx, fy, fz] = entry.foyer,
    length = Math.hypot(fx - px, fz - pz),
    clearance = entry.stairWidth / 2 - BODY.radius - WALK_CELL;
  if (![length, clearance, fy].every(Number.isFinite) || length <= 0 || clearance <= 0) return null;
  const rx = (fz - pz) / length,
    rz = (px - fx) / length,
    lateral = (x - px) * rx + (z - pz) * rz,
    shift = clamp(lateral, -clearance, clearance) - lateral,
    startX = x + shift * rx,
    startZ = z + shift * rz;
  return {
    candidates: [[startX, startZ]],
    floor,
    yaw: Math.atan2(fx - startX, fz - startZ),
    // Sight from the walker’s eyes to the lower threshold. A floor-to-floor
    // bearing points a full eye height above it, hiding the steps under the beam.
    pitch: Math.atan2(fy - (floor + WALK.eyeHeight), Math.hypot(fx - startX, fz - startZ)),
    strict: true,
  };
}

export function spawnPlan(config, view, { entrance = true, destination } = {}) {
  const rooms = config?.rooms || [];
  const placeId = destination ?? (entrance ? "entrance" : null);
  const place = config?.walk?.places?.[placeId];
  if (place) {
    const [x, floor, z] = place.position;
    const standing = view?.standing?.destination === placeId ? view.standing : null;
    // Selecting Main entrance shows the garden first. At the start of Walk, use
    // the same route as direct entry unless the visitor turned. Check both the
    // target and the displayed angles so a drag still easing is respected.
    const freshGate =
      placeId === "entrance" &&
      standing &&
      Number.isFinite(place.yaw) &&
      Number.isFinite(place.pitch) &&
      standing.yaw === place.yaw &&
      standing.pitch === place.pitch &&
      standing.shownYaw === place.yaw &&
      standing.shownPitch === place.pitch;
    const arrival = ((!destination && !standing) || freshGate) && straightArrival(config.entrance, place.position);
    if (arrival) return arrival;
    return {
      candidates: [[x, z]],
      floor,
      yaw: standing?.shownYaw ?? standingYaw(place, view?.aspect),
      pitch: standing?.shownPitch ?? place.pitch,
      strict: true,
    };
  }
  const start = entrance && (config?.walk?.start ?? (config?.entrance?.portal ? { position: config.entrance.portal } : null));
  if (start?.position) {
    const route = config?.entrance?.route || [];
    const toward = [...route].reverse().find((point) => Math.hypot(point[0] - start.position[0], point[2] - start.position[2]) > 0.2);
    const yaw = start.yaw ?? (toward ? Math.atan2(toward[0] - start.position[0], toward[2] - start.position[2]) : Math.PI);
    return { candidates: [[start.position[0], start.position[2]]], floor: start.position[1], yaw, pitch: start.pitch ?? -0.08 };
  }
  if (view.room === "outside" && config?.terrace?.region) {
    const { min, max } = config.terrace.region,
      x = (min[0] + max[0]) / 2,
      z = (min[2] + max[2]) / 2,
      planeZ = config.facade?.planeZ ?? config.cameraCollision?.facade?.planeZ ?? max[2];
    const dryRoute = config.retreat?.patioRoute?.slice(3);
    return dryRoute?.length
      ? { candidates: dryRoute.map((p) => [p[0], p[2]]), floor: dryRoute[0][1], yaw: 0, pitch: 0.05 }
      : { candidates: [[x, z]], searchFrom: max[1], floor: 0, yaw: planeZ > z ? 0 : Math.PI, pitch: 0.05 };
  }
  const id = rooms.some((r) => r.id === view.room) ? view.room : view.routineRoom || rooms[0]?.id;
  const room = rooms.find((r) => r.id === id);
  if (!Array.isArray(room?.target) || room.target.length !== 3 || !room.target.every(Number.isFinite)) return null;
  const target = room.target;
  let toward = null;
  if (view.room === id && view.camera) toward = [view.camera[0] - target[0], view.camera[2] - target[2]];
  if (!toward || Math.hypot(...toward) < 0.2) {
    const d = room.camera ? ORBIT_DIRECTION(room.camera.yaw ?? 0.65, room.camera.pitch ?? 0.24) : [0, 0, -1];
    toward = [d[0], d[2]];
  }
  const length = Math.hypot(...toward) || 1,
    ux = toward[0] / length,
    uz = toward[1] / length;
  const contact = config?.terrain?.contacts?.[id] || room;
  const entry = authoredRoomEntry(room, contact);
  if (entry) return entry;
  return {
    candidates: [
      ...[1.7, 1.3, 2.2, 0.9, 2.7, 3.2].map((d) => [target[0] + ux * d, target[2] + uz * d]),
      ...(contact.exitPath || []).filter((p) => Math.abs(p[1] - (room.floor ?? 0)) < 0.05).map((p) => [p[0], p[2]]),
    ],
    floor: room.floor ?? 0,
    look: target,
    room: id,
  };
}

// The arrival stair passes both above and below other rooms. Its bounding
// box alone includes the private living floor. Check the actual tread profile
// and stop at the edge of the landing, before the upper storey's side link.
export function onArrivalStair(config, x, z, foot) {
  const entry = config?.entrance,
    route = config?.walk?.mainEntryRoute;
  if (!entry?.straightDescent || !route?.length || !(entry.stairWidth > 0) || !config.walk.places?.["arrival-hall"]?.room) return false;
  const top = route[0],
    bottom = route.at(-1);
  if (z < bottom[2] || z > top[2] || foot >= top[1] - 0.04 || Math.abs(x - top[0]) > entry.stairWidth / 2) return false;
  let lo = 0,
    hi = route.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (route[mid][2] >= z) lo = mid;
    else hi = mid;
  }
  const a = route[lo],
    b = route[hi];
  const height = a[1] + (b[1] - a[1]) * ((a[2] - z) / (a[2] - b[2]));
  return Math.abs(foot - height) <= BODY.maxStep + WALK_CELL;
}

// The gallery rises over the listening room. Follow its own treads and
// landings before looking for the nearest bedroom on the other storey.
function stairPlace(config, x, z, foot) {
  if (onArrivalStair(config, x, z, foot)) return "arrival-hall";
  const gallery = config?.walk?.places?.["supper-gallery"];
  if (!gallery?.room) return null;
  const { bounds, stair } = gallery;
  if (
    bounds &&
    x >= bounds.min[0] &&
    x <= bounds.max[0] &&
    z >= bounds.min[2] &&
    z <= bounds.max[2] &&
    foot >= bounds.min[1] &&
    foot <= bounds.max[1]
  )
    return "supper-gallery";
  if (!stair || x < stair.west || x > stair.east || z > stair.landingZ) return null;
  const run = stair.startZ - z;
  if (run > stair.steps * stair.going) return null;
  const rise = gallery.position[1] / stair.steps;
  const tread = clamp(Math.floor(run / stair.going) + 1, 0, stair.steps);
  // A collision cell can pick the next step just before its visible edge.
  return Math.abs(foot - tread * rise) <= rise + WALK_CELL / 2 ? "supper-gallery" : null;
}

// The lawn shares the patio's storey. The turf has a curved edge and
// the garden lighting receiver is on the roof, so let the supporting
// triangle decide within one walk cell of the lawn's bounding box.
export function onWorkoutLawn({ x, z, foot, grounded, wet }, field) {
  return (
    grounded &&
    !wet &&
    Math.abs(foot - 0.043) <= WALK_CELL &&
    x >= 3.69 - WALK_CELL &&
    x <= 9.93 + WALK_CELL &&
    z >= -4.382 - WALK_CELL &&
    z <= 1.87 + WALK_CELL &&
    field?.supportMaterial(x, z, foot) === "grass"
  );
}

// Which room the walker is in: the terrace region (or the sea side of the glass front) is the coast;
// otherwise the nearest room on the walker's storey, with a little hysteresis; far above the upper
// storey (the clifftop, an entrance stair's top) is the coast too.
export function roomAt(config, x, z, foot, previous = null) {
  const place = stairPlace(config, x, z, foot);
  return place ? config.walk.places[place].room : roomOffStair(config, x, z, foot, previous);
}

function roomOffStair(config, x, z, foot, previous) {
  // The recessed library projects beyond the original facade plane. Its actual enclosed
  // footprint takes precedence over the legacy seaward/outdoor shortcut. The retreat's
  // single tall library shares its lower floor with the study; its native bounds use
  // Blender +Y toward the sea, hence world Z = -Y. Earlier manifests put world bounds
  // on each of the two library floors instead. Keep both authored representations.
  const nativeLibrary = config?.retreat?.libraryBounds;
  const inNativeLibrary =
    nativeLibrary?.x &&
    nativeLibrary?.y &&
    x >= nativeLibrary.x[0] &&
    x <= nativeLibrary.x[1] &&
    z >= -nativeLibrary.y[1] &&
    z <= -nativeLibrary.y[0];
  const enclosed = (config?.rooms || []).filter((room) => {
    const bounds = room.library?.floorBounds;
    const inside = bounds
      ? x >= bounds.min[0] && x <= bounds.max[0] && z >= bounds.min[2] && z <= bounds.max[2]
      : inNativeLibrary && (room.id === "study" || room.id === "library");
    return inside && Math.abs((room.floor ?? 0) - foot) <= 1.4;
  });
  if (enclosed.length)
    return enclosed.sort(
      (a, b) =>
        Math.abs((a.floor ?? 0) - foot) - Math.abs((b.floor ?? 0) - foot) ||
        Math.hypot(a.target[0] - x, a.target[2] - z) - Math.hypot(b.target[0] - x, b.target[2] - z)
    )[0].id;
  const terrace = config?.terrace?.region;
  if (terrace && x >= terrace.min[0] && x <= terrace.max[0] && z >= terrace.min[2] && z <= terrace.max[2] && foot <= terrace.max[1]) return "outside";
  const planeZ = config?.facade?.planeZ ?? config?.cameraCollision?.facade?.planeZ;
  const rooms = config?.rooms || [];
  if (Number.isFinite(planeZ) && z < planeZ - 0.15 && foot < 1.5) return "outside";
  const top = Math.max(...rooms.map((r) => r.floor ?? 0), 0);
  if (foot > top + 2.3) return "outside";
  let best = null,
    nearest = Infinity,
    current = Infinity;
  for (const room of rooms) {
    if (!room.target || Math.abs((room.floor ?? 0) - foot) > 1.4) continue;
    const d = Math.hypot(room.target[0] - x, room.target[2] - z);
    if (room.id === previous) current = d;
    if (d < nearest) {
      nearest = d;
      best = room.id;
    }
  }
  if (!best) return previous;
  return current - nearest < 0.4 && previous && previous !== "outside" && current < Infinity ? previous : best;
}

// A collision-free point can still belong to the next room. The study and
// library share a floor, and snapping to a clear spot can cross their boundary.
export function findWalkStart(config, field, plan) {
  const stand = (x, z, reach) => {
    const floor = plan.searchFrom !== undefined ? field.floorBelow(x, z, plan.searchFrom) : plan.floor;
    if (!Number.isFinite(floor)) return null;
    const hit = field.findStand(x, z, floor, { reach });
    if (hit && plan.room && roomAt(config, hit.x, hit.z, hit.foot) !== plan.room) return null;
    return hit;
  };
  // An orbit view can place the visitor flush against the bath rim.
  // Prefer a starting point with one body width of clear forward travel.
  // Try stepping back on the same floor before changing the viewpoint.
  const distance = 2 * BODY.radius;
  const clearStep = (step) => step && !step.blocked && step.moved <= 1.1 * distance;
  function stride(hit, direction) {
    const dx = plan.look[0] - hit.x,
      dz = plan.look[2] - hit.z,
      length = Math.hypot(dx, dz);
    if (length < BODY.radius) return null;
    const scale = (direction * distance) / length;
    return field.move(hit.x, hit.z, hit.foot, dx * scale, dz * scale);
  }

  let fallback = null;
  for (const [x, z] of plan.candidates) {
    const hit = stand(x, z, 0.45);
    if (!hit) continue;
    // Keep authored landings, saved poses and fixed views exactly in place.
    if (!plan.look || plan.candidates.length === 1) return hit;
    fallback ??= hit;
    if (clearStep(stride(hit, 1))) return hit;
    const back = stride(hit, -1);
    if (!back || back.moved < WALK_CELL) continue;
    const clear = stand(back.x, back.z, 0);
    if (clear && clearStep(stride(clear, 1))) return clear;
  }
  if (fallback) return fallback;
  const [x, z] = plan.look ? [plan.look[0], plan.look[2]] : plan.candidates[0];
  return stand(x, z, 3.5);
}

// Shared with delivered-geometry journey checks. The near beach belongs to a cliff fall's
// collision field too; stopping at the old house rectangle cuts the walk off halfway down it.
export function walkFieldBounds(config, roots = []) {
  const box = new THREE.Box3(),
    add = (min, max) => box.union(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))),
    reach = collisionBounds(config);
  if (reach) add(reach.min, reach.max);
  if (config.terrace?.region) add(config.terrace.region.min, config.terrace.region.max);
  if (config.walk?.region) add(config.walk.region.min, config.walk.region.max);
  const part = new THREE.Box3(),
    size = new THREE.Vector3();
  for (const root of roots) {
    if (!root) continue;
    part.setFromObject(root);
    if (!part.isEmpty() && part.getSize(size).x < 90 && size.z < 90) box.union(part);
  }
  if (box.isEmpty()) return null;
  for (const row of config.beach?.samples || []) {
    if (row[0] < box.min.x - 1 || row[0] > box.max.x + 1) continue;
    box.min.z = Math.min(box.min.z, -(row[1] + row[2]));
    for (const height of row.slice(4)) if (Number.isFinite(height)) box.min.y = Math.min(box.min.y, height);
  }
  const centre = box.getCenter(new THREE.Vector3()),
    half = 40;
  return {
    min: [Math.max(box.min.x - 1.5, centre.x - half), box.min.y - 1, Math.max(box.min.z - 1.5, centre.z - half)],
    max: [Math.min(box.max.x + 1.5, centre.x + half), box.max.y + 2.5, Math.min(box.max.z + 1.5, centre.z + half)],
  };
}

export function createWalkControls({
  gamepads,
  loading,
  camera,
  canvas,
  stage,
  container,
  world,
  getConfig,
  houseRoots = () => [],
  geometryReady = () => true,
  viewReady = () => true,
  loadGeometry = () => Promise.resolve(),
  getActor = () => null,
  doors = () => [],
  getCliffLift = () => null,
  view,
  isFullscreen,
  isReady = () => true,
  isReduced = () => false,
  waterAt = () => null,
  onWaterImpact = () => {},
  foley = null,
  hint = () => {},
  announce = () => {},
  requestFrame = () => {},
  onEnter = () => {},
  onRoom = () => {},
  onExit = () => {},
  onSelect = () => false,
}) {
  const doc = canvas.ownerDocument,
    win = doc.defaultView || globalThis;
  const keys = new Set();
  const state = { x: 0, z: 0, foot: 0, eye: WALK.eyeHeight, eyeVelocity: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, grounded: true, wet: false };
  let active = false,
    stair = null,
    placed = false,
    provisional = false,
    plan = null,
    resume = null,
    destination = null,
    pendingEntry = false,
    builder = null,
    room = null,
    fov = WALK.fov,
    transition = null,
    pendingYaw = 0,
    pendingPitch = 0,
    drag = null,
    pinch = null,
    locked = false,
    lockIntent = null,
    touchSeen = false,
    moved = false,
    hintTimer = 0,
    blockedFrames = 0,
    lastBlocked = null,
    distance = 0,
    jumpQueued = false,
    inputSuspended = false,
    padNeedsNeutral = false,
    lockedTap = null,
    tapWalk = null,
    swim = null,
    tuck = 0,
    folding = false,
    shoreHintShown = false,
    diveHintShown = false;
  const touches = new Map();
  const listeners = [];
  const coarse = win.matchMedia?.("(pointer: coarse)");
  const button = stage.querySelector("[data-world-walk]");
  const jumpButton = stage.querySelector("[data-world-jump]");
  const diveButton = stage.querySelector("[data-world-dive]");
  const diveLabel = diveButton?.querySelector("span");
  const crosshair = doc.createElement("span");
  crosshair.className = "home-world-crosshair";
  crosshair.setAttribute("aria-hidden", "true");
  container.append(crosshair);
  const sticks = createVirtualJoysticks(stage, {
    onInput: () => {
      if (sticks.active) clearTapWalk();
      requestFrame();
    },
  });
  let pad = { move: [0, 0], look: [0, 0], run: false, toggled: false, active: false, connected: 0 };
  const position = new THREE.Vector3(),
    quaternion = new THREE.Quaternion(),
    startPosition = new THREE.Vector3(),
    startQuaternion = new THREE.Quaternion();

  function on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    listeners.push(() => target.removeEventListener(type, fn, options));
  }

  // Builds the field when full screen opens, so walking is ready before it is asked for.
  const seenRoots = new WeakSet();
  function feedRoots() {
    if (!builder) return;
    const fresh = [];
    for (const root of world.children) {
      if (seenRoots.has(root) || root.name === "active-Sirui") continue;
      // A streamed room joins once its programs are ready and it is shown.
      if (root.visible === false) continue;
      seenRoots.add(root);
      fresh.push(root);
    }
    if (fresh.length) builder.addRoots(fresh, world);
  }
  // Where the next walk will start, so the field around it is built first.
  function nextStart() {
    const config = getConfig();
    const next =
      resume?.config === config && resume.room === view().room
        ? resume.plan
        : spawnPlan(config, view(), { entrance: !destination || destination === "entrance", destination });
    return next?.candidates?.[0] || null;
  }
  function prepare() {
    const config = getConfig();
    if (!geometryReady()) return false;
    if (builder || !config || !isReady()) return Boolean(builder);
    const bounds = walkFieldBounds(config, houseRoots());
    if (!bounds) return false;
    builder = createWalkFieldBuilder({
      bounds,
      focus: nextStart(),
      onProgress: (fraction) => {
        fieldShare = fraction;
        showPreparing();
      },
      onReady: () => {
        if (active && (!placed || provisional) && plan) place(plan);
        if (preparing) finishPreparing();
        else if (pendingEntry) {
          pendingEntry = false;
          enter();
        }
        requestFrame();
      },
    });
    feedRoots();
    return true;
  }

  // -- Getting ready to walk --------------------------------------------------------------------
  // Walking needs the streamed detail of every room (fetched, its programs compiled, its textures
  // uploaded: controller.mjs loadWalkDetail) and then the collision field around the start
  // (colliders.mjs). When that is not ready at the press, the Walk switch shows it is preparing and
  // the status bar follows the work while the house keeps drawing. Pressing V, the
  // switch or Esc again cancels. While the visitor is in full screen the same work starts in idle
  // time (prewarm), so a later press is usually instant and shows nothing.
  let preparing = false,
    prepareTicket = 0,
    geometryShare = 0,
    fieldShare = 0,
    fieldTimer = 0,
    warming = false;
  function showPreparing() {
    if (!preparing) return;
    loading.progress(0.78 * geometryShare + 0.22 * (builder?.ready ? 1 : fieldShare));
  }
  function beginPreparing({ waitForFloor = false } = {}) {
    const ticket = ++prepareTicket;
    preparing = true;
    pendingEntry = true;
    geometryShare = geometryReady() ? 1 : 0;
    fieldShare = 0;
    setBusy(button, true);
    loading.start(CANCEL_WALK);
    showPreparing();
    announce(PREPARING);
    if (waitForFloor) {
      // Only the next field can change this result. Rechecking the ready
      // near field after paint would just repeat the same failed placement.
      win.clearTimeout(fieldTimer);
      fieldTimer = win.setTimeout(() => {
        if (ticket !== prepareTicket || !stopPreparing()) return;
        hint("The floor is still loading. Try Walk again.", 5000);
      }, 20000);
      return;
    }
    // The busy state reaches the compositor before any heavy work begins.
    afterPaint(() => {
      if (ticket !== prepareTicket) return;
      if (geometryReady()) return geometryLoaded(ticket);
      Promise.resolve(
        loadGeometry((fraction) => {
          if (ticket !== prepareTicket) return;
          geometryShare = fraction;
          showPreparing();
        })
      ).then(
        () => geometryLoaded(ticket),
        () => {
          if (ticket !== prepareTicket) return;
          stopPreparing();
          hint("Walking details could not load. Try Walk again.", 5000);
        }
      );
    });
  }
  function geometryLoaded(ticket) {
    if (ticket !== prepareTicket || !preparing) return;
    if (!isFullscreen()) return stopPreparing();
    geometryShare = 1;
    showPreparing();
    prepare();
    feedRoots();
    if (builder?.ready) return finishPreparing();
    // A field that never lands (a failed worker replays on this thread) still lets the walk begin.
    win.clearTimeout(fieldTimer);
    fieldTimer = win.setTimeout(() => preparing && finishPreparing(), 20000);
  }
  function finishPreparing() {
    win.clearTimeout(fieldTimer);
    prepareTicket++;
    preparing = false;
    pendingEntry = false;
    setBusy(button, false);
    loading.finish();
    if (!enter()) announce(null);
  }
  function stopPreparing() {
    if (!preparing) return false;
    win.clearTimeout(fieldTimer);
    prepareTicket++;
    preparing = false;
    pendingEntry = false;
    setBusy(button, false);
    loading.finish({ complete: false });
    announce(null);
    return true;
  }
  // Idle-time preparation while the visitor is in full screen, or at once when they reach for Walk.
  function prewarm({ now = false } = {}) {
    if (!isFullscreen() || !isReady() || !getConfig()) return;
    if (geometryReady()) {
      prepare();
      return;
    }
    if (warming) return;
    warming = true;
    const go = () => {
      if (!isFullscreen() || active) {
        warming = false;
        return;
      }
      Promise.resolve(loadGeometry()).then(
        () => {
          warming = false;
          if (isFullscreen()) prepare();
        },
        () => (warming = false)
      );
    };
    if (now) go();
    else if (win.requestIdleCallback) win.requestIdleCallback(go, { timeout: 4000 });
    else win.setTimeout(go, 1500);
  }

  function place(next) {
    const field = builder?.ready ? builder.field : null;
    let found = field ? findWalkStart(getConfig(), field, next) : null;
    // Deliberately selected rooms never start inside an unverified surface.
    if (!found && next.strict && field) return false;
    provisional = !found;
    found ??= { x: next.candidates[0][0], z: next.candidates[0][1], foot: next.floor ?? 0 };
    swim = null;
    tuck = 0;
    state.x = found.x;
    state.z = found.z;
    state.foot = found.foot;
    state.eye = found.foot + WALK.eyeHeight;
    state.eyeVelocity = state.vx = state.vz = 0;
    state.vy = 0;
    state.grounded = true;
    state.wet = false;
    foley?.resetWalk();
    if (next.look) {
      const dx = next.look[0] - state.x,
        dz = next.look[2] - state.z;
      state.yaw = Math.atan2(dx, dz);
      state.pitch = clamp(Math.atan2(next.look[1] - state.eye, Math.hypot(dx, dz)), -0.45, 0.3);
    } else {
      state.yaw = next.yaw ?? 0;
      state.pitch = next.pitch ?? 0;
    }
    // Once the field exists the walker moves even from an imperfect start: the first step pushes the
    // capsule clear of whatever it overlaps.
    placed = Boolean(field);
    updateRoom(true);
    return true;
  }

  function updateRoom(force = false) {
    // Jumping over a tread cannot take the visitor into the room above.
    if (!force && stair && !state.grounded) return;
    const config = getConfig();
    stair = stairPlace(config, state.x, state.z, state.foot);
    const next = stair ? config.walk.places[stair].room : roomOffStair(config, state.x, state.z, state.foot, room);
    if (next && (next !== room || force)) {
      room = next;
      onRoom(next);
    }
  }

  function showHelp() {
    win.clearTimeout(hintTimer);
    if (swim) {
      if (swim.mode === "surface") hint("Returning to the surface", 2200);
      else showSwimHelp();
      return;
    }
    const touch = coarse?.matches || touchSeen;
    const text = pad.connected
      ? "Left stick to walk · right stick to look · A to jump · Y to orbit"
      : touch
        ? "Left thumb to walk · right thumb to look"
        : "WASD to walk · Space to jump · drag or click to look";
    hint(text, 0);
    // Gone after the first steps, or after a while without any.
    hintTimer = win.setTimeout(() => hint(null), 12000);
  }
  const diveGuide = "Look down and swim forward to go deeper";
  function showSwimHelp() {
    win.clearTimeout(hintTimer);
    const rise = pad.connected ? "Press A" : coarse?.matches || touchSeen ? "Tap Surface" : "Press C or Space";
    hint(`${diveGuide} · ${rise} to rise`, 4500);
  }
  function firstMove() {
    if (moved || swim) return;
    moved = true;
    win.clearTimeout(hintTimer);
    hintTimer = win.setTimeout(() => hint(null), 1600);
  }

  function diveAvailable() {
    return (
      active && placed && builder?.ready && state.wet && !getCliffLift()?.boarded && canDive(waterAt(state.x, state.z), state.foot, state.x, state.z)
    );
  }

  function syncDiveControl() {
    if (!diveButton) return;
    const visible = active && !inputSuspended && Boolean(swim || diveAvailable());
    diveButton.hidden = !visible;
    if (jumpButton) jumpButton.hidden = !active || Boolean(swim) || (visible && !state.grounded);
    diveButton.disabled = swim?.mode === "surface";
    stage.classList.toggle("has-world-dive", visible);
    if (!visible) return;
    if (!swim && !diveHintShown) {
      diveHintShown = true;
      win.clearTimeout(hintTimer);
      hint(pad.connected ? "Press A on the controller to dive" : "Dive below the Pacific", 3800);
    }
    const label = swim?.mode === "surface" ? "Surfacing…" : swim ? "Surface" : "Dive";
    if (diveLabel.textContent !== label) {
      diveLabel.textContent = label;
      if (swim?.mode === "dive") diveButton.setAttribute("aria-description", diveGuide);
      else diveButton.removeAttribute("aria-description");
      diveButton.title = swim ? "Return to the surface (C or Space)" : "Dive below the Pacific (C)";
      diveButton.setAttribute("aria-keyshortcuts", swim ? "C Space" : "C");
    }
  }

  function toggleDive() {
    if (!active || inputSuspended) return false;
    if (swim?.mode === "surface") return true;
    if (swim) {
      swim.mode = "surface";
      hint("Returning to the surface", 2200);
    } else {
      if (!diveAvailable()) return false;
      swim = { mode: "dive", depth: DIVE.initialDepth };
      folding = true;
      showSwimHelp();
    }
    clearTapWalk();
    jumpQueued = false;
    syncDiveControl();
    requestFrame();
    return true;
  }

  function syncChrome() {
    stage.classList.toggle("is-world-walking", active);
    stage.classList.toggle("is-world-pointer-locked", active && locked);
    if (button) {
      button.setAttribute("aria-pressed", String(active));
      button.title = active ? "Back to orbiting (V)" : "Walk around (V)";
    }
    if (jumpButton) jumpButton.hidden = !active;
    syncDiveControl();
    if (active && !inputSuspended && (coarse?.matches || touchSeen)) sticks.show();
    else sticks.hide();
  }

  function enter() {
    if (active || !viewReady() || !isFullscreen() || !isReady() || !getConfig()) return false;
    if (preparing) return true;
    if (!geometryReady()) {
      beginPreparing();
      return true;
    }
    prepare();
    feedRoots();
    const config = getConfig(),
      currentView = view();
    // Orbit is a temporary change of viewpoint. Re-entering Walk resumes the last safe feet/heading;
    // a room teleport or a changed manifest starts at the main entrance again.
    const returning = resume?.config === config && resume.room === currentView.room ? resume : null;
    plan = returning?.plan ?? spawnPlan(config, currentView, { entrance: !destination || destination === "entrance", destination });
    if (!plan) return false;
    // Only a new destination needs standing room. A saved pose can be mid-air or underwater.
    if (!returning && (plan.strict || (destination && destination !== "entrance"))) {
      plan.strict = true;
      if (!builder?.ready) {
        beginPreparing();
        return true;
      }
      if (!place(plan)) {
        // A selected room can be beyond the first snapshot's radius.
        // Retry from onReady, using the same cancellation path as a cold start.
        if (builder.updating) {
          beginPreparing({ waitForFloor: true });
          return true;
        }
        hint("There isn’t room to stand here. Choose another room or the entrance.", 5000);
        return false;
      }
    }
    active = true;
    keys.clear();
    jumpQueued = false;
    pendingYaw = pendingPitch = 0;
    fov = returning?.fov ?? WALK.fov;
    distance = 0;
    blockedFrames = 0;
    moved = false;
    // Restore the swimmer before the public status line announces the
    // return. A single frame of "Walking" is enough to queue a false cue.
    if (returning) {
      Object.assign(state, returning.motion);
      swim = returning.swim;
      tuck = returning.tuck;
      placed = true;
      provisional = false;
    }
    onEnter();
    startPosition.copy(camera.position);
    startQuaternion.copy(camera.quaternion);
    transition = isReduced() ? null : { t: 0, fromFov: camera.fov };
    if (returning) updateRoom(true);
    else if (!plan.strict) place(plan);
    syncChrome();
    showHelp();
    canvas.focus({ preventScroll: true });
    requestFrame();
    return true;
  }

  function exit({ restore = true } = {}) {
    foley?.resetWalk();
    stopPreparing();
    pendingEntry = false;
    clearTapWalk();
    if (!active) return false;
    const lift = getCliffLift();
    resume =
      restore && placed && !provisional && !lift?.boarded
        ? {
            config: getConfig(),
            room,
            plan: { candidates: [[state.x, state.z]], floor: state.foot, yaw: state.yaw, pitch: state.pitch },
            // Orbit releases the controls. Keep gravity and buoyancy, not held movement.
            motion: { ...state, vx: 0, vz: 0 },
            fov,
            swim: swim && { ...swim },
            tuck,
          }
        : null;
    lift?.detach();
    swim = null;
    tuck = 0;
    active = false;
    lockIntent = null;
    stopPadWatch();
    keys.clear();
    drag = pinch = null;
    touches.clear();
    transition = null;
    if (doc.pointerLockElement === canvas) doc.exitPointerLock?.();
    locked = false;
    win.clearTimeout(hintTimer);
    hint(null);
    syncChrome();
    onExit({ eye: [state.x, state.eye, state.z], yaw: state.yaw, pitch: state.pitch, room }, { restore });
    requestFrame();
    return true;
  }

  const toggle = () => (active ? exit() : preparing ? stopPreparing() : enter());

  // The capsule's moving neighbours: Sirui, and a sliding door wherever its panel is (closed, it
  // fills the doorway; open, it is parked in the rock).
  const doorBox = new THREE.Box3();
  function dynamicObstacles() {
    const list = [];
    const actor = getActor();
    if (actor?.visible !== false && actor?.position && Math.abs(actor.position.y - state.foot) < 1.2)
      // Wide enough for a seated or leaning body, whose head and hands reach past the root.
      list.push({ x: actor.position.x, z: actor.position.z, radius: 0.42 });
    for (const door of doors()) {
      if (!door) continue;
      doorBox.setFromObject(door);
      if (!doorBox.isEmpty())
        list.push({ min: [doorBox.min.x, doorBox.min.z], max: [doorBox.max.x, doorBox.max.z], bottom: doorBox.min.y, top: doorBox.max.y });
    }
    return list;
  }

  function liftPose() {
    return { active, position: [state.x, state.foot, state.z], grounded: state.grounded, wet: state.wet };
  }

  function standOnLiftPad([x, y, z]) {
    const stand = builder?.ready ? builder.field.findStand(x, z, y, { reach: 0, tolerance: 0.1 }) : null;
    if (!stand || waterAt(x, z)?.y >= stand.foot) return null;
    return [stand.x, stand.foot, stand.z];
  }

  function useCliffLift() {
    const used = !inputSuspended && (getCliffLift()?.requestRide(liftPose(), standOnLiftPad) ?? false);
    if (used) clearTapWalk();
    return used;
  }

  function clearTapWalk() {
    if (!tapWalk) return;
    tapWalk = null;
    state.vx = state.vz = 0;
  }

  const floorRay = new THREE.Raycaster();
  const floorPointer = new THREE.Vector2();
  const floorNormal = new THREE.Vector3();
  const floorNormalMatrix = new THREE.Matrix3();
  function tapFloor(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    floorRay.setFromCamera(
      floorPointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2),
      camera
    );
    if (floorRay.ray.direction.y >= -0.035) return null;
    floorRay.far = TAP_WALK.distance + WALK.eyeHeight;
    // Use the nearest visible physical surface. Water, a dynamic door and a
    // wall stop the pick instead of revealing a hidden floor behind them.
    const leaves = new Set();
    for (const door of doors()) door?.traverseVisible((node) => leaves.add(node));
    const surfaces = [];
    world.traverseVisible((node) => {
      if (!node.isMesh || node.isSkinnedMesh || node.isInstancedMesh) return;
      if (leaves.has(node) || walkKind(node, world) || isWater(node)) surfaces.push(node);
    });
    const hit = floorRay.intersectObjects(surfaces, false)[0];
    if (!hit?.face || leaves.has(hit.object) || isWater(hit.object) || walkKind(hit.object, world) !== "solid") return null;
    floorNormal.copy(hit.face.normal).applyNormalMatrix(floorNormalMatrix.getNormalMatrix(hit.object.matrixWorld));
    return floorNormal.y >= 0.63 ? hit.point : null;
  }

  function startTapWalk(event) {
    if (!placed || provisional || transition || !builder?.ready || !state.grounded || state.wet || getCliffLift()?.boarded) return false;
    const hit = tapFloor(event);
    if (!hit) return false;
    tapWalk = planWalkDestination(builder.field, state, hit, { dynamic: dynamicObstacles(), waterAt });
    if (!tapWalk) return false;
    requestFrame();
    return true;
  }

  function waterImpact(event) {
    onWaterImpact(event);
    if (!inputSuspended && !isReduced()) foley?.splash(event.speed);
  }

  // A resting controller should cost a stick sample, not a WebGL frame. Save the waking
  // sample for frame() so the poller cannot consume a one-shot A or Y press.
  let padWatch = 0,
    wakingPad = null;
  const neutral = (sample) => !sample.active && !sample.run && !sample.toggled && !sample.jumped;
  function stopPadWatch() {
    if (padWatch) win.cancelAnimationFrame(padWatch);
    padWatch = 0;
    wakingPad = null;
  }
  function watchPad() {
    padWatch = 0;
    if (!active || inputSuspended) return;
    const sample = gamepads.poll();
    if (!sample.connected || (padNeedsNeutral ? neutral(sample) : sample.active || sample.toggled || sample.jumped)) {
      wakingPad = sample;
      requestFrame();
    } else padWatch = win.requestAnimationFrame(watchPad);
  }

  function frame(dt) {
    if (!active) return;
    const reduced = isReduced();
    const fallingEyes = !state.grounded && (!state.wet || Math.abs(state.vy) > 0.5);
    dt = Math.min(Math.max(dt, 0), 0.25);
    // Axes or connectivity can change before this frame. Only button edges carry over.
    if (wakingPad && neutral(wakingPad)) padNeedsNeutral = false;
    pad = gamepads.poll(wakingPad);
    stopPadWatch();
    // A modal releases horizontal input, while gravity, water and the active
    // world clock continue. Held gamepad axes must pass neutral before reuse.
    if (padNeedsNeutral && neutral(pad)) padNeedsNeutral = false;
    if (inputSuspended || padNeedsNeutral) pad = { ...pad, move: [0, 0], look: [0, 0], run: false, toggled: false, jumped: false, active: false };
    if (pad.connected && !pad.active && !inputSuspended) padWatch = win.requestAnimationFrame(watchPad);
    if (pad.toggled) {
      exit();
      return;
    }
    feedRoots();
    // Looking: captured or dragged pointer motion since the last frame, turn keys and sticks.
    const keyInput = keyAxes(keys),
      look = inputSuspended ? [0, 0] : sticks.state.look,
      lookMagnitude = Math.hypot(...look),
      padLook = pad.look,
      padMagnitude = Math.hypot(...padLook);
    const turn = keyInput.turn * WALK.turnRate - look[0] * lookMagnitude * WALK.turnRate * 1.3 - padLook[0] * padMagnitude * WALK.turnRate * 1.4;
    const tilt = keyInput.pitch * WALK.pitchRate + look[1] * lookMagnitude * WALK.pitchRate + padLook[1] * padMagnitude * WALK.pitchRate;
    state.yaw += pendingYaw + turn * dt;
    state.pitch = clamp(state.pitch + pendingPitch + tilt * dt, -WALK.pitchLimit, WALK.pitchLimit);
    pendingYaw = pendingPitch = 0;
    // Moving.
    const moveStick = inputSuspended ? [0, 0] : sticks.state.move;
    const [strafe, forward] = unitDisc(keyInput.strafe + moveStick[0] + pad.move[0], keyInput.forward + moveStick[1] + pad.move[1]);
    const magnitude = Math.hypot(strafe, forward);
    // A changes depth only where Dive or Surface is available. Space still jumps on land.
    if (pad.jumped || (jumpQueued && swim?.mode === "dive")) toggleDive();
    // A thumb pushed to the stick's rim runs; keys need Shift and controllers their run button.
    const thumbRun = !keyInput.strafe && !keyInput.forward && Math.hypot(...sticks.state.move) >= 0.95;
    const speed = swim ? magnitude * 1.45 : walkSpeed(magnitude, keyInput.run || pad.run || thumbRun, WALK) * (state.wet ? 0.55 : 1);
    const [wx, wz] =
      magnitude > 0 ? walkDirection(state.yaw, strafe / magnitude, forward / magnitude, swim?.mode === "dive" ? state.pitch : 0) : [0, 0];
    if (
      tapWalk &&
      (keys.size ||
        sticks.active ||
        pad.active ||
        jumpQueued ||
        pad.jumped ||
        inputSuspended ||
        !placed ||
        !builder?.ready ||
        !state.grounded ||
        state.wet)
    )
      clearTapWalk();
    const dynamic = placed && builder?.ready ? dynamicObstacles() : [];
    const planned = tapWalk && nextWalkDestinationStep(tapWalk, builder.field, state, dt, { dynamic, waterAt });
    const guiding = planned?.status === "walking";
    if (tapWalk && !guiding) clearTapWalk();
    const motionX = guiding
        ? { distance: planned.dx, velocity: dt > 0 ? planned.dx / dt : 0 }
        : integrateVelocity(state.vx, wx * speed, dt, WALK.accelTau, reduced),
      motionZ = guiding
        ? { distance: planned.dz, velocity: dt > 0 ? planned.dz / dt : 0 }
        : integrateVelocity(state.vz, wz * speed, dt, WALK.accelTau, reduced);
    state.vx = motionX.velocity;
    state.vz = motionZ.velocity;
    if (Math.abs(state.vx) < 1e-4 && Math.abs(state.vz) < 1e-4) state.vx = state.vz = 0;
    let supportedByLift = false,
      swimColumn;
    if (placed && builder?.ready) {
      const beforeX = state.x,
        beforeZ = state.z;
      const motion = { dx: motionX.distance, dz: motionZ.distance, jump: jumpQueued || pad.jumped };
      const lift = getCliffLift();
      const liftStep = lift?.constrain(liftPose(), motion, standOnLiftPad);
      if (liftStep) {
        foley?.resetWalk();
        supportedByLift = true;
        [state.x, state.foot, state.z] = liftStep.position;
        state.grounded = true;
        state.wet = false;
        state.vy = 0;
        if (liftStep.walking) {
          const moved = Math.hypot(state.x - beforeX, state.z - beforeZ);
          if (moved > 1e-4) firstMove();
          distance += moved;
          if (dt > 0) {
            if (Math.abs(state.x - beforeX - motion.dx) > 1e-5) state.vx = (state.x - beforeX) / dt;
            if (Math.abs(state.z - beforeZ - motion.dz) > 1e-5) state.vz = (state.z - beforeZ) / dt;
          }
        } else state.vx = state.vz = 0;
        clearTapWalk();
      } else {
        if (lift) dynamic.push(...lift.gateBarriers);
        const stroke = swim?.mode === "dive" ? { forward, pitch: state.pitch } : null;
        const result = stepFlight(state, builder.field, { dt, ...motion, waterAt, impact: waterImpact, dynamic, swim, stroke });
        if (
          !shoreHintShown &&
          !diveHintShown &&
          !inputSuspended &&
          !swim &&
          state.wet &&
          insideDiveArea(state.x, state.z) &&
          diveWater(waterAt(state.x, state.z))
        ) {
          shoreHintShown = true;
          if (!diveAvailable()) hint("Swim farther out to dive", 3800);
        }
        if (swim) {
          swimColumn = waterAt(state.x, state.z);
          // At the beach even a fully tucked swimmer can run out of water.
          // Restore the ordinary wading step once the eyes are clear of it.
          const shallows = !state.wet || (diveWater(swimColumn) && swimColumn.y - swimColumn.floor < DIVE.eyeHeight - DIVE.maxTuck);
          if ((swim.mode === "surface" || shallows) && diveHasSurfaced(swimColumn, state.foot - tuck)) {
            hint(swim.mode === "surface" ? "At the surface" : null, 1800);
            swim = null;
          }
        }
        if (foley?.active) {
          if (inputSuspended) foley.resetWalk();
          else
            foley.walk({
              x: state.x,
              z: state.z,
              foot: state.foot,
              moved: result.moved,
              dt,
              grounded: state.grounded,
              wet: state.wet,
              depth: state.wet ? (waterAt(state.x, state.z)?.y ?? state.foot) - state.foot : 0,
              material: state.grounded && !state.wet ? builder.field.supportMaterial(state.x, state.z, state.foot) : null,
            });
        }
        if (result.moved > 1e-4) firstMove();
        distance += result.moved;
        if (result.blocked) {
          blockedFrames++;
          lastBlocked = { at: [state.x, state.foot, state.z], wanted: [motionX.distance, motionZ.distance] };
          // What a wall stops does not build up: the velocity keeps only what was travelled.
          if (dt > 0) {
            state.vx = (state.x - beforeX) / dt;
            state.vz = (state.z - beforeZ) / dt;
          }
        }
        if (guiding && (result.blocked || state.wet)) clearTapWalk();
      }
      jumpQueued = false;
      updateRoom();
      syncDiveControl();
    }
    // The eyes follow the feet over steps.
    const previousTuck = tuck;
    tuck = swim || tuck > 0.001 ? diveTuck(swimColumn ?? waterAt(state.x, state.z), state.foot, swim, tuck, dt) : 0;
    // Reduced motion snaps the eyes to the current pose. Keep taking steps
    // until the pose itself has settled, including the last part of surfacing.
    if (dt > 0) folding = Math.abs(tuck - previousTuck) > 0.001 * dt;
    const eyeTarget = state.foot + WALK.eyeHeight - tuck;
    if (
      supportedByLift ||
      reduced ||
      fallingEyes ||
      (!state.grounded && (!state.wet || Math.abs(state.vy) > 0.5)) ||
      Math.abs(eyeTarget - state.eye) > 1.5
    ) {
      state.eye = eyeTarget;
      state.eyeVelocity = 0;
    } else {
      const w = WALK.eyeFrequency,
        offset = state.eye - eyeTarget,
        c = state.eyeVelocity + w * offset,
        decay = Math.exp(-w * dt);
      state.eye = eyeTarget + (offset + c * dt) * decay;
      state.eyeVelocity = (state.eyeVelocity - w * c * dt) * decay;
    }
    // The camera, gliding in from the orbit view on arrival.
    position.set(state.x, state.eye, state.z);
    walkQuaternion(state.yaw, state.pitch, quaternion);
    const previousFov = camera.fov,
      aspect = camera.aspect || 1;
    const wantedFov = isFullscreen() ? portraitFov(fov, aspect, { max: 90 }) : fov;
    if (transition) {
      transition.t = reduced ? 1 : Math.min(1, transition.t + dt / WALK.transition);
      const k = transition.t * transition.t * (3 - 2 * transition.t);
      camera.position.lerpVectors(startPosition, position, k);
      camera.quaternion.slerpQuaternions(startQuaternion, quaternion, k);
      camera.fov = transition.fromFov + (wantedFov - transition.fromFov) * k;
      if (transition.t >= 1) transition = null;
    } else {
      camera.position.copy(position);
      camera.quaternion.copy(quaternion);
      camera.fov = wantedFov;
    }
    if (camera.fov !== previousFov) camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // portraitFov caps the displayed lens at 90°. A wider stored angle can
  // otherwise swallow the first pinch. At that cap tan(90° / 2) is one.
  function zoomBy(ratio) {
    const aspect = isFullscreen() && camera.aspect > 0 ? camera.aspect : 1;
    const widest = clamp((360 / Math.PI) * Math.atan(aspect), WALK.minFov, WALK.maxFov);
    // Don't change the landscape framing when already at the visible limit.
    if (ratio >= 1 && fov >= widest) return;
    fov = clamp(Math.min(fov, widest) * ratio, WALK.minFov, widest);
  }

  // ── Input ───────────────────────────────────────────────────────────────────────────────────
  on(
    canvas,
    "keydown",
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if (inputSuspended) return;
      const code = keyCode(event);
      if (!active) return;
      if (code === "KeyC" && (event.repeat ? swim : toggleDive())) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (code === "KeyE" && !event.repeat && useCliffLift()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (code === "Space" && event.target?.closest?.("[data-world-cliff-lift]")) return;
      if (MOVE_KEYS.has(code)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat && !keys.has(code)) return;
        clearTapWalk();
        if (code === "Space" && !event.repeat) jumpQueued = true;
        else if (code !== "Space") keys.add(code);
        requestFrame();
        return;
      }
      if (event.key === "+" || event.key === "=" || event.key === "-") {
        clearTapWalk();
        zoomBy(event.key === "-" ? 1.12 : 1 / 1.12);
        requestFrame();
      } else if (code === "Home") {
        clearTapWalk();
        state.pitch = 0;
        fov = WALK.fov;
        requestFrame();
      }
      if (SWALLOWED.test(code) || event.key === "+" || event.key === "-") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
  const release = (event) => {
    const code = keyCode(event);
    // Shift can be released under either code.
    if (keys.delete(code) || (code.startsWith("Shift") && (keys.delete("ShiftLeft") || keys.delete("ShiftRight")))) requestFrame();
  };
  on(win, "keyup", release);
  // A key released while the window was not listening must not walk on by itself.
  const releaseAll = () => {
    lockIntent = null;
    clearTapWalk();
    keys.clear();
    lockedTap = null;
    drag = pinch = null;
    touches.clear();
    pendingYaw = pendingPitch = state.vx = state.vz = 0;
    jumpQueued = false;
    // Mobile browsers do not always deliver pointercancel when a held thumb loses the page.
    // Reset both captured sticks as well as the keys, so returning never resumes an old walk.
    if (active) {
      stopPadWatch();
      padNeedsNeutral = true;
      sticks.hide();
      if (!inputSuspended && (coarse?.matches || touchSeen)) sticks.show();
      requestFrame();
    }
  };
  // A phone can rotate without pointercancel. A drag or pinch must not mix
  // coordinates across the turn. Browser bar changes leave the gesture alone.
  let landscapeTouch = false;
  on(win, "resize", () => {
    if (!touches.size || landscapeTouch === win.innerWidth > win.innerHeight) return;
    touches.clear();
    drag = pinch = lockedTap = null;
    pendingYaw = pendingPitch = 0;
  });

  on(win, "blur", releaseAll);
  on(doc, "visibilitychange", releaseAll);

  on(
    canvas,
    "pointerdown",
    (event) => {
      if (!active || inputSuspended) return;
      clearTapWalk();
      event.stopImmediatePropagation();
      if (event.pointerType === "touch") {
        if (!touchSeen) {
          touchSeen = true;
          syncChrome();
        }
        if (!touches.size) landscapeTouch = win.innerWidth > win.innerHeight;
        touches.set(event.pointerId, [event.clientX, event.clientY]);
        if (touches.size > 1) {
          pinch = readPinch(touches);
          drag = lockedTap = null;
          return;
        }
      } else if (touches.size || event.button !== 0) return;
      if (locked) {
        lockedTap = { id: event.pointerId, travel: 0 };
        return;
      }
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        travel: 0,
        type: event.pointerType,
      };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* A synthetic pointer cannot be captured. */
      }
    },
    true
  );
  const dragTo = (event, release = false) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const step = Math.hypot(dx, dy);
    if (!Number.isFinite(step) || !step || (release && drag.travel + step < 6)) return;
    const rect = canvas.getBoundingClientRect();
    const [yaw, pitch] = dragLook(dx, dy, camera.fov, camera.aspect || 1, rect.height || 1);
    pendingYaw += yaw;
    pendingPitch += pitch;
    drag.travel += step;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (drag.travel > 4) firstMove();
    requestFrame();
  };
  on(
    canvas,
    "pointermove",
    (event) => {
      if (!active || inputSuspended) return;
      event.stopImmediatePropagation();
      if (touches.has(event.pointerId)) touches.set(event.pointerId, [event.clientX, event.clientY]);
      if (locked) {
        if (lockedTap) lockedTap.travel += Math.hypot(event.movementX || 0, event.movementY || 0);
        // The first event after a capture can carry a large jump; one event never turns more than ~40°.
        const [yaw, pitch] = mouseLook(clamp(event.movementX || 0, -280, 280), clamp(event.movementY || 0, -280, 280));
        pendingYaw += yaw;
        pendingPitch += pitch;
        requestFrame();
        return;
      }
      if (pinch && touches.has(event.pointerId)) {
        const next = readPinch(touches);
        zoomBy(pinch.distance / next.distance);
        pinch = next;
        requestFrame();
        return;
      }
      dragTo(event);
    },
    true
  );
  const endPointer = (event) => {
    if (!active) return;
    event.stopImmediatePropagation();
    const tap = locked ? lockedTap : drag,
      wasPinch = Boolean(pinch);
    // A fast release can deliver the last movement without another move event.
    if (event.type === "pointerup" && !locked && !wasPinch && !inputSuspended) dragTo(event, true);
    if (touches.delete(event.pointerId)) pinch = null;
    if (
      !inputSuspended &&
      event.isTrusted &&
      event.type === "pointerup" &&
      (event.button === 0 || event.pointerType === "touch") &&
      !wasPinch &&
      !touches.size &&
      tap?.id === event.pointerId &&
      tap.travel < 6 &&
      !keys.size &&
      !sticks.active &&
      !pad.active &&
      Math.hypot(state.vx, state.vz) < 0.0001 &&
      (onSelect(event) || (event.pointerType === "touch" && startTapWalk(event)))
    ) {
      drag = lockedTap = null;
      return;
    }
    lockedTap = null;
    if (drag?.id === event.pointerId) {
      // Only a primary click captures the pointer for mouse look.
      if (event.type === "pointerup" && event.button === 0 && drag.type === "mouse" && drag.travel < 6) requestLock();
      drag = null;
    }
  };
  on(canvas, "pointerup", endPointer, true);
  on(canvas, "pointercancel", endPointer, true);
  on(canvas, "lostpointercapture", endPointer, true);
  on(
    canvas,
    "wheel",
    (event) => {
      if (!active || inputSuspended) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      clearTapWalk();
      const lines = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 320 : 1;
      zoomBy(Math.exp(event.deltaY * lines * 0.0012));
      requestFrame();
    },
    { capture: true, passive: false }
  );

  function requestLock() {
    if (!active || inputSuspended || !canvas.requestPointerLock || doc.pointerLockElement === canvas) return;
    // The browser can settle either request after Exit, or after a dialog
    // has opened and closed. A new visit needs a new click.
    const intent = (lockIntent = {});
    const releaseLate = () => {
      // The event listener may already be gone after scene disposal.
      if (!lockIntent && doc.pointerLockElement === canvas) doc.exitPointerLock?.();
    };
    const plain = () => {
      if (lockIntent !== intent || doc.pointerLockElement === canvas) return;
      try {
        return Promise.resolve(canvas.requestPointerLock()).then(releaseLate, () => {});
      } catch {
        return null;
      }
    };
    try {
      // Raw mouse motion where the platform offers it; otherwise the ordinary capture.
      Promise.resolve(canvas.requestPointerLock({ unadjustedMovement: true })).then(releaseLate, plain);
    } catch {
      plain();
    }
  }
  on(doc, "pointerlockchange", () => {
    const now = doc.pointerLockElement === canvas;
    if (now && !lockIntent) {
      doc.exitPointerLock?.();
      return;
    }
    if (now === locked) return;
    if (!now) lockIntent = null;
    locked = now;
    syncChrome();
    if (!active || inputSuspended) return;
    if (locked) {
      drag = null;
      hint("The mouse looks around · Esc frees it", 2400);
    } else hint("Click to look with the mouse", 2000);
  });

  if (jumpButton)
    on(jumpButton, "click", () => {
      if (active) {
        clearTapWalk();
        jumpQueued = true;
        canvas.focus({ preventScroll: true });
        requestFrame();
      }
    });

  if (diveButton)
    on(diveButton, "click", () => {
      if (toggleDive()) canvas.focus({ preventScroll: true });
    });

  return {
    prepare,
    prewarm,
    cancelEntry: stopPreparing,
    enter,
    exit,
    toggle,
    useCliffLift,
    liftControl: () => (active && !inputSuspended ? (getCliffLift()?.control(liftPose()) ?? null) : null),
    suspendInput(value) {
      if (inputSuspended === Boolean(value)) return;
      inputSuspended = Boolean(value);
      releaseAll();
      padNeedsNeutral = true;
      if (inputSuspended) {
        stopPreparing();
        sticks.hide();
        if (doc.pointerLockElement === canvas) doc.exitPointerLock?.();
      }
      requestFrame();
    },
    chooseDestination(id) {
      if (active) return false;
      destination = id;
      resume = null;
      stopPreparing();
      pendingEntry = false;
      return true;
    },
    frame,
    get active() {
      return active;
    },
    get preparing() {
      return preparing;
    },
    // Whether the render loop must keep drawing for walking.
    get busy() {
      if (!active) return false;
      const eyeTarget = state.foot + WALK.eyeHeight - tuck;
      return Boolean(
        tapWalk ||
        folding ||
        swim?.mode === "surface" ||
        keys.size ||
        sticks.active ||
        pad.active ||
        transition ||
        state.vx ||
        state.vz ||
        (!state.grounded && !state.wet) ||
        Math.abs(state.vy) > 0.002 ||
        jumpQueued ||
        Math.abs(state.eye - eyeTarget) > 0.001 ||
        (!placed && builder)
      );
    },
    // Lab and tests (scene-lab=1): stand somewhere and face a way. A null height selects the
    // highest actual supported surface, so native revisions do not require an invented spawn Y.
    labPlace({ position: at, yaw = state.yaw, pitch = 0 }) {
      if (!active) return false;
      const field = builder?.ready ? builder.field : null;
      const height = at[1] === null ? field?.floorBelow(at[0], at[2], Infinity) : at[1];
      const found = field?.findStand(at[0], at[2], height, { reach: 0.6 }) ?? null;
      if (!found) return false;
      clearTapWalk();
      getCliffLift()?.detach();
      swim = null;
      tuck = 0;
      Object.assign(state, {
        x: found.x,
        z: found.z,
        foot: found.foot,
        eye: found.foot + WALK.eyeHeight,
        eyeVelocity: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        grounded: true,
        wet: false,
        yaw,
        pitch,
      });
      placed = true;
      transition = null;
      updateRoom(true);
      requestFrame();
      return true;
    },
    // Per-frame consumers need only the live capsule, not a scan of every collision column.
    pose: () => ({
      active,
      arrivalHall: active && stair === "arrival-hall",
      stairPlace: active ? stair : null,
      workoutLawn: active && onWorkoutLawn(state, builder?.field),
      waterStatus: waterStatus(state, swim),
      diving: Boolean(swim),
      pitch: state.pitch,
      eye: state.eye,
      position: [state.x, state.foot, state.z],
      yaw: state.yaw,
      velocity: [state.vx, state.vz],
      verticalVelocity: state.vy,
      grounded: state.grounded,
      wet: state.wet,
    }),
    evidence() {
      return {
        active,
        arrivalHall: active && stair === "arrival-hall",
        stairPlace: active ? stair : null,
        swim: swim ? { ...swim } : null,
        inputSuspended,
        padNeedsNeutral,
        ready: Boolean(builder?.ready),
        placed,
        provisional,
        destination,
        pendingEntry,
        tapWalk: tapWalk
          ? { target: [tapWalk.target.x, tapWalk.target.foot, tapWalk.target.z], remaining: tapWalk.points.length - tapWalk.next }
          : null,
        position: [state.x, state.foot, state.z],
        eye: state.eye,
        yaw: state.yaw,
        pitch: state.pitch,
        fov,
        velocity: [state.vx, state.vz],
        verticalVelocity: state.vy,
        grounded: state.grounded,
        wet: state.wet,
        jumps: state.jumps || 0,
        waterEntries: state.waterEntries || 0,
        room,
        locked,
        keys: [...keys],
        joysticks: sticks.visible,
        gamepads: pad.connected,
        transition: Boolean(transition),
        distance,
        blockedFrames,
        lastBlocked,
        body: { ...BODY, eyeHeight: WALK.eyeHeight },
        field: builder ? { ...builder.evidence(), bounds: builder.field.bounds } : null,
      };
    },
    dispose() {
      exit({ restore: false });
      listeners.splice(0).forEach((off) => off());
      win.clearTimeout(hintTimer);
      sticks.dispose();
      crosshair.remove();
      builder?.dispose();
    },
  };
}
