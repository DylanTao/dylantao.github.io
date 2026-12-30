import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { joinBeachSand, joinShoreStones, seatShorePortal, seatTidePools, settleNorthCap } from "../assets/js/home-scene/north-cap.mjs";

const home = new URL("../assets/models/home/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", home)));
test("the lower beach closes the gaps between its two sandstone grids without changing the cliff above", async () => {
  const coast = await nativeHouseGeometry(manifest.coast, manifest, home);
  let rock, bluff;
  coast.traverse((o) => {
    if (o.material?.name === "golden coastal sandstone") rock = o;
    if (o.material?.name === "La Jolla bluff sandstone") bluff = o;
  });
  const fixed = rock.geometry.attributes.position;
  const {
    index,
    attributes: { position },
  } = bluff.geometry;
  const original = position.clone(),
    faces = index.array.slice(),
    reference = fixed.array.slice();

  // One absent partner must leave the entire export alone.
  position.setX(1123, position.getX(1123) + 0.01);
  const unmatched = position.array.slice();
  assert.equal(joinShoreStones(coast), 0);
  assert.deepEqual(position.array, unmatched);
  position.setX(1123, original.getX(1123));

  // Rays through two actual gaps in the 1280 x 800 turn at the beach lift.
  // Include the back of the rock visible through the open join.
  for (const mesh of [rock, bluff]) mesh.material.side = THREE.DoubleSide;
  const camera = new THREE.PerspectiveCamera(72, 1.6, 0.02, 100);
  camera.position.set(-11.5, -5.5531, -17.030175);
  camera.rotation.order = "YXZ";
  camera.rotation.y = 2.7941485532382075 - THREE.MathUtils.degToRad(0.3);
  camera.rotation.x = -0.1994146470514936;
  camera.updateMatrixWorld(true);
  const cast = new THREE.Raycaster();
  function gap(x, y) {
    const depths = [-1, 0, 1].map((dx) => {
      cast.setFromCamera(new THREE.Vector2((x + dx + 0.5) / 640 - 1, 1 - (y + 0.5) / 400), camera);
      const [first] = cast.intersectObjects([bluff, rock], false);
      return -first.point.applyMatrix4(camera.matrixWorldInverse).z;
    });
    return Math.abs(depths[1] - (depths[0] + depths[2]) * 0.5);
  }
  assert.ok(gap(955, 479) > 0.15);
  assert.ok(gap(115, 526) > 0.3);
  assert.equal(joinShoreStones(coast), 1783);
  assert.equal(joinShoreStones(coast), 0);
  assert.ok(gap(955, 479) < 0.001);
  assert.ok(gap(115, 526) < 0.005);
  assert.deepEqual(index.array, faces);
  assert.deepEqual(fixed.array, reference);
  const seam = new Set();
  for (let i = 0; i < position.count; i++) {
    assert.equal(original.getX(i), position.getX(i));
    assert.equal(original.getY(i), position.getY(i));
    const dz = Math.abs(position.getZ(i) - original.getZ(i));
    if (!dz) continue;
    assert.ok(position.getY(i) < -5.7 && dz >= 0.00328 && dz <= 0.00356);
    seam.add([position.getX(i), position.getY(i), position.getZ(i)].join(","));
  }
  assert.equal(seam.size, 1765);
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  function normal(attribute, offset, out) {
    a.fromBufferAttribute(attribute, faces[offset]);
    b.fromBufferAttribute(attribute, faces[offset + 1]);
    c.fromBufferAttribute(attribute, faces[offset + 2]);
    return out.crossVectors(b.sub(a), c.sub(a));
  }
  const before = new THREE.Vector3(),
    after = new THREE.Vector3();
  for (let f = 0; f < faces.length; f += 3) {
    normal(original, f, before);
    normal(position, f, after);
    if (!before.lengthSq()) assert.equal(after.lengthSq(), 0);
    else assert.ok(before.dot(after) > 0, "flipped or collapsed triangle " + f / 3);
  }
});

