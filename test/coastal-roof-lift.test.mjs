import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { createRoofLift, ROOF_LIFT, roofLiftPose } from "../assets/js/home-scene/roof-lift.mjs";
import { canPreparePrograms, prepareFramePrograms, waitForPrograms } from "../assets/js/home-scene/program-warmup.mjs";

test("a room can reuse a resolved link but never a failed, timed-out or replaced one", async () => {
  let polls = 0;
  let available = false;
  let fail = true;
  const program = {
    program: {},
    isReady() {
      polls++;
      return available;
    },
    getUniforms() {},
    getAttributes() {
      if (fail) throw new Error("link interrupted");
    },
  };
  const renderer = {
    extensions: { has: (name) => name === "KHR_parallel_shader_compile" },
    properties: { get: () => ({ programs: new Map([["beauty", program]]) }) },
  };
  const visit = () => waitForPrograms(renderer, [{}], { timeout: 0 });
  assert.equal(await visit(), false);
  available = true;
  await assert.rejects(visit(), /link interrupted/);
  fail = false;
  assert.equal(await visit(), true);
  assert.equal(await visit(), true);
  assert.equal(polls, 3);
  program.program = undefined;
  assert.equal(await visit(), true);
  assert.equal(polls, 3, "never poll a destroyed handle");
  program.program = {};
  assert.equal(await visit(), true);
  assert.equal(polls, 4, "a new handle on the old wrapper still has to link");
});

test("a room and its finishes can wait together on one driver link", async () => {
  let ready = false;
  const events = [];
  const program = {
    program: {},
    isReady: () => ready,
    getUniforms: () => events.push("uniforms"),
    getAttributes: () => events.push("attributes"),
  };
  const renderer = {
    extensions: { has: (name) => name === "KHR_parallel_shader_compile" },
    properties: { get: () => ({ programs: new Map([["beauty", program]]) }) },
  };
  const room = waitForPrograms(renderer, [{}]);
  const finishes = waitForPrograms(renderer, [{}]);
  ready = true;
  assert.deepEqual(await Promise.all([room, finishes]), [true, true]);
  assert.deepEqual(events, ["uniforms", "attributes"]);
});

test("losing the device or leaving a home retires pending links and unsent batches", async () => {
  for (const cause of ["lost", "disposed"]) {
    let stopped = false,
      polls = 0,
      submissions = 0,
      bound = null;
    const program = {
      program: {},
      isReady() {
        polls++;
        stopped = true;
        return false;
      },
    };
    const shouldContinue = () => !(stopped && cause === "disposed");
    const renderer = {
      extensions: { has: (name) => name === "KHR_parallel_shader_compile" },
      getContext: () => ({ isContextLost: () => stopped && cause === "lost" }),
      properties: { get: () => ({ programs: new Map([["late", program]]) }) },
      getRenderTarget: () => bound,
      setRenderTarget: (target) => (bound = target),
      shadowMap: { enabled: false },
      compile() {
        submissions++;
        return new Set();
      },
    };
    assert.equal(await waitForPrograms(renderer, [{}], { shouldContinue, timeout: 64 }), false);
    assert.equal(polls, 1, "no driver calls after the first interrupted poll");
    stopped = false;
    const scene = new THREE.Scene();
    const materials = Array.from({ length: 14 }, () => new THREE.MeshBasicMaterial());
    for (const material of materials) scene.add(new THREE.Mesh(new THREE.BufferGeometry(), material));
    const result = await prepareFramePrograms(renderer, scene, new THREE.Camera(), {
      shouldContinue,
      target: {},
      onProgress: () => (stopped = true),
      passes: [{ material: materials[0], prepare: () => assert.fail("screen pass after interruption") }],
    });
    assert.equal(result, false);
    assert.equal(submissions, 1);
    assert.equal(bound, null);
    assert.deepEqual(
      scene.children.map((mesh) => mesh.material),
      materials
    );
  }
});

