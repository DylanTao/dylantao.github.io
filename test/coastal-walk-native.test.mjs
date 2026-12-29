import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { BODY, createWalkField, surfaceId, walkKind, WATER_BLOCK } from "../assets/js/home-scene/colliders.mjs";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { createCliffLift } from "../assets/js/home-scene/cliff-lift.mjs";
import { stepFlight } from "../assets/js/home-scene/walk-flight.mjs";
import { nextWalkDestinationStep, planWalkDestination, TAP_WALK } from "../assets/js/home-scene/walk-destination.mjs";
import { findWalkStart, onWorkoutLawn, onArrivalStair, roomAt, spawnPlan, walkFieldBounds } from "../assets/js/home-scene/walk-controls.mjs";

const modelBase = process.env.COASTAL_MODELS_ROOT
  ? pathToFileURL(`${resolve(process.env.COASTAL_MODELS_ROOT)}/`)
  : new URL("../assets/models/home/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", modelBase)));
let delivered;
async function deliveredField() {
  return (delivered ??= buildField(manifest.walk.region));
}

async function buildField(bounds) {
  const field = createWalkField(bounds);
  const files = [manifest.shell, manifest.coast, ...manifest.rooms.map((room) => room.file), manifest.flora, manifest.hinterland?.file].filter(
    Boolean
  );
  for (const file of files) {
    const root = await nativeHouseGeometry(file, manifest, modelBase);
    // Full screen commonly opens from an interior cutaway. Hide the actual native roof nodes as
    // the controller does, then prove their static triangles still carry a visitor outside.
    root.traverse((object) => {
      if (object.userData.caveRoof) object.visible = false;
    });
    root.traverse((object) => {
      const kind = walkKind(object, root);
      if (!kind) return;
      field.addGeometry({
        material: surfaceId(object, object.material),
        positions: object.geometry.attributes.position.array,
        index: object.geometry.index?.array || null,
        matrix: object.matrixWorld.elements,
        extrude: kind === "water" ? WATER_BLOCK : 0,
      });
    });
  }
  return field;
}

test("the Workout garden name follows turf on the outdoor floor and leaves the patio unnamed", async () => {
  const field = await deliveredField();
  const plan = spawnPlan(manifest, { room: "gym" }, { destination: "garden", entrance: false });
  const hit = findWalkStart(manifest, field, plan);
  assert.ok(hit);
  const lawn = { ...hit, grounded: true, wet: false };
  assert.equal(roomAt(manifest, hit.x, hit.z, hit.foot), "outside");
  assert.equal(onWorkoutLawn(lawn, field), true);
  assert.equal(onWorkoutLawn({ ...lawn, x: 3.12, z: -3.05, foot: 0.05 }, field), false);
  assert.equal(onWorkoutLawn({ ...lawn, grounded: false }, field), false);
  assert.equal(onWorkoutLawn({ ...lawn, wet: true }, field), false);
  assert.equal(onWorkoutLawn(lawn, { supportMaterial: () => "stone" }), false);
  assert.equal(onWorkoutLawn({ ...lawn, foot: 6 }, { supportMaterial: () => "grass" }), false);
});

test("Walk here finds support inside each selected room even across the shared study and library floor", async () => {
  const field = await deliveredField();
  for (const { id } of manifest.rooms) {
    const plan = spawnPlan(manifest, { room: id }, { destination: id, entrance: false });
    const hit = findWalkStart(manifest, field, plan);
    assert.ok(hit, id);
    assert.equal(roomAt(manifest, hit.x, hit.z, hit.foot), id, id);
  }
});

