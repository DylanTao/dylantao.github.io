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

// Each display is its own connected sheet of glass. Sizes come from the room in metres, pictures from the texture in pixels.
function sheets({ attributes: { position, uv }, index }, pixels) {
  const parent = Array.from({ length: position.count }, (_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const at = (i) => new THREE.Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < index.count; i++) parent[root(index.getX(i))] = root(index.getX(i - (i % 3)));
  const found = new Map();
  for (let i = 0; i < position.count; i++) {
    if (!found.has(root(i))) found.set(root(i), { corners: [], normal: new THREE.Vector3(), picture: new THREE.Box2() });
    const sheet = found.get(root(i));
    sheet.corners.push(at(i));
    sheet.picture.expandByPoint(new THREE.Vector2(uv.getX(i), uv.getY(i)).multiplyScalar(pixels));
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = at(index.getX(i));
    const edges = [1, 2].map((j) => at(index.getX(i + j)).sub(a));
    found.get(root(index.getX(i))).normal.add(edges[0].cross(edges[1]));
  }
  return [...found.values()].map(({ corners, normal, picture }) => {
    // Along the glass, because a laptop's lid leans back and is turned towards the chair.
    const level = new THREE.Vector3(0, 1, 0).cross(normal).normalize(),
      upright = normal.clone().normalize().cross(level);
    const [width, height] = [level, upright].map((along) => {
      const places = corners.map((corner) => corner.dot(along));
      return Math.max(...places) - Math.min(...places);
    });
    const size = picture.getSize(new THREE.Vector2());
    return { points: corners.length, picture, inches: Math.hypot(width, height) / 0.0254, shape: width / height, aspect: size.x / size.y };
  });
}

test("both study monitors and both laptops get distinct upright pictures, including wide monospace fonts", async (t) => {
  const { group, glass, strips } = await displays();
  const pages = [];
  let width, height;
  stubCanvas(t, {
    save() {},
    arc() {},
    fill() {},
    createLinearGradient: () => ({ addColorStop() {} }),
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
  const screens = sheets(glass.geometry, map.image.width).sort((a, b) => b.inches - a.inches);
  assert.equal(screens.length, 4);
  // Sirui's own desk: a 43-inch and a 31.5-inch screen, a 17-inch LG gram Pro and a 14.2-inch MacBook Pro.
  for (const [i, inches] of [43, 31.5, 17, 14.2].entries()) assert.ok(Math.abs(screens[i].inches - inches) < 0.1, `${screens[i].inches} inches`);
  assert.ok(screens[3].points > 4, "the MacBook keeps its camera notch and round upper corners");
  for (const { shape, aspect } of screens) assert.ok(Math.abs(aspect / shape - 1) < 0.01, `stretched ${aspect} on ${shape}`);
  for (const [i, { picture }] of screens.entries()) {
    assert.ok(picture.min.x >= 7.9 && picture.min.y >= 7.9 && picture.max.x <= 504.1 && picture.max.y <= 504.1);
    // Smaller mip levels blend neighbouring pixels, so every picture keeps a margin.
    for (const other of screens.slice(i + 1)) assert.ok(!picture.clone().expandByScalar(7.9).intersectsBox(other.picture));
  }
  const { position, uv } = glass.geometry.attributes;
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
