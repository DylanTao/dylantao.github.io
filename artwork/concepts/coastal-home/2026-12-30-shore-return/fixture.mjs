// The fast decoder wraps each primitive. Match the actual loader's sanitized mesh name for the optional live adapter.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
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
  let moved = 0;
  for (let i = 0; i < p.count; i++)
    if (p.getX(i) < -11.9 && p.getX(i) > -11.95 && p.getY(i) < -4.68 && p.getZ(i) < -13.57) {
      moved++;
      expected[i * 3] -= 0.4;
    }
  assert.equal(moved, 108);
  if (process.argv[2]) {
    const { seatShorePortal } = await import(pathToFileURL(resolve(process.argv[2])));
    seatShorePortal(root);
    assert.deepEqual(mesh.geometry.attributes.position.array, expected);
  } else {
    p.array.set(expected);
    p.needsUpdate = true;
  }
  return moved;
}