test("Walk here leaves room for a first step from the room orbit", async (t) => {
  const field = await deliveredField();
  const stride = 2 * BODY.radius;
  let approaches = 0;
  for (const { id, target } of manifest.rooms) {
    // A default view plus sixteen bearings. Repeat the strict placement that
    // the Rooms menu requests even when it starts from an orbit.
    let minimum = Infinity;
    for (let i = -1; i < 16; i++) {
      const theta = (i * Math.PI) / 8;
      const camera = i < 0 ? null : [target[0] + Math.sin(theta), target[1], target[2] + Math.cos(theta)];
      const plan = spawnPlan(manifest, { room: id, camera }, { destination: id, entrance: false });
      // Authored single positions follow their own approach routes below.
      if (!plan.look || plan.candidates.length === 1) continue;
      approaches++;
      const start = findWalkStart(manifest, field, { ...plan, strict: true });
      const label = `${id} bearing ${i}`;
      assert.ok(start, label);
      assert.equal(roomAt(manifest, start.x, start.z, start.foot), id, label);
      const yaw = Math.atan2(target[0] - start.x, target[2] - start.z);
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw);
      let state = start;
      for (let step = 0; step < 16; step++) {
        state = field.move(state.x, state.z, state.foot, (stride * dx) / 16, (stride * dz) / 16);
      }
      const progress = (state.x - start.x) * dx + (state.z - start.z) * dz;
      minimum = Math.min(minimum, progress);
      assert.ok(progress >= 0.9 * stride && progress <= 1.1 * stride, `${label} travelled ${progress} m along the intended heading`);
    }
    if (Number.isFinite(minimum)) t.diagnostic(`${id}: minimum first step ${minimum.toFixed(3)} m`);
  }
  assert.ok(approaches >= 8 * 17, "exercise every orbit-derived room, including the onsen");
});

test("a tight room keeps its first safe stand and fixed arrivals never take a trial step", () => {
  const field = {
    findStand: (x, z, foot) => ({ x, z, foot }),
    move: (x, z, foot) => ({ x, z, foot, moved: 0, blocked: true }),
  };
  const plan = {
    floor: 0,
    look: [0, 1, 0],
    candidates: [
      [1, 2],
      [3, 4],
    ],
    strict: true,
  };
  const first = { x: 1, z: 2, foot: 0 };
  assert.deepEqual(findWalkStart(manifest, field, plan), first);
  field.move = () => assert.fail("do not shift a standing view or an authored single entry");
  assert.deepEqual(findWalkStart(manifest, field, { ...plan, candidates: [[1, 2]] }), first);
  assert.deepEqual(findWalkStart(manifest, field, { ...plan, look: undefined, yaw: 0 }), first);
});

// Follow only by horizontal motion. The expected authored Y is an assertion, never an override:
// every actual foot elevation comes from native delivered triangles through the runtime solver.
function traverse(field, route, { floorTolerance = 0.2, observe } = {}) {
  const first = route[0],
    start = field.findStand(first[0], first[2], first[1], {
      reach: 0.15,
      tolerance: 0.08,
    });
  assert.ok(start, `native arrival support at ${JSON.stringify(first)}`);
  observe?.(start);
  let state = start,
    travelled = 0,
    maximumRise = 0;
  for (const target of route.slice(1)) {
    let remaining = Math.hypot(target[0] - state.x, target[2] - state.z);
    for (let step = 0; remaining > 0.035 && step < 800; step++) {
      const distance = Math.min(0.035, remaining),
        before = state,
        next = field.move(
          state.x,
          state.z,
          state.foot,
          ((target[0] - state.x) * distance) / remaining,
          ((target[2] - state.z) * distance) / remaining
        );
      maximumRise = Math.max(maximumRise, Math.abs(next.foot - before.foot));
      travelled += next.moved;
      state = next;
      observe?.(state);
      assert.ok(next.moved > 1e-5, `native route blocked before ${JSON.stringify(target)} at ${JSON.stringify(state)}`);
      remaining = Math.hypot(target[0] - state.x, target[2] - state.z);
    }
    assert.ok(remaining <= 0.035, `native route reached ${JSON.stringify(target)}, remaining ${remaining}`);
    assert.ok(Math.abs(state.foot - target[1]) < floorTolerance, `native support ${state.foot} matches authored floor ${target[1]}`);
  }
  assert.ok(maximumRise <= BODY.maxStep + 0.015, `no vertical teleport: largest native step ${maximumRise}`);
  return { state, travelled, maximumRise };
}

