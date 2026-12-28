import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createThermalSpan,
  directionToOct,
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
} from "../assets/js/home-scene/deferred/thermal-physics.mjs";
import { thermalSurface } from "../assets/js/home-scene/deferred/thermal-world.mjs";
import { createThermalField } from "../assets/js/home-scene/deferred/thermal-field.mjs";

test("thermal auto-range, viewfinder and pointer use the same displaced waterline", () => {
  const printSubmerged = { value: false };
  const tDepth = { value: null };
  const field = createThermalField({ printUniforms: { printSubmerged, tDepth } });
  const passes = [];
  const renderer = {
    getRenderTarget: () => null,
    setRenderTarget() {},
    getContext: () => ({}),
    render(mesh) {
      passes.push([mesh.material.name, mesh.material.uniforms.printSubmerged.value]);
      if (mesh.material.uniforms.tDepth) assert.equal(mesh.material.uniforms.tDepth, tDepth);
    },
    readRenderTargetPixels() {},
  };
  for (const below of [false, true, false]) {
    printSubmerged.value = below;
    field.draw(renderer, { still: true });
    field.temperatureAt(renderer, 10, 16, 32, 32);
    assert.deepEqual(passes.splice(0), [
      ["Thermal camera · meter", below],
      ["Thermal camera · registered temperature plates", below],
      ["Thermal camera · meter", below],
    ]);
  }
  field.dispose();
});

test("a print cools fast at first, then slowly, and never warms", () => {
  const hold = 60;
  const curve = [0, 30, 60, 120, 300, 900].map((t) => printCooling(t, hold));
  assert.equal(curve[0], 1);
  for (let i = 1; i < curve.length; i++) assert.ok(curve[i] < curve[i - 1], `cools between ${i - 1} and ${i}`);
  // The first minute takes more than the next: the curve flattens.
  assert.ok(curve[0] - curve[2] > curve[2] - curve[3]);
  // A minute after he left, still clearly warm; an hour after, nearly gone.
  assert.ok(printCooling(60, 240) > 0.6);
  assert.ok(printCooling(3600, 240) < 0.05);
  // A duvet holds far longer than stone.
  assert.ok(printCooling(300, 600) > 4 * printCooling(300, 12));
});

test("a lamp's fitting lags its switch and holds warmth after it is turned off", () => {
  const on = Array(60).fill(1);
  assert.ok(Math.abs(laggedLevel(on, 3) - 1) < 1e-6, "a lamp on for an hour is at full heat");
  // Switched off two minutes ago after an hour on.
  const off = [0, 0, ...Array(58).fill(1)];
  const warm = laggedLevel(off, 3);
  assert.ok(warm > 0.4 && warm < 0.6, `two minutes after: ${warm}`);
  const later = [...Array(15).fill(0), ...Array(45).fill(1)];
  assert.ok(laggedLevel(later, 3) < 0.01);
  // The fraction of the current minute counts.
  assert.ok(laggedLevel([1, ...Array(59).fill(0)], 3, 0.5) < laggedLevel([1, ...Array(59).fill(0)], 3, 1));
});

test("stays group the routine's minutes and become prints that cool with age", () => {
  // Minutes ago 0..9: coding now for 3 minutes, before that 7 minutes on the sofa.
  const history = [
    ...Array(3).fill({ id: "coding", clip: "typing", room: "study", key: "coding|study" }),
    ...Array(7).fill({ id: "lounge", clip: "drink", room: "lounge", key: "lounge|lounge" }),
  ];
  const list = stays(history);
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].from, list[0].to, list[1].from, list[1].to], [3, 0, 10, 3]);
  const marks = routineMarks(list, () => ({ position: [0, 0, 0] }), { fraction: 0.5 });
  const sofa = marks.find((mark) => mark.id.startsWith("lounge"));
  const desk = marks.find((mark) => mark.id.startsWith("coding"));
  assert.equal(desk.age, 0, "he is still at the desk");
  assert.equal(sofa.age, 150, "he got up two and a half minutes ago");
  assert.ok(sofa.charge > desk.charge, "seven minutes warm a seat more than three");
});

