import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { installUniformCache } from "../assets/js/home-scene/uniform-cache.mjs?v=light-20261225";
import {
  createLightInstallations,
  darkness,
  deskLevel,
  lineIrradiance,
  MAX_LINES,
  MAX_POINTS,
  rgbColor,
  roomLightSources,
  SCHEDULES,
  windowLevel,
} from "../assets/js/home-scene/light-installations.mjs";
import { PRACTICAL_SCHEDULES, sleepWindow } from "../assets/js/home-scene/warm-practicals.mjs";

const v = (x, y, z) => new THREE.Vector3(x, y, z);

// Brute-force midpoint quadrature of the Lambertian integral the closed form evaluates.
function numeric(p, n, a, b, steps = 200000) {
  const d = b.clone().sub(a);
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const x = a
      .clone()
      .addScaledVector(d, (i + 0.5) / steps)
      .sub(p);
    const r = x.length();
    sum += Math.max(0, n.dot(x)) / (r * r * r);
  }
  return (sum * d.length()) / steps;
}

test("the closed-form line irradiance matches brute-force integration, including across the horizon", () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let k = 0; k < 40; k++) {
    const p = v(random(), random(), random());
    const n = v(random(), random(), random()).normalize();
    const a = v(random() * 3, random() * 3 + 2, random() * 3);
    const b = v(random() * 3, random() * 3 + 2, random() * 3);
    const exact = lineIrradiance(p, n, a, b);
    const brute = numeric(p, n, a, b);
    assert.ok(Math.abs(exact - brute) <= 1e-3 * Math.max(1, brute), `${exact} vs ${brute}`);
  }
});

test("strip endpoints stay symmetric and finite from grazing incidence through contact", () => {
  const p = v(0, 0, 0),
    up = v(0, 1, 0);
  for (const h of [0.001, 0.009, 0.015, 0.052, 0.6]) {
    const a = v(-3.2, h, 0),
      b = v(0.74, h, 0);
    const exact = (0.74 / Math.hypot(0.74, h) + 3.2 / Math.hypot(3.2, h)) / h;
    for (const [start, end] of [
      [a, b],
      [b, a],
    ]) {
      const result = lineIrradiance(p, up, start, end);
      assert.ok(Math.abs(result / exact - 1) < 1e-10);
      const n = v(0.15, 1, 0).normalize();
      assert.ok(Math.abs(lineIrradiance(p, n, start, end) - lineIrradiance(p, n, end, start)) < 1e-8);
    }
  }
  // Collinear rays on one side of the eye have a finite inverse-square integral.
  const one = v(0, 1, 0),
    three = v(0, 3, 0);
  assert.ok(Math.abs(lineIrradiance(p, up, one, three) - 2 / 3) < 1e-12);
  assert.equal(lineIrradiance(p, up, one, one), 0);
  for (const h of [0, 1e-12, 1e-6, 0.0001, 0.00099]) {
    for (const n of [up, v(1, 0, 0), v(0.2, 1, 0).normalize()]) {
      const result = lineIrradiance(p, n, v(-3, h, 0), v(2, h, 0));
      assert.ok(Number.isFinite(result) && result >= 0 && result <= 2000);
    }
  }
});

test("a long line overhead approaches the infinite-line irradiance 2I/h", () => {
  const h = 2.4;
  const e = lineIrradiance(v(0, 0, 0), v(0, 1, 0), v(-400, h, 0), v(400, h, 0));
  assert.ok(Math.abs(e - 2 / h) < 1e-3, e);
  // Below the surface's horizon nothing arrives.
  assert.equal(lineIrradiance(v(0, 0, 0), v(0, 1, 0), v(-1, -1, 0), v(1, -1, 0)), 0);
});