// The inland migration changes where native stair openings and retaining faces
// sit. Find a genuine top-surface journey around them rather than carrying an
// obsolete straight line across a new shaft. Every edge is the runtime capsule
// solver; a route cannot descend through the house to satisfy a rooftop check.
function roofJourney(field, from, to) {
  const step = 0.2;
  const start = field.findStand(from[0], from[2], from[1], {
    reach: 0.08,
    tolerance: 0.08,
  });
  assert.ok(start, "roof search starts at the actual current support");
  const queue = [{ state: start, ix: 0, iz: 0, parent: null }],
    seen = new Set(["0,0"]);
  for (let cursor = 0; cursor < queue.length && cursor < 18000; cursor++) {
    const node = queue[cursor],
      state = node.state;
    if (Math.hypot(state.x - to[0], state.z - to[2]) < 0.3) {
      const final = field.move(state.x, state.z, state.foot, to[0] - state.x, to[2] - state.z);
      if (Math.hypot(final.x - to[0], final.z - to[2]) < 0.02 && Math.abs(final.foot - to[1]) < 0.1) {
        const points = [[final.x, final.foot, final.z]];
        for (let at = node; at; at = at.parent) points.push([at.state.x, at.state.foot, at.state.z]);
        return points.reverse();
      }
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ix = node.ix + dx,
        iz = node.iz + dz,
        key = `${ix},${iz}`;
      if (seen.has(key)) continue;
      const x = start.x + ix * step,
        z = start.z + iz * step;
      if (x < -14 || x > 14 || z < 3 || z >= field.bounds.max[2] - step) continue;
      const next = field.move(state.x, state.z, state.foot, x - state.x, z - state.z);
      if (Math.hypot(next.x - x, next.z - z) > 0.015 || next.foot < 6.5 || next.foot > 12) continue;
      seen.add(key);
      queue.push({ state: next, ix, iz, parent: node });
    }
  }
  throw Error(`No genuine rooftop capsule journey to ${JSON.stringify(to)} after ${queue.length} native states`);
}

function walkRooms(field, route) {
  const rooms = [];
  const walk = traverse(field, route, {
    observe({ x, z, foot }) {
      const last = rooms.at(-1);
      const room = roomAt(manifest, x, z, foot, last);
      if (room !== last) rooms.push(room);
    },
  });
  return { ...walk, rooms };
}

test("the delivered main entrance continuously descends into the living floor and climbs back outside", async (t) => {
  assert.equal(manifest.entrance.floor, 0, "the main door enters the shared living floor");
  const route = manifest.walk.mainEntryRoute;
  assert.ok(route?.length >= 50, "the complete curved descent and actual lower foyer circulation are authored");
  assert.deepEqual(route[0], manifest.walk.start.position, "Walk starts at the top of its actual main-entry route");
  const [arrival, next] = route,
    dx = next[0] - arrival[0],
    dz = next[2] - arrival[2],
    yaw = manifest.walk.start.yaw,
    forwardDot = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.hypot(dx, dz);
  assert.ok(forwardDot > 0.99, `Walk arrival faces down its public descent: forward dot ${forwardDot}`);
  const field = await deliveredField(),
    inward = walkRooms(field, route),
    outward = walkRooms(field, [...route].reverse());
  assert.deepEqual(inward.rooms, ["outside", "lounge"]);
  assert.deepEqual(outward.rooms, ["lounge", "outside"]);
  const planLength = route.slice(1).reduce((sum, point, i) => sum + Math.hypot(point[0] - route[i][0], point[2] - route[i][2]), 0);
  assert.ok(
    Math.abs(inward.travelled - planLength) < 0.3 && Math.abs(outward.travelled - planLength) < 0.3,
    "both walks cover the actual complete, shorter curved route"
  );
  assert.ok(Math.abs(inward.state.foot) < 0.08, "inside at the shared living floor");
  assert.ok(Math.abs(outward.state.foot - manifest.entrance.top) < 0.08, "outside on the actual clifftop portal");
  t.diagnostic(JSON.stringify({ inward, outward, field: field.evidence() }));
});

