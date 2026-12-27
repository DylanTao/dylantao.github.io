import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { createNorenCloth, createNorenRig, norenFrameFromScene, norenWind } from "../assets/js/home-scene/onsen-noren.mjs";

const frame = { version: 1, translation: [2.7, 4.74, 15.55], yaw: 0, span: 1.08, drop: 0.96 };
const STEP = 1 / 30;
const near = (actual, wanted, tolerance = 1e-10) => assert.ok(Math.abs(actual - wanted) < tolerance, String(actual) + " vs " + wanted);
const sceneWithRail = () => {
  const scene = new THREE.Scene();
  const marker = new THREE.Group();
  marker.userData.nativeNorenFrame = JSON.stringify(frame);
  scene.add(marker);
  return { scene, marker };
};
const breeze = {
  sampleIndoor(_x, y, z, time, out) {
    return Object.assign(out, [0.08, 0.02 * Math.sin(y + time), 0.38 + 0.11 * Math.sin(z + time * 1.4)]);
  },
};

test("the native rail supplies the one final world frame", () => {
  const asset = (name) => readFileSync(new URL("../assets/models/home/" + name, import.meta.url));
  const manifest = JSON.parse(asset("manifest.json"));
  const data = asset(manifest.shell);
  const delivery = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  const rail = delivery.nodes.find((node) => node.extras?.nativeNorenFrame);
  assert.equal(rail.extras.installationGroup, "upper");
  assert.ok(manifest.installationReceivers.groups[rail.extras.installationGroup]);
  assert.deepEqual(JSON.parse(rail.extras.nativeNorenFrame).translation, frame.translation);
  assert.equal(norenFrameFromScene(new THREE.Scene()), null);
  const { scene, marker } = sceneWithRail();
  const { translation, yaw, span, drop } = frame;
  assert.deepEqual(norenFrameFromScene(scene), { translation, yaw, span, drop });
  const repeat = marker.clone();
  scene.add(repeat);
  assert.deepEqual(norenFrameFromScene(scene), { translation, yaw, span, drop });
  repeat.userData.nativeNorenFrame = { ...frame, yaw: Math.PI / 2 };
  assert.throws(() => norenFrameFromScene(scene), /Conflicting/);
  scene.remove(repeat);
  marker.userData.nativeNorenFrame = { ...frame, drop: -1 };
  assert.throws(() => norenFrameFromScene(scene), /Invalid/);
});

test("sheltered wind samples the real world once and rotates back to the cloth axes", () => {
  const observed = [];
  const coast = {
    sampleIndoor(x, y, z, time, out) {
      observed.push([x, y, z, time]);
      out[0] = 0.15;
      out[1] = 0.05;
      out[2] = 0.45;
      return out;
    },
  };
  const draft = norenWind(coast, { ...frame, yaw: Math.PI / 2 });
  const sample = [0, 0, 0];
  assert.equal(draft.sample(0.3, -0.52, 0.1, 32, sample), sample);
  observed[0].forEach((n, i) => near(n, [2.8, 4.22, 15.25, 32][i]));
  sample.forEach((n, i) => near(n, [-0.324, 0.036, 0.108][i]));
  const gust = norenWind({ sampleIndoor: (_x, _y, _z, _t, out) => Object.assign(out, [12, 1, 12]) }, frame);
  gust.sample(0, 0, 0, 0, sample);
  near(Math.hypot(...sample), 0.62);
});

test("two physical flax drops hold their header and open center seam through a sheltered gust", () => {
  const { island, grids } = createNorenCloth({ frame, wind: norenWind(breeze, frame) });
  assert.equal(island.count, 330);
  assert.equal(grids.length, 2);
  island.settle(0.55);
  const still = Array.from(island.positions);
  const [left, right] = grids;
  let minSplit = Infinity;
  let minStagger = Infinity;
  for (let n = 1; n <= 210; n++) {
    island.step(STEP * n);
    for (let r = 0; r < left.rows; r++) {
      const a = 3 * left.index(left.columns - 1, r),
        b = 3 * right.index(0, r);
      minSplit = Math.min(minSplit, island.positions[b] - island.positions[a]);
      minStagger = Math.min(minStagger, island.positions[b + 2] - island.positions[a + 2]);
    }
  }
  for (const grid of grids)
    for (let c = 0; c < grid.columns; c++) {
      const index = grid.index(c, 0);
      assert.equal(island.isKinematic(index), true);
      for (let a = 0; a < 3; a++) assert.equal(island.positions[3 * index + a], still[3 * index + a]);
    }
  assert.ok(minSplit > 0.019, "minimum opening between the drops " + minSplit);
  assert.ok(minStagger > 0.016, "minimum seam depth " + minStagger);
  assert.ok(island.strain(null, true) < 0.09, "fabric strain " + island.strain(null, true));
  assert.ok(
    island.positions.some((value, i) => Math.abs(value - still[i]) > 0.0005),
    "the shaped fabric moves in the draft"
  );
});