test("footprints alternate feet along the walk and the oldest are dropped", () => {
  const points = [
    [0, 0, 0],
    [10, 0, 0],
  ];
  const prints = footprints(points, [0, 10], 6, { speed: 1, stride: 0.5, maxAge: 4 });
  assert.ok(prints.length > 4);
  assert.ok(prints.every((p) => p.age >= 0 && p.age <= 4));
  const sides = prints.map((p) => Math.sign(p.position[2]));
  assert.ok(sides.includes(1) && sides.includes(-1));
  assert.ok(prints[0].age <= prints.at(-1).age, "newest first");
});

test("the strongest nearby sources and prints are chosen", () => {
  const sources = [
    { id: "far", centre: [50, 0, 0], radius: 0.3, power: 30 },
    { id: "fire", centre: [2, 0, 0], radius: 0.4, power: 30 },
    { id: "lamp", centre: [1, 1, 0], radius: 0.3, power: 5 },
    { id: "off", centre: [0, 0, 0], radius: 0.3, power: 0 },
  ];
  assert.deepEqual(
    rankSources(sources, [0, 1, 0], [1, 0, 0], 2).map((s) => s.id),
    ["fire", "lamp"]
  );
  const marks = [
    { id: "old", position: [0, 0, 0], peak: 9, age: 3600, hold: 60 },
    { id: "new", position: [0, 0, 0], peak: 9, age: 10, hold: 60 },
  ];
  assert.deepEqual(
    rankMarks(marks, [0, 0, 0], 4).map((m) => m.id),
    ["new"]
  );
});

test("sight maps are made nearest and strongest first, and a source waits for its map", () => {
  const sources = [
    { id: "fire", centre: [2, 0, 0], radius: 0.4, power: 30, sight: true },
    { id: "lamp", centre: [1, 1, 0], radius: 0.3, power: 5, sight: true },
    { id: "glass", centre: [0.5, 0, 0], radius: 0.5, power: -2, sight: false },
    { id: "off-near", centre: [0, 0, 1], radius: 0.3, power: 0, sight: true },
    { id: "off-far", centre: [30, 0, 0], radius: 0.3, power: 0, sight: true },
  ];
  const ranked = rankSources(sources, [0, 1, 0], [1, 0, 0], Infinity);
  // The view's ranking first (without the glass, which needs no map), then the rest, nearest first.
  assert.deepEqual(
    sightOrder(ranked, sources, [0, 1, 0]).map((s) => s.id),
    ["fire", "lamp", "off-near", "off-far"]
  );
  // Before the fire's map is made, the slot goes to what can be drawn: never the fire without walls.
  const made = new Set(["lamp"]);
  assert.deepEqual(
    drawable(ranked, (s) => made.has(s.id), 2).map((s) => s.id),
    ["lamp", "glass"]
  );
  made.add("fire");
  assert.deepEqual(
    drawable(ranked, (s) => made.has(s.id), 2).map((s) => s.id),
    ["fire", "lamp"]
  );
  // It joins over about 0.3 s, from nothing, smoothly, to full. A map made before the look was
  // shown is dated -Infinity, so its age is Infinity: at full at once.
  assert.equal(joinWeight(0), 0);
  assert.ok(joinWeight(0.1) > 0 && joinWeight(0.1) < joinWeight(0.2) && joinWeight(0.2) < 1);
  assert.equal(joinWeight(0.3), 1);
  assert.equal(joinWeight(0 - -Infinity), 1);
});

