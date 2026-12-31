import * as THREE from "../../three.module.min.js";
import { resolveRoutine, routineRoom } from "../routine.mjs?v=day-20261229";
import { coastalDaylight } from "../daylight.mjs";
import { roomRoute } from "../navigation.mjs";
import { PRACTICAL_SCHEDULES, sleepWindow } from "../warm-practicals.mjs?v=washi-20261229";
import { SCHEDULES, darkness, deskLevel } from "../light-installations.mjs?v=strip-20261230";
import { thermalSeatLeather } from "../thermal-seat.mjs";
import { createThermalDrawing, createThermalMeter, thermalSurface, thermalWeather } from "./thermal-world.mjs?v=macbook-20261231";
import {
  createThermalSpan,
  drawable,
  footprints,
  joinWeight,
  laggedLevel,
  octToDirection,
  printCooling,
  rankMarks,
  rankSources,
  routineMarks,
  sightOrder,
  stays,
} from "./thermal-physics.mjs";

// The thermal look's heat field (THERMAL-FIELD.md). Sources are gathered from the scene and the
// lamp registries; each frame the strongest for this view go to the structure pass, which adds
// what each one radiates onto the surfaces that face it and can see it, the warm air rising
// above it, and the prints the routine has left. Loaded only when this look is chosen.

export const MAX_SOURCES = 20;
export const MAX_MARKS = 12;
// A source's sight: for each of SIGHT x SIGHT octahedral directions, how far it sees before a wall.
export const SIGHT = 32;
const SIGHT_REACH = 9;
// The maps are marched a slice at a time: about this many milliseconds a frame while the look
// moves, all at once for a still. A source joins when its map is ready, eased in over JOIN seconds.
export const SIGHT_BUDGET = 2;
const JOIN = 0.3;

export const HEAT_DECLARATIONS = /* glsl */ `
#define THERMAL_SOURCES ${MAX_SOURCES}
#define THERMAL_MARKS ${MAX_MARKS}
uniform vec4 thermalWeather;   // air, sun share, sky lean, sky temperature
uniform vec4 thermalSun;       // direct sun now, indoor floor level, air gain per metre of height, 0
uniform vec4 thermalMaterial;  // base, sun response, emissivity, 1 when the base is absolute
uniform vec4 thermalTrait;     // seconds a contact print holds, 1 on the measured chair's leather
uniform vec3 thermalSeatLeft, thermalSeatRight;
uniform vec3 thermalSeatNormalLeft, thermalSeatNormalRight, thermalSeatForward;
uniform vec2 thermalContact;
uniform vec4 thermalA[THERMAL_SOURCES];    // segment start, radius
uniform vec4 thermalB[THERMAL_SOURCES];    // segment end, power (C at the radius x2)
uniform vec4 thermalLow[THERMAL_SOURCES];  // bounding box min, rising-air share (negative: a cold pool on floors)
uniform vec4 thermalHigh[THERMAL_SOURCES]; // bounding box max, sight tile (-1 none)
uniform int thermalCount;
uniform int thermalShadowSource;
uniform vec4 thermalMarkA[THERMAL_MARKS];  // segment start, radius
uniform vec4 thermalMarkB[THERMAL_MARKS];  // segment end, warmth (C, negative when wet)
uniform vec4 thermalMarkT[THERMAL_MARKS];  // age s, 1 for a footprint, a fixed hold (s) or 0
uniform int thermalMarkCount;
uniform sampler2D thermalSight;
uniform vec2 thermalSightTiles;
uniform vec4 thermalLag[2];                // where the sun's patch was: world shift, warmth
uniform mat4 structureShadowMatrix;
float contactHeat(vec3 seat, vec3 plane, vec3 normal) {
  vec3 fromSeat = vStructureWorld - seat;
  float separation = abs(dot(fromSeat,plane));
  float match = smoothstep(.52,.86,dot(normal,plane));
  vec3 side = normalize(cross(thermalSeatForward,plane));
  vec2 pressureOffset = vec2(dot(fromSeat,side)/.092, dot(fromSeat,thermalSeatForward)/.132) / thermalContact.x;
  return exp(-.5 * dot(pressureOffset,pressureOffset)) * (1.-smoothstep(.017,.046,separation)) * match;
}
vec2 thermalOct(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 p = n.xz;
  if (n.y < 0.) p = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
  return p * .5 + .5;
}
// 1 where the source sees this point, 0 behind a wall. The map holds how far each direction runs
// before a wall; a point a little past that is still the wall's own face. The four nearest
// directions are each tested and their answers blended (blending the distances instead would
// let a near hearth rim and the far floor beside it average into a wall in mid-air).
// A surface can lie up to a cell inside the cells the field calls solid, so the point may be that
// far past the map's distance, more along a grazing ray (\`slant\`, 1 / cosine of the incidence).
// A wall's far face is at least two cells further, and as much more along a slant.
float thermalSeesOne(float tile, vec2 cell, float d, float slant) {
  cell = clamp(cell, 0., ${SIGHT}. - 1.);
  vec2 uv = vec2((tile * ${SIGHT}. + cell.x + .5) / (thermalSightTiles.x * ${SIGHT}.), (cell.y + .5) / ${SIGHT}.);
  float wall = texture2D(thermalSight, uv).r;
  // A neighbouring direction meets an oblique surface at another distance: allow for one cell's
  // turn (about a tenth of a radian) across the slope, but never a wall's thickness.
  float edge = wall + .03 * wall + .05 * slant + min(.12, .07 * d * sqrt(slant * slant - 1.));
  return 1. - smoothstep(edge, edge + .04 + .03 * slant, d);
}
float thermalSees(float tile, vec3 fromSource, float d, vec3 n) {
  vec3 dir = fromSource / max(d, 1e-4);
  float slant = 1. / max(abs(dot(n, dir)), .15);
  vec2 g = thermalOct(dir) * (${SIGHT}. - 1.);
  vec2 i = floor(g), f = g - i;
  return mix(mix(thermalSeesOne(tile, i, d, slant), thermalSeesOne(tile, i + vec2(1., 0.), d, slant), f.x),
    mix(thermalSeesOne(tile, i + vec2(0., 1.), d, slant), thermalSeesOne(tile, i + 1., d, slant), f.x), f.y);
}
float thermalLit(vec3 p) {
  vec4 s = structureShadowMatrix * vec4(p, 1.);
  vec3 c = s.xyz / s.w;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 0.;
  return step(c.z + structureShadowBias.x, unpackRGBAToDepth(texture2D(structureShadowMap, c.xy)));
}
`;