test("a cold rig stays lazy, casts opaque shadows and holds on pause, reduced motion and offscreen", () => {
  const { scene } = sceneWithRail();
  const binds = [];
  const rig = createNorenRig({ scene, coast: breeze, bindMaterial: (material) => binds.push(material) });
  const camera = new THREE.PerspectiveCamera(47, 1.25, 0.05, 100);
  let time = 0;
  let state;
  const tick = (extra = {}) => {
    rig.step({ camera, canvasHeight: 750, delta: STEP, time: (time += STEP), moving: true, reduced: false, ...extra });
    state = rig.evidence();
  };
  camera.position.set(5, 1, 1);
  camera.lookAt(2.7, 4.2, 15.55);
  for (let f = 0; f < 8; f++) tick();
  assert.equal(state.ready, false);
  assert.equal(binds.length, 0);
  camera.position.set(2.37, 4.22, 13.78);
  camera.lookAt(2.7, 4.17, 15.55);
  tick();
  assert.equal(state.ready, true);
  assert.equal(state.inView, true);
  assert.equal(binds.length, 1);
  assert.equal(binds[0].userData.installationGroup, "upper");
  assert.ok(binds[0].defines.SHEER_OPAQUE !== undefined);
  assert.equal(binds[0].depthWrite, true);
  assert.deepEqual(
    rig.group.children.map((object) => object.name),
    ["noren left", "noren right"]
  );
  for (const leaf of rig.group.children) {
    assert.ok(leaf.castShadow && leaf.receiveShadow);
    assert.equal(leaf.userData.walk, "through");
    assert.equal(leaf.material, binds[0]);
  }
  const surfaces = rig.group.children.map(({ geometry }) => {
    const cloth = geometry.getAttribute("norenCloth");
    const uv = geometry.getAttribute("uv");
    const columns = cloth.count / 15;
    const first = 7 * columns;
    const width = uv.getX(first + columns - 1);
    const middle = [];
    for (let i = first; i < first + columns; i++) {
      const u = uv.getX(i);
      near(cloth.getX(i), Math.min(u, width - u), 1e-7);
      middle.push(cloth.getY(i));
    }
    assert.ok(Math.min(...middle) < -0.025, "the far face has a real concave fold");
    assert.ok(Math.max(...middle) > 0.025, "the near face has a real concave fold");
    return { cloth, first, middle };
  });
  for (let f = 0; f < 28; f++) tick();
  assert.ok(state.windMetersPerSecond > 0.14);
  assert.ok(state.steps >= 20);
  for (const { cloth, first, middle } of surfaces) {
    assert.ok(middle.some((angle, c) => Math.abs(cloth.getY(first + c) - angle) > 0.001));
  }
  rig.group.updateMatrixWorld(true);
  // The staggered split covers practical eye-level approaches from both sides.
  for (const sign of [-1, 1]) {
    const point = new THREE.Vector3(2.7 + sign * 0.18, 4.19, 15.55 + sign * 1.45);
    const target = new THREE.Vector3(2.7 - sign * 0.18, 4.19, 15.55 - sign * 1.45);
    const ray = new THREE.Raycaster(point, target.sub(point).normalize(), 0.05, 3);
    assert.ok(ray.intersectObjects(rig.group.children).length > 0);
  }
  const held = state;
  for (let f = 0; f < 12; f++) tick({ moving: false });
  assert.equal(state.steps, held.steps);
  assert.deepEqual(state.hems, held.hems);
  tick({ moving: false, reduced: true });
  assert.equal(state.sleeping, true);
  assert.equal(state.kineticEnergy, 0);
  const still = state;
  for (let f = 0; f < 12; f++) tick({ moving: false, reduced: true });
  assert.deepEqual(state.hems, still.hems);
  camera.lookAt(2.7, 4.0, 11);
  for (let f = 0; f < 7; f++) tick();
  assert.equal(state.inView, false);
  assert.equal(state.steps, held.steps);
  rig.dispose();
  assert.equal(scene.getObjectByName("Onsen entry noren"), undefined);
});