test("the public patio destination starts on dry delivered paving rather than the pool floor", async () => {
  const field = await deliveredField();
  const plan = spawnPlan(manifest, { room: "outside", routineRoom: "study" }, { entrance: false });
  const stood = plan.candidates.map(([x, z]) => field.findStand(x, z, plan.floor, { reach: 0.45 })).find(Boolean);
  assert.ok(stood, "a real capsule fits on the patio");
  assert.ok(Math.abs(stood.foot) < 0.1, `dry paving, not the submerged basin: ${JSON.stringify(stood)}`);
  const arrival = traverse(field, [[stood.x, stood.foot, stood.z], ...manifest.retreat.patioRoute.slice(0, 3).reverse()]);
  assert.ok(arrival.travelled > 5, "the dry start connects to the living floor through the real facade opening");
});

test("the study patio door joins the whole dry promenade and returns without squeezing behind old furniture", async (t) => {
  const field = await deliveredField();
  const { studyRoute: route, cookRoute } = manifest.retreat.patioCirculation;
  const outward = traverse(field, route);
  const inward = traverse(field, [...route].reverse());
  // This is a usable promenade, rather than the former 0.74m slot behind an
  // orphan bistro chair. Test the actual solid triangles with a generous body:
  // the dry cross-terrace lane must admit a full 1.2m diameter in both directions.
  const generous = { ...BODY, radius: 0.6 };
  for (const z of [2.7]) {
    for (let x = -7.4; x < 2.7; x += 0.1) {
      const resolved = field.resolve(x, z, 0, generous);
      assert.ok(resolved.clear && Math.hypot(resolved.x - x, resolved.z - z) < 0.015, `real 1.2m promenade is clear at ${x.toFixed(2)},${z}`);
      for (const dx of [-0.1, 0.1]) {
        const step = field.move(x, z, 0, dx, 0, generous);
        assert.ok(Math.abs(step.x - (x + dx)) < 0.02, `the generous body moves along the actual promenade at ${x.toFixed(2)}`);
      }
    }
  }
  const branch = route.findIndex((point) => point.every((value, axis) => value === cookRoute[0][axis]));
  assert.ok(branch > 0, "the actual cook aisle branches from the measured approach");
  const cooking = [...route.slice(0, branch), ...cookRoute];
  const cookOut = traverse(field, cooking);
  const cookBack = traverse(field, [...cooking].reverse());
  for (const journey of [outward, cookOut]) {
    const { x, z, foot } = journey.state;
    assert.equal(roomAt(manifest, x, z, foot), "outside");
    assert.ok(x < -8.5 && z < -2.2, "the visitor reached the study-side terrace");
  }
  for (const journey of [inward, cookBack]) {
    const { x, z, foot } = journey.state;
    assert.equal(roomAt(manifest, x, z, foot), "study");
  }
  t.diagnostic(JSON.stringify({ route, outward, inward, cooking, cookOut, cookBack }));
});

test("the stair hall's landing door joins the upper floor in both directions", async (t) => {
  // One stair (Sirui, October 24): from the living aisle through the pivot door, up the hall's
  // first flight to its landing, and through the landing's pocket door onto the upper floor.
  const route = [...manifest.navigation.lowerStairApproach, ...manifest.navigation.stairs];
  assert.equal(manifest.privateEntrance, undefined, "the private onsen spiral is retired");
  assert.equal(route.at(-1)[1], 2.6, "the house stair ends on the upper floor");
  const field = await deliveredField();
  const inward = walkRooms(field, route),
    outward = walkRooms(field, [...route].reverse());
  assert.deepEqual(inward.rooms, ["lounge", "library-upper"]);
  assert.deepEqual(outward.rooms.slice(-2), ["library-upper", "lounge"], "the side route leaves the upper aisle and returns to the stair");
  assert.ok(!outward.rooms.includes("bath-living"));
  assert.equal(onArrivalStair(manifest, 0.195, 19.38, 2.6), true);
  assert.equal(onArrivalStair(manifest, 2.65, 19.38, 2.6), false);
  assert.equal(onArrivalStair(manifest, 0.195, 14.1, 2.6), false, "living floor above the stair");
  assert.equal(onArrivalStair(manifest, 0.195, 14.1, 0), true, "lower passage");
  t.diagnostic(JSON.stringify({ inward, outward }));
});

