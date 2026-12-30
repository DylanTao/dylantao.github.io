import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { nativeHouseGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const scene = (p) => local("assets/js/home-scene/" + p + ".mjs");
const { WATER_BLOCK, walkKind, surfaceId, createWalkField } = await scene("colliders");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools } = await scene("north-cap");
const { stepFlight } = await scene("walk-flight"),
  { walkFieldBounds } = await scene("walk-controls");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const files = [cfg.shell, ...cfg.rooms.map((r) => r.file), cfg.coast, cfg.flora, cfg.hinterland?.file].filter(Boolean);
const roots = [];
for (const f of files) {
  const root = await nativeHouseGeometry(f, cfg);
  if (f === cfg.coast) {
    settleNorthCap(root);
    joinShoreStones(root);
    joinBeachSand(root);
    assert.equal(seatTidePools(root), 128);
  }
  root.updateMatrixWorld(true);
  roots.push(root);
}
const bounds = walkFieldBounds(cfg, roots.slice(0, 1 + cfg.rooms.length));
const { fitPoolRims } = await scene("north-cap");
const coast = roots[files.indexOf(cfg.coast)];
function generate() {
  const field = createWalkField(bounds);
  for (const root of roots)
    root.traverse((o) => {
      const kind = walkKind(o, root);
      if (!kind) return;
      field.addGeometry({
        material: surfaceId(o, o.material),
        positions: o.geometry.attributes.position.array,
        index: o.geometry.index?.array || null,
        matrix: o.matrixWorld.elements,
        extrude: kind === "water" ? WATER_BLOCK : 0,
      });
    });
  return field;
}
assert.equal(fitPoolRims(coast, cfg.terrain.tidePools), true);
import { returnJamb, depth, raise } from "./fixture.mjs";
const baseline = generate();
const moved = await returnJamb(roots[0]);
const field = generate();
let changed = 0,
  lower = 0,
  lost = 0,
  gain = 0,
  beforeStand = 0,
  maxShift = 0;
const replacements = [];
for (let i = 0; i < field.size[0] * 3; i++)
  for (let j = 0; j < field.size[1] * 3; j++) {
    const x = bounds.min[0] + ((i + 0.5) * field.cell) / 3,
      z = bounds.min[2] + ((j + 0.5) * field.cell) / 3;
    if (x < -13.6 || x > -10.8 || z < -14.6 || z > -12.2) continue;
    const a = baseline.floorBelow(x, z, -5.96),
      b = field.floorBelow(x, z, -5.96);
    if (i % 3 === 1 && j % 3 === 1) {
      if (JSON.stringify(baseline.column(x, z)) !== JSON.stringify(field.column(x, z))) changed++;
      if (a !== b && !(Number.isNaN(a) && Number.isNaN(b))) lower++;
    }
    const opts = { reach: 0, tolerance: 0.5 };
    const q = baseline.findStand(x, z, -6.6, opts),
      r = field.findStand(x, z, -6.6, opts);
    if (q) beforeStand++;
    if (q && !r) {
      lost++;
      const replacement = field.findStand(x, z, q.foot, { reach: 0.6 });
      assert.ok(replacement);
      replacements.push({ x, z, foot: q.foot, replacement });
    } else if (r && !q) gain++;
    else if (q && r) maxShift = Math.max(maxShift, Math.abs(q.foot - r.foot));
  }

const trips = [];
for (const r of replacements) {
  for (const g of [r, r.replacement]) {
    const state = {
      x: g.x,
      z: g.z,
      foot: g.foot,
      grounded: true,
      vy: 0,
      wet: false,
    };
    let blocked = 0,
      step = 0,
      start;
    const walk = (x, z) => {
      for (let j = 0; j < 200; j++) {
        const dx = x - state.x,
          dz = z - state.z,
          d = Math.hypot(dx, dz);
        if (d < 0.01) return true;
        const k = Math.min(1, 2 / 60 / d),
          foot = state.foot;
        const result = stepFlight(state, field, {
          dt: 1 / 60,
          dx: dx * k,
          dz: dz * k,
        });
        start ??= JSON.parse(JSON.stringify(state));
        blocked += +result.blocked;
        step = Math.max(step, Math.abs(state.foot - foot));
      }
      return false;
    };
    const route = [
      [-11.8, -14.5],
      [-11.8, -16.4],
    ];
    assert.ok(route.every(([x, z]) => walk(x, z)));
    assert.ok(step < 0.46 && state.grounded);
    trips.push({
      mode: r === g ? "original" : "repositioned",
      x: g.x,
      z: g.z,
      end: [state.x, state.foot, state.z],
      peakStepMm: +(1000 * step).toFixed(2),
      blocked,
    });
  }
}

const { THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const box = new T.Box3(new T.Vector3(-14.3, -7.79, -13.65), new T.Vector3(-10.8, -5.7, -10.2));
const hits = [];
for (const root of roots)
  root.traverse((m) => {
    if (!m.isMesh || !box.intersectsBox(new T.Box3().setFromObject(m)) || !walkKind(m, root)) return;
    const name = m.parent.name + " " + m.material.name,
      attr = m.geometry.attributes.position,
      ids = m.geometry.index.array;
    const points = Array.from({ length: attr.count }, (_, i) => new T.Vector3().fromBufferAttribute(attr, i).applyMatrix4(m.matrixWorld));
    for (let i = 0; i < ids.length; i += 3) {
      const tri = new T.Triangle(points[ids[i]], points[ids[i + 1]], points[ids[i + 2]]);
      if (box.intersectsTriangle(tri)) hits.push({ tri, name, id: i / 3 });
    }
  });
const probe = (x, z, y = -6.15) => {
  const rays = [],
    pt = new T.Vector3(),
    ray = new T.Ray(new T.Vector3(x, y, z), new T.Vector3(0, -1, 0));
  for (let { tri: t, name, id } of hits) {
    if (!ray.intersectTriangle(t.a, t.b, t.c, false, pt)) continue;
    rays.push({ y: pt.y, name, id, ny: t.getNormal(new T.Vector3()).y });
  }
  return rays.sort((a, b) => b.y - a.y);
};
const { createCliffLift } = await scene("cliff-lift");
const { SEA_LEVEL } = await scene("sea-optics");
const row = [];
for (let i = 0; i < 1199; i++) {
  const z = -13.559 + i * 0.001,
    a = probe(-11.343, z);
  const rock = a.find((v) => v.name.startsWith("core_embedded")),
    sand = a.find((v) => v.name.includes("beach sand"));
  row.push((rock.y - sand.y) * 1000);
}
const landing = [-13.51, -10.86];
const pad = ([x, y, z]) => {
  const t = field.findStand(x, z, y, { reach: 0, tolerance: 0.1 });
  return t && [t.x, t.foot, t.z];
};
function trip(hz, v, offset, sea) {
  const lift = createCliffLift(cfg.cliffLift),
    dt = 1 / hz;
  const state = {
    x: -11.08,
    z: -12.96 + offset,
    foot: field.floorBelow(-11.08, -12.96 + offset, -6.1),
    wet: false,
    grounded: true,
    vy: 0,
  };
  const pose = () => ({
    position: [state.x, state.foot, state.z],
    active: true,
    wet: state.wet,
    grounded: state.grounded,
  });
  let peak = 0,
    n = 0,
    wet = false;
  function step(dx = 0, dz = 0) {
    lift.update(dt);
    const hand = lift.constrain(pose(), { dx, dz }, pad);
    if (hand) {
      [state.x, state.foot, state.z] = hand.position;
      state.grounded = true;
      state.wet = false;
      state.vy = 0;
    } else {
      const old = state.foot,
        info = stepFlight(state, field, {
          dt,
          dx,
          dz,
          dynamic: lift.gateBarriers,
          waterAt: () => ({ id: "pacific", y: sea }),
        });
      n += +info.blocked;
      peak = Math.max(peak, Math.abs(state.foot - old));
      wet ||= state.wet;
    }
  }
  const go = ([x, z]) => {
    for (let i = 0; i < 6 * hz; i++) {
      const dx = x - state.x,
        dz = z - state.z,
        d = Math.hypot(dx, dz),
        s = Math.min(1, (v * dt) / d);
      if (d < 0.01) return true;
      step(dx * s, dz * s);
    }
    return false;
  };
  const request = () => {
    if (!lift.requestRide(pose(), pad)) return false;
    for (let i = 0; i < 10 * hz; i++) step();
    return true;
  };
  const path = [[-12.47, -12.96 + offset], [-13.51, -12.96], landing];
  let status = "arrive";
  if (path.every(go)) {
    status = "call";
    if (request()) {
      status = "board beach";
      if (go([-13.51, -9.32]) && request() && lift.evidence().stop === "top" && !lift.boarded) {
        status = "board top";
        if (go([-13.51, -9.32]) && request() && lift.evidence().stop === "beach" && !lift.boarded) {
          status = "exit";
          if ([path[1], path[0], [-11.08, -12.96 + offset]].every(go)) status = "both";
        }
      }
    }
  }
  return {
    status,
    peakMm: +(1000 * peak).toFixed(2),
    blocked: n,
    wet,
    end: [state.x, state.foot, state.z].map((v) => +v.toFixed(3)),
  };
}
const tests = [];
for (const hz of [15, 30, 60, 120])
  for (const speed of [2, 4.2])
    for (const offset of [-0.25, -0.215, 0, 0.215, 0.25])
      for (const rise of [0, 0.5])
        tests.push({
          hz,
          speed,
          offset,
          rise,
          ...trip(hz, speed, offset, SEA_LEVEL + rise),
        });

const widths = [];
for (const x of [-11.33, -11.65, -11.8, -12.1, -12.25, -12.55]) {
  const open = [];
  for (let i = -120; i <= 120; i++) {
    const z = -12.96 + i * 0.005;
    const stand = field.findStand(x, z, field.floorBelow(x, z, -6.1), {
      reach: 0,
      tolerance: 0.1,
    });
    if (stand && Math.abs(stand.foot + 6.55) < 0.4) open.push(i * 5);
  }
  widths.push({ x, lowestOffsetMm: open[0], highestOffsetMm: open.at(-1) });
}
assert.equal(maxShift, 0);
assert.ok(trips.every((t) => !t.blocked));
const summary = {
  trips,
  rearCount: moved,
  raisedCount: 216,
  depth,
  raise,
  changed,
  lower,
  lost,
  gain,
  beforeStand,
  maxShift,
  replacements,
  seaLevel: SEA_LEVEL,
  rays: row.length,
  stoneOverSandMm: [Math.min(...row), Math.max(...row)],
  tests: tests.length,
  passed: tests.filter((r) => r.status === "both").length,
  maxStepMm: Math.max(...tests.map((r) => r.peakMm)),
  wet: tests.filter((r) => r.wet).length,
  blocks: tests.filter((r) => r.blocked).length,
  clearAt5mm: widths,
};
console.log(JSON.stringify(summary, null, 2));
assert.ok(summary.stoneOverSandMm[0] > 0.5 && summary.stoneOverSandMm[1] < 10);
assert.equal(summary.tests, 80);
assert.equal(summary.passed, summary.tests);
assert.equal(summary.wet + summary.blocks, 0);
assert.ok(summary.maxStepMm < 125);