test("the lift follows the same hardware gate as its compiler", async () => {
  const renderer = (parallel, name) => ({
    extensions: {
      has: (key) => (key === "KHR_parallel_shader_compile" ? parallel : !!name),
      get: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
    },
    getContext: () => ({ getParameter: () => name }),
  });
  for (const device of [renderer(false), renderer(true, "ANGLE (SwiftShader)"), renderer(true, "llvmpipe")]) {
    assert.equal(canPreparePrograms(device), false);
    assert.equal(await prepareFramePrograms(device), false);
  }
  assert.ok(canPreparePrograms(renderer(true, "Intel Arc")));
  assert.ok(canPreparePrograms(renderer(true)), "unavailable renderer names leave the extension authoritative");
});

test("Whole home prepares the moving roof keys without drawing, changing the seat or losing them when the garden streams", async () => {
  const scene = new THREE.Scene();
  const shell = new THREE.Group();
  scene.add(shell);
  function add(name, channels, data = {}) {
    const geometry = new THREE.BoxGeometry();
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(24 * channels), channels));
    const material = new THREE.MeshPhysicalMaterial({ name, vertexColors: true, side: THREE.DoubleSide });
    material.customProgramCacheKey = () => "finish:" + name;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData = data;
    shell.add(mesh);
    return mesh;
  }
  add("chalk limestone", 3);
  add("linen", 3);
  const roof = add("chalk limestone", 4, { cutawayOverviewOnly: true });
  const brass = add("brushed brass", 4, { cutawayCompanionSupport: "bay" });
  const linen = add("linen", 4);
  const lift = createRoofLift(scene);
  const root = lift.warmupRoot(shell);
  assert.equal(root, lift.warmupRoot(shell));
  assert.equal(root.parent, null);
  assert.equal(lift.evidence().copies, 0);
  assert.deepEqual(
    root.children.map((m) => m.geometry),
    [roof.geometry, brass.geometry, linen.geometry]
  );
  let retired = 0;
  for (const copy of root.children) {
    assert.equal(copy.material.customProgramCacheKey(), "finish:" + copy.material.name);
    assert.equal(copy.material.side, THREE.DoubleSide);
    assert.ok(copy.material.transparent && copy.material.forceSinglePass && !copy.material.depthWrite);
    copy.material.addEventListener("dispose", () => retired++);
  }
  const target = {},
    previous = {},
    screen = new THREE.MeshBasicMaterial(),
    camera = new THREE.Camera();
  let bound = previous;
  const seen = new Set();
  const renderer = {
    extensions: { has: (s) => s === "KHR_parallel_shader_compile" },
    getRenderTarget: () => bound,
    setRenderTarget: (value) => (bound = value),
    properties: { get: () => ({}) },
    shadowMap: { enabled: false },
    compile(group, view, lights) {
      const batch = new Set();
      group.traverse((m) => {
        if (!m.material) return;
        assert.equal(bound, m.material === screen ? null : target);
        if (m.material !== screen) {
          assert.equal(lights, scene);
          assert.equal(view, camera);
        }
        seen.add(m.material);
        batch.add(m.material);
      });
      return batch;
    },
  };
  assert.ok(await prepareFramePrograms(renderer, scene, camera, { target, lift: root, passes: [{ material: screen, toScreen: true }] }));
  assert.equal(bound, previous);
  assert.ok(seen.has(roof.material) && seen.has(screen) && root.children.every((copy) => seen.has(copy.material)));
  seen.clear();
  const late = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  assert.ok(await prepareFramePrograms(renderer, scene, camera, { target, roots: [late], lift: root }));
  assert.ok(seen.has(late.material) && !seen.has(roof.material) && root.children.every((copy) => seen.has(copy.material)));
  assert.ok(roof.visible && !roof.material.transparent && roof.material.depthWrite);
  const supports = [{ plant: brass, support: roof }];
  lift.sync([roof], supports, true, { overview: false });
  lift.sync([roof], supports, true, { overview: true, dt: 0.13 });
  const moving = scene.getObjectByName("Moving section roof").children[0];
  assert.equal(moving.geometry, root.children[0].geometry);
  assert.equal(moving.material.customProgramCacheKey(), root.children[0].material.customProgramCacheKey());
  lift.sync([roof], [...supports, { plant: linen, support: roof }], true, { overview: true, dt: 0.03 });
  assert.equal(retired, 0);
  lift.dispose();
  assert.equal(retired, 3);
});