test("the clifftop walking field extends beyond the entrance over real terrain", async (t) => {
  assert.ok(manifest.walk.region.max[2] >= 30 && manifest.walk.region.min[0] <= -15, "room to walk around the entrance");
  const field = await deliveredField(),
    points = [manifest.walk.start.position];
  const start = manifest.walk.start;
  const [x0, , z0] = start.position;
  // B leaves the north edge of the plinth, skirts its east cheek, then follows the natural ridge.
  // The former pavilion had a different opening and reached the hill on its west side.
  const terrain = manifest.entrance.straightDescent
    ? [
        [x0 + 3.9, z0 + 1.44],
        [x0 + 3.9, z0 - 0.2],
        [x0 + 3.9, 25.0],
      ]
    : [
        [x0 - Math.sin(start.yaw) * 1.8, z0 - Math.cos(start.yaw) * 1.8],
        [3.42, 25],
        [0, 25],
        [-3, 25],
        [-3, 24.2],
      ];
  for (const [x, z] of terrain) {
    const foot = field.floorBelow(x, z, 12);
    assert.ok(Number.isFinite(foot), `real native clifftop support at ${x}, ${z}`);
    points.push([x, foot, z]);
  }
  const outward = traverse(field, points);
  assert.ok(outward.travelled > 10, "the clifftop is more than the door's landing");
  const inward = traverse(field, [...points].reverse());
  t.diagnostic(JSON.stringify({ inward, outward }));
});

test("the hidden cutaway roof remains real clifftop support while crossing the dwelling and returning", async (t) => {
  const field = await deliveredField();
  // These points are above the dwelling itself, unlike the inland terrain loop. Without the
  // retained roof triangles they incorrectly stand on the upper floor or have no support at all.
  const setback = manifest.retreat.setbackMetres;
  const rooftop = [
    [0, setback],
    [0, 6 + setback],
    [-2, 3 + setback],
  ];
  for (const [x, z] of rooftop) {
    const foot = field.floorBelow(x, z, 12);
    assert.ok(foot > 6.5 && foot < 12, `actual sandstone roof support at ${x}, ${z}: ${foot}`);
  }
  const points = [manifest.walk.start.position];
  for (const [x, z] of rooftop) {
    const foot = field.floorBelow(x, z, 12);
    assert.ok(Number.isFinite(foot), `native support on roof route at ${x}, ${z}`);
    points.push(...roofJourney(field, points.at(-1), [x, foot, z]).slice(1));
  }
  const outward = traverse(field, points),
    inward = traverse(field, [...points].reverse());
  assert.ok(outward.travelled > 30 && inward.travelled > 30, "crossed the actual house roof and returned through continuous native supports");
  t.diagnostic(
    JSON.stringify({
      inward,
      outward,
      supports: rooftop.map(([x, z]) => ({
        x,
        z,
        foot: field.floorBelow(x, z, 12),
      })),
    })
  );
});

