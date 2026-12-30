import * as THREE from "../three.module.min.js";
import { markLightUniforms } from "./uniform-cache.mjs?v=light-20261225";
import { mergeGeometries } from "../vendor/three-r164/utils/BufferGeometryUtils.js";
import { DIMMER, dimmerStep } from "./dimmer.mjs";

// Light installations that switch with the time of day (Sirui, 2026-10-14). Each fixture is an
// emitter shaded analytically in every material, bounded by a box so it cannot light rooms
// through walls, and driven by a schedule:
//   festoon  bulbs strung around the terrace, from dusk to half past eleven;
//   fire     the fire bowl by the terrace bench, flickering through the evening;
//   soffit   a concealed strip under the gallery edge washing the living floor's back wall;
//   steps    low lights beside the stair, a dim guide all night;
//   pool     a light in the onsen's wall that makes the water glow, brightest during the soak;
//   gym      the gym's two linear pendants, on while someone trains, as bright as the room is dim;
//   desk     the office's screens and the gaming PC's RGB, awake while Sirui works and dimmed to a
//            glow otherwise; the RGB drifts slowly through the hues while the scene moves;
//   pendant  the washi lantern over the dining table, full for meals and a soft glow through the
//            evening (manifest interiorLights);
//   downlights the soffit downlights over the working kitchen, two vault downlights over the island
//            and the light line under the kitchen's lower shelf: task light for every meal, a low
//            glow after dark otherwise;
//   room     authored mirror and shower coves, bright for a visit and a quiet glow at night.
// Line emitters use the exact irradiance of a uniformly emitting segment on a Lambertian
// surface, clipped to the surface's upper hemisphere: E = I |d| (2/D) [n0((2A+B)/|L1| - B/|L0|) -
// n1((B+2C)/|L1| - 2C/|L0|)], with L(t) = L0 + t d, A = d.d, B = 2 L0.d, C = L0.L0,
// D = 4AC - B^2, n0 = N.L0 and n1 = N.d (a closed form of the integral of N.L / |L|^3 along t).
// Points are isotropic or cone-limited. A small authored depth map can bound a fixed point source's
// direct illumination. Bathroom coves also contribute occlusion-tested energy to cached diffuse transport.

export const MAX_LINES = 18;
export const MAX_POINTS = 10;
// Draco can put a delivered floor a few micrometres below its authored region. A bounded
// tolerance keeps those receivers lit without crossing the 25 cm gap between the storeys.
export const RECEIVER_TOLERANCE = 0.05;
// The library ceiling is exactly on the padded upper plane. Perspective
// interpolation can round its world height to either side in adjacent pixels.
// Allow ten micrometres in the fragment test only, keeping transport bounds fixed.
const FRAGMENT_TOLERANCE = RECEIVER_TOLERANCE + 1e-5;
const WARM = new THREE.Color(1, 0.7, 0.42);
const FIRE = new THREE.Color(1, 0.46, 0.16);
const POOL = new THREE.Color(0.42, 0.86, 0.9);
const GYM = new THREE.Color(1, 0.88, 0.74);
const LANTERN = new THREE.Color(1, 0.76, 0.5);
const MEALS = ["breakfast", "lunch", "dinner"];

function roomLines(config) {
  const lines = [];
  const finitePoint = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);
  for (const room of config.rooms || []) {
    if (!room.lighting?.lines?.length) continue;
    const bounds = room.lightRegion;
    if (!bounds || !finitePoint(bounds.min) || !finitePoint(bounds.max) || !bounds.min.every((v, i) => v < bounds.max[i]))
      throw new RangeError(`Invalid light region for ${room.id}`);
    const region = { min: new THREE.Vector3(...bounds.min), max: new THREE.Vector3(...bounds.max) };
    for (const [index, source] of room.lighting.lines.entries()) {
      if (!finitePoint(source.a) || !finitePoint(source.b) || !Number.isFinite(source.intensity) || source.intensity < 0)
        throw new RangeError(`Invalid line light for ${room.id}`);
      const a = new THREE.Vector3(...source.a),
        b = new THREE.Vector3(...source.b);
      if (a.distanceToSquared(b) < 1e-8) throw new RangeError(`Empty line light for ${room.id}`);
      lines.push({ id: `room:${room.id}`, room: room.id, source: source.id || index, a, b, intensity: source.intensity, color: WARM, region });
    }
  }
  return lines;
}

// Transport-only midpoint approximations for the coves. Their energy is the existing line's
// intensity per metre times its length; no additional native light or arbitrary fill is added.
export function roomLightSources(config) {
  const extra = authoredInstallations(config);
  return [...roomLines(config), ...extra.lines.filter((source) => source.transport), ...extra.points.filter((source) => source.transport)].map(
    (source) => ({
      id: `${source.room || "installation"}:${source.source}`,
      position: source.position ? source.position.toArray() : source.a.clone().lerp(source.b, 0.5).toArray(),
      color: source.color.toArray(),
      distance: source.distance ?? 0,
      emitterRadius: source.emitterRadius ?? 0.04,
      region: {
        min: source.region.min.toArray().map((value) => value - RECEIVER_TOLERANCE),
        max: source.region.max.toArray().map((value) => value + RECEIVER_TOLERANCE),
      },
    })
  );
}

const insideRegion = (point, region) =>
  ["x", "y", "z"].every((axis) => point[axis] >= region.min[axis] - RECEIVER_TOLERANCE && point[axis] <= region.max[axis] + RECEIVER_TOLERANCE);

const finitePoint = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);
function sourceRegion(region, label) {
  if (!region || !finitePoint(region.min) || !finitePoint(region.max) || !region.min.every((v, i) => v < region.max[i]))
    throw new RangeError(`Invalid installation receiver region: ${label}`);
  return { min: new THREE.Vector3(...region.min), max: new THREE.Vector3(...region.max) };
}
const regionsOverlap = (a, b) =>
  ["x", "y", "z"].every((axis) => a.min[axis] <= b.max[axis] + RECEIVER_TOLERANCE && a.max[axis] >= b.min[axis] - RECEIVER_TOLERANCE);

const SHADOW_BIAS = 0.014;

function pointShadow(source) {
  const { size, distance, data } = source.shadowDepth;
  if (
    !source.cone?.[3] ||
    !Number.isInteger(size) ||
    size < 16 ||
    size > 64 ||
    !Number.isFinite(distance) ||
    distance <= 0 ||
    typeof data !== "string" ||
    data.length !== 4 * Math.ceil((size * size) / 3) ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    throw new RangeError(`Invalid point shadow depth: ${source.id}`);
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  if (bytes.length !== size * size) throw new RangeError(`Invalid point shadow dimensions: ${source.id}`);
  const axis = new THREE.Vector3(...source.cone).normalize();
  const right = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0, 1, 0));
  if (right.lengthSq() < 1e-6) throw new RangeError(`Point shadow requires a nonvertical cone: ${source.id}`);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(right, axis).normalize();
  const cosine = source.cone[3];
  return { bytes, size, distance, axis, right, up, opening: Math.sqrt(1 - cosine * cosine) / cosine };
}

function pointVisible(shadow, towardLight, distance) {
  const extent = -shadow.axis.dot(towardLight) * shadow.opening;
  if (extent <= 0 || distance >= shadow.distance) return 1;
  const u = 0.5 - shadow.right.dot(towardLight) / (2 * extent);
  const v = 0.5 - shadow.up.dot(towardLight) / (2 * extent);
  if (u < 0 || u > 1 || v < 0 || v > 1) return 1;
  let visible = 0;
  for (const y of [-0.5, 0.5])
    for (const x of [-0.5, 0.5]) {
      const col = THREE.MathUtils.clamp(Math.floor(u * shadow.size + x), 0, shadow.size - 1);
      const row = THREE.MathUtils.clamp(Math.floor(v * shadow.size + y), 0, shadow.size - 1);
      const depth = (shadow.bytes[row * shadow.size + col] / 255) * shadow.distance;
      visible += 1 - smooth(depth + SHADOW_BIAS, depth + 2 * SHADOW_BIAS, distance);
    }
  return visible * 0.25;
}

