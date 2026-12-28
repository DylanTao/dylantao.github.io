import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PerspectiveCamera, Vector3 } from "../assets/js/three.module.min.js";
import { activityPose, COFFEE_TIMELINE } from "../assets/js/home-scene/activities.mjs";
import {
  HOUR_SHOTS,
  SHOT_DISSOLVE_METRES,
  breakfastOrbit,
  easeShot,
  hourShotFor,
  lookAngles,
  roomArrival,
  sampleShotMove,
  shotShape,
  shotTransition,
  wantsHourShot,
} from "../assets/js/home-scene/hour-shots.mjs";
import { resolveRoutine } from "../assets/js/home-scene/routine.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url), "utf8"));
const WIDE = 1920 / 1080,
  PHONE = 390 / 844;
const drawings = ["realistic", "paint", "thermal", "silkscreen", "field-guide", "pencil", "cosmic"];
// A La Jolla date and minute, as the visitor's clock would show it.
const at = (date, minute) => {
  const hours = String(Math.floor(minute / 60)).padStart(2, "0"),
    minutes = String(minute % 60).padStart(2, "0");
  return new Date(`${date}T${hours}:${minutes}:00-08:00`);
};

test("the bath, library and bedroom have separate visitor orbits, clear of their foreground screens", () => {
  for (const id of ["onsen", "library", "sleep"]) {
    if (id !== "onsen") assert.equal(roomArrival(id, id), null);
    const { target, radius, pitch, yaw, fov } = roomArrival(id, "study");
    const z = target[2] + radius * Math.cos(pitch) * Math.cos(yaw);
    if (id === "onsen") assert.ok(z > 9.4 && z < 10, "past the divider, before the bath");
    if (id === "library") assert.ok(z > 0.4 && z < 1, "look in from the doorway");
    if (id === "sleep") assert.ok(z > 3.9, "inside the curtains");
    assert.ok(radius >= 1.6 && fov <= 75);
  }
  assert.equal(roomArrival("study", "library"), null);
  assert.equal(roomArrival("onsen", "onsen"), roomArrival("onsen", "study"));
  for (const id of ["lounge", "gym"]) {
    const resident = roomArrival(id, id);
    assert.ok(resident.radius < manifest.rooms.find((r) => r.id === id).camera.radius);
    assert.equal(roomArrival(id, "library"), null);
  }
});

// He walks the kitchen at breakfast and the gym in training (December 8, F9): a fixed shot lost him
// there, so those keep their room views (which follow him) and every other slot has a shot.
const MOVING = new Set(["breakfast", "workout"]);
test("the moving breakfast orbit covers both walks and the worktop on a narrow screen", () => {
  const kitchen = manifest.rooms.find((r) => r.id === "kitchen");
  const coffee = manifest.equipment.coffee;
  // 80 degrees is the portrait cap. The taller screen has the least
  // horizontal room. Sample both routes, including the return of the cup.
  const camera = new PerspectiveCamera(80, 390 / 1000, 0.05, 100);
  let previous;
  for (let tick = 0; tick <= COFFEE_TIMELINE.back * 10; tick++) {
    const t = tick / 10;
    if (t > COFFEE_TIMELINE.table && t < COFFEE_TIMELINE.foodEnd) continue;
    const { position, phase } = activityPose("coffee", t, manifest.equipment, kitchen);
    const { target, yaw, pitch, radius } = breakfastOrbit(coffee, position);
    assert.ok(radius > 1.4 && radius < 4.1);
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - pitch, yaw).add(new Vector3(...target));
    if (previous) assert.ok(previous.distanceTo(camera.position) < 0.1, "camera jump at " + t);
    previous = camera.position.clone();
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    const project = (point) => new Vector3(...point).project(camera);
    const [x, y, z] = position;
    const head = project([x, y + 1.55, z]);
    const foot = project(position);
    assert.ok(Math.abs(head.x) < 0.65 && head.y < 0.78 && foot.y > -0.8 && head.z < 1, phase + " at " + t);
    if (phase === "grind" || phase === "pick up" || phase === "set down") {
      const prop = project(phase === "grind" ? coffee.grinder : coffee.cup);
      assert.ok(Math.abs(prop.x) < 0.82 && Math.abs(prop.y) < 0.55);
      assert.ok((prop.x - head.x) * 195 > 37, "the work clears the head at " + t);
    }
  }
});