test("the delivered lift boards across the jamb and protects the unoccupied well at each stop", async () => {
  const field = await deliveredField();
  const lift = createCliffLift(manifest.cliffLift);
  const stand = ([x, height, z]) => {
    const pad = field.findStand(x, z, height, { reach: 0, tolerance: 0.1 });
    return pad && [pad.x, pad.foot, pad.z];
  };
  const place = (point) => {
    const floor = stand(point);
    assert.ok(floor, `real landing support at ${point}`);
    return { x: floor[0], foot: floor[1], z: floor[2], grounded: true, wet: false, vy: 0 };
  };
  const pose = ({ x, foot, z, grounded, wet }) => ({ active: true, position: [x, foot, z], grounded, wet });
  function step(state, motion) {
    lift.update(1 / 60);
    const owned = lift.constrain(pose(state), motion, stand);
    if (owned) {
      [state.x, state.foot, state.z] = owned.position;
      state.grounded = true;
      state.vy = 0;
    } else stepFlight(state, field, { dt: 1 / 60, ...motion, dynamic: lift.gateBarriers });
  }

  const upper = place([-11.8, 0.001, -9.03]);
  for (let i = 0; i < 65; i++) step(upper, { dx: -0.022 });
  assert.ok(lift.boarded, "a capsule 29 cm off centre still fits the real 1.08 m aperture");
  assert.ok(lift.requestRide(pose(upper), stand));
  for (let i = 0; i < 600 && lift.boarded; i++) {
    step(upper, {});
    assert.ok(upper.grounded);
    if (lift.evidence().phase === "travelling") assert.equal(upper.foot, lift.evidence().position[1]);
  }
  assert.equal(lift.evidence().stop, "beach");
  assert.ok(!lift.boarded && upper.z < -10.6 && Math.abs(upper.foot + 6.45) < 0.005);

  // The empty upper gate remains a full-body obstacle on a running jump.
  const leftBehind = place([-12.18, 0.001, -9.32]);
  for (let i = 0; i < 80; i++) {
    step(leftBehind, { dx: -0.05, jump: i === 0 });
    assert.ok(leftBehind.x > -12.67 && leftBehind.foot >= -0.02);
  }

  for (let i = 0; i < 65; i++) step(upper, { dz: 0.022 });
  assert.ok(lift.boarded && lift.requestRide(pose(upper), stand));
  for (let i = 0; i < 600 && lift.boarded; i++) step(upper, {});
  assert.equal(lift.evidence().stop, "top");
  assert.ok(!lift.boarded && upper.x > -12.2 && Math.abs(upper.foot) < 0.005);

  const lowerEmpty = place([-13.51, -6.45, -10.86]);
  for (let i = 0; i < 80; i++) {
    step(lowerEmpty, { dz: 0.035, jump: i === 0 });
    assert.ok(lowerEmpty.z < -10.3 && lowerEmpty.foot >= -6.47);
  }
});

test("the upper lift opens onto a walkable turn to the fire terrace", async () => {
  const field = await deliveredField();
  const [x, z] = manifest.cliffLift.center;
  const floor = manifest.cliffLift.stops.top.height;
  const route = [
    [x + manifest.cliffLift.size[0] / 2 + 0.56, floor, z],
    [-10.875, floor, z],
    [-10.875, floor, -10.04],
    [-10.875, floor, -10.65],
  ];
  for (const path of [route, [...route].reverse()]) {
    const crossing = traverse(field, path);
    assert.ok(crossing.travelled > 2.45);
    assert.ok(crossing.maximumRise < 0.025);
  }
});

test("the gym capsule walks through the diagonal garden opening and returns on the real sill", async () => {
  const field = await deliveredField();
  const route = [
    [9.077, 0.025, 3.608],
    [8.75, 0.032, 3.168],
    [8.33, 0.012, 2.602],
  ];
  for (const points of [route, [...route].reverse()]) {
    const crossing = traverse(field, points);
    assert.ok(crossing.travelled > 1.18);
    assert.ok(crossing.maximumRise < 0.055);
  }
});

test(
  "the supper gallery stair connects the lower patio to the dining aisle in both directions",
  { skip: !manifest.walk.places?.["supper-gallery"] },
  async () => {
    const field = await deliveredField();
    const height = manifest.walk.places["supper-gallery"].position[1];
    const stairX = -7.73;
    const treads = Array.from({ length: 18 }, (_, i) => [stairX, (height * (i + 1)) / 18, -(5.34 + 0.28 * (i + 0.5))]);
    const patio = [stairX, 0.001, -4.18];
    const upperTurn = [stairX, height, -10.68];
    const westTurn = [-9.87, height, -10.68];
    const dining = [-9.87, height, -7.83];
    const route = [patio, ...treads, upperTurn, westTurn, dining];
    const galleryRoom = manifest.walk.places["supper-gallery"].room;
    assert.equal(galleryRoom, "study");
    for (const [x, foot, z] of treads) {
      assert.equal(roomAt(manifest, x, z, foot, "sleep"), galleryRoom, `gallery at height ${foot}`);
    }
    assert.equal(roomAt(manifest, stairX, -7.72, 0), "outside", "lower floor under the ninth tread");
    assert.equal(roomAt(manifest, dining[0], dining[2], 0), "outside", "listening room below the table keeps its parent");
    assert.equal(roomAt(manifest, -8.48, -7.72, height / 2), "sleep", "outside the stair width the nearest room still applies");
    for (const points of [route, [...route].reverse()]) {
      const rooms = [];
      const crossing = traverse(field, points, {
        floorTolerance: 0.025,
        observe({ x, z, foot }) {
          const next = roomAt(manifest, x, z, foot, rooms.at(-1));
          if (next !== rooms.at(-1)) rooms.push(next);
        },
      });
      assert.deepEqual(rooms, points[0] === patio ? ["outside", galleryRoom] : [galleryRoom, "outside"]);
      assert.ok(crossing.travelled > 11.2, "the route covers the full lower approach, staircase and dining aisle");
      assert.ok(crossing.maximumRise > 0.15 && crossing.maximumRise < 0.19, "a single decoded tread sets the largest rise");
    }
  }
);

