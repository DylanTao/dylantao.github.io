import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { dressListeningSeat, joinLoggiaRail, mapVaultCuts } from "../assets/js/home-scene/deferred/listening-seat.mjs";

test("the four cut faces take the wall's texture at scale without stretching the ceiling", async () => {
  const { scene } = await loadNativeModel("home-shell.glb");
  const { geometry } = scene.getObjectByName("core_speakeasy_cut_vault__listening_room_sedimentary_stone");
  const { position, normal, uv } = geometry.attributes;
  const before = uv.clone();
  const points = position.array.slice();
  const faces = geometry.index.array.slice();
  assert.ok(mapVaultCuts(scene));
  assert.deepEqual(position.array, points);
  assert.deepEqual(geometry.index.array, faces);
  const cuts = new Set();
  let ends = 0;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.001) {
      assert.equal(uv.getX(i), before.getX(i));
      assert.equal(uv.getY(i), before.getY(i));
      continue;
    }
    const across = Math.abs(normal.getX(i)) > 0.999;
    cuts.add(across ? Math.sign(normal.getX(i)) : 2 * Math.sign(normal.getZ(i)));
    const u = across ? -position.getZ(i) : position.getX(i);
    const v = position.getY(i);
    // Reverse the jamb mapping. The offsets due to the beds in the stone
    // are bounded by 56 mm horizontally and 52 mm vertically.
    assert.ok(Math.abs(uv.getX(i) * 1.81 - u) < 0.0561);
    assert.ok(Math.abs((1 - uv.getY(i)) * 1.67 - v) < 0.0521);
    ends++;
  }
  assert.equal(cuts.size, 4);
  assert.equal(ends, 212);
  assert.equal(mapVaultCuts(new THREE.Group()), false);
});

test("the listening banquette keeps the aisle, light bake and neighbouring finishes", async () => {
  const { scene } = await loadNativeModel("detail-listening-bar.glb");
  const meshes = scene.getObjectsByProperty("isMesh", true);
  const seats = meshes.filter((m) => m.material.name === "listening room olive mohair");
  assert.equal(seats.length, 4);
  const find = (name) => meshes.find((m) => m.name.startsWith("core_speakeasy_" + name + "__"));
  const box = (name) => new THREE.Box3().setFromObject(find(name));
  const table = box("small_tables").union(
    new THREE.Box3().setFromObject(meshes.find((m) => m.name.includes("small_tables__listening_room_quarter")))
  );
  const stool = box("loggia_saddle_backs");
  assert.ok(table.min.x - stool.max.x > 0.69);
  const originals = meshes.map(({ geometry, material }) => ({
    vertices: geometry.attributes.position.array.slice(),
    light: geometry.attributes.color_1?.array.slice(),
    surface: material.color.clone(),
    color: geometry.attributes.color?.array.slice(),
  }));
  assert.equal(dressListeningSeat(scene), true);
  assert.equal(dressListeningSeat(scene), false);
  meshes.forEach(({ geometry, material }, i) => {
    assert.deepEqual(geometry.attributes.position.array, originals[i].vertices);
    assert.deepEqual(geometry.attributes.color_1?.array, originals[i].light);
    if (!seats.includes(meshes[i])) {
      assert.deepEqual(material.color, originals[i].surface);
      assert.deepEqual(geometry.attributes.color?.array, originals[i].color);
    }
  });
  const channels = find("sofa_channels").geometry.attributes.color;
  const cushion = find("sofa_seat").geometry.attributes.color;
  const shades = Array.from({ length: cushion.count }, (_, i) => cushion.getX(i));
  assert.ok(channels.getX(0) < Math.min(...shades));
  assert.ok(Math.max(...shades) - Math.min(...shades) > 0.3);
  assert.ok(seats.every((m) => !m.material.map && m.material.vertexColors));
});

// Probe a 20 mm strip across each glass joint at 0.5 mm spacing.
// The copper is continuous across a joint even though the glass is not.
function sections(rail) {
  const corners = Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 1) * Math.PI) / 20;
    return [-9.08 + 0.66 * Math.cos(a), -11.59 - 0.66 * Math.sin(a), a];
  });
  corners.push([-11.67, -12.25, Math.PI / 2 + Math.atan2(0.24, 0.27) / 2]);
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  return corners.map(([x, z, a]) => {
    let empty = 0,
      crown = 0;
    for (let i = -20; i <= 20; i++) {
      ray.ray.origin.set(x - i * 0.0005 * Math.sin(a), 1, z - i * 0.0005 * Math.cos(a));
      const hits = ray.intersectObject(rail);
      if (!hits.length) empty++;
      // Before fitting, a ray grazing an exposed end face can land below the crown.
      else if (Math.abs(hits[0].point.y - 0.947) < 0.002) crown++;
    }
    return { empty, crown };
  });
}

test("the copper stays continuous over ten open glass joints without moving posts or raising the rail", async (t) => {
  const { scene } = await loadNativeModel("detail-listening-bar.glb");
  scene.updateMatrixWorld(true);
  const rail = scene.getObjectByName("core_speakeasy_loggia_guard_cap__listening_room_brushed_copper");
  const geometry = rail.geometry;
  const original = geometry.attributes.position;
  const bake = geometry.attributes.color_1.array.slice();
  const bounds = new THREE.Box3().setFromObject(rail, true);
  const before = sections(rail);
  assert.ok(before.every(({ empty }) => empty >= 35));
  assert.ok(joinLoggiaRail(scene));
  assert.equal(joinLoggiaRail(scene), false);
  assert.deepEqual(sections(rail), Array(10).fill({ empty: 0, crown: 41 }));
  t.diagnostic(JSON.stringify({ before }));
  const fitted = new THREE.Box3().setFromObject(rail, true);
  for (const edge of ["min", "max"]) assert.equal(fitted[edge].distanceTo(bounds[edge]), 0);
  assert.ok(Math.abs(fitted.max.y - fitted.min.y - 0.022) < 0.0001);
  assert.ok(fitted.max.y < 0.948);
  assert.deepEqual(geometry.attributes.color_1.array, bake);
  assert.equal(rail.userData.walk, "through");
  const { position } = geometry.attributes;
  let unchanged = 0;
  for (let i = 0; i < position.count; i++) {
    const delta = new THREE.Vector3().fromBufferAttribute(position, i).distanceTo(new THREE.Vector3().fromBufferAttribute(original, i));
    if (!delta) unchanged++;
    else assert.ok(delta < 0.014);
  }
  assert.equal(unchanged, 240, "eight ends over posts retain all original vertices");
  // Position equality includes the duplicates at the flat-shaded faces.
  // Every undirected edge belongs to two and only two triangles.
  const keys = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).toArray().join(","));
  const edges = new Map();
  const index = geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const edge = [keys[index.getX(i + k)], keys[index.getX(i + ((k + 1) % 3))]].sort().join("|");
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  assert.equal(edges.size, 516);
  assert.ok([...edges.values()].every((n) => n === 2));
});

test("a changed copper section leaves the exported mesh untouched", async () => {
  const { scene } = await loadNativeModel("detail-listening-bar.glb");
  const { geometry } = scene.getObjectByName("core_speakeasy_loggia_guard_cap__listening_room_brushed_copper");
  geometry.translate(0, 0.001, 0);
  const original = geometry.attributes.position.array.slice();
  assert.equal(joinLoggiaRail(scene), false);
  assert.equal(geometry.index.count, 1512);
  assert.deepEqual(geometry.attributes.position.array, original);
});