export const HEAT_BODY = /* glsl */ `
  if (true) {
    vec3 p = vStructureWorld;
    vec3 worldNormal = inverseTransformDirection(normal,viewMatrix);
    float exposed = seesSky(normal);
    float key = keyReaches(normal);
    // The air's share, the stored warmth of the day (lagged), and the sun's beam now: a sunlit
    // patch on an oak floor stands 6 to 10 degrees over the room, stone in the sun far more.
    float sun = mix(.12,.7,exposed) * (.6 + .4 * max(0.,worldNormal.y)) * thermalWeather.y + 1.5 * key * thermalSun.x;
    float base = thermalMaterial.w > .5 ? thermalMaterial.x : thermalWeather.x + thermalMaterial.x;
    float skin = base + thermalMaterial.y * sun;
    if (structureShirt > 5.5) {
      // Baffles insulate the torso. Leave the shoulders and arms warmer.
      float quilt = 1. - smoothstep(1.18, 1.23, vStructurePicture.y);
      skin -= quilt * (2.7 + .95*cos(91.*vStructurePicture.y));
    }
    if (thermalMaterial.w < .5 && thermalMaterial.x < 8.) skin += 1.05 * worldNormal.y * exposed;
    // Warm air rises: indoors a room is a little warmer at the ceiling than at the floor.
    skin += (1. - exposed) * thermalSun.z * clamp(p.y - thermalSun.y, 0., 3.2);
    // The floor the sun has just left is still warm: a patch where the beam fell minutes ago.
    if (structureKey.w > .5 && worldNormal.y > .55 && thermalMaterial.y > 0.) {
      float was = thermalLag[0].w * thermalLit(p + thermalLag[0].xyz) + thermalLag[1].w * thermalLit(p + thermalLag[1].xyz);
      skin += (1. - key) * was * thermalMaterial.y / 4.6;
    }
    float absorb = thermalMaterial.z;
    float radiant = 0., owned = 0.;
    for (int i = 0; i < THERMAL_SOURCES; i++) {
      if (i >= thermalCount) break;
      vec4 A = thermalA[i], B = thermalB[i], lo = thermalLow[i], hi = thermalHigh[i];
      vec3 ab = B.xyz - A.xyz;
      float t = clamp(dot(p - A.xyz, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
      vec3 c = A.xyz + ab * t, to = c - p;
      float d2 = dot(to, to), d = sqrt(d2), r2 = A.w * A.w;
      float bounded = 1.;
      if (hi.x < 5000.) {
        vec3 inside = clamp((p - lo.xyz + .35) / .37, 0., 1.) * clamp((hi.xyz + .35 - p) / .37, 0., 1.);
        bounded = inside.x * inside.y * inside.z;
      }
      if (bounded <= 0.) continue;
      float share;
      if (lo.w < 0.) {
        // A cold pool: chilled air falling from glass at night spreads along the floor under it.
        share = B.w * r2 / (d2 + r2) * smoothstep(.5, .8, worldNormal.y) * step(p.y, c.y + .05);
      } else {
        float facing = .2 + .8 * max(dot(worldNormal, to / max(d, 1e-4)), 0.);
        float seen = hi.w < 0. ? 1. : thermalSees(hi.w, -to, d, worldNormal);
        float rise = max(p.y - c.y, 0.);
        // Above a source its warm air spreads under whatever stops it, wider the higher it rises.
        float plume = lo.w * step(0., p.y - c.y) * exp(-dot(to.xz, to.xz) / (.12 + .45 * rise)) / (1. + .5 * rise) * (.35 + .65 * max(-worldNormal.y, 0.));
        share = B.w * r2 / (d2 + r2) * facing * absorb * seen * bounded;
        // Only the radiant part can be shaded; the rising air goes round what stands in the way.
        if (i == thermalShadowSource) owned = share;
        share += B.w * plume * seen * bounded;
        radiant += share;
        continue;
      }
      share *= bounded;
      radiant += share;
    }
    skin += radiant;
    // What the routine left: seats, the bed and footprints, each cooling as its surface does.
    for (int i = 0; i < THERMAL_MARKS; i++) {
      if (i >= thermalMarkCount) break;
      vec4 A = thermalMarkA[i], B = thermalMarkB[i], T = thermalMarkT[i];
      vec3 ab = B.xyz - A.xyz;
      float t = clamp(dot(p - A.xyz, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
      vec3 off = p - (A.xyz + ab * t);
      if (T.y > .5) off.y *= 5.;
      float hold = T.z > 0. ? T.z : thermalTrait.x;
      float cooled = .6 * exp(-T.x / hold) + .4 * exp(-T.x / (5. * hold));
      // As it cools the print also spreads into the surface around it.
      float spread = 1. + .6 * (1. - cooled);
      skin += B.w * cooled / (spread * spread) * exp(-dot(off, off) / (A.w * A.w * spread * spread));
    }
    float reflected = thermalWeather.w + 3. * (1. - exposed) - max(worldNormal.y,0.) * thermalWeather.z;
    float seen = mix(reflected,skin,thermalMaterial.z);
    if (thermalTrait.y > .5 && thermalContact.y > .01) {
      float left = contactHeat(thermalSeatLeft, thermalSeatNormalLeft, worldNormal);
      float right = contactHeat(thermalSeatRight, thermalSeatNormalRight, worldNormal);
      seen += thermalContact.y * max(left, right);
    }
    float encoded = clamp((seen + 5.) / 85., 0., 1.) * 255.;
    structureColour = vec4(floor(encoded) / 255., fract(encoded), clamp(owned * thermalMaterial.z / 40., 0., 1.), 1.);
    return;
  }
`;

function heatUniforms() {
  const array = (n, make) => ({ value: Array.from({ length: n }, make) });
  return {
    thermalWeather: { value: new THREE.Vector4() },
    thermalSun: { value: new THREE.Vector4(0, 0, 0.4, 0) },
    thermalMaterial: { value: new THREE.Vector4() },
    thermalTrait: { value: new THREE.Vector4(45, 0, 0, 0) },
    thermalSeatLeft: { value: new THREE.Vector3() },
    thermalSeatRight: { value: new THREE.Vector3() },
    thermalSeatNormalLeft: { value: new THREE.Vector3() },
    thermalSeatNormalRight: { value: new THREE.Vector3() },
    thermalSeatForward: { value: new THREE.Vector3() },
    thermalContact: { value: new THREE.Vector2(1, 0) },
    thermalA: array(MAX_SOURCES, () => new THREE.Vector4()),
    thermalB: array(MAX_SOURCES, () => new THREE.Vector4()),
    thermalLow: array(MAX_SOURCES, () => new THREE.Vector4()),
    thermalHigh: array(MAX_SOURCES, () => new THREE.Vector4()),
    thermalCount: { value: 0 },
    thermalShadowSource: { value: -1 },
    thermalMarkA: array(MAX_MARKS, () => new THREE.Vector4()),
    thermalMarkB: array(MAX_MARKS, () => new THREE.Vector4()),
    thermalMarkT: array(MAX_MARKS, () => new THREE.Vector4()),
    thermalMarkCount: { value: 0 },
    thermalSight: { value: null },
    thermalSightTiles: { value: new THREE.Vector2(MAX_SOURCES, 1) },
    thermalLag: array(2, () => new THREE.Vector4()),
  };
}

const FAR = 1e4;
const unbounded = () => ({ min: [-FAR, -FAR, -FAR], max: [FAR, FAR, FAR] });
const minutesBack = 70;
const wrap = (m) => ((m % 1440) + 1440) % 1440;

