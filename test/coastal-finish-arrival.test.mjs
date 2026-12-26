import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { MeshStandardMaterial, Texture } from "../assets/js/three.module.min.js";

// Run the actual finish preparation, substituting the GL submit and driver fence.
// A render or a yield in the middle must never see any temporary finish.
const text = readFileSync(new URL("../assets/js/home-scene/controller.mjs", import.meta.url), "utf8");
const section = (start, end) => {
  const a = text.indexOf(start),
    b = text.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return text.slice(a, b);
};
const source =
  section("  const textureSlots =", "  const detailReports =") + section("  async function prepareFinishes", "  // Once the scene is drawing");
function fixture(fail = false) {
  const original = new Texture(),
    map = new Texture(),
    normalMap = new Texture(),
    atom = new MeshStandardMaterial({ map: original, color: 0x008888 }),
    donor = new MeshStandardMaterial({ map, normalMap, color: 0xba5500 });
  donor.normalScale.set(0.2, 0.7);
  atom.userData.streamedFinishColor = true;
  const left = { material: atom },
    right = { material: atom };
  const changes = new Map([[atom, { donor, meshes: new Set([left, right, left]) }]]);
  const events = [];
  const restored = () => {
    assert.equal(atom.map, original);
    assert.equal(atom.normalMap, null);
    assert.equal(atom.color.getHex(), 0x008888);
    assert.deepEqual(atom.normalScale.toArray(), [1, 1]);
  };
  let clock = 0;
  const context = {
    renderer: {},
    scene: {},
    camera: {},
    programProbe: {},
    finish: null,
    disposed: false,
    cleanup: [],
    performance: { now: () => clock },
    submitPrograms(_r, _s, _c, { roots }) {
      events.push("submit");
      assert.equal(roots.length, 2);
      assert.equal(roots[0], left);
      assert.equal(roots[1], right);
      assert.equal(atom.map, map);
      assert.equal(atom.normalMap, normalMap);
      assert.equal(atom.color.getHex(), donor.color.getHex());
      assert.deepEqual(atom.normalScale.toArray(), [0.2, 0.7]);
      if (fail) throw Error("test compile interruption");
      clock += 5;
      return [atom];
    },
    async nextTask() {
      restored();
      events.push("yield");
    },
    async uploadTextures(materials) {
      restored();
      assert.equal(materials[0], donor);
      events.push("textures");
    },
    async waitForPrograms(_r, materials) {
      restored();
      assert.ok(materials.has(atom));
      events.push("linked");
    },
  };
  const run = vm.runInNewContext(source + ";prepareFinishes", context);
  return { restored, events, prepare: () => run(changes), context };
}
test("streamed finishes prepare every mesh sharing a material and stay hidden through the driver wait", async () => {
  const f = fixture();
  await f.prepare();
  f.restored();
  assert.deepEqual(f.events, ["submit", "yield", "textures", "linked"]);
});
test("a thrown shader submission restores every original texture and colour", async () => {
  const f = fixture(true);
  await assert.rejects(f.prepare(), /test compile interruption/);
  f.restored();
  assert.deepEqual(f.events, ["submit"]);
});
test("disposing while a finish yields skips the remaining uploads and waits", async () => {
  const f = fixture();
  const pending = f.prepare();
  f.context.disposed = true;
  await pending;
  f.restored();
  assert.deepEqual(f.events, ["submit", "yield"]);
});