test("all five walking profiles lift the linen from either side and the pinned sleeve stays put", () => {
  for (const id of ["lizard", "south-park", "rick-and-morty", "simpsons", "ghibli"])
    for (const direction of [1, -1]) {
      const yaw = direction === 1 ? 0 : Math.PI / 2;
      const { island, passage, grids } = createNorenCloth({ frame: { ...frame, yaw } });
      island.settle(0.55);
      const rest = island.positions.slice();
      const inner = (side, axis) => island.positions[3 * grids[side].index(side ? 0 : 10, 14) + axis];
      let opening = 0,
        carry = 0,
        peak = 0;
      for (let i = 0; i < 205; i++) {
        const z = direction * (i - 20) * STEP * 1.1;
        const walker = { x: 2.7 - 0.05 * Math.cos(yaw) + z * Math.sin(yaw), y: 2.6, z: 15.55 + z * Math.cos(yaw) + 0.05 * Math.sin(yaw) };
        passage.step(i * STEP, 1, walker, id, yaw + (direction === 1 ? 0 : Math.PI));
        opening = Math.max(opening, inner(1, 0) - inner(0, 0));
        carry = Math.max(carry, (direction * (inner(1, 2) + inner(0, 2))) / 2);
        peak = Math.max(peak, island.strain(null, true));
        for (const panel of grids)
          for (let col = 0; col < 11; col++) {
            const k = 3 * panel.index(col, 0);
            for (let axis = 0; axis < 3; axis++) assert.equal(island.positions[k + axis], rest[k + axis]);
          }
      }
      assert.ok(opening > 0.4 && opening < frame.span, id + " hem opening " + opening);
      assert.ok(carry > 0.35 && carry < frame.drop, id + " carried forward " + carry);
      assert.ok(peak < 0.16, id + " peak tensile strain " + peak);
      near(inner(1, 0) - inner(0, 0), 0.048, 0.005);
    }
});

test("opening the view in the middle of a crossing does not launch the hem", () => {
  for (const weight of [0.5, 1])
    for (const direction of [1, -1]) {
      const { island, passage } = createNorenCloth({ frame });
      island.settle(0.55);
      let peak = 0,
        maxSpeed = 0;
      for (let i = 0; i < 60; i++) {
        const z = direction * (0.08 + i * 1.1 * STEP);
        passage.step(i * STEP, weight, { x: 2.65, y: 2.6, z: 15.55 + z }, "south-park", direction === 1 ? 0 : Math.PI);
        peak = Math.max(peak, island.strain(null, true));
        maxSpeed = Math.max(maxSpeed, island.state.maxSpeed);
      }
      assert.ok(maxSpeed > 1 && maxSpeed < 4, "maximum vertex speed " + maxSpeed);
      assert.ok(peak < 0.16, "peak strain under late contact " + peak);
    }
});

test("Walk parts the actual meshes for an off-centre eye, even when time is stopped", () => {
  const ray = new THREE.Raycaster();
  ray.near = 0.05;
  for (const [x, dir] of [
    [2.55, -1],
    [2.9, 1],
    [2.7, -1],
  ]) {
    for (const mode of ["live", "paused", "reduced"]) {
      const { scene } = sceneWithRail();
      const rig = createNorenRig({ scene, coast: breeze });
      const camera = new THREE.PerspectiveCamera(62, 1.6, ray.near, 100);
      let time = 0;
      const tick = (distance, active = true) => {
        const z = 15.55 + dir * distance;
        camera.position.set(x, 4.2, z + dir * 0.14);
        camera.lookAt(x, 4.2, camera.position.z + dir);
        rig.step({
          camera,
          canvasHeight: 750,
          time: (time += STEP),
          delta: STEP,
          moving: mode === "live",
          reduced: mode === "reduced",
          avatarId: "lizard",
          walk: { active, position: [x, 2.6, z], yaw: dir === 1 ? 0 : Math.PI },
        });
        scene.updateMatrixWorld();
      };
      const blocked = () => {
        let count = 0;
        for (const u of [-0.2, 0, 0.2])
          for (const v of [-0.2, 0, 0.2]) {
            ray.setFromCamera({ x: u, y: v }, camera);
            if (ray.intersectObject(rig.group).length) count++;
          }
        return count;
      };
      tick(-0.32, false);
      assert.ok(blocked() > 0, "the same camera without a walker sees fabric");
      const panels = () => rig.group.children.map((m) => m.geometry.attributes.position.array.slice());
      const base = panels();
      for (let f = -12; f <= 10; f++) {
        tick(f * STEP * 2);
        if (Math.abs(f) <= 5) assert.equal(blocked(), 0, JSON.stringify({ x, dir, mode, f }));
      }
      const state = rig.evidence();
      assert.equal(state.draws, 2);
      assert.equal(state.particles, 330);
      assert.equal(state.steps > 0, mode === "live");
      assert.equal(state.reach, 0);
      if (mode !== "live") {
        assert.deepEqual(panels(), base);
        tick(0);
        assert.equal(blocked(), 0);
        assert.notDeepEqual(panels(), base);
        tick(0, false);
        assert.deepEqual(panels(), base);
      }
      rig.dispose();
    }
  }
});

test("a walk on the floor below the curtain cannot wake the cloth", () => {
  const { island, passage } = createNorenCloth({ frame });
  island.settle(0.55);
  const revision = island.state.revision;
  passage.step(STEP, 1, { x: 2.65, y: 0, z: 15.55 }, "lizard");
  assert.equal(island.state.revision, revision);
  assert.equal(island.state.sleeping, true);
});