test("upper roofs and late planting prepare each missing moving finish once, with its vertex colour width", () => {
  const lift = createRoofLift(new THREE.Scene());
  const roofs = new THREE.Group();
  const mesh = (name, channels) => {
    const geometry = new THREE.BufferGeometry();
    if (channels) geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(channels), channels));
    const material = new THREE.MeshStandardMaterial({ name, vertexColors: !!channels, side: THREE.DoubleSide });
    material.customProgramCacheKey = () => "surface:" + name;
    return new THREE.Mesh(geometry, material);
  };
  const stone = mesh("golden coastal sandstone", 4);
  const chalk = mesh("chalk limestone", 3);
  const pane = mesh("facade low-iron glass", 0);
  const grass = mesh("dry coastal grass leaf", 4);
  roofs.add(mesh(stone.material.name, 3), mesh(chalk.material.name, 4), stone, chalk, pane);
  assert.equal(lift.openingVariants([roofs]), null, "software rendering has no warm-up root");
  const first = lift.warmupRoot(roofs);
  assert.equal(first.children.length, 0);
  const upper = lift.openingVariants([roofs]);
  const garden = lift.openingVariants([grass]);
  assert.equal(first.children.length, 0, "no additional first-frame programs");
  assert.equal(lift.openingVariants([roofs, grass]), null);
  const copies = upper.children.concat(garden.children);
  const sources = [stone, chalk, pane, grass];
  assert.equal(copies.length, sources.length);
  let disposed = 0;
  for (const [i, copy] of copies.entries()) {
    const source = sources[i];
    assert.equal(copy.geometry, source.geometry);
    assert.notEqual(copy.material, source.material);
    assert.equal(copy.material.customProgramCacheKey(), source.material.customProgramCacheKey());
    assert.ok(copy.material.transparent && copy.material.forceSinglePass && !copy.material.depthWrite);
    assert.ok(!source.material.transparent && source.material.depthWrite);
    copy.material.addEventListener("dispose", () => disposed++);
  }
  lift.sync([roofs], [], false);
  lift.sync([roofs], [{ plant: grass, support: roofs }], true, { dt: 0.1 });
  assert.equal(disposed, 0);
  lift.dispose();
  assert.equal(disposed, copies.length);
});

test("a room arriving during the opening pass joins the six-material batches only once", async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.Camera(),
    previous = {},
    target = {},
    materials = Array.from({ length: 32 }, () => new THREE.MeshBasicMaterial()),
    shared = [materials[6], materials[14]],
    late = new THREE.Mesh(undefined, shared),
    last = new THREE.Mesh(),
    batches = [],
    progress = [];
  scene.add(...materials.slice(0, 14).map((m) => new THREE.Mesh(undefined, m)));
  let bound = previous;
  const renderer = {
    extensions: { has: (name) => name === "KHR_parallel_shader_compile" },
    getRenderTarget: () => bound,
    setRenderTarget: (next) => (bound = next),
    properties: { get: () => ({}) },
    shadowMap: { enabled: false },
    compile(root, view, lights) {
      assert.equal(lights, scene);
      assert.equal(bound, target);
      assert.equal(view, camera);
      const batch = new Set();
      root.traverse(({ material }) => {
        for (const m of [material].flat()) if (m) batch.add(m);
      });
      batches.push([...batch]);
      return batch;
    },
  };
  const onProgress = (fraction) => {
    progress.push(fraction);
    assert.equal(bound, previous);
    assert.equal(late.material, shared);
    if (!late.parent) scene.add(late, ...materials.slice(15).map((m) => new THREE.Mesh(undefined, m)));
    // A later arrival during the extension must wait for the final sweep.
    if (batches.length === 3) scene.add(last);
  };
  assert.equal(await prepareFramePrograms(renderer, scene, camera, { target, wait: false, collectArrivals: true, onProgress }), false);
  assert.ok(
    batches.every((batch) => batch.length <= 6),
    batches.map((b) => b.length).join(", ")
  );
  assert.deepEqual(
    batches.flat().map((m) => m.id),
    materials.map((m) => m.id)
  );
  assert.equal(late.material, shared);
  assert.equal(bound, previous);
  assert.deepEqual(
    progress,
    [...progress].sort((a, b) => a - b)
  );
  assert.equal(progress.at(-1), 0.4);
  batches.length = 0;
  assert.ok(await prepareFramePrograms(renderer, scene, camera, { target }));
  assert.deepEqual(
    batches.flat().map((m) => m.id),
    [...materials, last.material].map((m) => m.id)
  );
});