test("the portrait study separates the two wrists and keeps the head and shoes clear of the controls", () => {
  // World-space landmarks sampled in the seated typing and reading poses.
  // The image comparison also checks for occlusion by the lamp and chair.
  const typing = [
    [-11.105, 0.924, 4.72],
    [-11.105, 0.926, 4.98],
  ];
  const reading = [
    [-11.12, 1, 4.69],
    [-11.12, 1, 5.01],
  ];
  for (const id of ["coding", "work", "reading"]) {
    for (const look of drawings)
      for (const height of [844, 1000]) {
        const { eye, target, fov } = hourShotFor({ id, room: "study" }, 390 / height, { look });
        const camera = new PerspectiveCamera(fov, 390 / height, 0.05, 100);
        camera.position.set(...eye);
        camera.lookAt(...target);
        camera.updateMatrixWorld();
        const project = (point) => {
          const { x, y, z } = new Vector3(...point).project(camera);
          assert.ok(z > -1 && z < 1 && Math.abs(x) < 0.84 && Math.abs(y) < 0.68, id + " at " + height);
          return [(1 + x) * 195, ((1 - y) * height) / 2];
        };
        const head = project([-10.76, 1.15, 4.85]);
        project([-11.187, 0.286, 4.74]);
        project([-11.187, 0.286, 4.96]);
        const [near, far] = (id === "reading" ? reading : typing).map(project);
        assert.ok(near[1] - far[1] > 22, "both hands read separately");
        assert.ok(Math.min(near[0], far[0]) - head[0] > 60, "the action clears the profile");
      }
  }
});

test("each drawing keeps the right hour, room and caption while a different composition can be chosen", () => {
  for (const [id, entry] of Object.entries(HOUR_SHOTS)) {
    const routine = { id: id.split(":")[0], room: entry.room === "outside" ? "sleep" : entry.room };
    for (const aspect of [WIDE, PHONE]) {
      const base = hourShotFor(routine, aspect);
      for (const look of drawings) {
        const camera = hourShotFor(routine, aspect, { look });
        assert.equal(camera.id, id);
        assert.equal(camera.room, entry.room);
        assert.equal(camera.caption, base.caption);
        assert.equal(camera.look, look);
        assert.ok(camera.fov >= 24 && camera.fov <= 70);
        assert.ok(Math.abs(lookAngles(camera).pitch) < 0.9);
        if (id === "sleep") assert.ok(camera.eye[2] < -10);
        const source = entry.looks?.[look]?.[base.shape] ?? entry[base.shape];
        assert.deepEqual(camera.target, source.target);
        assert.notEqual(camera.target, source.target);
        assert.notEqual(camera.eye, source.eye);
        if (look === "thermal" && aspect === WIDE) assert.notDeepEqual(camera.target, base.target, id);
      }
    }
  }
});

test("every still slot of the weekday and the weekend has a composed shot of the room he is in, wide and tall", () => {
  for (const [date, schedule] of [
    ["2026-12-07", manifest.weekday],
    ["2026-12-05", manifest.weekend],
  ]) {
    for (const [start] of schedule) {
      for (const minute of [start, start + 20]) {
        const routine = resolveRoutine(manifest, at(date, minute));
        for (const aspect of [WIDE, PHONE]) {
          const shot = hourShotFor(routine, aspect);
          if (MOVING.has(routine.id)) {
            assert.equal(shot, null, `${routine.id} keeps the view that follows him`);
            continue;
          }
          assert.ok(shot, `${date} ${minute} ${routine.id} has a shot`);
          assert.equal(shot.shape, aspect < 1 ? "tall" : "wide");
          if (shot.room !== "outside") assert.equal(shot.room, routine.room, `${routine.id} is shown where he is`);
        }
      }
    }
  }
});

test("the minute chooses the activity's shot and the screen's shape chooses its version", () => {
  const desk = resolveRoutine(manifest, at("2026-12-07", 15 * 60 + 30));
  assert.equal(desk.id, "work");
  const wide = hourShotFor(desk, WIDE),
    tall = hourShotFor(desk, PHONE);
  assert.equal(wide.id, "work");
  assert.deepEqual(wide.eye, HOUR_SHOTS.work.wide.eye);
  assert.deepEqual(tall.eye, HOUR_SHOTS.work.tall.eye);
  assert.equal(tall.fov, HOUR_SHOTS.work.tall.fov);
  const bath = resolveRoutine(manifest, at("2026-12-07", 20 * 60 + 5));
  assert.equal(hourShotFor(bath, WIDE).id, "soak");
  // The returned camera is a copy: changing it never edits the table.
  wide.eye[0] = 99;
  assert.notEqual(HOUR_SHOTS.work.wide.eye[0], 99);
  assert.equal(shotShape(1), "wide");
  assert.equal(shotShape(0.75), "tall");
  assert.equal(shotShape(0), "wide");
});

