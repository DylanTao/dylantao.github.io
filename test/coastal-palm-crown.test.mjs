import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createPalmCrown, clearSightline, crownTile } from "../assets/js/home-scene/palm-crown.mjs";
import { HOUSE_INTERIOR } from "../assets/js/home-scene/haze.mjs";

const width = 3840,
  height = 2160;
const currentEye = new THREE.Vector3(-11.8569, 1.9, -44.6136);
const bounds = new THREE.Box3(new THREE.Vector3(-0.21, 11.16, 9.25), new THREE.Vector3(6.21, 14.42, 16.1));
const camera = () => {
  const c = new THREE.PerspectiveCamera(38, width / height, 0.05, 300);
  c.position.copy(currentEye);
  c.lookAt(3, 2.7, -2.4);
  c.updateMatrixWorld();
  return c;
};
const weather = { marine: 0.69, marineTop: 8.21 };

test("the projected tile contains every tip at a grazing angle and follows projection offsets", () => {
  const c = camera(),
    m = c.projectionMatrix;
  const start = new THREE.Vector3(),
    p = new THREE.Vector3();
  for (const center of [new THREE.Vector3(7, 10, -59), new THREE.Vector3(-38, 17, -70), new THREE.Vector3(47, -5, -82)]) {
    for (const shift of [0, -0.005, 0.06]) {
      m.elements[8] = shift;
      assert(crownTile(center, 4.27, m, width, height, start));
      assert(Number.isInteger(start.x) && Number.isInteger(start.y));
      for (let i = 0; i < 4096; i++) {
        p.setFromSphericalCoords(4.27, Math.acos(1 - (2 * i) / 4096), i * 2.39996)
          .add(center)
          .applyMatrix4(m);
        const x = ((1 + p.x) * width) / 2 - start.x,
          y = ((1 + p.y) * height) / 2 - start.y;
        assert(x >= 0 && y >= 0 && x < 512 && y < 512);
      }
    }
  }
});
test("the crown eases back to the native samples before it can clip a leaf", () => {
  const m = camera().projectionMatrix,
    start = new THREE.Vector3();
  let prev = 1,
    transitions = 0;
  for (let z = 72; z > 2; z -= 0.1) {
    const live = crownTile(new THREE.Vector3(0, 0, -z), 4.27, m, width, height, start);
    const value = live ? start.z : 0;
    if (value > 0 && value < 1) transitions++;
    assert(value <= prev && prev - value < 0.05);
    prev = value;
  }
  assert(transitions > 20 && prev === 0);
  assert(!crownTile(new THREE.Vector3(88, 2, -60), 4.27, m, width, height, start));
  assert(!crownTile(new THREE.Vector3(0, 0, 9), 4.27, m, width, height, start));
});
test("a bank behind the leaves or a view through glass keeps the ordinary palm", () => {
  const eligible = (v, w = weather) => clearSightline(v, bounds, HOUSE_INTERIOR, w);
  assert(eligible(currentEye));
  assert(!eligible(currentEye.clone().setY(-6.6)));
  assert(!eligible(currentEye.clone().setY(18)));
  assert(eligible(currentEye.clone().setY(18), { marine: 0 }));
  assert(!eligible(currentEye, { marine: 1, marineTop: 13 }));
});
function fixture() {
  const scene = new THREE.Scene(),
    parent = new THREE.Group(),
    light = new THREE.DirectionalLight(),
    c = camera();
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-3, 0, 0), new THREE.Vector3(3, 0, 0), new THREE.Vector3(0, 1, 0)]);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5);
  mesh.position.set(2.9, 12.7, 12.7);
  parent.add(mesh);
  scene.add(parent, light);
  scene.updateMatrixWorld();
  const crown = createPalmCrown(scene, mesh, HOUSE_INTERIOR);
  const renderer = {
    shadowMap: { autoUpdate: true, needsUpdate: true },
    autoClear: false,
    target: "normal",
    getRenderTarget() {
      return this.target;
    },
    setRenderTarget(target) {
      this.target = target;
    },
    clear() {
      this.cleared = true;
    },
    getContext() {
      return { isContextLost: () => false };
    },
  };
  return { scene, parent, light, mesh, c, crown, renderer };
}
test("coverage borrows live lights and leaves the shadow caster and main camera intact", () => {
  const { scene, parent, light, mesh, c, crown, renderer } = fixture();
  const original = c.projectionMatrix.clone();
  const props = mesh.material;
  let disposed = false,
    subscene;
  renderer.render = (local, tile) => {
    subscene = local;
    assert.deepEqual(local.children, [light, mesh]);
    assert.equal(mesh.parent, parent);
    assert.equal(light.parent, scene);
    assert(!renderer.shadowMap.autoUpdate && !renderer.shadowMap.needsUpdate);
    assert(props.colorWrite && props.depthWrite);
    assert.equal(renderer.target.width, 1536);
    renderer.target.addEventListener("dispose", () => {
      disposed = true;
    });
    const base = mesh.position.clone().project(c),
      q = mesh.position.clone().project(tile);
    const start = crown.settings.crownTile.value;
    assert(Math.abs((q.x + 1) * 256 + start.x - ((base.x + 1) * width) / 2) < 1e-9);
    assert(Math.abs((q.y + 1) * 256 + start.y - ((base.y + 1) * height) / 2) < 1e-9);
    assert(Math.abs(q.z - base.z) < 1e-9);
  };
  crown.begin(c, width, height, weather);
  assert(!props.depthWrite && !props.colorWrite);
  assert(crown.draw(renderer, "normal", c));
  assert.equal(crown.bytes, 27 * 2 ** 20);
  assert.equal(mesh.geometry.boundingSphere.radius, 5);
  assert(c.projectionMatrix.equals(original));
  assert.equal(subscene.children.length, 0);
  assert(renderer.shadowMap.autoUpdate && renderer.shadowMap.needsUpdate && !renderer.autoClear);
  assert.equal(renderer.target, "normal");
  assert(!crown.draw(renderer, "normal", c));
  assert.equal(crown.evidence().coverage, 0);
  crown.release();
  assert(disposed && crown.bytes === 0);
  assert.equal(crown.settings.crownColor.value, null);
  assert.equal(crown.settings.crownDepth.value, null);
});
test("an interrupted pass restores the original material, including a hidden parent or a cutaway", () => {
  const { parent, mesh, c, crown } = fixture();
  crown.begin(c, width, height, weather);
  crown.restore();
  assert(mesh.material.colorWrite && mesh.material.depthWrite);
  parent.visible = false;
  crown.begin(c, width, height, weather);
  assert(mesh.material.colorWrite);
  parent.visible = true;
  mesh.material.depthWrite = false;
  crown.begin(c, width, height, weather);
  crown.restore();
  assert(mesh.material.colorWrite && !mesh.material.depthWrite);
});
test("a failed extra draw repairs the same frame, disables the tile and releases its memory", () => {
  const { scene, mesh, c, crown, renderer } = fixture();
  let repaired = false;
  renderer.render = (local, view) => {
    if (local !== scene) throw Error("synthetic allocation failure");
    assert(view === c && renderer.cleared && mesh.material.colorWrite && mesh.material.depthWrite);
    repaired = true;
  };
  crown.begin(c, width, height, weather);
  assert.equal(crown.draw(renderer, "normal", c), false);
  assert(repaired && crown.evidence().disabled);
  assert.equal(crown.bytes, 0);
  crown.begin(c, width, height, weather);
  assert(mesh.material.depthWrite && mesh.material.colorWrite);
});