test("a material batch skips empty trees but keeps shared materials, live attachments and the render target", async () => {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const target = {};
  const previous = {};
  const materials = Array.from({ length: 13 }, () => new THREE.MeshBasicMaterial());
  const first = new THREE.Group();
  const second = new THREE.Group();
  const lift = new THREE.Group();
  const shared = [materials[0], materials[6]];
  first.add(...materials.slice(0, 6).map((m) => new THREE.Mesh(undefined, m)));
  second.add(new THREE.Mesh(undefined, shared), ...materials.slice(7, 12).map((m) => new THREE.Mesh(undefined, m)));
  lift.add(new THREE.Mesh(undefined, materials[12]));
  const roots = [first, second, lift];
  let bound = previous;
  const calls = [];
  const renderer = {
    extensions: { has: (name) => name === "KHR_parallel_shader_compile" },
    getRenderTarget: () => bound,
    setRenderTarget: (next) => (bound = next),
    properties: { get: () => ({}) },
    shadowMap: { enabled: false },
    compile(root, view, lights) {
      assert.equal(bound, target);
      assert.equal(view, camera);
      assert.equal(lights, scene);
      const batch = new Set();
      root.traverse((object) => {
        for (const m of [object.material].flat()) if (m) batch.add(m);
      });
      calls.push([roots.indexOf(root), [...batch].map((m) => materials.indexOf(m))]);
      return batch;
    },
  };
  const late = new THREE.Mesh(undefined, materials[12]);
  const onProgress = (fraction) => {
    assert.equal(bound, previous);
    assert.equal(second.children[0].material, shared);
    if (fraction > 0.2 && !late.parent) first.add(late);
  };
  assert.ok(await prepareFramePrograms(renderer, scene, camera, { roots, target, onProgress }));
  assert.deepEqual(calls, [
    [0, [0, 1, 2, 3, 4, 5]],
    [1, [0]],
    [1, [6, 7, 8, 9, 10, 11]],
    [0, [12]],
    [2, [12]],
  ]);
  renderer.compile = () => {
    throw new Error("compile interrupted");
  };
  await assert.rejects(prepareFramePrograms(renderer, scene, camera, { roots, target }), /compile interrupted/);
  assert.equal(bound, previous);
  assert.equal(second.children[0].material, shared);
  assert.equal(lift.children[0].material, materials[12]);
});

test("roof opens from back to front, fades after rising, and returns along the same curve", () => {
  assert.equal(ROOF_LIFT.seconds, 0.4);
  assert.equal(roofLiftPose(0, 0).onSeat, true);
  assert.equal(roofLiftPose(0.12, 1).onSeat, true);
  const early = roofLiftPose(0.12, 0);
  assert.ok(early.lift > 0 && early.opacity < 1);
  const halfway = roofLiftPose(0.5, 0);
  assert.ok(halfway.lift > 0.3 && halfway.opacity > 0 && halfway.opacity < 1);
  assert.equal(roofLiftPose(1, 0.7).gone, true);
  assert.equal(roofLiftPose(1, 0.7).lift, 0.5);
});