test("the mainland north cap keeps the cliff profile and closes each folded patch once", async () => {
  const coast = await nativeHouseGeometry(manifest.coast, manifest, home);
  const rock = coast.children[0].children[0];
  const {
      index,
      attributes: { position },
    } = rock.geometry,
    before = index.array.slice(),
    xyz = position.array.slice();
  const boundary = new Set(before.subarray(1039 * 3, 1118 * 3));
  boundary.add(before[1198 * 3 + 2]);
  boundary.add(before[1198 * 3 + 4]);
  const contour = [...boundary].slice(0, 81).sort((a, b) => position.getY(a) - position.getY(b));
  const old = before[1198 * 3 + 4];
  index.array[1198 * 3 + 4] = before[1198 * 3];
  const unexpected = index.array.slice();
  assert.equal(settleNorthCap(coast), false);
  assert.deepEqual(index.array, unexpected);
  index.array[1198 * 3 + 4] = old;
  assert.equal(settleNorthCap(coast), true);
  assert.equal(settleNorthCap(coast), false);
  assert.deepEqual(position.array, xyz);
  const used = new Set(),
    edges = new Map();
  for (let i = 0; i < before.length; i += 3) {
    if (!((i >= 1039 * 3 && i < 1118 * 3) || (i >= 1198 * 3 && i < 1200 * 3))) {
      for (let j = i; j < i + 3; j++) assert.equal(index.array[j], before[j]);
      continue;
    }
    const [a, b, c] = index.array.subarray(i, i + 3);
    const [u, v, w] = [a, b, c].map((id) => new THREE.Vector3().fromBufferAttribute(position, id));
    assert.ok(v.sub(u).cross(w.sub(u)).x > 0);
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      used.add(p);
      const key = [Math.min(p, q), Math.max(p, q)].join("/");
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  assert.deepEqual(used, boundary);
  assert.equal([...edges.values()].filter((n) => n === 1).length, 83);
  assert.equal([...edges.values()].filter((n) => n === 2).length, 80);
  rock.material.side = THREE.DoubleSide;
  const ray = new THREE.Raycaster();
  // A centimetre seaward of every original profile segment must remain
  // empty. A centimetre inland, the cap must provide exactly one surface.
  for (const [i, b] of contour.slice(1).entries()) {
    const p = new THREE.Vector3().fromBufferAttribute(position, contour[i]).lerp(new THREE.Vector3().fromBufferAttribute(position, b), 0.41);
    for (const [offset, count] of [
      [-0.01, 0],
      [0.01, 1],
    ]) {
      ray.set(new THREE.Vector3(78, p.y, p.z + offset), new THREE.Vector3(-1, 0, 0));
      assert.equal(ray.intersectObject(rock).filter((h) => Math.abs(h.distance - 2) < 1e-6).length, count);
    }
  }
});

test("the dry and tidal beach meet along all 251 edges, including the visible cove pinholes", async () => {
  const coast = await nativeHouseGeometry(manifest.coast, manifest, home);
  let dry, wet;
  coast.traverse((mesh) => {
    if (mesh.material?.name === "dry beach sand") dry = mesh;
    if (mesh.material?.name === "wet tideline sand") wet = mesh;
  });
  const a = dry.geometry.attributes.position,
    b = wet.geometry.attributes.position;
  const fixed = a.array.slice(),
    before = b.clone(),
    faces = wet.geometry.index.array.slice();
  // A changed export with a missing pair must remain entirely untouched.
  b.setX(5830, b.getX(5830) + 0.01);
  const altered = b.array.slice();
  assert.equal(joinBeachSand(coast), 0);
  assert.deepEqual(b.array, altered);
  b.setX(5830, before.getX(5830));

  // 1024 × 640 pixel centers where the two planes used to let the view through.
  const camera = new THREE.PerspectiveCamera(49, 1.6, 0.01, 500);
  const target = new THREE.Vector3(0, -7.17, -13.4744);
  camera.position.set(3.5, 1.95, 2.75).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const m of [dry, wet]) m.material.side = THREE.DoubleSide;
  const hits = () =>
    [
      [234, 255],
      [278, 287],
      [239, 394],
      [406, 418],
    ].map(([x, y]) => {
      ray.setFromCamera(new THREE.Vector2((x + 0.5) / 512 - 1, 1 - (y + 0.5) / 320), camera);
      return ray.intersectObjects([dry, wet], false).length;
    });
  assert.deepEqual(hits(), [0, 0, 0, 0]);
  assert.equal(joinBeachSand(coast), 252);
  assert.deepEqual(hits(), [1, 1, 1, 1]);
  assert.equal(joinBeachSand(coast), 0);
  assert.deepEqual(a.array, fixed);
  assert.deepEqual(wet.geometry.index.array, faces);

  // Count the original dry edges now present in reverse on the wet mesh.
  const key = (p, i) => [p.getX(i), p.getY(i), p.getZ(i)].join();
  const dryIndex = new Map(Array.from({ length: a.count }, (_, i) => [key(a, i), i]));
  const seam = new Map();
  for (let j = 0; j < b.count; j++) {
    if (key(before, j) === key(b, j)) continue;
    assert.equal(b.getX(j), before.getX(j));
    assert.ok(dryIndex.has(key(b, j)));
    seam.set(j, dryIndex.get(key(b, j)));
  }
  assert.equal(seam.size, 252);
  function edges(index, callback) {
    for (let k = 0; k < index.length; k += 3) for (let j = 0; j < 3; j++) callback(index[k + j], index[k + ((j + 1) % 3)]);
  }
  const dryEdges = new Set();
  edges(dry.geometry.index.array, (i, j) => dryEdges.add(i * a.count + j));
  let shared = 0;
  edges(faces, (i, j) => {
    if (dryEdges.has(seam.get(j) * a.count + seam.get(i))) shared++;
  });
  assert.equal(shared, 251);
});