test("schedule windows fade in and out and wrap past midnight", () => {
  assert.equal(windowLevel(12 * 60, 16 * 60, 23 * 60 + 30, 20), 0);
  assert.equal(windowLevel(20 * 60, 16 * 60, 23 * 60 + 30, 20), 1);
  assert.ok(Math.abs(windowLevel(16 * 60 + 10, 16 * 60, 23 * 60 + 30, 20) - 0.5) < 1e-9);
  assert.equal(windowLevel(1 * 60, 23 * 60, 3 * 60, 10), 1);
  assert.equal(windowLevel(4 * 60, 23 * 60, 3 * 60, 10), 0);
  assert.deepEqual(darkness(0.9), { outside: 0, inside: 0 });
  assert.deepEqual(darkness(0), { outside: 1, inside: 1 });
});

test("installations switch at different times of day", () => {
  const night = darkness(0.02),
    day = darkness(0.9);
  const level = (id, minute, dark, activity = "lounge") => SCHEDULES[id]({ minute, dark, activity });
  // The festoon lights the evening terrace and is off by day and after half past eleven.
  assert.equal(level("festoon", 13 * 60, day), 0);
  assert.equal(level("festoon", 21 * 60, night), 1);
  assert.equal(level("festoon", 1 * 60, night), 0);
  // The fire burns from half past seven to quarter to eleven.
  assert.equal(level("fire", 20 * 60 + 30, night), 1);
  assert.equal(level("fire", 23 * 60 + 30, night), 0);
  // Step lights stay on low all night, and the pool light is full for the soak, even in daylight.
  assert.equal(level("steps", 3 * 60, night), 0.45);
  assert.equal(level("pool", 18 * 60 + 20, day, "soak"), 1);
  // Late coding keeps the soffit glowing after its evening window.
  assert.equal(level("soffit", 1 * 60, night, "coding"), 0.35);
  assert.equal(level("pendant", 13 * 60, day, "lunch"), 0.65, "the sheltered dining table has daylight meal task light");
  const sheltered = { minute: 13 * 60, dark: day, activity: "reading", sheltered: true };
  assert.ok(SCHEDULES.pendant(sheltered) > 0, "the deeply recessed table remains readable between meals");
  assert.ok(SCHEDULES.dining(sheltered) > 0);
  assert.ok(SCHEDULES.soffit(sheltered) > 0, "the rear wall retains its concealed guide wash in daylight");
  assert.equal(level("pendant", 20 * 60, night, "dinner"), 1);
  assert.equal(level("libraryHearth", 20 * 60, night, "coding"), 0.75);
  assert.equal(level("libraryHearth", 13 * 60, day, "reading"), 0);
  assert.equal(SCHEDULES.libraryHearth({ dark: darkness(0.95), visit: "study" }), 0.55);
});

test("a gym visit uses the existing workout pendants and leaves unrelated spaces and idle hours unchanged", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const lights = createLightInstallations(manifest);
  const floor = v(8.8, 0.003, 7.5),
    board = v(7.25, 1.55, 8.965);
  const fixtures = lights.lines
    .filter((source) => source.id === "gym")
    .map((source) => ({
      a: source.a.toArray(),
      b: source.b.toArray(),
      intensity: source.intensity,
    }));
  try {
    lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "study" });
    assert.equal(lights.levels.gym, 0);
    assert.equal(lights.irradianceAt(floor, v(0, 1, 0), "gym").r, 0);
    lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "gym" });
    assert.equal(lights.levels.gym, 0.65);
    assert.ok(lights.irradianceAt(floor, v(0, 1, 0), "gym").r > 0);
    assert.ok(lights.irradianceAt(board, v(0, 0, -1), "gym").r > 0);
    assert.equal(lights.irradianceAt(v(0, 1, 8), v(0, 1, 0), "gym").r, 0, "gym light stays within its receiver");
    assert.deepEqual(
      lights.lines
        .filter((source) => source.id === "gym")
        .map((source) => ({ a: source.a.toArray(), b: source.b.toArray(), intensity: source.intensity })),
      fixtures
    );
    for (const daylight of [0, 0.3, 0.95]) {
      const dark = darkness(daylight);
      assert.equal(SCHEDULES.gym({ dark, activity: "workout" }), Math.max(0.65, dark.inside));
      assert.equal(SCHEDULES.gym({ dark, activity: "reading", visit: "gym" }), 0.65 * (1 - dark.inside));
      assert.equal(SCHEDULES.gym({ dark, activity: "reading", visit: "study" }), 0);
      assert.equal(SCHEDULES.boxing({ dark, activity: "bagwork", visit: "outside" }), Math.max(0.38, dark.inside));
    }
    lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "outside" });
    assert.equal(lights.levels.gym, 0);
    assert.ok(lights.root.children.every((object) => !object.isLight));
  } finally {
    lights.dispose();
  }
});

