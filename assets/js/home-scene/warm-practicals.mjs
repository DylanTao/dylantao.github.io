import { bindStudyLamp } from "./study-lamp.mjs";
import * as THREE from "../three.module.min.js";
import { mergeGeometries } from "../vendor/three-r164/utils/BufferGeometryUtils.js";
import { normalizeEmission } from "./light-trace-core.mjs";
import { dimmerStep } from "./dimmer.mjs";

// World-space anchors: the study's task lamp, the bedside lamp, the kitchen's brass picture light over
// the capybara print, the living room's paper floor lantern, then the bath ledge, the gym (over its
// lifting bay) and the two floor lanterns just inside the glass front (named for the terrace they
// once marked; they stand clear of the sliding doors' track).
export const PRACTICAL_SOURCES = [
  // The task lamp at the seaward end of the office desk (bin/coastal_office.py build_lamp).
  { id: "study", position: [-0.97, 3.88, 2.42], night: 5.5, day: 0.9, distance: 6 },
  // Power leaving the linen. Both the point light and its indirect field use it.
  { id: "sleep", position: [-4.13, 3.47, 2.47], night: 1.08, day: 0.28, distance: 4.8, anyHour: true },
  // The picture light over the capybara print, on the cave wall above the breakfast nook's banquette
  // since the kitchen opened (manifest wallArt.light, bin/coastal_kitchen.py PICTURE_LIGHT).
  { id: "kitchen", position: [-4.99, 1.95, -3.1], night: 2.7, day: 0.7, distance: 4.8 },
  // The paper floor lantern (bin/coastal_living.py build_lantern): its closed washi globe, up to 0.24 m
  // from the bulb, is the emitter, so the static light bake must not let the shade hide its own lamp.
  { id: "lounge", position: [-0.72, 1, -2.18], night: 2.7, day: 0.7, distance: 4.8, emitterRadius: 0.26 },
  { id: "bath", position: [3.68, 3.388, 2.2], night: 2.8, day: 0.6, distance: 3.3 },
  {
    id: "gym",
    position: [8.7, 2.9448975324630737, -0.9],
    night: 6,
    day: 0.5,
    distance: 3.5,
    emitterRadius: 0.04,
    anyHour: true,
    emission: { direction: [0, -1, 0], angle: Math.PI / 2, penumbra: 0.35 },
  },
  // On the recessed oak floor between the olive and the banquette, clear of both.
  { id: "terrace-west", position: [-4.32, -0.2497, -4.12], night: 0.45, day: 0.15, distance: 3.8 },
  { id: "terrace-east", position: [3.9, 0.170405, -4.12], night: 1.8, day: 0.15, distance: 3.8 },
];

// How far each lamp is turned up at night, from the routine: lamps brighten where Sirui is and
// dim to a glow elsewhere. The bedside lamp also works by day: it ramps up over the half hour
// before waking (a dawn lamp), lights the last minutes before sleep, and is a night light between.
const occupied =
  (ids) =>
  ({ activity }) =>
    ids.includes(activity) ? 1 : 0.3;
export const PRACTICAL_SCHEDULES = {
  study: occupied(["reading", "work", "coding"]),
  kitchen: occupied(["breakfast", "lunch", "dinner"]),
  lounge: occupied(["lounge"]),
  bath: occupied(["soak"]),
  gym: ({ activity, visit }) => (activity === "workout" || visit === "gym" ? 1 : 0.15),
  "terrace-west": ({ minute }) => (minute >= 16 * 60 || minute < 60 ? 1 : 0.35),
  "terrace-east": ({ minute }) => (minute >= 16 * 60 || minute < 60 ? 1 : 0.35),
  sleep: ({ minute, bed, wake }) => {
    const since = (from) => (minute - from + 1440) % 1440;
    if (since(wake - 30) < 30) return 0.04 + 0.96 * (since(wake - 30) / 30) ** 2;
    if (since(wake) < 20 || since(bed - 25) < 25) return 1;
    if (since(bed) < (wake - bed + 1440) % 1440) return 0.04;
    return 0;
  },
};