test("the caps under both tidal bowls leave their glass and the original beach intact", async () => {
  const coast = await nativeHouseGeometry(manifest.coast, manifest, home);
  let rock;
  coast.traverse((m) => {
    if (!m.isMesh) return;
    m.material.side = THREE.DoubleSide;
    if (m.material.name === "golden coastal sandstone") rock = m;
  });
  const {
    index,
    attributes: { position: p },
  } = rock.geometry;
  const faces = index.array.slice(),
    start = p.array.slice();
  const rays = [
    [-12.283, -15.485],
    [7.86, -8.7663],
  ].map(([x, z]) => new THREE.Raycaster(new THREE.Vector3(x, -5, z), new THREE.Vector3(0, -1, 0)));
  const hits = () => rays.map((ray) => ray.intersectObject(coast, true).map((h) => h.object.material.name));
  for (const list of hits()) assert.deepEqual(list.slice(0, 2), ["golden coastal sandstone", "tide pool sea glass"]);
  p.setY(13183, p.getY(13183) + 0.01);
  const altered = p.array.slice();
  assert.equal(seatTidePools(coast), 0);
  assert.deepEqual(p.array, altered);
  p.setY(13183, start[13183 * 3 + 1]);
  p.setX(13183, 0);
  assert.equal(seatTidePools(coast), 0);
  p.setX(13183, start[13183 * 3]);
  assert.deepEqual(p.array, start);
  assert.equal(seatTidePools(coast), 128);
  assert.equal(seatTidePools(coast), 0);
  assert.deepEqual(index.array, faces);
  let moved = 0;
  for (let i = 0; i < p.array.length; i++)
    if (start[i] !== p.array[i]) {
      assert.equal(i % 3, 1);
      assert.ok(p.array[i] < start[i]);
      moved++;
    }
  assert.equal(moved, 128);
  for (const list of hits()) {
    assert.equal(list[0], "tide pool sea glass");
    assert.ok(list.includes("dry beach sand"));
  }
});

test("the return closes the gap behind the seaward jamb without narrowing the beach arch", async () => {
  const { scene: shell } = await loadNativeModel(manifest.shell);
  shell.updateMatrixWorld(true);
  const wall = shell.getObjectByName("core_passage_finish_shore_portal__golden_coastal_sandstone");
  const g = wall.geometry,
    p = g.attributes.position;
  const original = p.clone(),
    faces = g.index.array.slice();
  // From the beach, five rays saw sky where the arch meets the right upright.
  // Two more saw sand behind the bottom tread. Keep the centre open.
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.02, 9);
  const ray = new THREE.Raycaster();
  function sightlines() {
    const hits = [];
    for (const [x, y] of [
      [710, 254],
      [719, 278],
      [690, 226],
      [687, 236],
      [685, 221],
      [669, 507],
      [673, 479],
      [511, 320],
    ]) {
      const up = y < 400;
      camera.position.set(...(up ? [-10.41, -5.15749, -12.97] : [-10.3, -5.1657, -12.96]));
      const pitch = up ? 0.09 : -0.37;
      camera.lookAt(camera.position.clone().add(new THREE.Vector3(-Math.cos(pitch), Math.sin(pitch), 0)));
      camera.updateMatrixWorld(true);
      ray.setFromCamera(new THREE.Vector2((x + 0.5) / 512 - 1, 1 - (y + 0.5) / 320), camera);
      hits.push(ray.intersectObject(wall).length > 0);
    }
    return hits;
  }
  assert.deepEqual(sightlines(), [false, false, false, false, false, false, false, false]);
  const corner = Array.from({ length: p.count }, (_, i) => i).find(
    (i) => p.getZ(i) < -13.58 && p.getY(i) < -4.68 && Math.abs(p.getX(i) + 11.94) < 0.001
  );
  assert.notEqual(corner, undefined);
  p.setX(corner, -12.63);
  const altered = p.array.slice();
  assert.equal(seatShorePortal(shell), false);
  assert.deepEqual(p.array, altered);
  p.setX(corner, original.getX(corner));
  assert.equal(seatShorePortal(shell), true);
  assert.equal(seatShorePortal(shell), false);
  assert.deepEqual(sightlines(), [true, true, true, true, true, true, true, false]);
  assert.deepEqual(g.index.array, faces);
  const changes = [0, 0, 0];
  for (let i = 0; i < p.array.length; i++)
    if (p.array[i] !== original.array[i]) {
      const axis = i % 3,
        v = new THREE.Vector3().fromBufferAttribute(p, Math.floor(i / 3));
      assert.ok(g.boundingBox.containsPoint(v) && g.boundingSphere.containsPoint(v));
      assert.ok(Math.abs(p.array[i] - original.array[i] - (axis === 0 ? -0.69 : 0.065)) < 1e-5);
      if (axis === 0) assert.ok(v.z < -13.58 && v.x < -12.59);
      else assert.ok(v.y < -4.621 && v.y > -4.66);
      changes[axis]++;
    }
  assert.deepEqual(changes, [108, 216, 0]);
  // Moving both ends of each bevel together leaves every normal intact.
  const normal = (a, i) => {
    const at = (offset) => new THREE.Vector3().fromBufferAttribute(a, faces[i + offset]);
    return new THREE.Triangle(at(0), at(1), at(2)).getNormal(new THREE.Vector3());
  };
  for (let i = 0; i < faces.length; i += 3) assert.ok(normal(original, i).distanceTo(normal(p, i)) < 1e-6);
});