test("the study window shelf lights the books at supper without reaching the grill or staying on overnight", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const lights = createLightInstallations(manifest);
  const before = createLightInstallations({
    ...manifest,
    installationLines: manifest.installationLines.filter((line) => line.id !== "window-books"),
  });
  try {
    const change = (at, group) => {
      const up = v(0, 1, 0);
      return lights.irradianceAt(at, up, group).r - before.irradianceAt(at, up, group).r;
    };
    for (const [minute, daylight, lit] of [
      [912, 0.85, false],
      [1188, 0, true],
      [40, 0, false],
    ]) {
      for (const rig of [before, lights]) rig.update({ minute, daylight, activity: "reading", visit: "study" });
      for (const group of ["library", "exterior"]) {
        const books = change(v(-11.671, 1.4, -0.21), group);
        const seat = change(v(-11.6, 0.476, -0.31), group);
        if (lit) {
          assert.ok(books > seat && seat > 0, "books take the main light and the cushion gets a little");
        } else {
          assert.equal(books, 0);
          assert.equal(seat, 0);
        }
        assert.equal(change(v(-11.69, 0.943, -1.46), group), 0, "outside the fixed screen");
        assert.equal(change(v(-11.49, 1.3, 0.8), group), 0, "beyond the closed bookcase");
      }
    }
  } finally {
    lights.dispose();
    before.dispose();
  }
});

test("the private reading light welcomes a visit and rests outside the occupied room", () => {
  const day = darkness(0.95),
    night = darkness(0);
  assert.equal(SCHEDULES.privateReading({ dark: day, visit: "library-upper" }), 0.65);
  assert.equal(SCHEDULES.privateReading({ dark: night, visit: "library-upper" }), 1);
  assert.equal(SCHEDULES.privateReading({ dark: day, visit: "study" }), 0);
  assert.equal(SCHEDULES.privateReading({ dark: night, visit: "study" }), 0.16);
});

test("entrance fixtures light only their authored foyer without adding native lights", () => {
  const lights = createLightInstallations({
    interiorLights: {
      region: { min: [-5, -0.5, -4.5], max: [0, 5, 5] },
      entrance: {
        positions: [
          [-2.8, 2.05, 8.1],
          [3.42, 4.6, 8.3],
        ],
        region: { min: [-3.6, -0.2, 7.3], max: [4.6, 5.3, 9.6] },
      },
    },
  });
  lights.update({ minute: 13 * 60, daylight: 0.95, activity: "reading" });
  assert.equal(lights.levels.entrance, 0.6, "the windowless stair hall stays lit by day");
  assert.equal(lights.points.filter((p) => p.id === "entrance").length, 2);
  assert.ok(lights.points.length <= MAX_POINTS);
  assert.ok(lights.irradianceAt(v(-2.8, 1, 8.1)).r > 0);
  assert.equal(lights.irradianceAt(v(0, 1, 0)).r, 0, "the foyer never leaks light through the rear wall");
  assert.ok(lights.root.children.every((object) => !object.isLight));
  lights.dispose();
});

const bathroom = (id, floor, setback = 0) => ({
  id,
  lightRegion: { min: [-8.25, floor, 1.85 + setback], max: [-4.4, floor + 2.35, 6.1 + setback] },
  lighting: {
    lines: [
      { id: "mirror", a: [-8.1, floor + 1.95, 3.1 + setback], b: [-8.1, floor + 1.95, 4.2 + setback], intensity: 0.55 },
      { id: "shower", a: [-7.9, floor + 2.2, 2.05 + setback], b: [-6.8, floor + 2.2, 2.05 + setback], intensity: 0.35 },
    ],
  },
});

