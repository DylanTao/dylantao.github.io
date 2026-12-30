// The fast decoder wraps each primitive. Match the actual loader's sanitized mesh name for the optional live adapter.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
export const depth = Number(process.argv[3] ?? 690) / 1000;
export const raise = Number(process.argv[4] ?? 65) / 1000;
export async function returnJamb(root) {
  const name = "core_passage_finish_shore_portal__golden_coastal_sandstone";
  let mesh = root.getObjectByName(name);
  if (!mesh) {
    const frame = root.getObjectByName(name.replace("golden_coastal_sandstone", "golden coastal sandstone"));
    assert.equal(frame.children.length, 1);
    mesh = frame.children[0];
    mesh.name = name;
    mesh.userData = { ...frame.userData, ...mesh.userData };
  }
  const p = mesh.geometry.attributes.position;
  assert.equal(p.count, 969);
  assert.equal(mesh.geometry.index.count, 1896);
  const expected = p.array.slice();
  let moved = 0,
    high = 0;
  const idx = mesh.geometry.index.array;
  const byKey = new Map(),
    ids = [],
    parent = [],
    find = (v) => (parent[v] === v ? v : (parent[v] = find(parent[v])));
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(",");
    if (!byKey.has(key)) byKey.set(key, i);
    ids.push(byKey.get(key));
    parent[i] = i;
  }
  for (let i = 0; i < idx.length; i += 3) for (let j = 1; j < 3; j++) parent[find(ids[idx[i + j]])] = find(ids[idx[i]]);
  const sets = new Map();
  for (let i = 0; i < p.count; i++) {
    const root = find(ids[i]);
    if (!sets.has(root)) sets.set(root, []);
    sets.get(root).push(i);
  }

  const islands = [...sets.values()];
  assert.deepEqual(
    islands.map((g) => g.length),
    [216, 216, 537]
  );
  assert.deepEqual(
    islands[0],
    Array.from({ length: 216 }, (_, i) => i)
  );
  assert.deepEqual(
    islands[1],
    Array.from({ length: 216 }, (_, i) => i + 216)
  );
  for (const i of [...islands[0], ...islands[1]]) {
    const y = p.getY(i);
    if (y > -4.716 && y < -4.686) {
      expected[3 * i + 1] += raise;
      high++;
    }
  }
  assert.equal(high, 216);
  for (let i = 0; i < p.count; i++)
    if (p.getX(i) < -11.9 && p.getX(i) > -11.95 && p.getY(i) < -4.68 && p.getZ(i) < -13.57) {
      moved++;
      assert.ok(i < 216);
      expected[i * 3] -= depth;
    }
  assert.equal(moved, 108);
  if (process.argv[2] && process.argv[2] !== "reference") {
    const { seatShorePortal } = await import(pathToFileURL(resolve(process.argv[2])));
    seatShorePortal(root);
    assert.deepEqual(mesh.geometry.attributes.position.array, expected);
  } else {
    p.array.set(expected);
    p.needsUpdate = true;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }
  return moved;
}