test("exact roof and rooted plant geometry follows the lift while native transforms stay on the seat", () => {
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial());
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 3), new THREE.MeshStandardMaterial());
  const mainlandLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 3), new THREE.MeshStandardMaterial());
  roof.position.set(1, 5, 2);
  leaf.position.set(0.6, 5.65, 2);
  world.add(roof, leaf, mainlandLeaf);
  scene.updateMatrixWorld(true);
  const original = [roof.matrixWorld.clone(), leaf.matrixWorld.clone()];
  const plants = [{ plant: leaf, support: roof }];
  const lift = createRoofLift(scene);
  lift.sync([roof], plants, false);
  lift.sync([roof], plants, true, { dt: 0.08 });
  const moving = scene.getObjectByName("Moving section roof");
  const [proxy, companion] = moving.children;
  assert.equal(lift.evidence().moving, 1);
  assert.equal(roof.visible, false);
  assert.equal(leaf.visible, false);
  assert.equal(mainlandLeaf.visible, true);
  assert.equal(proxy.geometry, roof.geometry);
  assert.equal(companion.geometry, leaf.geometry);
  assert.ok(proxy.matrix.elements[13] > roof.position.y);
  assert.ok(Math.abs(proxy.matrix.elements[13] - roof.position.y - (companion.matrix.elements[13] - leaf.position.y)) < 1e-8);
  assert.ok(roof.matrixWorld.equals(original[0]) && leaf.matrixWorld.equals(original[1]));
  assert.ok(proxy.material.transparent && proxy.material.depthWrite === false);
  assert.equal(roof.material.transparent, false);
  // A direction change from the same frame recovers without a jump.
  const partial = lift.evidence().progress;
  lift.sync([roof], plants, false, { dt: 0.02 });
  assert.ok(Math.abs(lift.evidence().progress - (partial - 0.05)) < 1e-8);
  // A walking or reduced-motion request restores the native enclosure now.
  lift.sync([roof], plants, false, { instant: true });
  assert.ok(roof.visible && leaf.visible && !moving.visible && !lift.sectionOpen && !lift.busy);
  lift.sync([roof], plants, true, { dt: 0.08 });
  lift.settle();
  assert.ok(!roof.visible && !leaf.visible && !moving.visible && lift.sectionOpen && !lift.busy);
  lift.dispose();
  assert.equal(moving.parent, null);
});

test("local ceiling bays lift in the ordinary whole-home section and seat on the way into a room", () => {
  const scene = new THREE.Scene();
  const main = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const bay = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  bay.userData.cutawayOverviewOnly = true;
  scene.add(main, bay);
  const lift = createRoofLift(scene);
  lift.sync([main, bay], [], true, { overview: false });
  assert.deepEqual(lift.sectionPieces, [main]);
  assert.equal(main.visible, false);
  assert.equal(bay.visible, true);

  lift.sync([main, bay], [], true, { overview: true, dt: 0.14 });
  assert.deepEqual(lift.sectionPieces, [main], "the seated ceiling cannot mark the cut during its lift");
  assert.equal(lift.evidence().moving, 1);
  assert.equal(bay.visible, false);
  assert.equal(lift.busy, true);
  lift.settle();
  assert.deepEqual(lift.sectionPieces, [main, bay]);

  lift.sync([main, bay], [], true, { overview: false, dt: 0.12 });
  assert.equal(lift.evidence().moving, 1);
  assert.equal(lift.evidence().progress, 1);
  lift.sync([main, bay], [], true, { overview: false, instant: true });
  assert.deepEqual(lift.sectionPieces, [main]);
  assert.equal(bay.visible, true);
  assert.equal(lift.evidence().overviewProgress, 0);
  assert.equal(lift.busy, false);
  lift.dispose();
});