test("bathroom transport sources share authored cove positions and line energy with the direct lights", () => {
  const config = { rooms: [bathroom("bath-living", 0), bathroom("bath-bedroom", 2.6)] };
  const sources = roomLightSources(config),
    lights = createLightInstallations(config);
  assert.equal(sources.length, 4);
  for (const [index, source] of sources.entries()) {
    const room = config.rooms[Math.floor(index / 2)],
      line = room.lighting.lines[index % 2];
    assert.deepEqual(
      source.position,
      line.a.map((value, axis) => (value + line.b[axis]) / 2)
    );
    assert.equal(source.region.min[1], room.lightRegion.min[1] - 0.05);
    assert.equal(source.region.max[1], room.lightRegion.max[1] + 0.05);
    assert.equal(source.light, undefined, "these are cached transport channels, not native lights");
  }
  lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "bath-living" });
  const powers = lights.indirectPowers();
  for (let index = 0; index < 2; index++) {
    const line = config.rooms[0].lighting.lines[index],
      length = Math.hypot(...line.a.map((value, axis) => value - line.b[axis]));
    assert.ok(Math.abs(powers[index] - line.intensity * length * 0.75) < 1e-12);
  }
  assert.deepEqual(powers.slice(2), [0, 0]);
  lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "bath-bedroom" });
  assert.deepEqual(lights.indirectPowers().slice(0, 2), [0, 0]);
  assert.deepEqual(lights.indirectPowers().slice(2), powers.slice(0, 2));
  lights.dispose();
});

test("garden fixtures retain direct illumination without empty out-of-cage transport channels", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const sources = roomLightSources(manifest);
  const fixtures = [...manifest.installationLines, ...manifest.installationPoints].filter((fixture) => fixture.id.startsWith("garden-path-"));
  // The pavilion's brow light went with the pavilion when the stair hall was opened to the sky.
  assert.equal(fixtures.length, 4);
  const lights = createLightInstallations(manifest);
  lights.update({ minute: 1200, daylight: 0, activity: "reading", visit: "outside" });
  for (const fixture of fixtures) {
    assert.equal(fixture.transport, false);
    assert.ok(!sources.some((source) => source.id === `installation:${fixture.id}`));
    const receiver = fixture.position ? [...fixture.position] : fixture.a.map((value, axis) => (value + fixture.b[axis]) / 2);
    receiver[1] -= 0.15;
    const group = manifest.installationReceivers.groups.garden ? "garden" : "exterior";
    assert.ok(lights.irradianceAt(v(...receiver), v(0, 1, 0), group).r > 0, fixture.id);
  }
  lights.dispose();
});

test("Draco-rounded floors retain direct bathroom cove light without lighting the storey gap", () => {
  const lights = createLightInstallations({ rooms: [bathroom("bath-living", 0), bathroom("bath-bedroom", 2.6)] });
  const up = v(0, 1, 0),
    lower = v(-6.3, -0.0000196509, 4),
    upper = v(-6.3, 2.5999805927, 4);
  lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "bath-living" });
  assert.ok(lights.irradianceAt(lower, up).r > 0.01, "the delivered ground floor falls within the 5 cm receiver tolerance");
  assert.equal(lights.irradianceAt(upper, up).r, 0);
  assert.equal(lights.irradianceAt(v(-6.3, -0.051, 4), up).r, 0);
  assert.equal(lights.irradianceAt(v(-6.3, 2.48, 4), up).r, 0, "the tolerance cannot bridge the two storeys");
  lights.update({ minute: 720, daylight: 0.95, activity: "reading", visit: "bath-bedroom" });
  assert.ok(lights.irradianceAt(upper, up).r > 0.01);
  assert.equal(lights.irradianceAt(lower, up).r, 0);
  lights.dispose();
});

