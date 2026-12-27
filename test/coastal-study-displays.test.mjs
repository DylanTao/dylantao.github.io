import test from "node:test";
import assert from "node:assert/strict";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createArtDirection } from "../assets/js/home-scene/materials.mjs";
import { createLightInstallations } from "../assets/js/home-scene/light-installations.mjs";

async function displays() {
  const { scene } = await loadNativeModel("room-study.glb");
  const group = new THREE.Group();
  const meshes = [];
  scene.traverse((o) => {
    if (/^(monitor screen glass|screen code )/.test(o.material?.name)) meshes.push(o);
  });
  group.add(...meshes);
  const glass = meshes.find((m) => m.material.name === "monitor screen glass");
  const strips = meshes.filter((m) => m !== glass);
  assert.equal(strips.length, 3);
  return { group, glass, strips };
}

function stubCanvas(t, context) {
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (before === undefined) delete globalThis.document;
    else globalThis.document = before;
  });
}

test("both study monitors and the laptop get distinct upright pages, including wide monospace fonts", async (t) => {
  const { group, glass, strips } = await displays();
  const pages = [];
  let width, height;
  stubCanvas(t, {
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    clip() {},
    fillRect() {},
    rect(x, y, w, h) {
      width = w;
      height = h;
    },
    measureText(text) {
      return { width: text.length * parseFloat(this.font.split(" ")[1]) * 0.73 };
    },
    fillText(text, x, y) {
      if (text.endsWith(".js")) pages.push(text);
      assert.ok(y > 0 && y < height && x + this.measureText(text).width <= width, `clipped ${text} on ${pages.at(-1)}`);
    },
  });
  const art = createArtDirection();
  const original = glass.material;
  art.apply(group, "realistic");
  const physical = glass.material;
  const map = physical.emissiveMap;
  assert.equal(original.emissiveMap, null);
  assert.deepEqual(pages, ["pacific.js", "daylight.js", "foam.js"]);
  assert.equal(map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(map.generateMipmaps, true);
  assert.equal(map.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(map.image.width, 512);
  const { position, uv } = glass.geometry.attributes;
  const corners = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [uv.getX(i), uv.getY(i)].join(",");
    corners.set(key, (corners.get(key) ?? 0) + 1);
  }
  assert.equal(corners.size, 12);
  assert.ok([...corners.values()].every((n) => n === 2));
  const index = glass.geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      const dy = position.getY(b) - position.getY(a);
      if (Math.abs(dy) > 0.1) assert.ok(dy * (uv.getY(b) - uv.getY(a)) > 0);
      const dz = position.getZ(b) - position.getZ(a);
      if (Math.abs(dy) < 0.003 && Math.abs(dz) > 0.1) assert.ok(dz * (uv.getX(b) - uv.getX(a)) < 0);
    }
  }
  assert.ok(strips.every((s) => !s.material.visible && s.userData.baseMaterial.visible));
  const lights = createLightInstallations({ terrace: {}, navigation: { stairs: [] } });
  lights.bindModel(group);
  lights.update({ minute: 6 * 60, daylight: 0, activity: "sleep" });
  assert.equal(physical.emissiveIntensity, 0.25);
  lights.update({ minute: 15 * 60, daylight: 1, activity: "work" });
  assert.equal(physical.emissiveIntensity, 1);
  lights.dispose();
  art.apply(group, "clay");
  assert.ok(strips.every((s) => s.material.visible));
  art.apply(group, "realistic");
  assert.ok(strips.every((s) => !s.material.visible));
  assert.equal(glass.material.emissiveMap, map);
  const second = await displays();
  art.apply(second.group, "realistic");
  assert.equal(second.glass.material.emissiveMap, map);
  assert.equal(pages.length, 3);
  let freed = 0;
  map.addEventListener("dispose", () => freed++);
  art.dispose();
  assert.equal(freed, 1);
});

test("authored text stays visible without canvas support or when the export changes", async (t) => {
  const { group, glass, strips } = await displays();
  const art = createArtDirection();
  stubCanvas(t, null);
  art.apply(group, "realistic");
  assert.equal(glass.material.emissiveMap, null);
  assert.equal(glass.geometry.attributes.uv, undefined);
  assert.ok(strips.every((s) => s.material.visible));
  glass.geometry.attributes.position.array.fill(0);
  globalThis.document.createElement = () => assert.fail("invalid screens must not request a texture");
  art.apply(group, "realistic");
  assert.ok(strips.every((s) => s.material.visible));
  art.dispose();
});