// Every source the field knows, from the scene (lamps, fires, machines, water, bodies, glass)
// and the installations' registry. `level(state)` gives its share of full power now.
function gatherSources(scene, installations) {
  const list = [];
  const box = new THREE.Box3(),
    centre = new THREE.Vector3(),
    size = new THREE.Vector3();
  const seen = new Set();
  const visibleChain = (object) => {
    for (let node = object; node; node = node.parent) if (!node.visible) return false;
    return true;
  };
  scene.updateMatrixWorld();
  scene.traverse((object) => {
    if ((object.isPointLight || object.isSpotLight) && / practical$/.test(object.name)) {
      const id = object.name.replace(/ practical$/, "");
      list.push({
        id: `lamp:${id}`,
        kind: "lamp",
        object,
        radius: 0.45,
        full: 9,
        plume: 0.55,
        sight: true,
        region: unbounded(),
        level: (state) => state.lamps[id] ?? 0,
      });
      return;
    }
    if (!object.isMesh || !object.geometry) return;
    const materials = [object.material].flat();
    const names = `${object.name} ${materials.map((m) => m?.name).join(" ")}`.toLowerCase();
    const add = (id, kind, props) => {
      if (seen.has(id)) return;
      seen.add(id);
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      box.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
      box.getCenter(centre);
      box.getSize(size);
      // `housing`: how far the source's own body reaches (a hearth's bowl and logs, a tub's rim);
      // the collision field counts those as solid, but they do not hide the source from the room.
      const housing = { fire: 0.75, stored: 0.65, water: 0.45 }[kind] ?? 0.2;
      // A fire radiates from its flames, which stand above the bowl's rim: the floor around a
      // hearth sees them over it.
      const at = centre.toArray();
      if (kind === "fire") at[1] += Math.min(0.3, size.y * 0.35);
      at[1] += props.lift ?? 0;
      list.push({ id, kind, object, centre: at, size: size.toArray(), region: unbounded(), sight: true, housing, ...props });
    };
    if (/living hearth · flame volume/.test(names))
      add("fire:living", "fire", { radius: 0.45, full: 55, plume: 0.9, shadow: true, level: (s) => s.live("fire:living", visibleChain(object), 5) });
    else if (/terrace hearth · flame volume/.test(names))
      add("fire:terrace", "fire", { radius: 0.45, full: 50, plume: 0.9, level: (s) => s.live("fire:terrace", visibleChain(object), 5) });
    else if (/library hearth warm flame/.test(names))
      add("fire:library", "fire", {
        radius: 0.45,
        full: 50,
        plume: 0.9,
        level: (s) => s.live("fire:library", visibleChain(object) && materials.some((m) => (m?.emissiveIntensity ?? 1) > 0.05), 5),
      });
    else if (/fire bowl embers/.test(names))
      add("fire:bowl", "fire", { radius: 0.32, full: 22, plume: 0.9, level: (s) => s.installations.fire ?? 0 });
    // The floating hearth's steel bowl is hot through: from under it, it warms the floor that
    // the bowl hides from the flames.
    else if (/fireplace ash/.test(names))
      // It hangs in the middle of the sunken lounge, metres from any wall, so it needs no sight map
      // (one would only draw the floor's few directions from so near it as facets).
      add("hearth:living-bowl", "stored", {
        radius: 0.45,
        full: 16,
        plume: 0,
        sight: false,
        lift: -0.3,
        level: (s) => s.live("fire:living-bowl", s.on("fire:living"), 8),
      });
    else if (/fireplace graphite/.test(names))
      add("hearth:living-body", "stored", { radius: 0.6, full: 7, plume: 0.4, level: (s) => s.live("fire:living-body", s.on("fire:living"), 60) });
    else if (/monitor screen glass/.test(names))
      add("machine:monitors", "machine", { radius: 0.35, full: 5, plume: 0.4, level: (s) => s.channels.desk });
    else if (/pc circuit board/.test(names)) add("machine:pc", "machine", { radius: 0.3, full: 6, plume: 0.5, level: (s) => s.channels.desk });
    else if (/black magnesium laptop/.test(names))
      add("machine:laptop", "machine", { radius: 0.22, full: 5, plume: 0.3, level: (s) => s.channels.desk });
    else if (/space black aluminium/.test(names))
      add("machine:macbook", "machine", { radius: 0.2, full: 4, plume: 0.2, level: (s) => s.channels.desk });
    else if (/range cast iron/.test(names) && /italian-range/.test(names))
      add("machine:hob", "machine", { radius: 0.4, full: 14, plume: 1, level: (s) => s.channels.hob });
    else if (/espresso enamel/.test(names))
      add("machine:espresso", "machine", { radius: 0.3, full: 7, plume: 0.6, level: (s) => s.channels.espresso });
    else if (/kitchen_espresso_cup$|kitchen_espresso_cup /.test(names))
      add("drink:coffee", "machine", { radius: 0.08, full: 10, plume: 0.4, sight: false, level: (s) => s.channels.coffee });
    else if (/kyusu/.test(names)) add("drink:tea", "machine", { radius: 0.1, full: 10, plume: 0.5, sight: false, level: (s) => s.channels.tea });
    else if (/fridge ivory interior/.test(names)) {
      // The condenser behind and the grille on top: warm, while the cabinet itself is cold.
      add("machine:fridge", "machine", { radius: 0.32, full: 6, plume: 0.7, level: () => 1 });
      const fridge = list.at(-1);
      fridge.centre = [fridge.centre[0] - fridge.size[0] * 0.55, fridge.centre[1] + fridge.size[1] * 0.25, fridge.centre[2]];
    } else if (/listener_console.*quarter-cut|amplifier_knobs/.test(names))
      add("machine:amplifier", "machine", { radius: 0.3, full: 5, plume: 0.6, level: (s) => s.channels.amplifier });
    else if (/recessed radiator/.test(names))
      add("machine:radiator", "machine", { radius: 0.45, full: 8, plume: 1, level: (s) => s.channels.radiator });
    else if (/training display/.test(names)) add("machine:gym-display", "machine", { radius: 0.5, full: 2.5, plume: 0.5, level: () => 1 });
    else if (/onsen turquoise|onsen_water/.test(names)) add("water:onsen", "water", { radius: 0.9, full: 7, plume: 1.2, level: () => 1 });
    else if (/spring bath water/.test(names)) add("water:ofuro", "water", { radius: 0.85, full: 7, plume: 1.2, level: () => 1 });
    else if (/infinity pool water/.test(names)) add("water:pool", "water", { radius: 2.2, full: 2, plume: 0.3, sight: false, level: () => 1 });
    else if (/facade low-iron glass/.test(names)) {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      box.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
      box.getSize(size);
      const wide = Math.max(size.x, size.z);
      if (wide < 1.2 || size.y < 1.2 || Math.min(size.x, size.z) > 0.6) return;
      const id = `glass:${object.uuid}`;
      if (seen.has(id)) return;
      seen.add(id);
      const y = box.min.y + 0.02;
      const along = size.x > size.z;
      const a = along ? [box.min.x, y, (box.min.z + box.max.z) / 2] : [(box.min.x + box.max.x) / 2, y, box.min.z];
      const b = along ? [box.max.x, y, (box.min.z + box.max.z) / 2] : [(box.min.x + box.max.x) / 2, y, box.max.z];
      list.push({
        id,
        kind: "glass",
        object,
        a,
        b,
        centre: a.map((v, i) => (v + b[i]) / 2),
        radius: 0.55,
        full: -2.2,
        plume: -1,
        sight: false,
        region: unbounded(),
        level: (s) => s.nightInside,
      });
    }
  });
  // The installations: lines and points with their own bounding boxes (the same boxes that keep
  // their light out of the next room).
  for (const [kind, sources] of [
    ["line", installations?.lines || []],
    ["point", installations?.points || []],
  ])
    for (const [i, source] of sources.entries()) {
      if (source.id === "fire") continue;
      const a = (source.a || source.position).toArray(),
        b = (source.b || source.position).toArray();
      const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const intensity = Number(source.intensity) || 1;
      list.push({
        id: `install:${source.id}:${kind}${i}`,
        kind: "installation",
        a,
        b,
        centre: a.map((v, k) => (v + b[k]) / 2),
        radius: kind === "line" ? 0.32 : 0.38,
        // Strips of LED are a few watts a metre; a point fixture a little more.
        full: kind === "line" ? Math.min(3.2, 1.4 + 0.5 * intensity) : Math.min(5, 2 + intensity),
        plume: 0.5,
        sight: kind === "point" && length < 0.01,
        region: source.region ? { min: source.region.min.toArray(), max: source.region.max.toArray() } : unbounded(),
        level: (s) => s.installations[source.id] ?? 0,
      });
    }
  return list;
}