test("two authored visits to the same tall library share its actual book-wall coves", () => {
  const room = bathroom("library", 0);
  room.lighting.visits = ["study", "library"];
  const lights = createLightInstallations({ rooms: [room] });
  try {
    for (const visit of ["study", "library"]) {
      lights.update({ minute: 920, daylight: 0.95, activity: "work", visit });
      assert.equal(lights.levels["room:library"], 0.75);
      assert.ok(lights.irradianceAt(v(-7.3, 1, 3), v(0, 1, 0)).r > 0);
    }
    lights.update({ minute: 920, daylight: 0.95, activity: "work", visit: "outside" });
    assert.equal(lights.levels["room:library"], 0);
  } finally {
    lights.dispose();
  }
});

test("bathroom mirror and shower lights fit the shader budget and follow each room's own visit", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const setback = manifest.retreat?.setbackMetres || 0;
  manifest.rooms = [
    ...manifest.rooms.filter((room) => !room.id.startsWith("bath-")),
    bathroom("bath-living", 0, setback),
    bathroom("bath-bedroom", 2.6, setback),
  ];
  const lights = createLightInstallations(manifest);
  assert.equal(lights.lines.filter((line) => line.room?.startsWith("bath-")).length, 4);
  for (const pack of Object.values(lights.evidence().receiverPacks)) assert.ok(pack.lines <= MAX_LINES && pack.points <= MAX_POINTS);
  assert.ok(lights.root.children.every((object) => !object.isLight));
  const root = new THREE.Group(),
    fixtures = [];
  for (const id of ["bath-living", "bath-bedroom"]) {
    const material = new THREE.MeshStandardMaterial({ emissive: 0xffddaa, emissiveIntensity: 2 });
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(), material);
    fixture.userData.roomLight = id;
    if (manifest.installationReceivers) fixture.userData.installationGroup = id;
    root.add(fixture);
    fixtures.push(fixture);
  }
  lights.bindModel(root);
  lights.update({ minute: 12 * 60, daylight: 0.95, activity: "reading", visit: "bath-living" });
  assert.equal(lights.levels["room:bath-living"], 0.75, "a sheltered bathroom has useful daytime task light");
  assert.equal(lights.levels["room:bath-bedroom"], 0);
  assert.equal(fixtures[0].material.emissiveIntensity, 1.5);
  assert.equal(fixtures[1].material.emissiveIntensity, 0);
  for (const [id, floor] of [
    ["bath-living", 0],
    ["bath-bedroom", 2.6],
  ]) {
    for (const line of lights.lines.filter((line) => line.id === `room:${id}`)) {
      const index = manifest.installationReceivers ? lights.evidence().receiverPacks[id].sources.indexOf(line.source) : lights.lines.indexOf(line);
      assert.equal(line.region.min.y, floor);
      assert.equal(line.region.max.y, floor + 2.35);
      const material = lights.bindMaterial(fixtures[id === "bath-living" ? 0 : 1].material);
      const shader = {
        uniforms: {},
        vertexShader: "#include <common>\n#include <project_vertex>",
        fragmentShader: "#include <common>\n#include <aomap_fragment>",
      };
      material.onBeforeCompile(shader, {});
      const energy = shader.uniforms.installLineColor.value.slice(index * 3, index * 3 + 3);
      assert.equal(
        energy.some((value) => value > 0),
        id === "bath-living"
      );
    }
  }
  lights.update({ minute: 23 * 60, daylight: 0, activity: "sleep", visit: "bath-bedroom" });
  assert.equal(lights.levels["room:bath-living"], 0.26);
  assert.equal(lights.levels["room:bath-bedroom"], 1);
  assert.equal(fixtures[0].material.emissiveIntensity, 0.52);
  assert.equal(fixtures[1].material.emissiveIntensity, 2);
  root.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  lights.dispose();
});