// Bedtime and waking from the day's routine ([[start minute, activity], ...]).
export function sleepWindow(schedule) {
  const index = schedule.findIndex(([, id]) => id === "sleep");
  if (index < 0) return { bed: 0, wake: 0 };
  return { bed: schedule[index][0], wake: schedule[(index + 1) % schedule.length][0] };
}

export function practicalSourcesFor(config) {
  const setback = Number(config?.retreat?.setbackMetres) || 0;
  const native = config?.retreat?.workstationNativeTranslation || [0, 0, 0];
  const sleep = config?.rooms?.find((room) => room.id === "sleep");
  const anchor = sleep?.practicalSource;
  if (anchor != null) {
    const { position, emitterRadius } = anchor;
    const { min, max } = sleep.lightRegion || {};
    const vector = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
    // A final-world bedside fixture is small and lies completely within its
    // room's authored cage. Missing metadata retains the original house recipe.
    if (
      !vector(position) ||
      !vector(min) ||
      !vector(max) ||
      !Number.isFinite(emitterRadius) ||
      emitterRadius <= 0 ||
      emitterRadius > 0.25 ||
      !position.every((value, axis) => min[axis] < max[axis] && value - emitterRadius >= min[axis] && value + emitterRadius <= max[axis])
    )
      throw new RangeError("Invalid final-world sleep practicalSource");
  }
  const kitchen = config?.rooms?.find((room) => room.id === "kitchen")?.practicalSource;
  if (kitchen != null) {
    const { position, emitterRadius } = kitchen;
    const region = config?.lightTransportRegions?.find((value) => value.id === "breakfast" && value.replaces === "study");
    const vector = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
    if (
      !vector(position) ||
      !vector(region?.min) ||
      !vector(region?.max) ||
      !Number.isFinite(emitterRadius) ||
      emitterRadius <= 0 ||
      emitterRadius > 0.25 ||
      !position.every(
        (value, axis) => region.min[axis] < region.max[axis] && value - emitterRadius >= region.min[axis] && value + emitterRadius <= region.max[axis]
      )
    )
      throw new RangeError("Invalid final-world kitchen practicalSource");
  }
  return PRACTICAL_SOURCES.map((source) => {
    const fixture = source.id === "sleep" ? anchor : source.id === "kitchen" ? kitchen : null;
    return {
      ...source,
      position: fixture
        ? [...fixture.position]
        : source.position.map((value, axis) => {
            const global = axis === 2 ? setback : 0;
            const desk = source.id === "study" ? [native[0], native[2], -native[1]][axis] : 0;
            return value + global + desk;
          }),
      ...(fixture ? { emitterRadius: fixture.emitterRadius } : {}),
    };
  });
}

// An interior bulb cannot light the outward normals of a closed shade. Give
// the linen a transmission profile along its height, independent of its own
// texture coordinates. The middle of the oval is closest to the filament.
function linenProfile(geometry) {
  const p = geometry.getAttribute("position");
  if (!p || geometry.getAttribute("uv1")) return;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  if (!(max.y > min.y)) return;
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) uv.setX(i, (p.getY(i) - min.y) / (max.y - min.y));
  geometry.setAttribute("uv1", uv);
  const pixels = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const y = (i + 0.5) / 128 - 1;
    // Soft horizontal folds. Mipmaps average them into warm ivory at a distance.
    const rib = 20 * y - Math.round(20 * y);
    const value = Math.round((255 * (1 - 0.19 * Math.exp(-110 * rib * rib))) / (1 + 0.95 * y * y) ** 2);
    pixels.set([value, value, value, 255], 4 * i);
  }
  const map = new THREE.DataTexture(pixels, 256, 1);
  map.name = "Bedside linen transmission";
  map.channel = 1;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return { map, geometry, uv, owners: new Set() };
}