function authoredInstallations(config) {
  const collect = (source, kind) => {
    if (typeof source.id !== "string" || !source.id) throw new RangeError("Authored installation needs a stable string id");
    if (!Object.hasOwn(SCHEDULES, source.schedule)) throw new RangeError(`Unknown installation schedule: ${source.schedule}`);
    if (!Number.isFinite(source.intensity) || source.intensity < 0) throw new RangeError(`Invalid installation intensity: ${source.id}`);
    if (
      (source.distance !== undefined && (!Number.isFinite(source.distance) || source.distance < 0)) ||
      (source.emitterRadius !== undefined && (!Number.isFinite(source.emitterRadius) || source.emitterRadius <= 0))
    )
      throw new RangeError(`Invalid installation transport extent: ${source.id}`);
    const region = sourceRegion(source.region, source.id);
    const color =
      source.color === undefined ? WARM : finitePoint(source.color) && source.color.every((v) => v >= 0) ? new THREE.Color(...source.color) : null;
    if (!color) throw new RangeError(`Invalid installation color: ${source.id}`);
    const entry = { ...source, source: source.id, id: source.schedule, region, color };
    if (kind === "line") {
      if (!finitePoint(source.a) || !finitePoint(source.b)) throw new RangeError(`Invalid installation line: ${source.id}`);
      entry.a = new THREE.Vector3(...source.a);
      entry.b = new THREE.Vector3(...source.b);
      if (entry.a.distanceToSquared(entry.b) < 1e-8) throw new RangeError(`Empty installation line: ${source.id}`);
      if (source.edgeFade != null && (!Number.isFinite(source.edgeFade) || source.edgeFade < 0))
        throw new RangeError(`Invalid installation edge fade: ${source.id}`);
    } else {
      if (!finitePoint(source.position)) throw new RangeError(`Invalid installation point: ${source.id}`);
      if (
        source.cone !== undefined &&
        source.cone !== null &&
        (!Array.isArray(source.cone) || source.cone.length !== 4 || !source.cone.every(Number.isFinite) || source.cone[3] < 0 || source.cone[3] >= 1)
      )
        throw new RangeError(`Invalid installation cone: ${source.id}`);
      entry.position = new THREE.Vector3(...source.position);
      entry.cone = source.cone || null;
      if (
        source.shadeTransmission !== undefined &&
        (!entry.cone?.[3] || !Number.isFinite(source.shadeTransmission) || source.shadeTransmission < 0 || source.shadeTransmission > 1)
      )
        throw new RangeError(`Invalid lamp shade transmission: ${source.id}`);
      if (source.shadowDepth !== undefined) {
        if (!source.shadowDepth || kind !== "point") throw new RangeError(`Invalid point shadow: ${source.id}`);
        entry.shadow = pointShadow(source);
      }
    }
    return entry;
  };
  const lines = (config.installationLines || []).map((source) => collect(source, "line"));
  const points = (config.installationPoints || []).map((source) => collect(source, "point"));
  const ids = [...lines, ...points].map((source) => source.source);
  if (new Set(ids).size !== ids.length) throw new RangeError("Duplicate authored installation id");
  return { lines, points };
}