test("the camera's span follows the picture, lets the hottest clip and does not pump", () => {
  const span = createThermalSpan();
  const room = Array.from({ length: 500 }, (_, i) => 19 + (i % 50) / 10);
  const fire = [...room, ...Array(8).fill(400)];
  span.read(fire);
  span.step(0, true);
  assert.ok(span.level < 19.2 && span.level > 18, `level ${span.level}`);
  assert.ok(span.span < 12, `a small fire does not flatten the room: span ${span.span}`);
  // A flat wall: the span keeps its minimum.
  span.read(Array(200).fill(21));
  span.step(0, true);
  assert.ok(span.span >= 6);
  // Moving from a hot view to a cool one: monotone, settled within about a second.
  const hot = Array.from({ length: 500 }, (_, i) => 25 + (i % 100) / 5);
  const cool = Array.from({ length: 500 }, (_, i) => 18 + (i % 100) / 25);
  span.read(hot);
  span.step(0, true);
  span.read(cool);
  const levels = [];
  for (let i = 0; i < 60; i++) {
    span.step(1 / 60);
    levels.push(span.level);
  }
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1e-9, "no overshoot");
  assert.ok(Math.abs(levels.at(-1) - span.target[0]) < 0.3, "settled within a second");
});

test("octahedral sight directions round-trip", () => {
  for (const d of [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 0],
    [0.3, -0.5, -0.81],
    [-0.6, 0.2, 0.77],
  ]) {
    const n = Math.hypot(...d);
    const unit = d.map((v) => v / n);
    const back = octToDirection(...directionToOct(unit));
    unit.forEach((v, i) => assert.ok(Math.abs(back[i] - v) < 1e-6, `${unit} -> ${back}`));
  }
});

test("materials: heated water is absolute, glass reflects, seats hold prints by what they are", () => {
  const surface = (objectName, materialName, extra = {}) => thermalSurface({ name: objectName, ...extra }, { name: materialName });
  assert.equal(surface("onsen_water", "onsen turquoise").absolute, true);
  assert.equal(surface("core_infinity_water", "infinity pool water").temperature[0], 27);
  assert.ok(surface("x", "facade low-iron glass").temperature[2] < 0.5);
  assert.ok(surface("sleep_duvet_empty", "sage textile").hold > surface("chair", "bar saddle leather").hold);
  assert.ok(surface("chair", "bar saddle leather").hold > surface("floor", "pale oak").hold);
  assert.ok(surface("floor", "pale oak").hold > surface("slab", "warm cut stone").hold);
  assert.equal(surface("study__monitor_screen_glass", "monitor screen glass").channel, "desk");
  // The tea garden's set (tea-set.mjs): hot tea, a warm pot and cups, while the garden is lit for tea.
  assert.deepEqual(surface("tea-garden-tea-1", "steeped tea"), { temperature: [38, 0, 0.96], hold: 12, channel: "tea" });
  assert.equal(surface("tea-garden-kyusu", "kyusu stoneware ceramic").channel, "tea");
  assert.equal(surface("tea-garden-yunomi-1", "celadon yunomi ceramic").channel, "tea");
  assert.equal(surface("tea-garden-tray", "oiled walnut tray").hold, 60);
  assert.ok(
    surface("HarborSeal_skin_1", "Harbor seal coat", { isSkinnedMesh: true }).temperature[0] <
      surface("Sirui", "skin", { isSkinnedMesh: true }).temperature[0]
  );
});

test("the deferred modules import the shared modules by the same URLs as the controller", () => {
  const controller = readFileSync(new URL("../assets/js/home-scene/controller.mjs", import.meta.url), "utf8");
  const field = readFileSync(new URL("../assets/js/home-scene/deferred/thermal-field.mjs", import.meta.url), "utf8");
  for (const [, path] of field.matchAll(/from "\.\.\/([a-z-]+\.mjs[^"]*)"/g)) {
    const name = path.split("?")[0];
    const used = controller.match(new RegExp(`from "\\./(${name.replace(/[.]/g, "\\.")}[^"]*)"`));
    if (used) assert.equal(path, used[1], `${name} is fetched once`);
  }
});