export function createWarmPracticals(scene, bind = (m) => m, { sources = PRACTICAL_SOURCES } = {}) {
  const root = new THREE.Group();
  root.name = "Warm architectural fixtures";
  const color = new THREE.Color(0xffc18b),
    lights = sources.map((source) => {
      const emission = normalizeEmission(source.emission);
      const light = emission
        ? new THREE.SpotLight(color, source.day, source.distance, emission.angle, emission.penumbra, 2)
        : new THREE.PointLight(color, source.day, source.distance, 2);
      light.position.fromArray(source.position);
      if (emission) {
        light.target.position.copy(light.position).add(new THREE.Vector3(...emission.direction));
        root.add(light.target);
      }
      light.name = `${source.id} practical`;
      root.add(light);
      return light;
    }),
    brass = bind(new THREE.MeshStandardMaterial({ name: "fixture aged brass", color: 0x6a573a, metalness: 0.7, roughness: 0.38 })),
    diffuser = bind(
      new THREE.MeshStandardMaterial({ name: "fixture woven cream", color: 0xe8d7b7, roughness: 0.95, emissive: color, emissiveIntensity: 0.22 })
    ),
    housings = [],
    diffusers = [];
  const nativeDiffusers = new Map();
  const nativeSleepSource = lights.findIndex((light, index) => sources[index].id === "sleep");
  const isNativeDiffuser = (m) => m?.name === "sleep bedside linen diffuser" && m.userData?.practicalSourceId === "sleep" && m.emissive;
  let deskShade;
  function updateNativeDiffusers() {
    deskShade?.update();
    if (nativeSleepSource < 0) return;
    const source = sources[nativeSleepSource];
    // Visible shade radiance is an art-directed raster approximation. It
    // follows the existing lamp's power; it adds no light or transport source.
    const intensity = 0.65 * THREE.MathUtils.clamp(lights[nativeSleepSource].intensity / source.night, 0, 1);
    for (const [mesh, profile] of nativeDiffusers)
      for (const m of [mesh.material].flat())
        if (isNativeDiffuser(m)) {
          m.emissive.copy(color);
          if (profile && (!m.emissiveMap || m.emissiveMap === profile.map)) {
            if (!m.emissiveMap) {
              m.emissiveMap = profile.map;
              m.needsUpdate = true;
            }
            profile.owners.add(m);
            // Keep a little of the weave visible even at the top of the dimmer.
            m.emissive.multiplyScalar(10 / (1 + 1.5 * Math.max(0, intensity - 0.17)));
          }
          m.emissiveIntensity = intensity;
        }
  }
  function cylinder(target, radius, height, position) {
    const geometry = new THREE.CylinderGeometry(radius, radius, height, 24);
    geometry.translate(...position);
    target.push(geometry);
  }
  for (const source of sources.filter((s) => /bath|terrace/.test(s.id))) {
    const [x, y, z] = source.position;
    cylinder(housings, source.id === "bath" ? 0.1 : 0.135, 0.035, [x, y - 0.15, z]);
    cylinder(housings, 0.123, 0.024, [x, y + 0.14, z]);
    cylinder(diffusers, 0.107, 0.255, [x, y - 0.005, z]);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      cylinder(housings, 0.004, 0.28, [x + Math.cos(a) * 0.112, y - 0.005, z + Math.sin(a) * 0.112]);
    }
  }
  // The gym's light hangs among its own pendants (bin/coastal_gym.py); the brass rail that marked the
  // old gym alcove in the middle bay went with it, so no fixture floats over the living room.
  // Cylinders must share index topology before batching.
  for (let i = 0; i < housings.length; i++) {
    const original = housings[i];
    housings[i] = original.toNonIndexed();
    original.dispose();
  }
  for (let i = 0; i < diffusers.length; i++) {
    const original = diffusers[i];
    diffusers[i] = original.toNonIndexed();
    original.dispose();
  }
  for (const [parts, material, name] of [
    [housings, brass, "Brass lantern housings and alcove rail"],
    [diffusers, diffuser, "Warm lantern diffusers"],
  ]) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.userData.staticLightFixture = true;
    root.add(mesh);
    parts.forEach((g) => g.dispose());
  }
  scene.add(root);
  let nightMix = 0;
  const levels = Object.fromEntries(sources.map((s) => [s.id, 1]));
  // What each lamp is heading for while a change is eased (dimmer.mjs).
  const wanted = lights.map((light) => light.intensity);
  let settling = false;
  return {
    root,
    lights,
    sources: sources.map((source, i) => ({ ...source, color: color.toArray(), light: lights[i] })),
    bindStudy(model) {
      deskShade ??= bindStudyLamp(
        model,
        lights.find((_, i) => sources[i].id === "study")
      );
    },
    bindModel(model) {
      model?.traverse((mesh) => {
        if (!mesh.isMesh || nativeDiffusers.has(mesh) || ![mesh.material].flat().some(isNativeDiffuser)) return;
        nativeDiffusers.set(mesh, mesh.material.emissiveMap || Array.isArray(mesh.material) ? null : linenProfile(mesh.geometry));
      });
      updateNativeDiffusers();
      return nativeDiffusers.size;
    },
    // routine: { minute, id, schedule }. Without one, every lamp follows daylight alone. With
    // `ease`, each lamp keeps its power and settle() carries it to the new one.
    update(daylight, routine = null, visit = null, { ease = false } = {}) {
      const t = THREE.MathUtils.clamp((0.3 - daylight) / 0.3, 0, 1);
      nightMix = t * t * (3 - 2 * t);
      const state = routine && { minute: routine.minute, activity: routine.id, visit, ...sleepWindow(routine.schedule || []) };
      settling = false;
      lights.forEach((light, i) => {
        const source = sources[i];
        const level = state ? PRACTICAL_SCHEDULES[source.id](state) : 1;
        levels[source.id] = level;
        wanted[i] = source.day + (source.night - source.day) * level * (source.anyHour ? 1 : nightMix);
        if (!ease) light.intensity = wanted[i];
        else if (light.intensity !== wanted[i]) settling = true;
      });
      diffuser.emissiveIntensity = THREE.MathUtils.lerp(0.22, 1.1, nightMix);
      updateNativeDiffusers();
    },
    get settling() {
      return settling;
    },
    // Carries an eased change forward by `seconds` (Infinity finishes it). Returns whether anything moved.
    settle(seconds) {
      if (!settling) return false;
      settling = false;
      lights.forEach((light, i) => {
        // A lamp's power is in its own units; the dimmer's tolerance is a share of its night power.
        light.intensity = dimmerStep(light.intensity, wanted[i], seconds, Math.max(1, sources[i].night));
        if (light.intensity !== wanted[i]) settling = true;
      });
      updateNativeDiffusers();
      return true;
    },
    evidence() {
      return {
        nightMix,
        pointLights: lights.filter((light) => light.isPointLight).length,
        spotLights: lights.filter((light) => light.isSpotLight).length,
        newFixtures: 3,
        fixtureDraws: deskShade ? 3 : 2,
        nativeDiffuserMeshes: nativeDiffusers.size,
        levels: { ...levels },
        sources: lights.map((l) => ({ position: l.position.toArray(), intensity: l.intensity })),
      };
    },
    dispose() {
      root.traverse((o) => o.geometry?.dispose());
      brass.dispose();
      diffuser.dispose();
      root.removeFromParent();
      deskShade?.dispose();
      for (const profile of nativeDiffusers.values()) {
        if (!profile) continue;
        for (const m of profile.owners) {
          if (m.emissiveMap !== profile.map) continue;
          m.emissiveMap = null;
          m.emissive.copy(color);
          m.needsUpdate = true;
        }
        if (profile.geometry.getAttribute("uv1") === profile.uv) profile.geometry.deleteAttribute("uv1");
        profile.map.dispose();
      }
      nativeDiffusers.clear();
    },
  };
}