test("the spiral landing connects to the window chair around the inland side of the bed", async (t) => {
  // The larger field used by Walk includes the beach and coarsens the cells
  // just enough for the trailing plant to seal the gap beside the mattress.
  const full = await buildField(walkFieldBounds(manifest));
  const route = [
    [-8.02, 1.5, 6.25],
    [-8.02, 1.5, 8.1],
    [-5.74, 1.5, 8.1],
    [-5.74, 1.5, 5.31],
    [-5.76, 1.5, 5.15],
    [-6.1, 1.5, 5.15],
    manifest.walk.places.sleep.position,
    [-7.15, 1.5, 4.24],
  ];
  for (const field of [await deliveredField(), full]) {
    for (const path of [route, [...route].reverse()]) {
      const { travelled, maximumRise } = traverse(field, path, { floorTolerance: 0.04 });
      assert.ok(travelled > 9 && travelled < 10);
      assert.ok(maximumRise < 0.02, "stay on the bedroom floor, including the edge of the rug");
      t.diagnostic(JSON.stringify({ cell: field.cell, travelled, maximumRise }));

      // The tap only knows the two ends. Run the resulting path through the
      // same frame-by-frame body and gravity as a keyboard walk.
      const [x, foot, z] = path[0];
      const [tx, y, tz] = path.at(-1);
      const start = field.findStand(x, z, foot, { reach: 0.08, tolerance: 0.04 });
      const plan = planWalkDestination(field, start, { x: tx, y, z: tz });
      assert.ok(plan, "find the turn even when the tap grid misses the aisle centre");
      assert.ok(plan.points.some((p) => p.z > 8) && plan.points.some((p) => p.x > -5.8), "go around the bed");
      for (const hz of [15, 30, 60, 120]) {
        const state = { ...start, grounded: true, wet: false, vy: 0 };
        const walk = { ...plan };
        const dt = 1 / hz;
        for (let frame = 0; frame < hz * 11; frame++) {
          const next = nextWalkDestinationStep(walk, field, state, dt);
          if (next.status === "arrived") break;
          assert.equal(next.status, "walking");
          const step = stepFlight(state, field, { dt, dx: next.dx, dz: next.dz });
          assert.equal(step.blocked, false);
          assert.ok(state.grounded && !state.wet && Math.abs(state.foot - foot) < 0.02);
        }
        assert.ok(Math.hypot(state.x - tx, state.z - tz) <= TAP_WALK.arrival, "reach the requested floor point");
      }
    }
    assert.equal(field.findStand(-7.68, 5.49, 1.5, { reach: 0, tolerance: 0.04 }), null, "the shorter wardrobe gap is still too narrow");
  }
});

test("the tea garden reaches the pool promenade and the study in both directions", async (t) => {
  const field = await deliveredField();
  const garden = manifest.walk.places["tea-garden"].position;
  const split = [-7.69, -0.5195, 4.233];
  const routes = {
    pool: [garden, split, [-7.61, 0.001, 2.58]],
    library: [garden, split, [-9.62, 0, 4.233]],
  };
  for (const [name, route] of Object.entries(routes)) {
    const outward = traverse(field, route);
    const inward = traverse(field, [...route].reverse());
    for (const journey of [outward, inward]) {
      assert.ok(journey.travelled > 2.6, name + " covers the shared and separate flights");
      assert.ok(journey.maximumRise < 0.19, name + " uses the actual 173.5 mm risers");
    }
    t.diagnostic(JSON.stringify({ name, outward, inward }));
  }
});