test("invalid or over-budget bathroom lighting fails before a fixture can be silently dropped", () => {
  const overBudget = { rooms: Array.from({ length: 10 }, (_, index) => bathroom(`extra-${index}`, index * 2.6)) };
  assert.throws(() => createLightInstallations(overBudget), /capacity exceeded: 21\/18 lines/);
  const invalid = bathroom("bath-living", 0);
  invalid.lighting.lines[0].b = [...invalid.lighting.lines[0].a];
  assert.throws(() => createLightInstallations({ rooms: [invalid] }), /Empty line light for bath-living/);
  delete invalid.lightRegion;
  assert.throws(() => createLightInstallations({ rooms: [invalid] }), /Invalid light region for bath-living/);
});

test("the dining saucers and kitchen task light welcome a daytime visitor outside Sirui's meal schedule", () => {
  const lights = createLightInstallations({
    interiorLights: {
      region: { min: [-5.15, -0.5, -4.45], max: [-0.2, 5.4, 4.75] },
      dining: [
        [-2.4, 1.49, 3.05],
        [-1.3, 1.49, 3.05],
      ],
    },
  });
  lights.update({ minute: 13 * 60 + 20, daylight: 0.95, activity: "reading", visit: "study" });
  assert.equal(lights.levels.dining, 0);
  assert.equal(lights.irradianceAt(v(-1.85, 0.74, 3.05)).r, 0);
  lights.update({ minute: 13 * 60 + 20, daylight: 0.95, activity: "reading", visit: "kitchen" });
  assert.equal(lights.levels.dining, 0.65);
  assert.equal(lights.levels.downlights, 0.55);
  assert.ok(lights.irradianceAt(v(-1.85, 0.74, 3.05)).r > 1);
  assert.equal(lights.irradianceAt(v(-1.85, 0.74, 5.5)).r, 0);
  lights.dispose();
});

test("the bedside lamp wakes Sirui, lights the last minutes before sleep, and is a night light between", () => {
  const schedule = [
    [0, "coding"],
    [180, "sleep"],
    [690, "breakfast"],
  ];
  const window = sleepWindow(schedule);
  assert.deepEqual(window, { bed: 180, wake: 690 });
  const lamp = (minute) => PRACTICAL_SCHEDULES.sleep({ minute, ...window });
  assert.equal(lamp(170), 1);
  assert.equal(lamp(300), 0.04);
  assert.ok(lamp(675) > 0.2 && lamp(675) < 0.5);
  assert.ok(lamp(689) > lamp(675));
  assert.equal(lamp(700), 1);
  assert.equal(lamp(900), 0);
  assert.equal(PRACTICAL_SCHEDULES.study({ activity: "coding" }), 1);
  assert.equal(PRACTICAL_SCHEDULES.study({ activity: "lounge" }), 0.3);
});

test("the suspended fire lights the sofa after dusk without reaching upstairs or into the kitchen", () => {
  const config = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const lights = createLightInstallations(config);
  const other = createLightInstallations({ ...config, furniture: config.furniture.filter((entry) => entry.id !== "living-fireplace") });
  const fire = lights.points.find((source) => source.id === "livingHearth");
  const anchor = config.furniture.find((entry) => entry.id === "living-fireplace").position;
  assert.deepEqual(fire.position.toArray(), [anchor[0], anchor[1] + 0.64, anchor[2]]);
  const seat = v(0.1, 0.65, 8.61);
  const difference = (position, receiver) => lights.irradianceAt(position, null, receiver).sub(other.irradianceAt(position, null, receiver));
  for (const rig of [lights, other]) rig.update({ minute: 1320, daylight: 0, activity: "lounge" });
  const glow = difference(seat, "living");
  assert.ok(glow.r > glow.g && glow.g > glow.b && glow.b > 0);
  assert.equal(difference(v(0.1, 3, 8.61), "upper").r, 0);
  assert.equal(difference(v(-3.95, 0.6, 5.26), "living").r, 0);
  for (const rig of [lights, other]) rig.update({ minute: 720, daylight: 1, activity: "work" });
  assert.equal(difference(seat, "living").r, 0);
  lights.dispose();
  other.dispose();
});

