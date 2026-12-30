import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { nativeHouseGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const scene = (p) => local("assets/js/home-scene/" + p + ".mjs");
const { BODY, WATER_BLOCK, walkKind, surfaceId, createWalkField } = await scene("colliders");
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
const { fitPoolRims } = process.argv[2] ? await local(process.argv[2]) : await scene("north-cap");
let glass;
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
coast.traverse((o) => {
  if (o.material?.name === "tide pool sea glass") glass = o;
});
assert.ok(glass);
assert.ok(walkKind(glass, coast), "Rim fitting must follow, not precede, the control field");
const baseline = generate();
assert.equal(fitPoolRims(coast, cfg.terrain.tidePools), true);
assert.equal(glass.userData.walk, "through");
assert.equal(walkKind(glass, coast), null);
const field = generate();
const summary = {};
const pools = cfg.terrain.tidePools;
async function run(field, sceneName) {
  const stand = (x, z, foot = -6.83) => field.findStand(x, z, foot, { reach: 0, tolerance: 0.6 });
  const { createCliffLift } = await scene("cliff-lift");
  const asPose = (p) => ({
    active: true,
    position: [p.x, p.foot, p.z],
    grounded: p.grounded,
    wet: false,
  });
  const pad = ([x, y, z]) => {
    const hit = field.findStand(x, z, y, { reach: 0, tolerance: 0.1 });
    return hit && [x, hit.foot, z];
  };
  function board(p, lift, dx, dz, expected) {
    const step = (motion) => {
      const dt = 1 / 60;
      lift.update(dt);
      const owned = lift.constrain(asPose(p), motion, pad);
      if (owned) {
        [p.x, p.foot, p.z] = owned.position;
        p.grounded = true;
        p.vy = 0;
      } else stepFlight(p, field, { dt, ...motion, dynamic: lift.gateBarriers });
    };
    for (let i = 0; i < 65; i++) step({ dx, dz });
    assert.ok(lift.boarded && lift.requestRide(asPose(p), pad));
    for (let i = 0; i < 600 && lift.boarded; i++) step({});
    assert.equal(lift.evidence().stop, expected);
    assert.ok(!lift.boarded && p.grounded);
  }
  const walk = (p, [x, z], hz = 60, v = 2, dynamic = null) => {
    const dt = 1 / hz;
    let peak = 0,
      lowest = p.foot,
      blocked = 0,
      moved = 0;
    for (let n = 0; n < 20 * hz; n++) {
      const a = x - p.x,
        b = z - p.z,
        d = Math.hypot(a, b);
      if (d < 0.01) return { ok: true, peak, lowest, blocked, moved };
      const k = Math.min(1, (v * dt) / d);
      const from = { ...p };
      const info = stepFlight(p, field, { dt, dynamic, dx: k * a, dz: k * b });
      const step = Math.hypot(p.x - from.x, p.z - from.z);
      peak = Math.max(peak, Math.abs(p.foot - from.foot));
      lowest = Math.min(lowest, p.foot);
      moved += step;
      if (info.blocked) blocked++;
      if (step < 0.00001 && p.grounded) return { ok: false, peak, lowest, blocked, moved };
    }
    return { ok: false, peak, lowest, blocked, moved };
  };
  const start = { ...stand(-13.51, -10.86), vy: 0, grounded: true, wet: false };
  const near = [-11.8, -16.4],
    bend = [
      [-13.51, -12.96],
      [-10.1, -12.96],
      [-9.5, -13.3],
    ];
  const nearLeg = [[-10.27, -14.7], [-10.1, -15.37], [-11, -16], near],
    east = [
      [-7, -13],
      [-5, -12],
      [-2, -10.5],
      [0, -10],
      [5, -9],
      [8.7, -9.95],
    ];
  const reverse = (s) => s.slice(0, -1).reverse();
  const route = [...bend, ...nearLeg, ...reverse(nearLeg), bend.at(-1), ...east, ...reverse(east), ...bend.slice().reverse(), [start.x, start.z]];
  const report = (summary[sceneName] = { outward: [], centre: [] });
  for (const hz of [15, 30, 60, 120])
    for (const v of [2, 4.2]) {
      const lift = createCliffLift(cfg.cliffLift);
      const p = { ...start, ...stand(-11.8, -9.03, 0.001) };
      board(p, lift, -0.022, 0, "beach");
      let blocked = 0,
        low = p.foot,
        peak = 0,
        d = 0;
      for (const goal of [[start.x, start.z], ...route]) {
        const result = walk(p, goal, hz, v, lift.gateBarriers);
        assert.ok(result.ok);
        blocked += result.blocked;
        low = Math.min(low, result.lowest);
        peak = Math.max(peak, result.peak);
        d += result.moved;
      }
      assert.equal(blocked, 0);
      assert.ok(peak <= BODY.maxStep);
      board(p, lift, 0, 0.022, "top");
      console.log([sceneName, hz, v, d.toFixed(5), low.toFixed(5), peak.toFixed(5), blocked].join(","));
    }
  // Test the return from detours even if the outward leg runs into a rock.
  for (const [x, z] of [...nearLeg, east.at(-1)]) {
    let clear = 0;
    for (let i = 0; i < 16; i++) {
      const p = { ...start, ...stand(x, z) };
      const g = walk(p, [x + 0.65 * Math.sin((i * Math.PI) / 8), z + 0.65 * Math.cos((i * Math.PI) / 8)]);
      if (!g.blocked && g.ok) clear++;
      assert.ok(walk(p, [x, z]).ok);
    }
    report.outward.push({ x, z, clear, returned: 16 });
  }
  for (const [spot, i] of [
    [near, 0],
    [east.at(-1), 1],
  ]) {
    const [x, , z] = cfg.terrain.tidePools[i].center;
    const p = { ...start, ...stand(...spot) };
    const go = walk(p, [x, z]);
    report.centre.push({ reached: go.ok, x: p.x, z: p.z, foot: p.foot });
    assert.ok(walk(p, spot).ok);
  }
}
console.log("scene,hz,speed,metres,lowestFoot,largestStep,blockedFrames");
await run(baseline, "seated");
await run(field, "fitted");
function sites(k) {
  const {
      center: [cx, y, cz],
      radii: [a, b],
    } = pools[k],
    sites = [];
  const within = ({ x, z }) => ((x - cx) / a) ** 2 + ((z - cz) / b) ** 2;
  for (let i = -25; i <= 25; i++)
    for (let j = -25; j <= 25; j++) {
      if (i * i + j * j > 625) continue;
      const x = cx + (a * i) / 20,
        z = cz + (b * j) / 20;
      const sample = (f) => f.findStand(x, z, y, { reach: 0, tolerance: 0.6 });
      const old = sample(baseline),
        fresh = sample(field);
      sites.push({ i, j, x, z, y, old, fresh, within });
    }
  return sites;
}
const place = (s) => ({ ...s, vy: 0, grounded: true, wet: false });
function hold(p, n = 12) {
  for (let i = 0; i < n; i++) stepFlight(p, field, { dt: 1 / 60 });
  return p;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function escape(p, s, hz = 60, vel = 2) {
  const initial = place(p);
  const offset = Math.atan2(p.x - pools[s.k].center[0], p.z - pools[s.k].center[2]);
  const offsetR = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8];
  let far = 0;
  for (const i of offsetR) {
    const yaw = offset + (i * Math.PI) / 8;
    const q = place(initial),
      dt = 1 / hz,
      dx = Math.sin(yaw) * dt * vel,
      dz = Math.cos(yaw) * dt * vel;
    for (let j = 0; j < Math.ceil(3 / dt / vel); j++) {
      const v = stepFlight(q, field, { dt, dx, dz });
      far = Math.max(far, dist(initial, q));
      if (s.within(q) >= 3.24 && q.grounded && dist(initial, q) > 0.25 && field.findStand(q.x, q.z, q.foot, { reach: 0, tolerance: 0.08 }))
        return { ok: true, yaw, far };
      if (v.moved < 0.000001 && q.grounded) break;
    }
  }
  return { ok: false, far };
}
const T = await local("assets/js/three.module.min.js");
function ground(k) {
  const {
    center: [x, y, z],
    radii: [a, b],
  } = pools[k];
  const tris = [],
    pool = new T.Box3(new T.Vector3(x - 2, y - 1, z - 2), new T.Vector3(x + 2, y + 2, z + 2));
  for (const root of roots)
    root.traverse((o) => {
      if (walkKind(o, root) !== "solid") return;
      if (!pool.intersectsBox(new T.Box3().setFromObject(o))) return;
      const g = o.geometry,
        ids = g.index.array,
        p = g.attributes.position,
        box = new T.Box3();
      const points = Array.from({ length: p.count }, (_, i) => new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      for (let j = 0; j < ids.length; j += 3) {
        const aa = points[ids[j]],
          bb = points[ids[j + 1]],
          cc = points[ids[j + 2]];
        if (!box.makeEmpty().expandByPoint(aa).expandByPoint(bb).expandByPoint(cc).intersectsBox(pool)) continue;
        tris.push([aa, bb, cc, o.material.name, box.clone()]);
      }
    });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)),
    hit = new T.Vector3();
  return (p) => {
    ray.origin.set(p.x, p.foot + 0.1, p.z);
    let best = -Infinity,
      who = "none";
    for (const [a, b, c, name] of tris)
      if (ray.intersectTriangle(a, b, c, false, hit) && hit.y > best) {
        best = hit.y;
        who = name;
      }
    const foot = new T.Vector3(p.x, p.foot, p.z),
      segment = new T.Line3(),
      A = new T.Vector3(),
      B = new T.Vector3(),
      pp = new T.Vector3();
    let contact = Infinity;
    for (const [a, b, c, name, box] of tris) {
      if (box.min.y > p.foot + 0.0002 || box.max.y < p.foot - 0.0002 || box.distanceToPoint(foot) > 0.24) continue;
      let n = 0;
      const take = (q) => {
        contact = Math.min(contact, q.distanceTo(foot));
        if (n++) {
          segment.set(A, q);
          segment.closestPointToPoint(foot, true, pp);
          contact = Math.min(contact, pp.distanceTo(foot));
        }
        A.copy(q);
      };
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        if (Math.abs(u.y - p.foot) < 0.0002) take(u);
        if ((u.y - p.foot) * (v.y - p.foot) < 0) take(B.copy(u).lerp(v, (p.foot - u.y) / (v.y - u.y)));
      }
    }
    return {
      height: best,
      gap: p.foot - best,
      who,
      contact: Math.min(contact, Math.abs(p.foot - best)),
    };
  };
}
for (let k = 0; k < 2; k++) {
  const rows = sites(k);
  const counts = {},
    fails = [],
    newGround = ground(k);
  for (const s of rows) {
    s.k = k;
    const { old, fresh, x, y, z, i, j } = s;
    const zone = i * i + j * j <= 400 ? "inside" : "apron";
    const kcount = (counts[zone] ??= {
      points: 0,
      old: 0,
      unchanged: 0,
      gain: 0,
      lost: 0,
      rise: 0,
      drop: 0,
      snap: 0,
      maxRise: 0,
      maxDrop: 0,
      snapYMin: 0,
      snapYMax: 0,
      near: 0,
      stale: 0,
      atSurface: 0,
      exitChecks: 0,
    });
    const row = kcount;
    row.points++;
    if (old) row.old++;
    if (!old && !fresh) continue;
    const p = fresh || field.findStand(x, z, old.foot, { reach: 0.6 });
    const kind = !old ? "gain" : !fresh ? "lost" : fresh.foot - old.foot > 1e-6 ? "rise" : old.foot - fresh.foot > 1e-6 ? "drop" : "unchanged";
    row[kind]++;
    if (!p) {
      fails.push([k, i, j, "snap"]);
      continue;
    }
    if (old) {
      if (fresh) {
        row.maxRise = Math.max(row.maxRise, fresh.foot - old.foot);
        row.maxDrop = Math.max(row.maxDrop, old.foot - fresh.foot);
      } else {
        row.snap = Math.max(row.snap, dist(old, p));
        row.snapYMin = Math.min(row.snapYMin, p.foot - old.foot);
        row.snapYMax = Math.max(row.snapYMax, p.foot - old.foot);
      }
    }
    const near = newGround(p);
    row.near = Math.max(row.near, near.contact);
    const modes = { valid: p };
    if (!fresh) {
      modes.old = old;
      modes.rest = hold(place(old));
      if (
        !field.findStand(modes.rest.x, modes.rest.z, modes.rest.foot, {
          reach: 0,
        })
      )
        row.stale++;
      modes.surface = field.findStand(x, z, y, { reach: 0.6 });
      if (modes.surface) row.atSurface = Math.max(row.atSurface, dist(old, modes.surface));
    }
    for (const [name, state] of Object.entries(modes)) {
      if (!state) {
        fails.push([k, i, j, name]);
        continue;
      }
      for (const [hz, v] of [
        [15, 4.2],
        [60, 2],
        [120, 2],
      ]) {
        row.exitChecks++;
        const e = escape(state, s, hz, v);
        if (!e.ok) fails.push([k, i, j, name, hz, e.far]);
      }
    }
  }
  assert.deepEqual(fails, []);
  for (const row of Object.values(counts)) {
    assert.ok(row.snap < 0.22 && row.maxDrop < 0.08 && row.maxRise < 0.05);
    assert.ok(row.snapYMin >= -BODY.maxDrop && row.snapYMax <= BODY.maxStep);
    assert.ok(row.near < Math.SQRT2 * field.cell);
  }
  const { inside, apron } = counts;
  assert.deepEqual(
    [inside.old, inside.gain, inside.lost, apron.old, apron.gain, apron.lost],
    k === 0 ? [591, 1, 73, 396, 20, 0] : [1084, 0, 13, 519, 0, 1]
  );
  summary[k ? "east" : "west"] = { inside, apron };
}
for (let k = 0; k < 2; k++) {
  let comparisons = 0,
    existing = 0,
    pending = 0,
    physical = 0;
  const fails = [],
    missing = [],
    near = [];
  for (const s of sites(k)) {
    s.k = k;
    const { i, j, x, y, z } = s;
    const was = baseline.findStand(x, z, y, { reach: 0.6 });
    const now = field.findStand(x, z, y, { reach: 0.6 });
    const replay = was && field.findStand(was.x, was.z, was.foot, { reach: 0.6 });
    if (was) {
      existing++;
      if (!replay) missing.push([k, i, j]);
      else near.push(dist(was, replay));
    }
    if (now) pending++;
    if (!now && was) physical++;
    for (const p of [now, replay])
      if (p) {
        for (const [hz, v] of [
          [15, 4.2],
          [60, 2],
          [120, 2],
        ]) {
          comparisons++;
          const e = escape(p, s, hz, v);
          if (!e.ok) fails.push([k, i, j, p, hz]);
        }
      }
  }
  assert.equal(existing, k === 0 ? 1822 : 1955);
  assert.equal(pending, existing);
  assert.equal(physical, 0);
  assert.deepEqual(fails, []);
  assert.deepEqual(missing, []);
  summary[k ? "east" : "west"].restored = {
    existing,
    pending,
    comparisons,
    maxShift: Math.max(...near),
  };
}
const report = JSON.stringify(summary, (_, v) => (typeof v === "number" ? Number(v.toFixed(6)) : v), 2);
if (process.env.OUT) (await import("node:fs")).writeFileSync(resolve(process.env.OUT, "audit.json"), report + "\n");
else console.error(report);