test("asleep, at night and in the morning, he is shown as the house he sleeps in, never a bed close up", () => {
  for (const minute of [3 * 60 + 30, 9 * 60]) {
    const shot = hourShotFor(resolveRoutine(manifest, at("2026-12-07", minute)), WIDE);
    assert.equal(shot.id, "sleep");
    assert.equal(shot.room, "outside");
    assert.ok(shot.eye[2] < -10, "from the water");
  }
});

test("a station in another room, or an activity without a shot, keeps the card's own framing", () => {
  assert.equal(hourShotFor({ id: "lounge", room: "gym", minute: 1300, dateKey: "2026-12-07" }, WIDE), null);
  // The whiskey on the library loveseat has a shot of its own.
  const whiskey = hourShotFor(resolveRoutine(manifest, at("2026-12-07", 21 * 60 + 50)), WIDE);
  assert.equal(whiskey.id, "lounge:library");
  assert.equal(whiskey.room, "library");
  assert.equal(hourShotFor({ id: "unknown", room: "study" }, WIDE), null);
  assert.equal(hourShotFor(null, WIDE), null);
});

test("full screen travels only when the visitor has made no choice of their own", () => {
  const untouched = { following: true, followClock: true, visit: false, walking: false, focused: false, lab: false };
  assert.equal(wantsHourShot(untouched), true);
  for (const own of [
    { following: false }, // a room, a destination, a time or an activity of their choosing
    { followClock: false }, // a drag, a zoom or a pan
    { visit: true },
    { walking: true },
    { focused: true },
    { lab: true },
  ])
    assert.equal(wantsHourShot({ ...untouched, ...own }), false, JSON.stringify(own));
});

test("the move eases in and out without overshoot, and keeps the subject between its two aims", () => {
  assert.equal(easeShot(0), 0);
  assert.equal(easeShot(1), 1);
  assert.equal(easeShot(0.5), 0.5);
  let previous = 0;
  for (let t = 0.01; t <= 1; t += 0.01) {
    const k = easeShot(t);
    assert.ok(k >= previous && k <= 1, "monotonic, never past the end");
    previous = k;
  }
  assert.ok(easeShot(0.05) < 0.01 && easeShot(0.95) > 0.99, "gentle at both ends");
  const from = { eye: [0, 2, 0], target: [0, 1, 5], fov: 40 },
    to = { eye: [2, 1.6, 1], target: [1, 1, 5], fov: 50 };
  assert.deepEqual(sampleShotMove(from, to, 0), from);
  assert.deepEqual(sampleShotMove(from, to, 1), to);
  const middle = sampleShotMove(from, to, 0.5);
  assert.deepEqual(middle.eye, [1, 1.8, 0.5]);
  assert.equal(middle.fov, 45);
});

test("near views move, far, turned round or walled-off views dissolve, a still motion preference cuts", () => {
  const from = { eye: [0, 2, 0], target: [0, 1, 5], fov: 40 };
  assert.equal(shotTransition(from, { eye: [1, 1.7, 1], target: [0.5, 1, 5], fov: 45 }), "move");
  assert.equal(shotTransition(from, { eye: [SHOT_DISSOLVE_METRES + 1, 2, 0], target: [10, 1, 5], fov: 45 }), "dissolve");
  assert.equal(shotTransition(from, { eye: [0, 2, 6], target: [0, 1, 0], fov: 45 }), "dissolve");
  assert.equal(shotTransition(from, { eye: [1, 1.7, 1], target: [0.5, 1, 5], fov: 45 }, { blocked: true }), "dissolve");
  assert.equal(shotTransition(from, { eye: [SHOT_DISSOLVE_METRES + 1, 2, 0], target: [10, 1, 5], fov: 45 }, { still: true }), "cut");
});

test("every authored shot is level, looks at something in front of it and uses a lens the scene allows", () => {
  for (const [id, entry] of Object.entries(HOUR_SHOTS)) {
    for (const shape of ["wide", "tall"]) {
      const view = entry[shape];
      assert.ok(view, `${id} ${shape}`);
      assert.ok(view.eye.every(Number.isFinite) && view.target.every(Number.isFinite));
      assert.ok(view.fov >= 24 && view.fov <= 75, `${id} ${shape} lens ${view.fov}`);
      const { pitch } = lookAngles(view);
      assert.ok(Math.abs(pitch) < 0.9, `${id} ${shape} is not looking straight up or down`);
      assert.ok(Math.hypot(...view.eye.map((v, i) => v - view.target[i])) > 0.5);
    }
  }
});