export function createThermalField({ printUniforms, quality = "standard" } = {}) {
  let tier = quality;
  const uniforms = heatUniforms();
  const drawingUniforms = {
    tStructure: printUniforms.tStructure,
    tAlbedo: printUniforms.tAlbedo,
    printResolution: printUniforms.printResolution,
    printCamera: printUniforms.printCamera,
    printSea: printUniforms.printSea,
    printSubmerged: printUniforms.printSubmerged,
    printOverWater: printUniforms.printOverWater,
    tDepth: printUniforms.tDepth,
    printWorld: printUniforms.printWorld,
    printPool: printUniforms.printPool,
    printPoolBox: printUniforms.printPoolBox,
    printBath: printUniforms.printBath,
    printBathBox: printUniforms.printBathBox,
    thermalSpan: { value: new THREE.Vector4(0, 1 / 90, 0, 0) },
    thermalShade: { value: new THREE.Vector4() },
    thermalUnproject: { value: new THREE.Vector2(1, 1) },
  };
  const drawing = createThermalDrawing(drawingUniforms);
  const meter = createThermalMeter(drawingUniforms);
  const span = createThermalSpan();
  let ranged = false;
  const sightData = new Uint16Array(MAX_SOURCES * SIGHT * SIGHT).fill(THREE.DataUtils.toHalfFloat(SIGHT_REACH));
  const sightTexture = new THREE.DataTexture(sightData, MAX_SOURCES * SIGHT, SIGHT, THREE.RedFormat, THREE.HalfFloatType);
  sightTexture.minFilter = sightTexture.magFilter = THREE.NearestFilter;
  sightTexture.name = "Thermal source sight";
  sightTexture.needsUpdate = true;
  uniforms.thermalSight.value = sightTexture;
  const sights = new Map();
  const profiles = new WeakMap();
  const glows = new WeakMap();
  let sources = [],
    gatheredAt = -Infinity,
    gatheredScene = null,
    gatheredInstallations = null,
    history = null,
    historyKey = "",
    routineList = [],
    liveSteps = [],
    lastStep = null,
    liveLevels = new Map(),
    selected = [],
    marks = [],
    clock = 0,
    seatHeat = null,
    meterFrames = 0,
    contactCache = new Map(),
    nightInside = 0,
    lastMinute = null,
    marksAt = 0,
    frameSeconds = 0,
    jumpedAt = -Infinity;
  const state = {
    lamps: {},
    installations: {},
    channels: { desk: 0, hob: 0, espresso: 0, coffee: 0, tea: 0, amplifier: 0, radiator: 0 },
    nightInside: 0,
    on: (id) => (liveLevels.get(id)?.on ? 1 : 0),
    // A source whose state the routine does not say (a fire): eased toward on or off as it is seen.
    live(id, on, tauMinutes) {
      let entry = liveLevels.get(id);
      if (!entry) liveLevels.set(id, (entry = { value: on ? 1 : 0, on, at: clock }));
      const dt = Math.max(0, clock - entry.at) / 60;
      // For a few seconds after a jump in time the scene is still switching: follow it at once.
      if (clock - jumpedAt < 3) entry.value = on ? 1 : 0;
      else entry.value += ((on ? 1 : 0) - entry.value) * (1 - Math.exp(-dt / tauMinutes));
      entry.on = on;
      entry.at = clock;
      return entry.value;
    },
  };

  // The routine and the daylight at a minute are the same each time they are asked for, and a new
  // minute's history shares all but one of the last one's: kept, they are worked out once.
  const memo = new Map();
  let memoConfig = null;
  function remembered(key, make) {
    let value = memo.get(key);
    if (value === undefined) {
      if (memo.size > 3000) memo.clear();
      memo.set(key, (value = make()));
    }
    return value;
  }

  // The routine at each of the last minutes (index 0 now), with the lamps' and machines' levels.
  function buildHistory(context) {
    const { config, routine } = context;
    if (!config || !routine?.dateKey) return null;
    if (config !== memoConfig) {
      memo.clear();
      memoConfig = config;
    }
    const date = new Date(`${routine.dateKey}T12:00:00-08:00`);
    const entries = [];
    const schedule = routine.weekend ? config.weekend : config.weekday;
    const { bed, wake } = sleepWindow(schedule || []);
    for (let k = 0; k <= minutesBack; k++) {
      const minute = wrap(routine.minute - k);
      let at;
      try {
        at = k === 0 ? routine : remembered(`routine|${routine.dateKey}|${minute}`, () => resolveRoutine(config, date, { minute }, "thermal"));
      } catch {
        at = routine;
      }
      const light = remembered(`light|${routine.dateKey}|${minute}`, () => coastalDaylight(routine.dateKey, minute));
      const night = (() => {
        const t = THREE.MathUtils.clamp((0.3 - light.daylight) / 0.3, 0, 1);
        return t * t * (3 - 2 * t);
      })();
      const dark = darkness(light.daylight);
      const room = routineRoom(config, at);
      entries.push({
        minute,
        id: at.id,
        clip: at.clip,
        room: at.room,
        station: at.station,
        key: `${at.id}|${at.room}|${at.station || ""}`,
        actor: room?.actor,
        roomInfo: room,
        night,
        dark,
      });
    }
    // Lamps: their schedules over the history, through each fitting's lag.
    const lampLevels = {};
    for (const id of Object.keys(PRACTICAL_SCHEDULES)) {
      const anyHour = id === "sleep" || id === "gym";
      lampLevels[id] = entries.map((e) => {
        const level = PRACTICAL_SCHEDULES[id]({ minute: e.minute, activity: e.id, visit: context.visit, bed, wake });
        return level * (anyHour ? 1 : e.night);
      });
    }
    const installLevels = {};
    for (const [id, schedule] of Object.entries(SCHEDULES)) {
      installLevels[id] = entries.map((e) => {
        try {
          return THREE.MathUtils.clamp(
            schedule({ minute: e.minute, dark: e.dark, activity: e.id, visit: context.visit, sheltered: Boolean(config.retreat?.version) }),
            0,
            1
          );
        } catch {
          return 0;
        }
      });
    }
    // Machines that run with the routine. A meal's cooking is its first twenty minutes.
    const since = (i, ids) => {
      let n = 0;
      while (i + n < entries.length && ids.includes(entries[i + n].id)) n++;
      return n;
    };
    const channels = {
      desk: entries.map((e) => deskLevel(e.id)),
      hob: entries.map((e, i) => (["lunch", "dinner"].includes(e.id) && since(i, [e.id]) <= 20 ? 1 : 0)),
      espresso: entries.map((e) => (e.id === "breakfast" ? 1 : 0)),
      coffee: entries.map((e, i) => (e.id === "breakfast" && since(i, ["breakfast"]) <= 25 ? 1 : 0)),
      // The tea garden's pot is made when its lantern comes up for the evening and kept hot until the
      // lantern drops to its night glow (light-installations.mjs, teaLantern).
      tea: (installLevels.teaLantern || entries.map(() => 0)).map((level) => (level > 0.5 ? 1 : 0)),
      amplifier: installLevels.listening || entries.map(() => 0),
      radiator: entries.map((e) => (e.minute >= 17 * 60 || e.minute < 60 ? 1 : 0)),
    };
    return { entries, lampLevels, installLevels, channels, dateKey: routine.dateKey };
  }

  const TAU = { lamp: 3, installation: 2.5, desk: 5, hob: 14, espresso: 18, coffee: 14, tea: 20, amplifier: 12, radiator: 25 };
  function applyHistory(fraction) {
    if (!history) return;
    for (const [id, levels] of Object.entries(history.lampLevels)) state.lamps[id] = laggedLevel(levels, TAU.lamp, fraction);
    for (const [id, levels] of Object.entries(history.installLevels)) state.installations[id] = laggedLevel(levels, TAU.installation, fraction);
    for (const [id, levels] of Object.entries(history.channels)) state.channels[id] = laggedLevel(levels, TAU[id] ?? 5, fraction);
  }

  // Where a stay rested on the house: the first upward surface under his place, found once.
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  // The meshes a print can rest on and where each stands, collected once for a reading of the
  // routine (`surfaces` collects on first use).
  function restingSurfaces(scene) {
    const list = [];
    scene.traverseVisible((object) => {
      if (!object.isMesh || object.isSkinnedMesh || object.isPoints || !object.geometry || object.userData.noOcclusion) return;
      const material = [object.material].flat()[0];
      if (!material || material.transparent || material.colorWrite === false) return;
      if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
      const sphere = object.geometry.boundingSphere;
      const centre = sphere.center.clone().applyMatrix4(object.matrixWorld);
      list.push({ object, x: centre.x, z: centre.z, radius: sphere.radius * object.matrixWorld.getMaxScaleOnAxis() });
    });
    return list;
  }
  function contactPoint(surfaces, entry, contact, grid) {
    const actor = entry.actor;
    if (!actor) return null;
    const key = `${entry.key}|${contact}`;
    if (contactCache.has(key)) return contactCache.get(key);
    const from = new THREE.Vector3(actor[0], actor[1] + (contact === "lie" ? 1.2 : 1.05), actor[2]);
    ray.set(from, down);
    ray.far = 1.6;
    const candidates = surfaces()
      .filter((surface) => Math.hypot(surface.x - from.x, surface.z - from.z) <= surface.radius + 0.2)
      .map((surface) => surface.object);
    const hit = ray
      .intersectObjects(candidates, false)
      .find((h) => h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.5 && h.point.y < actor[1] + 0.95);
    let result = null;
    if (hit) {
      const seat = hit.point.toArray();
      if (contact === "lie") {
        // A body's length along the bed. A bed's head stands against a wall, so he lay along the
        // axis toward the nearest wall (from the walls' field), else the bed's longer side.
        let along = null;
        if (grid?.ready) {
          const reach = (d) => grid.march([seat[0], seat[1] + 0.35, seat[2]], d, 3, 1).distance;
          along = Math.min(reach([1, 0, 0]), reach([-1, 0, 0])) < Math.min(reach([0, 0, 1]), reach([0, 0, -1])) ? [0.6, 0, 0] : [0, 0, 0.6];
        } else {
          const bed = new THREE.Box3().setFromObject(hit.object);
          along = bed.max.x - bed.min.x > bed.max.z - bed.min.z ? [0.6, 0, 0] : [0, 0, 0.6];
        }
        result = {
          a: [seat[0] - along[0], seat[1] + 0.04, seat[2] - along[2]],
          b: [seat[0] + along[0], seat[1] + 0.04, seat[2] + along[2]],
          radius: 0.3,
        };
      } else if (seat[1] - actor[1] > 0.18) result = { a: [seat[0], seat[1] + 0.05, seat[2]], b: [seat[0], seat[1] + 0.42, seat[2]], radius: 0.26 };
      else result = { a: [seat[0], seat[1] + 0.01, seat[2]], b: [seat[0], seat[1] + 0.01, seat[2]], radius: 0.16, flat: true };
    }
    contactCache.set(key, result);
    return result;
  }

  function buildRoutineMarks(context, fraction) {
    const list = stays(history.entries);
    const PEAK = { sit: 9, lie: 9, wet: -2.6, foot: 3.2 };
    let surfaces = null;
    const resting = () => (surfaces ||= restingSurfaces(context.scene));
    const placed = routineMarks(
      list,
      (stay, contact) => {
        if (contact !== "sit" && contact !== "lie" && contact !== "water") return null;
        if (contact === "water") return { place: null };
        const point = contactPoint(resting, stay, contact, context.grid);
        return point ? { place: point } : null;
      },
      { fraction }
    );
    const out = [];
    for (const mark of placed) {
      if (mark.kind === "wet") continue;
      const { a, b, radius, flat } = mark.place;
      out.push({
        id: mark.id,
        kind: flat ? "stand" : mark.kind,
        a,
        b,
        position: a,
        radius,
        peak: PEAK[mark.kind] * mark.charge,
        age: mark.age,
        flat: Boolean(flat),
        hold: 0,
        ongoing: mark.age === 0,
      });
    }
    // Footprints from the last walk between rooms, when it was not watched; wet after a bath.
    const current = list[0];
    const previous = list[1];
    if (current && previous && current.room !== previous.room && current.from <= 4 && !liveSteps.length) {
      try {
        const route = roomRoute(context.config, previous.roomInfo, current.roomInfo, previous.actor);
        const started = (current.from - 1 + fraction) * 60;
        const wet = previous.clip === "soak" || previous.id === "pool";
        for (const print of footprints(route.points, route.distances, started, { wet, maxAge: wet ? 420 : 150, limit: 16 }))
          out.push({
            id: `${print.kind}:${print.position.map((v) => v.toFixed(2)).join(",")}`,
            kind: print.kind,
            a: [print.position[0], print.position[1] + 0.005, print.position[2]],
            b: [print.position[0], print.position[1] + 0.005, print.position[2]],
            position: print.position,
            radius: 0.1,
            peak: PEAK[print.kind],
            age: print.age,
            flat: true,
            hold: wet ? 240 : 0,
          });
      } catch {
        // A route the navigation cannot make leaves no prints.
      }
    }
    return out;
  }

  // Footprints as he is seen to walk: one each stride, alternating feet.
  function stepLive(context) {
    const actor = context.actor;
    if (!actor?.visible) return;
    const p = actor.position;
    if (!lastStep) {
      lastStep = { x: p.x, y: p.y, z: p.z, foot: 0 };
      return;
    }
    const dx = p.x - lastStep.x,
      dz = p.z - lastStep.z;
    const run = Math.hypot(dx, dz);
    if (run > 2.5) {
      lastStep = { x: p.x, y: p.y, z: p.z, foot: 0 };
      return;
    }
    if (run < 0.62) return;
    const side = (lastStep.foot % 2 ? 1 : -1) * 0.1;
    const wet = history?.entries.slice(0, 10).some((e) => e.clip === "soak") && context.routine?.id !== "soak";
    liveSteps.unshift({ position: [p.x + (-dz / run) * side, p.y, p.z + (dx / run) * side], at: clock, wet });
    liveSteps.length = Math.min(liveSteps.length, 24);
    lastStep = { x: p.x, y: p.y, z: p.z, foot: lastStep.foot + 1 };
  }

  // A source's sight map, marched through the camera's collision field (walls and slabs, not
  // furniture or glass) and kept. Marching one is a few milliseconds, so each frame marches for a
  // budget and a map left unfinished goes on in the next. A map is redone when its source moves or
  // the walls are classified again; until then the old one stands.
  const jobs = new Map();
  const build = { pending: 0, marched: 0, maps: 0, startedAt: null, mapsDoneAt: null };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.3;
  // The map a source can be drawn with now: made from where it stands, by walls that may since have
  // been classified again.
  const mapOf = (source) => {
    const known = sights.get(source.id);
    return known && near(known.at, source.centre) ? known : null;
  };
  function marchSight(job, source, grid, until) {
    const c = job.at;
    const housing = source.housing || 0;
    while (job.next < SIGHT * SIGHT) {
      if ((job.next & 15) === 0 && performance.now() > until) return false;
      const k = job.next++;
      const direction = octToDirection((k % SIGHT) / (SIGHT - 1), Math.floor(k / SIGHT) / (SIGHT - 1));
      let hit = grid.march(c, direction, SIGHT_REACH, 1);
      // Inside the source's own body (logs, the bowl): what blocks within its reach is the
      // source itself, so look on from the next open point, as often as it takes to get out.
      for (let s = hit.distance + 0.04; hit.blocked && hit.distance < housing && s <= housing + 0.12; s += 0.04) {
        const q = c.map((v, n) => v + direction[n] * s);
        if (grid.flagAt?.(...q) & 1) continue;
        const past = grid.march(q, direction, SIGHT_REACH - s, 1);
        hit = { blocked: past.blocked, distance: s + past.distance };
        s = hit.distance;
      }
      job.data[k] = hit.blocked ? hit.distance : SIGHT_REACH;
    }
    return true;
  }
  // The collision field that holds a source: the house's, or a regional one (the stair hall's,
  // which the house's does not reach). A source outside all of them is marched in the house's,
  // which leaves it open until a ray enters it.
  function gridFor(source, grids) {
    const c = source.centre;
    for (const grid of grids) if (grid?.ready && grid.contains?.(c[0], c[1], c[2])) return grid;
    return grids[0];
  }
  // March the maps in `order` until `until` (performance.now()); returns how many are still owed.
  // `fade` false (a still, or before the look is shown) lets a new map's source in at once. `every`
  // says that `order` is every map owed, so the evidence can count them.
  function buildSights(grids, order, until, fade, every = true) {
    const start = performance.now();
    let pending = 0;
    for (const source of order) {
      const grid = gridFor(source, grids);
      if (!grid?.ready || typeof grid.march !== "function") {
        pending++;
        continue;
      }
      const walls = grid.flags?.() ?? grid;
      const known = sights.get(source.id);
      const placed = known && near(known.at, source.centre);
      if (placed && known.walls === walls) continue;
      let job = jobs.get(source.id);
      if (!job || !near(job.at, source.centre) || job.walls !== walls)
        jobs.set(source.id, (job = { at: [...source.centre], data: new Float32Array(SIGHT * SIGHT), next: 0, walls }));
      if (performance.now() > until || !marchSight(job, source, grid, until)) {
        pending++;
        continue;
      }
      jobs.delete(source.id);
      build.maps++;
      // A map redone for walls classified again replaces the old one without a fade.
      // Which walls it was marched through, for the evidence: the house's field, a regional one, or
      // none (a source outside every field).
      const c = source.centre;
      const field = !grid.contains?.(c[0], c[1], c[2]) ? "none" : grid === grids[0] ? "house" : "regional";
      sights.set(source.id, {
        at: job.at,
        data: job.data,
        walls,
        field,
        readyAt: placed ? known.readyAt : fade ? performance.now() / 1000 : -Infinity,
      });
    }
    const now = performance.now();
    build.marched += now - start;
    if (!every) return pending;
    if (pending && build.pending === 0) build.startedAt = now;
    if (!pending && (build.pending || build.mapsDoneAt === null)) build.mapsDoneAt = now;
    return (build.pending = pending);
  }

  const forward = new THREE.Vector3(),
    eyeAt = new THREE.Vector3(),
    projected = new THREE.Vector3(),
    lightAt = new THREE.Vector3();
  let sightSlots = new Array(MAX_SOURCES).fill(null);

  // What the field knows apart from the view: the routine's history (rebuilt when the minute
  // changes), its prints, and the sources, gathered again every few seconds while the look shows
  // (rooms stream in) and whenever the lamp registry arrives or changes.
  function refresh(context) {
    const { scene, minute, seconds = 0 } = context;
    // History of the routine, rebuilt when the minute changes.
    const fraction = context.routine?.live ? new Date().getSeconds() / 60 : 0;
    const key = `${context.routine?.dateKey}|${minute}|${context.visit || ""}`;
    if (key !== historyKey && context.config && context.routine) {
      if (lastMinute !== null && Math.abs(wrap(minute - lastMinute + 720) - 720) > 2) {
        // A jump in time: what was burning is taken as having burned for a while (or long cold).
        liveSteps = [];
        lastStep = null;
        liveLevels.clear();
        jumpedAt = seconds;
      }
      lastMinute = minute;
      historyKey = key;
      history = buildHistory(context);
      routineList = history ? buildRoutineMarks(context, fraction) : [];
      marksAt = seconds;
    } else if (history && context.routine?.live && seconds - marksAt > 0.25) {
      // On the live clock a print ages within the minute too.
      routineList = buildRoutineMarks(context, fraction);
      marksAt = seconds;
    }
    applyHistory(fraction);
    if (scene !== gatheredScene || context.installations !== gatheredInstallations || seconds - gatheredAt > 4 || seconds < gatheredAt) {
      sources = gatherSources(scene, context.installations);
      gatheredAt = seconds;
      gatheredScene = scene;
      gatheredInstallations = context.installations;
    }
  }

  function prepare(context) {
    // The tier can change after the field is made (the scene steps down on a slow device).
    tier = context.quality ?? tier;
    const { scene, camera, minute, seconds = 0, still = false, day = 1, outdoors = false } = context;
    const delta = Math.max(0, Math.min(seconds - frameSeconds, 0.5));
    frameSeconds = seconds;
    clock = seconds;
    const weather = thermalWeather(minute, day, outdoors);
    uniforms.thermalWeather.value.fromArray(weather);
    // The direct beam: the sun's share of the key light, full when it is high.
    const sunUp = context.keyShare ?? 1;
    uniforms.thermalSun.value.set(day * sunUp, context.floor ?? 0, 0.15, 0);
    refresh(context);
    const dark = darkness(day);
    nightInside = dark.inside;
    state.nightInside = dark.inside;
    for (const source of sources) {
      if (source.kind === "lamp") source.centre = source.object.getWorldPosition(lightAt).toArray();
      source.power = source.full * source.level(state);
    }
    // Sirui radiates to what faces him (and his chair holds what he gives it).
    const actor = context.actor;
    const people = [];
    if (actor?.visible) {
      const chest = actor.position.clone();
      chest.y += 1.0;
      people.push({
        id: "body:sirui",
        kind: "body",
        centre: chest.toArray(),
        radius: 0.28,
        power: 3.5,
        plume: 0.4,
        sight: false,
        region: unbounded(),
      });
    }
    camera.getWorldPosition(eyeAt);
    camera.getWorldDirection(forward);
    const count = tier === "low" ? 8 : MAX_SOURCES;
    const eye = eyeAt.toArray();
    const ranked = rankSources([...sources, ...people], eye, forward.toArray(), Infinity);
    // The maps this view needs first, marched for this frame's budget; then the rest, so a lamp that
    // comes on later finds its map made. A still marches what it draws at once and fades nothing.
    const grids = [context.grid, ...(context.grids || [])];
    if (still) buildSights(grids, sightOrder(ranked.slice(0, count), [], eye), Infinity, false, false);
    else buildSights(grids, sightOrder(ranked, sources, eye), performance.now() + SIGHT_BUDGET, true);
    selected = drawable(ranked, mapOf, count);
    const now = performance.now() / 1000;
    let shadowIndex = -1;
    selected.forEach((source, i) => {
      const a = source.a || source.centre,
        b = source.b || source.centre;
      const map = source.sight ? mapOf(source) : null;
      const power = source.power * (map ? joinWeight(now - map.readyAt, JOIN) : 1);
      uniforms.thermalA.value[i].set(a[0], a[1], a[2], source.radius);
      uniforms.thermalB.value[i].set(b[0], b[1], b[2], power);
      uniforms.thermalLow.value[i].set(...source.region.min, source.plume);
      // Only a source that needs no map (a body, a glass pane, a strip within its room's box) sees
      // everything (tile -1); one that needs a map is drawn only once it has one.
      let tile = -1;
      if (map) {
        tile = i;
        if (sightSlots[i] !== map.data) {
          for (let k = 0; k < SIGHT * SIGHT; k++) {
            const x = i * SIGHT + (k % SIGHT),
              y = Math.floor(k / SIGHT);
            sightData[y * MAX_SOURCES * SIGHT + x] = THREE.DataUtils.toHalfFloat(map.data[k]);
          }
          sightSlots[i] = map.data;
          sightTexture.needsUpdate = true;
        }
      }
      uniforms.thermalHigh.value[i].set(...source.region.max, tile);
      if (source.shadow && power > 1 && shadowIndex < 0) shadowIndex = i;
    });
    uniforms.thermalCount.value = selected.length;
    uniforms.thermalShadowSource.value = shadowIndex;
    // Where that source stands on the sheet, for the heat shadow behind what blocks it.
    const shade = drawingUniforms.thermalShade.value;
    shade.set(0, 0, 1, 0);
    const lens = camera.projectionMatrix.elements;
    drawingUniforms.thermalUnproject.value.set(1 / lens[0], 1 / lens[5]);
    if (shadowIndex >= 0) {
      const c = selected[shadowIndex].centre;
      projected.set(c[0], c[1], c[2]).applyMatrix4(camera.matrixWorldInverse);
      const depth = -projected.z;
      projected.set(c[0], c[1], c[2]).project(camera);
      if (depth > 0.2 && Math.abs(projected.x) < 1.3 && Math.abs(projected.y) < 1.3)
        shade.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5, depth, 1);
    }
    // Prints: the routine's, the ones seen being made, and the measured chair (controller's).
    stepLive(context);
    const live = liveSteps
      .map((step) => ({
        id: `step:${step.at.toFixed(2)}`,
        kind: step.wet ? "wet" : "foot",
        a: [step.position[0], step.position[1] + 0.005, step.position[2]],
        b: [step.position[0], step.position[1] + 0.005, step.position[2]],
        position: step.position,
        radius: 0.1,
        peak: step.wet ? -2.6 : 3.2,
        age: clock - step.at,
        flat: true,
        hold: step.wet ? 240 : 0,
      }))
      .filter((step) => step.age < (step.kind === "wet" ? 420 : 150));
    liveSteps = liveSteps.filter((step) => clock - step.at < 420);
    marks = rankMarks([...routineList, ...live], eyeAt.toArray(), tier === "low" ? 6 : MAX_MARKS);
    marks.forEach((mark, i) => {
      uniforms.thermalMarkA.value[i].set(...mark.a, mark.radius);
      uniforms.thermalMarkB.value[i].set(...mark.b, mark.peak);
      uniforms.thermalMarkT.value[i].set(mark.age, mark.flat ? 1 : 0, mark.hold || 0, 0);
    });
    uniforms.thermalMarkCount.value = marks.length;
    // The sun's patch a few minutes ago and a quarter of an hour ago: where the floor still holds it.
    uniforms.thermalLag.value[0].w = uniforms.thermalLag.value[1].w = 0;
    if (history?.dateKey && day * sunUp > 0.05) {
      const now = coastalDaylight(history.dateKey, minute).direction;
      [
        [7, 2.6],
        [18, 1.8],
      ].forEach(([ago, warmth], k) => {
        const then = coastalDaylight(history.dateKey, wrap(minute - ago)).direction;
        if (then[1] < 0.05 || now[1] < 0.05) return;
        const h = 1.3;
        uniforms.thermalLag.value[k].set(
          h * (then[0] / then[1] - now[0] / now[1]),
          0,
          h * (then[2] / then[1] - now[2] / now[1]),
          warmth * day * sunUp
        );
      });
    }
    // The measured chair the visitor can sit in.
    seatHeat = context.thermalSeat;
    const sample = seatHeat?.sample;
    uniforms.thermalContact.value.set(sample?.radius ?? 1, sample?.peak ?? 0);
    if (seatHeat?.seat) {
      uniforms.thermalSeatLeft.value.copy(seatHeat.seat.points[0]);
      uniforms.thermalSeatRight.value.copy(seatHeat.seat.points[1]);
      uniforms.thermalSeatNormalLeft.value.copy(seatHeat.seat.normals[0]);
      uniforms.thermalSeatNormalRight.value.copy(seatHeat.seat.normals[1]);
      uniforms.thermalSeatForward.value.copy(seatHeat.seat.forward);
    }
    span.step(delta, still);
    drawingUniforms.thermalSpan.value.set(span.level, 1 / Math.max(span.span, 1), 0, 0);
  }

  // While the look's programs compile, before it is first shown: gather the sources, read the
  // routine's history and march the maps of the sources this view will draw, in slices of
  // `milliseconds`, so the first frame in the look has them. The compile wait is mostly main-thread
  // work, so anything done here lengthens it: the other maps wait for the frames' budget. Returns
  // true while work is left.
  function prime(context, milliseconds = 6) {
    const until = performance.now() + milliseconds;
    tier = context.quality ?? tier;
    clock = context.seconds ?? clock;
    refresh(context);
    for (const source of sources) {
      if (source.kind === "lamp") source.centre = source.object.getWorldPosition(lightAt).toArray();
      source.power = source.full * source.level(state);
    }
    context.camera.getWorldPosition(eyeAt);
    context.camera.getWorldDirection(forward);
    const eye = eyeAt.toArray();
    const ranked = rankSources(sources, eye, forward.toArray(), tier === "low" ? 8 : MAX_SOURCES);
    return buildSights([context.grid, ...(context.grids || [])], sightOrder(ranked, [], eye), until, false, false) > 0;
  }

  // Per object, as the structure pass draws it: its material's temperature and how it holds a print.
  function object(object, source, now = clock) {
    let byMaterial = profiles.get(object);
    if (!byMaterial) profiles.set(object, (byMaterial = new Map()));
    let warm = byMaterial.get(source);
    if (!warm) byMaterial.set(source, (warm = thermalSurface(object, source)));
    let base = warm.temperature[0];
    if (warm.channel) base *= state.channels[warm.channel] ?? 0;
    // A glowing material carries the heat of its own light, and keeps it a while after.
    const emissive = source?.emissive;
    if (emissive && !warm.absolute && (emissive.r || emissive.g || emissive.b)) {
      const target = Math.min(12, 8 * (source.emissiveIntensity ?? 1) * Math.max(emissive.r, emissive.g, emissive.b));
      let glow = glows.get(source);
      if (!glow) glows.set(source, (glow = { value: target, at: now }));
      glow.value += (target - glow.value) * (1 - Math.exp(-Math.max(0, now - glow.at) / 150));
      glow.at = now;
      base += glow.value;
    }
    let chair = 0;
    if (seatHeat?.seat && thermalSeatLeather(object, source))
      for (let node = object; node; node = node.parent)
        if (node === seatHeat.seat.anchor) {
          chair = 1;
          break;
        }
    uniforms.thermalMaterial.value.set(base, warm.temperature[1], warm.temperature[2], warm.absolute ? 1 : 0);
    uniforms.thermalTrait.value.set(warm.hold ?? 45, chair, 0, 0);
    return warm;
  }

  return {
    uniforms,
    declarations: HEAT_DECLARATIONS,
    body: HEAT_BODY,
    object,
    prepare,
    prime,
    // After the structure pass: the drawing, and every few frames the instrument's reading.
    draw(renderer, { still = false, dry = false } = {}) {
      // The look's first drawn frame reads the instrument at once and starts ranged. Left to range
      // itself from the meter's wide default (0 to 90 degrees), the first second after the dissolve
      // was a near-even violet with the fire only slowly coming up out of it.
      if (!ranged && !dry && !still) {
        const temperatures = meter.measure(renderer, { still: true });
        if (temperatures && span.read(temperatures)) {
          span.step(0, true);
          ranged = true;
        }
        drawingUniforms.thermalSpan.value.set(span.level, 1 / Math.max(span.span, 1), 0, 0);
      } else if (dry || still || ++meterFrames % 4 === 0) {
        const temperatures = meter.measure(renderer, { still, dry });
        if (temperatures && span.read(temperatures) && still) span.step(0, true);
        drawingUniforms.thermalSpan.value.set(span.level, 1 / Math.max(span.span, 1), 0, 0);
      }
      drawing.render(renderer);
    },
    temperatureAt(renderer, x, y, width, height) {
      return meter.at(renderer, (x + 0.5) / width, 1 - (y + 0.5) / height);
    },
    evidence() {
      return {
        level: span.level,
        span: span.span,
        target: span.target,
        sources: selected.map((s) => ({
          id: s.id,
          kind: s.kind,
          power: +s.power.toFixed(2),
          centre: s.centre.map((v) => +v.toFixed(2)),
          sight: sights.has(s.id),
          walls: sights.get(s.id)?.field ?? null,
        })),
        known: sources.length,
        // The sight maps: how many are made and still owed, the milliseconds spent marching them, and
        // when (performance.now()) the last owed one was finished.
        build: {
          maps: sights.size,
          pending: build.pending,
          marched: +build.marched.toFixed(1),
          budget: SIGHT_BUDGET,
          startedAt: build.startedAt,
          mapsDoneAt: build.mapsDoneAt,
        },
        marks: marks.map((m) => ({
          id: m.id,
          kind: m.kind,
          age: +m.age.toFixed(1),
          peak: +m.peak.toFixed(2),
          now: +(m.peak * printCooling(m.age, m.hold || 60)).toFixed(2),
          position: m.position.map((v) => +v.toFixed(2)),
        })),
        lamps: Object.fromEntries(Object.entries(state.lamps).map(([k, v]) => [k, +v.toFixed(3)])),
        channels: Object.fromEntries(Object.entries(state.channels).map(([k, v]) => [k, +v.toFixed(3)])),
        lag: uniforms.thermalLag.value.map((v) => v.toArray().map((x) => +x.toFixed(2))),
      };
    },
    dispose() {
      drawing.dispose();
      meter.dispose();
      sightTexture.dispose();
    },
  };
}