const smooth = (edge0, edge1, x) => {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
// 1 between start and end (minutes after midnight, wrapping past midnight), fading in over the
// window's first `fade` minutes and out over its last.
export function windowLevel(minute, start, end, fade = 15) {
  const span = (end - start + 1440) % 1440;
  const into = (minute - start + 1440) % 1440;
  if (into > span) return 0;
  return Math.max(0, Math.min(1, into / fade, (span - into) / fade));
}

// How dark it is outside (0 by day, 1 at night) and inside the cave, which dims sooner.
export function darkness(daylight) {
  return { outside: smooth(0.32, 0.08, daylight), inside: smooth(0.55, 0.15, daylight) };
}

export const SCHEDULES = {
  festoon: ({ minute, dark }) => dark.outside * windowLevel(minute, 16 * 60, 23 * 60 + 30, 20),
  fire: ({ minute, dark }) => dark.outside * windowLevel(minute, 19 * 60 + 30, 22 * 60 + 45, 12),
  soffit: ({ minute, dark, activity, sheltered }) =>
    Math.max(sheltered ? 0.18 : 0, dark.inside * Math.max(windowLevel(minute, 17 * 60 + 30, 23 * 60 + 30, 25), activity === "coding" ? 0.35 : 0)),
  // This passage sits behind the pantry and gets very little daylight.
  galleryRail: ({ dark }) => 0.72 + 0.12 * dark.inside,
  steps: ({ dark }) => 0.45 * dark.outside,
  // The tea garden's paper lantern (W19): the garden's own light from dusk through the evening, as
  // the November 21 painting has it lighting the tea table, then a low glow through the night.
  teaLantern: ({ minute, dark }) => dark.outside * Math.max(0.35, windowLevel(minute, 16 * 60, 23 * 60 + 30, 30)),
  pool: ({ minute, dark, activity }) => (activity === "soak" ? 1 : 0.4 * dark.outside * windowLevel(minute, 19 * 60, 23 * 60, 20)),
  gym: ({ dark, activity, visit }) => (activity === "workout" ? Math.max(0.65, dark.inside) : visit === "gym" ? 0.65 * (1 - dark.inside) : 0),
  boxing: ({ dark, visit, activity }) =>
    visit === "gym" || ["bagwork", "double-end", "speed-bag"].includes(activity) ? Math.max(0.38, dark.inside) : 0.2 * dark.inside,
  privateReading: ({ dark, visit }) => (visit === "library-upper" ? Math.max(0.65, dark.inside) : 0.16 * dark.inside),
  // The dining table is under the gallery, so daylight outside does not replace its task light.
  pendant: ({ minute, dark, activity, sheltered }) =>
    MEALS.includes(activity)
      ? Math.max(0.65, dark.inside)
      : Math.max(sheltered ? 0.22 : 0, dark.inside * 0.45 * windowLevel(minute, 17 * 60, 23 * 60 + 30, 30)),
  dining: ({ dark, activity, visit, sheltered }) =>
    MEALS.includes(activity) || visit === "kitchen" ? Math.max(0.65, dark.inside) : Math.max(sheltered ? 0.22 : 0, 0.3 * dark.inside),
  // The arrival is a windowless stair hall in the rock: its lights stay well up by day, full after dark.
  entrance: ({ dark }) => 0.6 + 0.4 * dark.inside,
  downlights: ({ dark, activity, visit }) => (MEALS.includes(activity) || visit === "kitchen" ? Math.max(0.55, dark.inside) : 0.2 * dark.inside),
  shelf: ({ dark, activity, visit }) => (MEALS.includes(activity) || visit === "kitchen" ? Math.max(0.55, dark.inside) : 0.2 * dark.inside),
  livingHearth: ({ dark }) => dark.inside,
  libraryHearth: ({ dark, visit }) => Math.max(visit === "study" || visit === "library" ? 0.55 : 0, 0.75 * dark.inside),
  listening: ({ dark }) => 0.34 + 0.57 * dark.inside,
  bedsideReading: ({ dark, activity, visit }) => (activity === "sleep" ? 0.035 : visit === "sleep" ? 0.32 + 0.44 * dark.inside : 0.12 * dark.inside),
};
// The office's screens and RGB (no light of their own, so not an installation above): awake while
// Sirui works at the desk, a glow otherwise.
export const deskLevel = (activity) => (["work", "coding", "reading"].includes(activity) ? 1 : 0.25);
// Thin paper transmits a little of the window light even with the lamp off.
// Only the shade uses this approximation. The bulb follows the lounge dimmer.
export const lanternLevel = ({ dark, activity }) => THREE.MathUtils.lerp(0.12, activity === "lounge" ? 1 : 0.4, dark.inside);
const LANTERN_MATERIAL = "washi lantern paper";
// Fixtures that glow with an installation: the dining lantern's paper, the downlights' diffusers.
const INSTALLATION_GLOW = { "dining lantern paper": "pendant", "downlight diffuser": "downlights" };
// The office's emissive materials (bin/coastal_office.py): the RGB that drifts, and the screens.
const RGB_MATERIAL = "pc rgb glow";
const SCREEN_MATERIALS = new Set(["monitor screen glass", "screen code light", "screen code warm light", "screen code blue light"]);
// One full turn of the hue wheel every 48 s, slow enough to read as ambience.
export function rgbColor(seconds, target = new THREE.Color()) {
  return target.setHSL((((seconds / 48) % 1) + 1) % 1, 0.85, 0.56);
}

// Integrate max(n·l, 0) / |l|³ along the segment. Clip the endpoints to
// the illuminated half-space first. In the endpoint form the denominator is
// |u| |v| + u·v. When u and v point apart, rationalize it with |u×v|².
// This avoids losing the contribution of a long strip seen almost edge on.
// The one millimetre near limit bounds the ideal line at contact.
export function lineIrradiance(p, n, a, b) {
  const first = a.clone().sub(p),
    last = b.clone().sub(p);
  let u = first,
    v = last,
    x = n.dot(u),
    y = n.dot(v);
  if (Math.max(x, y) <= 0) return 0;
  const d = b.clone().sub(a);
  let fraction = 1;
  if (x < 0 || y < 0) {
    const cut = u
      .clone()
      .multiplyScalar(y)
      .addScaledVector(v, -x)
      .divideScalar(y - x);
    if (x < 0) {
      u = cut;
      fraction = y / (y - x);
      x = 0;
    } else {
      v = cut;
      fraction = x / (x - y);
      y = 0;
    }
  }
  const q0 = Math.max(u.length(), 0.001),
    q1 = Math.max(v.length(), 0.001);
  const c = u.dot(v);
  let denom = q0 * q1 + c;
  if (c < 0) {
    const cp = first.clone().cross(d).multiplyScalar(fraction);
    denom = Math.max(cp.lengthSq(), 1e-6 * d.lengthSq() * fraction * fraction) / (q0 * q1 - c);
  }
  return denom <= 0 ? 0 : (fraction * d.length() * (x / q0 + y / q1)) / denom;
}

const POINT_SHADOW_GLSL = /* glsl */ `
uniform sampler2D installShadowMap;
uniform int installShadowPoint;
uniform vec3 installShadowAxis;
uniform vec3 installShadowRight;
uniform vec3 installShadowUp;
uniform vec3 installShadowExtent;
float installationShadowTap(vec2 uv, float distance) {
  float depth = texture2D(installShadowMap, uv).r * installShadowExtent.x;
  return 1.0 - smoothstep(depth + ${SHADOW_BIAS}, depth + ${2 * SHADOW_BIAS}, distance);
}
float installationPointVisibility(vec3 toward, float distance) {
  float extent = dot(installShadowAxis, toward) * installShadowExtent.y;
  if (extent <= 0.0 || distance >= installShadowExtent.x) return 1.0;
  vec2 uv = 0.5 + vec2(dot(installShadowRight, toward), dot(installShadowUp, toward)) / (2.0 * extent);
  if (any(lessThan(uv,vec2(0.0))) || any(greaterThan(uv,vec2(1.0)))) return 1.0;
  float d = installShadowExtent.z;
  return 0.25 * (
    installationShadowTap(uv + vec2(-d, -d), distance) +
    installationShadowTap(uv + vec2(d, -d), distance) +
    installationShadowTap(uv + vec2(-d, d), distance) +
    installationShadowTap(uv + vec2(d, d), distance)
  );
}`;

const LINE_GLSL = /* glsl */ `
float installationLine(vec3 p, vec3 n, vec3 a, vec3 b) {
  vec3 first = a - p, last = b - p;
  vec3 u = first, v = last;
  float x = dot(n, u), y = dot(n, v);
  if (max(x, y) <= 0.0) return 0.0;
  vec3 d = b - a;
  float fraction = 1.0;
  if (x < 0.0 || y < 0.0) {
    vec3 cut = (y * u - x * v) / (y - x);
    if (x < 0.0) {
      u = cut;
      fraction = y / (y - x);
      x = 0.0;
    } else {
      v = cut;
      fraction = x / (x - y);
      y = 0.0;
    }
  }
  float q0 = max(length(u), 0.001), q1 = max(length(v), 0.001);
  float c = dot(u, v), denom = q0 * q1 + c;
  if (c < 0.0) {
    vec3 cp = cross(first, d) * fraction;
    denom = max(dot(cp, cp), 1e-6 * dot(d, d) * fraction * fraction) / (q0 * q1 - c);
  }
  return denom <= 0.0 ? 0.0 : fraction * length(d) * (x / q0 + y / q1) / denom;
}
bool installationInside(vec3 p, vec3 lo, vec3 hi) {
  return all(greaterThanEqual(p, lo - vec3(${FRAGMENT_TOLERANCE}))) && all(lessThanEqual(p, hi + vec3(${FRAGMENT_TOLERANCE})));
}
float installationAperture(int i, float alignment) {
  float cutoff = installPointCone[i].w;
  if (cutoff <= 0.0) return 1.0;
  float opening = smoothstep(cutoff, 1.0, alignment);
#ifdef INSTALLATION_SHADE
  // Projected area of the translucent side of the shade, seen from the receiver.
  // Its opaque cap covers the upper axis. The open lower rim passes the full beam.
  float transmission = installShadeTransmission[i];
  if (transmission <= 0.0) return opening;
  float side = transmission * sqrt(max(0.0, 1.0 - alignment * alignment));
  return mix(side, 1.0, opening);
#else
  return opening;
#endif
}
vec3 installationIrradiance(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAX_LINES}; i++) {
    if (installLineColor[i].r + installLineColor[i].g + installLineColor[i].b <= 0.0) continue;
    vec3 lo = installLineMin[i].xyz;
    vec3 hi = installLineMax[i];
    if (!installationInside(p, lo, hi)) continue;
    float fade = installLineMin[i].w;
    float weight = 1.0;
    if(fade < 0.0) weight = smoothstep(0.0,-fade,p.x-lo.x);
    else if (fade > 0.0) {
      vec3 edge = min(p - lo, hi - p);
      weight = smoothstep(0.0, fade, min(min(edge.x, edge.y), edge.z));
    }
    sum += installLineColor[i] * weight * installationLine(p, n, installLineA[i], installLineB[i]);
  }
  for (int i = 0; i < ${MAX_POINTS}; i++) {
    if (installPointColor[i].r + installPointColor[i].g + installPointColor[i].b <= 0.0) continue;
    if (!installationInside(p, installPointMin[i], installPointMax[i])) continue;
    vec3 l = installPointPosition[i] - p;
    float r2 = max(dot(l, l), 1e-4);
    vec3 dir = l * inversesqrt(r2);
    float cone = installationAperture(i, dot(-dir, installPointCone[i].xyz));
#ifdef INSTALLATION_POINT_SHADOW
    if (i == installShadowPoint && cone > 0.0) cone *= installationPointVisibility(-dir, sqrt(r2));
#endif
    float fade = installPointColor[i].w;
    if (fade > 0.0) cone *= smoothstep(0.0, fade, p.x - installPointMin[i].x);
    sum += installPointColor[i].rgb * max(dot(n, dir), 0.0) * cone / r2;
  }
  return sum;
}`;

function installationUniforms() {
  // Flat Float32Arrays rather than arrays of vectors: three r164 re-flattens an array of vectors
  // element by element on every material switch, which with this scene's thousand-odd materials per
  // frame was a fifth of the script time (docs/performance-notes.md). The GPU receives the same floats.
  return {
    installLineA: { value: new Float32Array(MAX_LINES * 3) },
    installLineB: { value: new Float32Array(MAX_LINES * 3) },
    installLineColor: { value: new Float32Array(MAX_LINES * 3) },
    // The fourth component carries a receiver fade in metres. Negative means west only.
    installLineMin: { value: new Float32Array(MAX_LINES * 4) },
    installLineMax: { value: new Float32Array(MAX_LINES * 3) },
    installPointPosition: { value: new Float32Array(MAX_POINTS * 3) },
    // Point RGB plus the width of the open west jamb, zero for ordinary lamps.
    installPointColor: { value: new Float32Array(MAX_POINTS * 4) },
    installPointCone: { value: new Float32Array(MAX_POINTS * 4) },
    installPointMin: { value: new Float32Array(MAX_POINTS * 3) },
    installPointMax: { value: new Float32Array(MAX_POINTS * 3) },
    installActive: { value: 0 },
  };
}

// The point lies 13 cm below the cab ceiling strip in refine_coastal_cliff_passage.py.
// Only its direct light and receiver bounds travel. The shaft and landing lamps stay fixed.
function bindCliffLiftLamp(points, packs) {
  const lamp = points.find((p) => p.source === "cliff-door-lantern");
  if (!lamp) return;
  const { position, region } = lamp;
  const rest = position.y,
    low = region.min.y,
    high = region.max.y;
  const targets = [];
  for (const pack of packs.values()) {
    const index = pack.points.indexOf(lamp);
    if (index < 0) continue;
    const { installPointPosition, installPointMin, installPointMax } = pack.uniforms;
    targets.push({ slot: 3 * index + 1, fields: [installPointPosition, installPointMin, installPointMax] });
  }
  return (offset) => {
    if (position.y === rest + offset) return;
    position.y = rest + offset;
    region.min.y = low + offset;
    region.max.y = high + offset;
    for (const { slot, fields } of targets) {
      fields[0].value[slot] = position.y;
      fields[1].value[slot] = region.min.y;
      fields[2].value[slot] = region.max.y;
      markLightUniforms(fields);
    }
  };
}

// A shaded lamp has a visible width in a varnished bell or a leather seat.
// Find the point on its spherical diffuser nearest the reflected eye ray.
// Broaden the lobe by its apparent size, conserving its energy at close range.
const LAMP_REFLECTION_GLSL = /* glsl */ `
void reflectInstallationLamp(int i, float radius, vec3 p, vec3 n, vec3 v, PhysicalMaterial surface, inout vec3 specular) {
  if (!installationInside(p, installPointMin[i], installPointMax[i])) return;
  vec3 toLamp = mat3(viewMatrix) * (installPointPosition[i] - p);
  float distanceSquared = dot(toLamp, toLamp);
  if (distanceSquared <= radius * radius) return;
  float inverseDistance = inversesqrt(distanceSquared);
  vec3 lightAxis = toLamp * inverseDistance;
  vec4 cone = installPointCone[i];
  float aperture = installationAperture(i, dot(-lightAxis, mat3(viewMatrix) * cone.xyz));
#ifdef INSTALLATION_POINT_SHADOW
  if (i == installShadowPoint && aperture > 0.0)
    aperture *= installationPointVisibility((p - installPointPosition[i]) * inverseDistance, sqrt(distanceSquared));
#endif
  vec3 ray = reflect(-v, n);
  vec3 towardRay = ray * max(dot(toLamp, ray), 0.0) - toLamp;
  vec3 representative = toLamp + towardRay * min(1.0, radius / max(length(towardRay), 0.0001));
  vec3 l = representative * inversesqrt(max(dot(representative, representative), 0.000001));
  // Use the same width as BRDF_GGX. Three has already bounded roughness.
  // Flooring alpha a second time overexposes the lamp on clear glass.
  float alpha = surface.roughness * surface.roughness;
  float normalization = alpha / (alpha + 0.5 * radius * inverseDistance);
  vec3 irradiance = installPointColor[i].rgb * (aperture / distanceSquared) * max(dot(n, l), 0.0);
  specular += irradiance * (normalization * normalization) * BRDF_GGX(l, v, n, surface);
}`;

// The 2.12 m arches leave a narrow strip of solid limestone above them.
// A short arm above each arch carries one common bronze housing. The opal
// lenses face down, with a dark join between adjacent lengths.
function galleryFixture(spans, bind, glow) {
  if (!spans.length) return null;
  const first = spans[0].a,
    last = spans[spans.length - 1].b;
  const arms = [new THREE.BoxGeometry(last.x - first.x + 0.024, 0.043, 0.061).translate((first.x + last.x) / 2, first.y + 0.022, first.z)];
  const lenses = [];
  for (const { a, b } of spans) {
    const x = (a.x + b.x) / 2,
      // Keep the top of the backplate below the bevel at 2.315 m.
      y = a.y + 0.012;
    arms.push(new THREE.BoxGeometry(0.064, 0.043, 0.013).translate(x, y, 9.5135));
    arms.push(new THREE.BoxGeometry(0.022, 0.023, 9.507 - a.z - 0.0305).translate(x, y, (9.507 + a.z + 0.0305) / 2));
    lenses.push(new THREE.PlaneGeometry(b.x - a.x, 0.038).rotateX(Math.PI / 2).translate(x, a.y, a.z));
  }
  const housing = new THREE.Mesh(
    mergeGeometries(arms),
    bind(new THREE.MeshStandardMaterial({ name: "Picture rail bronze", color: 0x795435, metalness: 0.66, roughness: 0.39 }))
  );
  const lens = new THREE.Mesh(mergeGeometries(lenses), glow(WARM));
  for (const g of [...arms, ...lenses]) g.dispose();
  housing.name = "Gallery picture rail";
  lens.name = "Gallery opal lenses";
  housing.visible = lens.visible = false;
  return { housing, lens };
}

export function createLightInstallations(config, { bind = (m) => m } = {}) {
  const uniforms = installationUniforms();
  const scaled = new THREE.Vector3();
  const terrace = config.terrace;
  const box = (min, max) => ({ min: new THREE.Vector3(...min), max: new THREE.Vector3(...max) });
  const setback = Number(config.retreat?.setbackMetres) || 0;
  // Feather just the open west jamb, leaving the floor and ceiling lit.
  const westFade = config.installationLines?.some((l) => l.schedule === "galleryRail") ? 0.48 : 0;
  // Only historical in-module fixtures need this translation. Manifest room,
  // kitchen, terrace, installation and stair coordinates are already world-space.
  const legacyPoint = (point) => new THREE.Vector3(point[0], point[1], point[2] + setback);
  const legacyBox = (min, max) => ({ min: legacyPoint(min), max: legacyPoint(max) });
  // Emitter geometry (three.js axes: x, up, -Blender y). Intensities are per metre for lines.
  const lines = [];
  const points = [];
  const roomLighting = new Map();
  if (terrace?.festoon) {
    const region = terrace.region ? sourceRegion(terrace.region, "terrace") : legacyBox([-5.6, -0.12, -7.9], [5.6, 3.6, -2.2]);
    const anchors = terrace.festoon.points.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i + 1 < anchors.length; i++) {
      const a = anchors[i],
        b = anchors[i + 1];
      if (terrace.festoon.sag === 0) {
        const drop = new THREE.Vector3(0, -0.085, 0);
        lines.push({
          id: "festoon",
          a: a.clone().add(drop),
          b: b.clone().add(drop),
          intensity: terrace.festoon.intensity ?? 0.42,
          color: WARM,
          region,
        });
        continue;
      }
      const sag = (terrace.festoon.sag * a.distanceTo(b)) / 3;
      // Two chords per swag, through the swag's lowest point, at the bulbs' height under the cable.
      const middle = a
        .clone()
        .lerp(b, 0.5)
        .add(new THREE.Vector3(0, -sag - 0.085, 0));
      const drop = new THREE.Vector3(0, -0.085, 0);
      lines.push({ id: "festoon", a: a.clone().add(drop), b: middle, intensity: 0.42, color: WARM, region });
      lines.push({ id: "festoon", a: middle, b: b.clone().add(drop), intensity: 0.42, color: WARM, region });
    }
  }
  // The stair runs along the landward wall (navigation.stairs); the house reaches a little past it.
  const stairs = config.navigation?.stairs || [];
  const stairZ = stairs.length ? stairs.map((p) => p[2]) : [4.65 + setback];
  const back = config.interiorLights?.soffitBack ?? Math.max(5.6 + setback, Math.max(...stairZ) + 0.6);
  // Under the gallery's front edge, the full width of the living floor.
  lines.push({
    id: "soffit",
    a: legacyPoint([-4.45, 2.3, 1.42]),
    b: legacyPoint([4.45, 2.3, 1.42]),
    intensity: 0.55,
    westFade,
    color: WARM,
    region: box([-5.25, -0.1, -1.2 + setback], [5.25, 2.34, back]),
  });
  // Beside the stair, a hand's width above the treads, from the foot to the landing.
  let stepLine = null;
  if (stairs.length > 2 && !config.entrance?.straightDescent) {
    const foot = new THREE.Vector3(...stairs[1]),
      top = new THREE.Vector3(...stairs[stairs.length - 3]);
    stepLine = {
      id: "steps",
      a: foot.clone().add(new THREE.Vector3(0, 0.28, 0.62)),
      b: top.clone().add(new THREE.Vector3(0, 0.28, 0.62)),
      intensity: 0.28,
      color: WARM,
      region: box([-2.6, -0.1, Math.min(...stairZ) - 0.95], [2.6, 3.4, Math.max(...stairZ) + 1.05]),
    };
    lines.push(stepLine);
  }
  // The gym's pendants: a long one over the lifting bay, a short one over the bench, hung from the
  // vault (bin/coastal_gym.py build_lights). The region keeps them inside the gym and its ledge.
  if (config.equipment?.gym) {
    const region = legacyBox([6.0, -0.1, -4.2], [11.0, 3.6, 1.0]);
    // The opaque pendant housings shield their upper hemisphere. Reuse each
    // emitter's receiver bounds for that half-space; no shader array is added.
    // Cancel the floor-receiver tolerance here: a diffuser a few millimetres
    // above its emitting plane must not receive its own near-singular light.
    const below = (height) => ({ min: region.min, max: region.max.clone().setY(height - RECEIVER_TOLERANCE) });
    lines.push({ id: "gym", a: legacyPoint([6.55, 2.45, -2.2]), b: legacyPoint([7.8, 2.45, -2.2]), intensity: 3.3, color: GYM, region: below(2.45) });
    lines.push({
      id: "gym",
      a: legacyPoint([7.02, 2.935, -0.9]),
      b: legacyPoint([10.38, 2.935, -0.9]),
      intensity: 3.45,
      color: GYM,
      region: below(2.935),
    });
    lines.push({
      id: "gym",
      a: legacyPoint([9.62, 2.552, -2.65]),
      b: legacyPoint([10.78, 2.552, -2.65]),
      intensity: 2.76,
      color: GYM,
      region: below(2.552),
    });
  }
  // The kitchen and dining room (manifest interiorLights, bin/coastal_kitchen.py), bounded by the
  // kitchen bay: the light line under the lower shelf, the dining lantern, the soffit downlights and
  // the two vault downlights over the island, the downlights cone-limited to a 106 or 70 degree beam.
  const interior = config.interiorLights;
  if (interior) {
    const region = box(interior.region.min, interior.region.max);
    if (interior.shelf)
      lines.push({
        id: "shelf",
        westFade,
        a: new THREE.Vector3(...interior.shelf[0]),
        b: new THREE.Vector3(...interior.shelf[1]),
        intensity: 0.5,
        color: WARM,
        region,
      });
    if (interior.pendant)
      points.push({
        id: "pendant",
        westFade: interior.pendantRegion ? 0 : westFade,
        position: new THREE.Vector3(...interior.pendant),
        intensity: 2.1,
        color: LANTERN,
        cone: null,
        region: interior.pendantRegion ? sourceRegion(interior.pendantRegion, "breakfast pendant") : region,
      });
    // Each saucer lights the table beneath its own authored shade; the former single midpoint
    // downlight left the six-seat table's ends in shadow and was off outside the meal schedule.
    for (const at of (interior.dining || []).slice(0, 2))
      points.push({ id: "dining", position: new THREE.Vector3(...at), intensity: 1.1, color: LANTERN, cone: [0, -1, 0, 0.15], region });
    for (const at of interior.downlights || [])
      points.push({ id: "downlights", position: new THREE.Vector3(...at), intensity: 1.1, color: GYM, cone: [0, -1, 0, 0.6], region });
    for (const at of interior.vault || [])
      points.push({ id: "downlights", position: new THREE.Vector3(...at), intensity: 2.6, color: GYM, cone: [0, -1, 0, 0.82], region });
    if (interior.entrance?.region) {
      const entranceRegion = box(interior.entrance.region.min, interior.entrance.region.max);
      for (const at of (interior.entrance.positions || []).slice(0, 2))
        points.push({ id: "entrance", position: new THREE.Vector3(...at), intensity: 1.8, color: LANTERN, cone: null, region: entranceRegion });
    }
  }
  // The hanging fire is a separate fixture from the bowl on the terrace.
  // Keep its direct light within the sunken seating bay, below the gallery.
  const hearth = config.furniture?.find((entry) => entry.id === "living-fireplace");
  if (hearth) {
    const [x, y, z] = hearth.position;
    points.push({
      id: "livingHearth",
      position: new THREE.Vector3(x, y + 0.64, z),
      intensity: 1.45,
      color: FIRE,
      cone: null,
      region: box([x - 2.35, y - 0.16, z - 2.1], [x + 2.35, y + 2.58, z + 2.5]),
    });
  }
  if (terrace?.fire) {
    points.push({
      id: "fire",
      position: new THREE.Vector3(terrace.fire[0], terrace.fire[1] + 0.2, terrace.fire[2]),
      intensity: 2.2,
      color: FIRE,
      cone: null,
      region: terrace.region ? sourceRegion(terrace.region, "terrace fire") : legacyBox([-5.6, -0.12, -7.9], [5.6, 3.6, -2.2]),
    });
  }
  points.push({
    id: "pool",
    position: legacyPoint([3.17, 2.75, 3.18]),
    intensity: 1.4,
    color: POOL,
    cone: null,
    region: legacyBox([1.9, 2.0, 1.2], [5.6, 5.0, 5.6]),
  });

  // Each bathroom owns a mirror wash and a concealed shower cove. These bounded analytic
  // sources add neither PointLights nor shadow maps, and cannot spill into the other storey.
  const roomAuthoredLines = roomLines(config);
  for (const line of roomAuthoredLines) {
    if (!roomLighting.has(line.room))
      roomLighting.set(line.room, {
        id: line.id,
        glowing: new Set(),
        visits: new Set([line.room, ...(config.rooms.find((room) => room.id === line.room)?.lighting?.visits || [])]),
      });
    lines.push(line);
  }
  const additional = authoredInstallations(config);
  const authoredSchedules = new Set([...additional.lines, ...additional.points].map((source) => source.id));
  lines.push(...additional.lines);
  points.push(...additional.points);
  const transportSources = [
    ...roomAuthoredLines,
    ...additional.lines.filter((source) => source.transport),
    ...additional.points.filter((source) => source.transport),
  ];
  const receivers = config.installationReceivers;
  const defaultGroup = receivers?.default || "all";
  // A visitor or resident can cross these lighting groups on a single cut.
  // Use one shade-capable program throughout a house that has a shade.
  // Each group supplies only the transmissions of its own fixtures.
  const hasShade = points.some((source) => source.shadeTransmission > 0);
  const packs = new Map();
  const shadowMaps = new Map();
  const addPack = (name, regions = null) => {
    const accepts = (source) => !regions || regions.some((region) => regionsOverlap(source.region, region));
    const selectedLines = lines.filter(accepts),
      selectedPoints = points.filter(accepts);
    // A receiver is an explicit physical zone, never a camera or distance LOD. Every source
    // that can reach it is retained. Overflow is an authoring error, not a truncated fixture.
    if (selectedLines.length > MAX_LINES || selectedPoints.length > MAX_POINTS)
      throw new RangeError(
        `Light installation capacity exceeded: ${selectedLines.length}/${MAX_LINES} lines, ${selectedPoints.length}/${MAX_POINTS} points in receiver ${name}`
      );
    const pack = { name, regions, lines: selectedLines, points: selectedPoints, uniforms: name === defaultGroup ? uniforms : installationUniforms() };
    if (hasShade) {
      const transmission = new Float32Array(MAX_POINTS);
      selectedPoints.forEach((source, index) => (transmission[index] = source.shadeTransmission ?? 0));
      pack.uniforms.installShadeTransmission = { value: transmission };
    }
    const shadowed = selectedPoints.filter((source) => source.shadow);
    if (shadowed.length > 1) throw new RangeError(`More than one authored point shadow in installation receiver ${name}`);
    if (shadowed.length) {
      const [source] = shadowed;
      const { bytes, size, distance, opening, axis, right, up } = source.shadow;
      let texture = shadowMaps.get(source);
      if (!texture) {
        texture = new THREE.DataTexture(bytes, size, size, THREE.RedFormat);
        texture.needsUpdate = true;
        shadowMaps.set(source, texture);
      }
      pack.pointShadow = true;
      Object.assign(pack.uniforms, {
        installShadowMap: { value: texture },
        installShadowPoint: { value: selectedPoints.indexOf(source) },
        installShadowAxis: { value: axis },
        installShadowRight: { value: right },
        installShadowUp: { value: up },
        installShadowExtent: { value: new THREE.Vector3(distance, opening, 0.5 / size) },
      });
    }
    packs.set(name, pack);
  };
  if (receivers) {
    if (!receivers.groups || !Object.hasOwn(receivers.groups, defaultGroup))
      throw new RangeError(`Unknown default installation receiver: ${defaultGroup}`);
    for (const [name, value] of Object.entries(receivers.groups)) {
      const regions = (Array.isArray(value) ? value : [value]).map((region) => sourceRegion(region, name));
      if (!regions.length) throw new RangeError(`Empty installation receiver: ${name}`);
      addPack(name, regions);
    }
    for (const source of [...lines, ...points])
      if (![...packs.values()].some((pack) => pack.lines.includes(source) || pack.points.includes(source)))
        throw new RangeError(`Uncovered installation fixture: ${source.source || source.id}`);
  } else addPack(defaultGroup);
  const packFor = (name = defaultGroup) => {
    const pack = packs.get(name);
    if (!pack) throw new RangeError(`Unknown installation receiver: ${name}`);
    return pack;
  };

  // Fixtures the installations need beyond the shell: the soffit's diffuser and the step lights.
  const root = new THREE.Group();
  root.name = "Light installations";
  const glow = (color) =>
    bind(new THREE.MeshStandardMaterial({ name: "installation diffuser", color: 0x111111, roughness: 0.6, emissive: color, emissiveIntensity: 0 }));
  const soffitMaterial = glow(WARM),
    stepMaterial = glow(WARM),
    poolMaterial = glow(POOL);
  const strip = new THREE.BoxGeometry(8.9, 0.012, 0.03);
  strip.translate(0, 2.338, 1.42 + setback);
  const soffitMesh = new THREE.Mesh(strip, soffitMaterial);
  soffitMesh.name = "Gallery soffit light";
  const steps = [];
  // Physical markers belong to the legacy stair independently of the authored steps schedule.
  if (stepLine) {
    for (let k = 0; k <= 5; k++) {
      const marker = new THREE.BoxGeometry(0.08, 0.035, 0.01);
      const at = stepLine.a.clone().lerp(stepLine.b, k / 5);
      marker.translate(at.x, at.y, at.z + 0.2);
      steps.push(marker);
    }
  }
  const stepMesh = steps.length ? new THREE.Mesh(mergeGeometries(steps), stepMaterial) : null;
  steps.forEach((g) => g.dispose());
  if (stepMesh) stepMesh.name = "Stair step lights";
  // The rain canopy has a small downward-facing diffuser on the centre
  // facet of the sloping bronze rim. Leave the glass and the stair alone.
  const rim = lines.find((line) => line.source === "entry-b-apron-wash" && line.diffuserWidth > 0);
  let rimMesh, canopy;
  if (rim) {
    const along = rim.b.clone().sub(rim.a);
    const diffuser = new THREE.PlaneGeometry(along.length(), rim.diffuserWidth);
    diffuser.rotateX(Math.PI / 2);
    diffuser.rotateZ(Math.atan2(along.y, along.x));
    rimMesh = new THREE.Mesh(diffuser, stepMaterial);
    rimMesh.name = "Entrance canopy diffuser";
    rimMesh.position.lerpVectors(rim.a, rim.b, 0.5);
    rimMesh.visible = false;
  }
  const lens = new THREE.CircleGeometry(0.07, 24);
  const poolMesh = new THREE.Mesh(lens, poolMaterial);
  poolMesh.name = "Onsen pool light";
  const rail = galleryFixture(
    additional.lines.filter((line) => line.id === "galleryRail"),
    bind,
    glow
  );
  let railWall;
  for (const mesh of [soffitMesh, stepMesh, rimMesh, poolMesh, rail?.lens, rail?.housing].filter(Boolean)) {
    mesh.userData.staticLightFixture = true;
    mesh.castShadow = false;
    root.add(mesh);
  }

  // Shell materials that glow with their installation.
  const glowing = { festoon: [], fire: [], gym: [], desk: [], lantern: [], pendant: [], downlights: [] };
  const authoredGlow = [...additional.lines, ...additional.points]
    .filter((source) => source.glowTag)
    .map((source) => ({ source, materials: new Set() }));
  function bindModel(model, { group = null } = {}) {
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (rail && o.name.startsWith("core_finish_corridor_niche_wall__")) railWall = o;
      if (rimMesh && o.name === "core_entry_leaf_rims__dark_bronze") canopy = o;
      if (receivers) {
        let selected = group;
        for (let parent = o; parent; parent = parent.parent) {
          if (parent.userData.installationGroup) {
            selected = parent.userData.installationGroup;
            break;
          }
          if (parent === model) break;
        }
        const material = (m) => bindMaterial(m, selected || defaultGroup);
        o.material = Array.isArray(o.material) ? o.material.map(material) : material(o.material);
      }
      for (const m of [o.material].flat()) {
        for (const glow of authoredGlow)
          if (o.userData.installationGlow === glow.source.glowTag && m.emissive) {
            m.userData.authoredEmissive ??= m.emissiveIntensity;
            glow.materials.add(m);
          }
        const room = roomLighting.get(o.userData.roomLight);
        if (room && m.emissive) {
          m.userData.authoredEmissive ??= m.emissiveIntensity;
          room.glowing.add(m);
        }
        if (m.name === "festoon bulb glass" && !glowing.festoon.includes(m)) glowing.festoon.push(m);
        if (m.name === "fire bowl embers" && !glowing.fire.includes(m)) glowing.fire.push(m);
        if (m.name === "gym light diffuser" && !glowing.gym.includes(m)) glowing.gym.push(m);
        const installation = INSTALLATION_GLOW[m.name];
        if (installation && m.emissive && !glowing[installation].includes(m)) {
          m.userData.authoredEmissive ??= m.emissiveIntensity;
          glowing[installation].push(m);
        }
        if (m.name === LANTERN_MATERIAL && m.emissive && !glowing.lantern.includes(m)) {
          m.userData.authoredEmissive ??= m.emissiveIntensity;
          glowing.lantern.push(m);
        }
        if ((m.name === RGB_MATERIAL || SCREEN_MATERIALS.has(m.name)) && m.emissive && !glowing.desk.includes(m)) {
          // Keep the authored strength; the schedule scales it.
          m.userData.authoredEmissive ??= m.emissiveIntensity;
          glowing.desk.push(m);
        }
      }
    });
    applyRgb();
  }
  let rgbSeconds = 0,
    desk = 0.25,
    lantern = 0;
  const rgb = new THREE.Color();
  function applyRgb() {
    rgbColor(rgbSeconds, rgb);
    for (const m of glowing.desk) if (m.name === RGB_MATERIAL) m.emissive.copy(rgb);
  }

  let pool = null;
  function setPool(center, radius, surfaceY, depth) {
    // The lamp sits in the pool wall on the far side from the onsen camera, a third of the way down.
    pool = { center, radius, surfaceY, depth };
    const lamp = points.find((p) => p.id === "pool");
    lamp.position.set(center[0] + radius * 0.92, surfaceY - Math.max(0.12, depth * 0.35), center[1]);
    poolMesh.position.copy(lamp.position);
    poolMesh.lookAt(center[0], lamp.position.y, center[1]);
  }

  // `levels` is what the fixtures show; `targets` is what the schedules ask for. They are the same
  // except while a change is being eased (dimmer.mjs).
  const levels = Object.fromEntries([...Object.keys(SCHEDULES), ...[...roomLighting.values()].map((room) => room.id)].map((id) => [id, 0]));
  const targets = { ...levels };
  let settling = false;
  let flicker = 1;
  function apply() {
    for (const pack of packs.values()) {
      const uniforms = pack.uniforms;
      pack.lines.forEach((line, i) => {
        line.a.toArray(uniforms.installLineA.value, i * 3);
        line.b.toArray(uniforms.installLineB.value, i * 3);
        line.region.min.toArray(uniforms.installLineMin.value, i * 4);
        uniforms.installLineMin.value[i * 4 + 3] = line.westFade ? -line.westFade : (line.edgeFade ?? 0);
        line.region.max.toArray(uniforms.installLineMax.value, i * 3);
        scaled
          .set(line.color.r, line.color.g, line.color.b)
          .multiplyScalar(line.intensity * levels[line.id])
          .toArray(uniforms.installLineColor.value, i * 3);
      });
      pack.points.forEach((point, i) => {
        const level = levels[point.id] * (point.id === "fire" ? flicker : 1);
        point.position.toArray(uniforms.installPointPosition.value, i * 3);
        point.region.min.toArray(uniforms.installPointMin.value, i * 3);
        point.region.max.toArray(uniforms.installPointMax.value, i * 3);
        uniforms.installPointCone.value.set(point.cone || [0, -1, 0, 0], i * 4);
        scaled
          .set(point.color.r, point.color.g, point.color.b)
          .multiplyScalar(point.intensity * level)
          .toArray(uniforms.installPointColor.value, i * 4);
        uniforms.installPointColor.value[i * 4 + 3] = point.westFade ?? 0;
      });
      markLightUniforms(uniforms);
      uniforms.installActive.value = [...pack.lines, ...pack.points].some((source) => levels[source.id] > 0) ? 1 : 0;
    }
    soffitMaterial.emissiveIntensity = 2.4 * levels.soffit;
    stepMaterial.emissiveIntensity = 3 * levels.steps;
    if (rail) rail.lens.material.emissiveIntensity = 1.7 * levels.galleryRail;
    syncFixtures();
    poolMaterial.emissiveIntensity = 4 * levels.pool;
    // Skip the term only when every fixture sleeps. Sheltered task/entrance lighting can remain
    // useful in daylight; each emitter's region still prevents light crossing the room boundary.
    for (const m of glowing.festoon) {
      m.emissive?.copy(WARM);
      m.emissiveIntensity = 5 * levels.festoon;
    }
    for (const m of glowing.fire) {
      m.emissive?.copy(FIRE);
      m.emissiveIntensity = 3.2 * levels.fire * flicker;
    }
    for (const m of glowing.gym) {
      m.emissive?.copy(GYM);
      m.emissiveIntensity = 3 * levels.gym;
    }
    for (const m of glowing.desk) m.emissiveIntensity = (m.userData.authoredEmissive ?? 1) * desk;
    for (const m of glowing.lantern) m.emissiveIntensity = (m.userData.authoredEmissive ?? 1) * 1.6 * lantern;
    for (const m of glowing.pendant) m.emissiveIntensity = (m.userData.authoredEmissive ?? 1) * 1.3 * Math.max(levels.pendant, levels.dining);
    for (const m of glowing.downlights) m.emissiveIntensity = (m.userData.authoredEmissive ?? 1) * 3 * levels.downlights;
    for (const room of roomLighting.values())
      for (const material of room.glowing) material.emissiveIntensity = material.userData.authoredEmissive * levels[room.id];
    for (const glow of authoredGlow)
      for (const material of glow.materials) material.emissiveIntensity = material.userData.authoredEmissive * levels[glow.source.id];
  }

  // The canopy streams in separately. Its root stays hidden while programs
  // warm up, even when a night visit has already switched the steps on.
  function syncFixtures() {
    let railChanged = false;
    if (rail) {
      let shown = Boolean(railWall);
      for (let o = railWall; shown && o; o = o.parent) shown = o.visible;
      railChanged = rail.lens.visible !== shown;
      rail.housing.visible = rail.lens.visible = shown;
    }
    if (!rimMesh) return railChanged;
    let visible = Boolean(canopy && levels.steps);
    for (let node = canopy; visible && node; node = node.parent) visible = node.visible;
    const changed = railChanged || rimMesh.visible !== visible;
    rimMesh.visible = visible;
    return changed;
  }

  const bindings = new WeakMap();
  const variants = new WeakMap();
  const ownedClones = new Set();
  function bindMaterial(material, group = null, origin = null) {
    if (!material?.isMeshStandardMaterial) return material;
    const existing = bindings.get(material);
    if (existing && (group === null || group === existing.group)) return material;
    const pack = packFor(group || material.userData.installationGroup || defaultGroup);
    const sourceMaterial = existing?.origin || origin || material;
    let groups = variants.get(sourceMaterial);
    if (!groups) variants.set(sourceMaterial, (groups = new Map()));
    if (groups.has(pack.name)) return groups.get(pack.name);
    if (existing) {
      const clone = material.clone();
      // Three's Material.copy does not preserve these callbacks. Restore the chain that
      // preceded this installation, and let prepareModel bind its later lighting stages.
      clone.onBeforeCompile = existing.compile;
      clone.customProgramCacheKey = existing.cache;
      clone.userData = { ...material.userData };
      ownedClones.add(clone);
      return bindMaterial(clone, pack.name, sourceMaterial);
    }
    const compile = material.onBeforeCompile,
      cache = material.customProgramCacheKey;
    const paper = material.name === LANTERN_MATERIAL;
    const lampReflections = [];
    if (material.roughness <= 0.65) {
      for (const [index, point] of pack.points.entries()) {
        if (point.reflectionGroup === pack.name && point.emitterRadius > 0) lampReflections.push([index, point.emitterRadius]);
      }
    }
    const reflectedLamps = lampReflections
      .map(
        ([i, radius]) =>
          `reflectInstallationLamp(${i}, ${radius.toFixed(4)}, installWorldPosition, normal, geometryViewDir, material, reflectedLight.directSpecular);`
      )
      .join("\n");
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, pack.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 installWorldPosition;")
        .replace("#include <project_vertex>", "installWorldPosition=(modelMatrix*vec4(transformed,1.0)).xyz;\n#include <project_vertex>");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec3 installWorldPosition;
uniform vec3 installLineA[${MAX_LINES}];
uniform vec3 installLineB[${MAX_LINES}];
uniform vec3 installLineColor[${MAX_LINES}];
uniform vec4 installLineMin[${MAX_LINES}];
uniform vec3 installLineMax[${MAX_LINES}];
uniform vec3 installPointPosition[${MAX_POINTS}];
uniform vec4 installPointColor[${MAX_POINTS}];
uniform vec4 installPointCone[${MAX_POINTS}];
${pack.uniforms.installShadeTransmission ? `#define INSTALLATION_SHADE\nuniform float installShadeTransmission[${MAX_POINTS}];` : ""}
uniform vec3 installPointMin[${MAX_POINTS}];
uniform vec3 installPointMax[${MAX_POINTS}];
uniform float installActive;
${
  pack.pointShadow
    ? `#define INSTALLATION_POINT_SHADOW
${POINT_SHADOW_GLSL}`
    : ""
}
${LINE_GLSL}`
        )
        .replace(
          "#include <aomap_fragment>",
          `if(installActive>0.5){reflectedLight.directDiffuse+=installationIrradiance(installWorldPosition,inverseTransformDirection(normal,viewMatrix))*BRDF_Lambert(material.diffuseColor);
${reflectedLamps}
}
#include <aomap_fragment>`
        );
      // At grazing angles the longer path through the fibres softens the
      // light. Keep the authored ribs and the reflected room light intact.
      if (paper)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