test("the installations read the terrace from the manifest and report their levels", () => {
  const config = {
    terrace: {
      festoon: {
        points: [
          [-5, 2.6, -7],
          [-2.6, 2.5, -7.4],
          [0.4, 2.5, -7.1],
          [5, 2.6, -4.6],
        ],
        sag: 0.32,
        bulbs: [],
      },
      fire: [-3.95, 0.38, -6.1],
    },
    navigation: {
      stairs: [
        [-2.1, 0, 4.65],
        [-1.87, 0.17, 4.65],
        [1.77, 2.6, 4.65],
        [2.35, 2.6, 4.65],
        [2.35, 2.6, 3.94],
      ],
    },
  };
  const lights = createLightInstallations(config);
  assert.equal(lights.lines.filter((l) => l.id === "festoon").length, 6);
  assert.ok(lights.lines.length <= 10 && lights.points.length <= 4);
  const evening = lights.update({ minute: 21 * 60, daylight: 0.02, activity: "lounge" });
  assert.equal(evening.festoon, 1);
  assert.equal(lights.uniforms.installActive.value, 1);
  const sent = [];
  const gl = { uniform3fv: (_, values) => sent.push(Array.from(values)) };
  const lamp = {};
  installUniformCache(gl);
  gl.uniform3fv(lamp, lights.uniforms.installLineColor.value);
  gl.uniform3fv(lamp, lights.uniforms.installLineColor.value);
  const noon = lights.update({ minute: 12 * 60, daylight: 0.95, activity: "reading" });
  gl.uniform3fv(lamp, lights.uniforms.installLineColor.value);
  assert.equal(sent.length, 2);
  assert.ok(sent[0].some((x) => x > 0));
  assert.ok(sent[1].every((x) => x === 0));
  assert.ok(Object.values(noon).every((level) => level === 0));
  assert.equal(lights.uniforms.installActive.value, 0);
  lights.dispose();
});

test("the office's RGB drifts through the hues only while the scene moves, and its screens sleep away from the desk", () => {
  assert.notEqual(rgbColor(0).getHexString(), rgbColor(12).getHexString());
  assert.equal(rgbColor(0).getHexString(), rgbColor(48).getHexString(), "one turn of the hue wheel every 48 s");
  assert.equal(deskLevel("work"), 1);
  assert.equal(deskLevel("coding"), 1);
  assert.equal(deskLevel("sleep"), 0.25);
  const lights = createLightInstallations({ terrace: {}, navigation: { stairs: [] } });
  const glow = new THREE.MeshStandardMaterial({ name: "pc rgb glow", emissive: 0xffffff, emissiveIntensity: 3 });
  const screen = new THREE.MeshStandardMaterial({ name: "monitor screen glass", emissive: 0x112233, emissiveIntensity: 1 });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), glow), new THREE.Mesh(new THREE.BoxGeometry(), screen));
  lights.bindModel(root);
  lights.update({ minute: 23 * 60, daylight: 0, activity: "sleep" });
  assert.equal(glow.emissiveIntensity, 0.75);
  assert.equal(screen.emissiveIntensity, 0.25);
  lights.update({ minute: 16 * 60, daylight: 0.9, activity: "work" });
  assert.equal(glow.emissiveIntensity, 3);
  assert.equal(lights.uniforms.installActive.value, 0, "the screens never wake the installations' shader term by day");
  const before = glow.emissive.getHexString();
  assert.equal(lights.tick(20, false), false, "a still keeps its hue");
  assert.equal(glow.emissive.getHexString(), before);
  assert.equal(lights.tick(20, true), true);
  assert.notEqual(glow.emissive.getHexString(), before);
  lights.dispose();
});