float paperFacing = abs(dot(normal, normalize(vViewPosition)));
totalEmissiveRadiance *= mix(0.18, 1.12, paperFacing * paperFacing);`
        );
      if (lampReflections.length)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_physical_pars_fragment>",
          `#include <lights_physical_pars_fragment>\n${LAMP_REFLECTION_GLSL}`
        );
    };
    material.customProgramCacheKey = function () {
      return `${cache.call(this)}|light-installations-v2${paper ? "-washi" : ""}${pack.uniforms.installShadeTransmission ? "-shade" : ""}${pack.pointShadow ? "-point-shadow" : ""}${lampReflections.length ? "|lamp-reflections:" + lampReflections.join("|") : ""}`;
    };
    material.needsUpdate = true;
    bindings.set(material, { group: pack.name, compile, cache, origin: sourceMaterial });
    groups.set(pack.name, material);
    material.userData.installationReceiverOrigin = sourceMaterial.uuid;
    material.userData.installationReceiverGroup = pack.name;
    material.userData.installationReceiverOwnedVariant = material !== sourceMaterial;
    return material;
  }

  return {
    root,
    uniforms,
    lines,
    points,
    indirectPowers: () =>
      transportSources.map((source) => source.intensity * (source.position ? 1 : source.a.distanceTo(source.b)) * levels[source.id]),
    bindModel,
    setPool,
    setCliffLiftOffset: bindCliffLiftLamp(points, packs),
    // minute after midnight, daylight 0..1, the routine's activity id. With `ease`, the fixtures
    // keep what they show and settle() carries them to the new levels; without it they arrive at once.
    update({ minute, daylight, activity, visit = null, ease = false }) {
      const dark = darkness(daylight);
      for (const [id, schedule] of Object.entries(SCHEDULES))
        targets[id] = THREE.MathUtils.clamp(schedule({ minute, dark, activity, visit, sheltered: Boolean(config.retreat?.version) }), 0, 1);
      // A low wayfinding level remains while walking between room visits. It
      // uses the authored coves rather than adding unbounded fill lights.
      for (const room of roomLighting.values()) targets[room.id] = room.visits.has(visit) ? Math.max(0.75, dark.inside) : 0.26 * dark.inside;
      if (!interior?.entrance?.positions?.length && !authoredSchedules.has("entrance")) targets.entrance = 0;
      if (!interior?.dining?.length && !authoredSchedules.has("dining")) targets.dining = 0;
      if (!rail) targets.galleryRail = 0;
      if (!authoredSchedules.has("listening")) targets.listening = 0;
      desk = deskLevel(activity);
      lantern = lanternLevel({ dark, activity });
      if (ease) settling = Object.keys(targets).some((id) => Math.abs(targets[id] - levels[id]) > DIMMER.epsilon);
      else {
        Object.assign(levels, targets);
        settling = false;
      }
      apply();
      return levels;
    },
    // Whether an eased change is still on its way.
    get settling() {
      return settling;
    },
    // Carries an eased change forward by `seconds` (Infinity finishes it). Returns whether anything moved.
    settle(seconds) {
      if (!settling) return false;
      settling = false;
      for (const id of Object.keys(targets)) {
        levels[id] = dimmerStep(levels[id], targets[id], seconds);
        if (levels[id] !== targets[id]) settling = true;
      }
      apply();
      return true;
    },
    // Two incommensurate sines and a faster ripple: a fire never repeats on a visible period. The
    // PC's RGB drifts only while the scene moves; a still (reduced motion, pause) keeps its hue.
    tick(seconds, moving) {
      let changed = syncFixtures();
      if (moving && glowing.desk.length && Math.abs(seconds - rgbSeconds) > 0.05) {
        rgbSeconds = seconds;
        applyRgb();
        changed = true;
      }
      if (!levels.fire) return changed;
      const next = moving ? 0.86 + 0.08 * Math.sin(seconds * 7.3) + 0.05 * Math.sin(seconds * 13.1 + 1.7) + 0.03 * Math.sin(seconds * 31.7) : 1;
      if (Math.abs(next - flicker) < 1e-4) return changed;
      flicker = next;
      apply();
      return true;
    },
    // With a normal this is the shader's direct irradiance reference, including bounded lines.
    // Without one, preserve the isotropic point estimate used for the onsen steam's ambient.
    irradianceAt(point, normal = null, group = null) {
      const total = new THREE.Color(0, 0, 0);
      const selected = group === null ? { lines, points } : packFor(group);
      for (const p of selected.points) {
        const level = levels[p.id] * (p.id === "fire" ? flicker : 1) * (p.westFade ? smooth(0, p.westFade, point.x - p.region.min.x) : 1);
        if (!level || !insideRegion(point, p.region)) continue;
        const toLight = p.position.clone().sub(point),
          r2 = Math.max(normal ? 1e-4 : 0.04, toLight.lengthSq()),
          direction = toLight.normalize(),
          cosine = normal ? Math.max(0, normal.dot(direction)) : 1;
        let cone = 1;
        if (normal && p.cone?.[3] > 0) {
          const alignment = -direction.dot(new THREE.Vector3(...p.cone));
          const opening = smooth(p.cone[3], 1, alignment);
          const side = (p.shadeTransmission ?? 0) * Math.sqrt(Math.max(0, 1 - alignment * alignment));
          cone = opening + (1 - opening) * side;
        }
        const visible = normal && p.shadow ? pointVisible(p.shadow, direction, Math.sqrt(r2)) : 1;
        total.add(p.color.clone().multiplyScalar((p.intensity * level * cosine * cone * visible) / r2));
      }
      if (normal)
        for (const line of selected.lines) {
          if (!insideRegion(point, line.region)) continue;
          let energy = line.intensity * levels[line.id] * lineIrradiance(point, normal, line.a, line.b);
          if (line.westFade) energy *= smooth(0, line.westFade, point.x - line.region.min.x);
          else if (line.edgeFade > 0) {
            const { min, max } = line.region;
            const edge = Math.min(point.x - min.x, point.y - min.y, point.z - min.z, max.x - point.x, max.y - point.y, max.z - point.z);
            energy *= smooth(0, line.edgeFade, edge);
          }
          total.add(line.color.clone().multiplyScalar(energy));
        }
      return total;
    },
    bindMaterial,
    get levels() {
      return { ...levels };
    },
    evidence() {
      return {
        levels: { ...levels },
        settling,
        lines: lines.length,
        points: points.length,
        receiverPacks: Object.fromEntries(
          [...packs].map(([name, pack]) => [
            name,
            {
              lines: pack.lines.length,
              points: pack.points.length,
              sources: [...pack.lines, ...pack.points].map((source) => source.source || source.id),
              ...(pack.pointShadow ? { shadowSource: pack.points[pack.uniforms.installShadowPoint.value].source } : {}),
            },
          ])
        ),
        clonedReceiverMaterials: ownedClones.size,
        festoonMaterials: glowing.festoon.length,
        fireMaterials: glowing.fire.length,
        deskMaterials: glowing.desk.length,
        lanternMaterials: glowing.lantern.length,
        rgb: rgb.getHexString(),
        pool: pool ? points.find((p) => p.id === "pool").position.toArray() : null,
      };
    },
    dispose() {
      root.traverse((o) => o.geometry?.dispose());
      rail?.lens.material.dispose();
      rail?.housing.material.dispose();
      soffitMaterial.dispose();
      stepMaterial.dispose();
      poolMaterial.dispose();
      for (const texture of shadowMaps.values()) texture.dispose();
      shadowMaps.clear();
      for (const material of ownedClones) material.dispose();
      ownedClones.clear();
      root.removeFromParent();
    },
  };
}