test("only the washi globe softens at the edges and transmits daylight between evening visits", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
  const lights = createLightInstallations(manifest);
  const globe = new THREE.MeshStandardMaterial({ name: "washi lantern paper", emissive: 0xffcc88, emissiveIntensity: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ name: "brass" });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(), globe);
  try {
    lights.bindModel(mesh);
    const paper = lights.bindMaterial(mesh.material);
    const housing = lights.bindMaterial(brass);
    assert.notEqual(paper.customProgramCacheKey(), housing.customProgramCacheKey());
    for (const material of [paper, housing]) {
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
      material.onBeforeCompile(shader);
      assert.equal(shader.fragmentShader.includes("float paperFacing"), material === paper);
    }
    const level = (daylight, activity) => {
      lights.update({ minute: daylight ? 720 : 1190, daylight, activity });
      return paper.emissiveIntensity;
    };
    const day = level(1, "work");
    const dim = level(0, "work");
    const bright = level(0, "lounge");
    assert.ok(day > 0 && day < dim && dim < bright);
    assert.equal(level(1, "lounge"), day);
  } finally {
    lights.dispose();
    mesh.geometry.dispose();
    globe.dispose();
    brass.dispose();
  }
});

test("the dining lantern, the kitchen's downlights and its shelf line follow the meals and fit the shader's arrays", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
  const lights = createLightInstallations(manifest);
  for (const pack of Object.values(lights.evidence().receiverPacks)) assert.ok(pack.lines <= MAX_LINES && pack.points <= MAX_POINTS);
  const interior = manifest.interiorLights;
  if (!interior) return lights.dispose();
  assert.equal(lights.points.filter((p) => p.id === "pendant").length, 1);
  assert.equal(lights.points.filter((p) => p.id === "downlights").length, interior.downlights.length + interior.vault.length);
  assert.equal(lights.lines.filter((l) => l.id === "shelf").length, 1);
  const lantern = new THREE.MeshStandardMaterial({ name: "dining lantern paper", emissive: 0xffcc88, emissiveIntensity: 1 });
  const diffuser = new THREE.MeshStandardMaterial({ name: "downlight diffuser", emissive: 0xffeedd, emissiveIntensity: 1 });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), lantern), new THREE.Mesh(new THREE.BoxGeometry(), diffuser));
  lights.bindModel(root);
  const dinner = lights.update({ minute: 19 * 60 + 30, daylight: 0.02, activity: "dinner" });
  assert.equal(dinner.pendant, 1);
  assert.equal(dinner.downlights, 1);
  assert.ok(lantern.emissiveIntensity > 1 && diffuser.emissiveIntensity > 1);
  // A downlight is cone-limited and points down; the lantern is isotropic. The cones are a flat vec4
  // array (four floats per point).
  const coneOf = (id) => {
    const group = manifest.installationReceivers ? "living" : null;
    const at =
      (group
        ? lights.evidence().receiverPacks[group].sources.slice(lights.evidence().receiverPacks[group].lines).indexOf(id)
        : lights.points.findIndex((p) => p.id === id)) * 4;
    const material = lights.bindMaterial(new THREE.MeshStandardMaterial(), group);
    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <project_vertex>",
      fragmentShader: "#include <common>\n#include <aomap_fragment>",
    };
    material.onBeforeCompile(shader, {});
    const value = Array.from(shader.uniforms.installPointCone.value.subarray(at, at + 4));
    material.dispose();
    return value;
  };
  const cone = coneOf("downlights");
  assert.deepEqual(cone.slice(0, 3), [0, -1, 0]);
  assert.ok(cone[3] > 0.5 && cone[3] < 1);
  assert.equal(coneOf("pendant")[3], 0);
  // Lunch lights the working kitchen; the deeper retreat retains a dim dining pendant between
  // meals while the unused cooking downlights remain off.
  assert.ok(lights.update({ minute: 14 * 60 + 10, daylight: 0.9, activity: "lunch" }).downlights >= 0.55);
  const afternoon = lights.update({ minute: 16 * 60, daylight: 0.9, activity: "work" });
  assert.equal(afternoon.pendant, manifest.retreat?.version ? 0.22 : 0);
  assert.equal(afternoon.downlights, 0);
  lights.dispose();
});
