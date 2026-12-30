import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import assert from "node:assert/strict";
import { SEA_LEVEL, seaCausticsGLSL, seaOpticsGLSL } from "../assets/js/home-scene/sea-optics.mjs";
import { WATER_IOR } from "../assets/js/home-scene/ocean-spectrum.mjs";
import { createWalkField } from "../assets/js/home-scene/colliders.mjs";
import { stepFlight } from "../assets/js/home-scene/walk-flight.mjs";
import { WALK, walkDirection, unitDisc } from "../assets/js/home-scene/walk-controls.mjs";
import { canDive, DIVE, diveDepth, diveHasSurfaced, diveTuck, insideDiveArea } from "../assets/js/home-scene/pacific-diving.mjs";
import {
  settlingSpeed,
  continuousDiveBed,
  createPacificUnderwater,
  createCrossing,
  createDiveSurface,
} from "../assets/js/home-scene/pacific-underwater.mjs";

const position = {
  x: 0,
  z: -25,
  foot: -8.46,
  vy: 0,
  grounded: false,
  wet: true,
};
const water = { id: "pacific", y: -7.35, floor: -11.4 };
const dt = 1 / 60;
const field = () => createWalkField({ min: [-3, -13, -30], max: [3, 0, -22] });
const depth = (eyes) => water.y - eyes.foot - DIVE.eyeHeight;

test("one column per distinct swim step, refreshed after a slide or a change of wave time", () => {
  const capsule = { ...position };
  const samples = [];
  const swim = { mode: "dive", depth: DIVE.initialDepth };
  const waterAt = (x, z) => {
    samples.push([x, z]);
    return x < 0 ? null : water;
  };
  const still = field();
  stepFlight(capsule, still, { dt: 0.1, swim, waterAt });
  assert.equal(samples.length, 1);
  samples.length = 0;
  stepFlight(capsule, still, { dt, dx: 0.04, swim, waterAt });
  assert.deepEqual(samples, [
    [0, -25],
    [0.02, -25],
    [0.04, -25],
  ]);
  const wall = { sweepBody: (s) => ({ ...s, x: -0.01, moved: 0.05, blocked: true }) };
  stepFlight(capsule, wall, { dt: 1 / 120, dx: 0.02, swim, waterAt });
  assert.deepEqual(samples.slice(-3), [
    [0.04, -25],
    [0.06, -25],
    [-0.01, -25],
  ]);
  assert.equal(capsule.wet, false);
});

test("only the measured connected Pacific makes Dive available", () => {
  assert.equal(canDive(water, position.foot, position.x, position.z), true);
  assert.equal(canDive({ ...water, id: "infinity" }, position.foot, position.x, position.z), false);
  assert.equal(canDive({ ...water, floor: -8.2 }, -8.15, position.x, position.z), false);
  assert.equal(canDive({ ...water, floor: -8.45 }, -8.4, position.x, position.z), true);
  assert.equal(canDive({ id: "pacific", y: water.y }, position.foot, position.x, position.z), false);
  assert.equal(canDive(water, water.y, position.x, position.z), false);
  assert.equal(canDive(water, position.foot, 90, position.z), false);
  const forwardEye = DIVE.bounds.minZ - 0.14;
  assert.equal(insideDiveArea(0, forwardEye), false);
  assert.equal(insideDiveArea(0, forwardEye, DIVE.opticalMargin), true);
});

test("after a long downward stroke the swimmer can turn up immediately at the bed", () => {
  for (const hz of [30, 60, 120]) {
    const capsule = { ...position },
      collision = field();
    const swim = { mode: "dive", depth: DIVE.initialDepth };
    let tuck = 0,
      samples = 0;
    const waterAt = () => {
      samples++;
      return water;
    };
    const stroke = (pitch) => {
      stepFlight(capsule, collision, { dt: 1 / hz, waterAt, swim, stroke: { forward: 1, pitch } });
      tuck = diveTuck(water, capsule.foot, swim, tuck, 1 / hz);
      assert.ok(capsule.foot >= water.floor + DIVE.bottomClearance - 1e-8);
      return depth(capsule) + tuck;
    };
    let bottom;
    for (let i = 0; i < 9 * hz; i++) bottom = stroke(-WALK.pitchLimit);
    assert.equal(samples, 9 * hz, "steering reuses the current water column");
    assert.ok(bottom > 3.6 && Math.abs(bottom - swim.depth) < 0.001);
    let raised;
    for (let i = 0; i < hz / 5; i++) raised = stroke(WALK.pitchLimit);
    assert.ok(bottom - raised > 0.05, `first five centimetres at ${hz} Hz`);
  }
});

test("a rising bed sheds unreachable depth before the next stroke without pulling the swimmer down offshore", () => {
  const shelf = { ...water, floor: water.y - 1.05 };
  const level = diveDepth(3, 1, 0, dt, shelf);
  assert.ok(Math.abs(level - 0.635) < 1e-8);
  assert.ok(diveDepth(3, 1, 1, dt, shelf) < level);
  assert.equal(diveDepth(level, 1, 0, dt, water), level);
  assert.equal(diveDepth(3, 1, -1, dt, { ...water, floor: water.y - 0.65 }), DIVE.minDepth);
});

test("the real capsule dives, respects the modeled bed, and crosses the same surface on return", () => {
  const capsule = { ...position };
  const collision = field();
  const sink = { mode: "dive", depth: DIVE.initialDepth };
  const tick = (intent, steps) => {
    for (let i = 0; i < steps; i++) {
      stepFlight(capsule, collision, {
        dt,
        waterAt: () => water,
        swim: intent,
      });
      assert.ok(capsule.foot >= water.floor + DIVE.bottomClearance - 1e-8);
    }
  };
  tick(sink, 140);
  assert.ok(depth(capsule) > 0.53);
  assert.ok(depth(capsule) < 0.62);
  assert.ok(diveDepth(sink.depth, 1, -1.2, 4) > sink.depth);
  assert.ok(diveDepth(sink.depth, 1, 1.2, 1) < sink.depth);
  tick({ mode: "dive", depth: DIVE.maxDepth }, 200);
  assert.ok(capsule.foot <= water.floor + DIVE.bottomClearance + 0.01);
  tick({ mode: "surface" }, 160);
  assert.ok(diveHasSurfaced(water, capsule.foot));
  assert.ok(depth(capsule) < -0.51);
});

test("a submerged capsule cannot enter an isolated column or sweep through a rising seabed", () => {
  const capsule = { ...position, foot: -10.8 };
  const getWater = (x) => (x < -0.04 ? null : { ...water, floor: x > 0.04 ? -10.4 : water.floor });
  const collision = field();
  const intent = { mode: "dive", depth: 2.1 };
  for (const dx of [-0.22, 0.22]) {
    const result = stepFlight(capsule, collision, {
      dt,
      dx,
      waterAt: getWater,
      swim: intent,
    });
    assert.equal(result.blocked, true);
    assert.ok(Math.abs(capsule.x) <= 0.04);
  }
});

test("near the measured cells the swimming bed interpolates smoothly", () => {
  const sample = (x, z) => ({ height: x - 2 * z, rock: 0.4, reach: 0.2 });
  const bed = continuousDiveBed(sample, 0.47, 0.4);
  assert.ok(Math.abs(bed.height + 0.33) < 1e-12);
  assert.equal(bed.rock, 0.4);
  assert.equal(bed.reach, 0.2);
  assert.equal(
    continuousDiveBed(() => null, 0.47, 0.4),
    null
  );
});

test("only connected, measured ocean extends the air sweep past the native field boundary", () => {
  const collision = field();
  const start = { ...position, z: -29.4 };
  for (const column of [water, { ...water, id: "infinity" }, { id: "pacific", y: water.y }, null]) {
    const capsule = { ...start };
    for (let i = 0; i < 60; i++) stepFlight(capsule, collision, { dt, dz: -0.023, waterAt: () => column });
    if (column === water) assert.ok(capsule.z < -30.5);
    else assert.ok(capsule.z >= -30);
  }
  const swimmer = { ...start, z: DIVE.bounds.minZ + 0.28 };
  for (let i = 0; i < 60; i++) stepFlight(swimmer, collision, { dt, dz: -0.023, waterAt: () => water });
  assert.ok(swimmer.z >= DIVE.bounds.minZ && swimmer.z < DIVE.bounds.minZ + 0.08);
});

test("the sea, bed, kelp and both schools share the same ripple calculation and refracted light", () => {
  const root = new THREE.Group();
  const reef = createPacificUnderwater(root, {
    compact: true,
    bedAt: () => ({ height: -17, rock: 0, reach: 10 }),
    excluded: () => false,
  });
  const column = { submerged: true, depth: 4, floor: -17, surface: -7.35 };
  const sunDirection = new THREE.Vector3(0.8, 0.6, 0);
  reef.view(column, { seconds: 3.6, sunDirection });
  const meshes = root.children[0].children;
  const shaft = meshes.find((m) => m.material.uniforms?.diveDirection);
  const ray = shaft.material.uniforms.diveDirection;
  assert.ok(Math.abs(ray.value.length() - 1) < 1e-6);
  assert.ok(Math.abs(ray.value.x - 0.8 / WATER_IOR) < 1e-6);
  assert.ok(ray.value.y > sunDirection.y);
  assert.ok(seaOpticsGLSL().includes(seaCausticsGLSL));
  const surfaces = meshes.filter((m) => !m.material.isShaderMaterial);
  assert.equal(surfaces.length, 4);
  const uniforms = surfaces.map(({ material }) => {
    const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "#include <color_fragment>\n#include <opaque_fragment>" };
    material.onBeforeCompile(shader);
    assert.ok(shader.fragmentShader.includes(seaCausticsGLSL));
    assert.equal(shader.uniforms.diveRay, ray);
    return shader.uniforms;
  });
  for (const u of uniforms) {
    assert.equal(u.diveTime, uniforms[0].diveTime);
    assert.equal(u.seaCausticWave, uniforms[0].seaCausticWave);
    assert.equal(u.seaCausticCount.value, 7);
  }
  const fish = meshes.filter((m) => m.isInstancedMesh);
  assert.equal(fish.length, 2);
  for (const m of fish) {
    const phase = m.geometry.getAttribute("tailPhase");
    assert.ok(phase.isInstancedBufferAttribute);
    assert.equal(phase.count, m.count);
    assert.equal(new Set(phase.array).size, m.count);
  }
  const matrices = fish.map((m) => m.instanceMatrix.array.slice());
  reef.view(column, { seconds: 3.6, sunDirection: new THREE.Vector3(0, 1, 0) });
  assert.equal(ray.value.x, 0);
  fish.forEach((m, i) => assert.deepEqual(m.instanceMatrix.array, matrices[i]));
  reef.view(column, { seconds: 3.61, sunDirection });
  fish.forEach((m, i) => {
    assert.notDeepEqual(m.instanceMatrix.array, matrices[i]);
    const after = new THREE.Matrix4(),
      prior = new THREE.Matrix4();
    for (let j = 0; j < m.count; j++) {
      m.getMatrixAt(j, after);
      prior.fromArray(matrices[i], 16 * j);
      const motion = new THREE.Vector3().setFromMatrixPosition(after).sub(new THREE.Vector3().setFromMatrixPosition(prior));
      const forward = new THREE.Vector3(1, 0, 0).transformDirection(after);
      assert.ok(forward.dot(motion) > 0, "a fish faces along its swimming path");
    }
  });
  reef.dispose();
});

test("a swimmer crossing either school at a held tide gets a clear view, then the original track back", () => {
  for (const compact of [true, false]) {
    const root = new THREE.Group();
    const reef = createPacificUnderwater(root, { compact, bedAt: () => ({ height: -17, rock: 0, reach: 10 }), excluded: () => false });
    const column = { submerged: true, depth: 4, floor: -17, surface: SEA_LEVEL };
    const seconds = 3.6;
    reef.view(column, { seconds });
    assert.equal(reef.evidence().draws, 6);
    const meshes = root.children[0].children.filter((m) => m.isInstancedMesh);
    assert.equal(meshes.length, 2);
    for (const [index, mesh] of meshes.entries()) {
      const original = mesh.instanceMatrix.array.slice();
      const center = new THREE.Vector3().fromArray(original, 12);
      const eye = center.clone();
      const position = () => new THREE.Vector3().fromArray(mesh.instanceMatrix.array, 12);
      for (const axis of ["x", "z", "y"]) {
        let prior = center;
        for (let step = -80; step <= 80; step++) {
          eye.copy(center);
          eye[axis] += step * 0.02;
          reef.view(column, { seconds, eye });
          const p = position();
          assert.ok(p.distanceTo(eye) >= (index ? 0.309 : 0.489), "the fish clears the eye");
          assert.ok(p.distanceTo(prior) < 0.025, "no jump or side switch through the middle");
          assert.ok(p.y >= column.floor + 0.229 && p.y < SEA_LEVEL);
          prior = p;
          const version = mesh.instanceMatrix.version;
          reef.view(column, { seconds, eye: eye.clone() });
          assert.equal(mesh.instanceMatrix.version, version, "no uploads when the eye and clock are still");
        }
        assert.deepEqual(mesh.instanceMatrix.array.slice(0, 16), original.slice(0, 16));
      }
      reef.view(column, { seconds });
      assert.deepEqual(mesh.instanceMatrix.array, original);
    }
    reef.dispose();
  }
});

test("neither school jumps or turns backwards while curving round a stationary swimmer", () => {
  const root = new THREE.Group();
  const reef = createPacificUnderwater(root, { compact: false, bedAt: () => ({ height: -17, rock: 0, reach: 10 }), excluded: () => false });
  const column = { submerged: true, depth: 4, floor: -17, surface: SEA_LEVEL };
  const seconds = 3.6;
  reef.view(column, { seconds });
  const schools = root.children[0].children.filter((m) => m.isInstancedMesh);
  const matrix = new THREE.Matrix4(),
    eye = new THREE.Vector3(),
    previous = new THREE.Vector3();
  const position = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    step = new THREE.Vector3();
  for (const [index, mesh] of schools.entries()) {
    for (let fish = 0; fish < mesh.count; fish++) {
      reef.view(column, { seconds });
      mesh.getMatrixAt(fish, matrix);
      eye.setFromMatrixPosition(matrix);
      for (let tick = -360; tick <= 490; tick++) {
        reef.view(column, { seconds: seconds + tick / 60, eye });
        mesh.getMatrixAt(fish, matrix);
        position.setFromMatrixPosition(matrix);
        assert.ok(position.distanceTo(eye) >= (index ? 0.31 : 0.49));
        if (tick > -360) {
          forward.set(1, 0, 0).transformDirection(matrix);
          step.copy(position).sub(previous);
          assert.ok(step.length() < 0.035, "no sudden hop between passing lanes at 60 Hz");
          assert.ok(forward.dot(step) > -0.0001, "the fish leads with its nose");
        }
        previous.copy(position);
      }
    }
  }
  reef.dispose();
});

test("settling sand follows each point of the slope, skips holes and releases the survey when the bed changes", () => {
  for (const compact of [true, false]) {
    const root = new THREE.Group();
    const bedAt = (x, z) => ({ height: -8.6 + 0.05 * z + 0.018 * x, rock: 0.7, reach: 10 });
    const view = createPacificUnderwater(root, { compact, bedAt, excluded: (x, z) => Math.abs(x) < 1 && Math.abs(z + 30) < 1 });
    const dive = () => view.view({ submerged: true, depth: 2, floor: -11, surface: SEA_LEVEL }, { seconds: 0.9, daylight: 1 });
    const particles = () => root.children[0].children.find((el) => el.isPoints).material.uniforms;
    dive();
    const chart = particles().reefFloor.value;
    const reflection = createDiveSurface({
      reflectedBed: view.reflectedBed,
      time: { value: 0 },
      surfaceShader: "",
      seaLight: { seaSunColor: { value: new THREE.Color() }, seaSunDirection: { value: new THREE.Vector3(0, 1, 0) } },
      tint: view.color,
    });
    assert.equal(reflection.uniforms.reefFloor.value, chart);
    assert.ok(reflection.uniforms.floorMapping.value.equals(particles().floorMapping.value));
    assert.ok(reflection.fragmentShader.includes(seaCausticsGLSL));
    // Five visible ripple bands and two unresolved ones use the same
    // waves as the top of the sea. The caustic field stores curvature.
    const underside = reflection.uniforms;
    const { oceanRippleA, oceanRippleB, seaCausticWave, seaCausticShape } = underside;
    assert.equal(underside.seaCausticCount.value, 7);
    assert.equal(underside.diveTime.value, 0.9);
    for (let i = 0; i < 7; i++) {
      const offset = i * 4;
      const [dx, dz, k, omega] = seaCausticWave.value.subarray(offset, offset + 4);
      const [curvature, phase, bendX, bendY] = seaCausticShape.value.subarray(offset, offset + 4);
      assert.deepEqual([dx, dz, k], Array.from(oceanRippleA.value.subarray(offset, offset + 3)));
      assert.deepEqual([omega, phase, bendX, bendY], Array.from(oceanRippleB.value.subarray(offset, offset + 4)));
      const steepness = curvature / k;
      assert.ok(Math.abs(steepness - oceanRippleA.value[offset + 3] * k) < 1e-6);
      assert.ok(Math.abs(steepness - seaCausticShape.value[0] / seaCausticWave.value[2]) < 1e-6);
    }
    const { width, height, data } = chart.image;
    const map = particles().floorMapping.value;
    assert.ok(data.byteLength <= (compact ? 176000 : 312000));
    assert.equal(chart.minFilter, THREE.LinearFilter);
    const at = (x, z) => {
      const i = Math.round((x - map.x) * map.z * width - 0.5);
      const j = Math.round((z - map.y) * map.w * height - 0.5);
      const k = 4 * (j * width + i);
      return { level: SEA_LEVEL - (data[k] * 256 + data[k + 1]) * 0.001, shadow: data[k + 2], valid: data[k + 3] };
    };
    for (const [x, z] of [
      [-5, -40],
      [-6, -40],
      [-6, -39],
      [-6, -41],
    ]) {
      const sample = at(x, z);
      assert.equal(sample.valid, 255);
      assert.ok(Math.abs(sample.level - (bedAt(x, z).height - 0.045)) <= 0.000501);
    }
    assert.equal(at(0, -30).valid, 0);
    const bed = root.children[0].children[0].geometry;
    const { position } = bed.attributes;
    const { kelp, draws } = view.evidence();
    assert.equal(draws, 6);
    assert.ok(kelp > 0);
    // Two triangles per cell and a crown plus at most four small ledges per root.
    const grid = (2 * (width - 1) * (height - 1)) / (compact ? 9 : 4);
    assert.ok(bed.index.count / 3 <= grid + kelp * (35 + 18 * (compact ? 2 : 4)));
    for (let crown = position.count - 1; crown >= position.count - 22 * kelp; crown -= 22) {
      assert.ok(at(position.getX(crown), position.getZ(crown)).shadow > 128);
    }
    let releases = 0;
    chart.addEventListener("dispose", () => releases++);
    dive();
    assert.equal(particles().reefFloor.value, chart);
    view.refreshBed();
    dive();
    assert.equal(releases, 1);
    const replacement = particles().reefFloor.value;
    assert.notEqual(replacement, chart);
    assert.equal(reflection.uniforms.reefFloor.value, replacement);
    replacement.addEventListener("dispose", () => releases++);
    view.dispose();
    assert.equal(releases, 2);
    assert.equal(reflection.uniforms.reefFloor.value, null);
    reflection.dispose();
  }
});

test("a dry approach stages one reef, invalidates stale samples and publishes a complete bed at the first crossing", (t) => {
  // Make every scheduling check exceed the slice. A fast test machine must
  // also exercise the in-flight path and the immediate crossing.
  let clock = 0;
  t.mock.method(performance, "now", () => (clock += 2));
  const column = { submerged: true, depth: 2, floor: -12, surface: SEA_LEVEL };
  for (const compact of [false, true]) {
    const root = new THREE.Group();
    let level = -11,
      queries = 0;
    const reef = createPacificUnderwater(root, {
      compact,
      bedAt() {
        queries++;
        return { height: level, rock: 0.7, reach: 10 };
      },
      excluded: () => false,
    });
    const dry = (approaching) => reef.view(null, { approaching, seconds: 0 });
    const wet = () => reef.view(column, { seconds: 0 });
    const objects = root.children[0].children;
    dry(false);
    assert.equal(queries, 0);
    for (let i = 0; i < 10; i++) dry(true);
    assert.ok(queries > 0);
    assert.equal(objects.length, 0);
    assert.equal(reef.reflectedBed.reefFloor.value, null);
    const paused = queries;
    dry(false);
    assert.equal(queries, paused);
    level = -12;
    reef.refreshBed();
    dry(true);
    assert.equal(wet(), true);
    assert.equal(reef.evidence().draws, 6);
    const bed = objects[0].geometry;
    const retired = [];
    function watchFish() {
      const schools = objects.filter((object) => object.isInstancedMesh);
      assert.equal(schools.length, 2);
      for (const school of schools) school.addEventListener("dispose", () => retired.push(school));
    }
    watchFish();
    for (const { geometry } of objects.slice(0, 2)) {
      const reference = geometry.clone();
      reference.deleteAttribute("normal");
      reference.computeVertexNormals();
      assert.deepEqual(geometry.attributes.normal.array, reference.attributes.normal.array);
      reference.dispose();
    }
    assert.equal(bed.hasAttribute("diveMotion"), false);
    assert.ok(Math.abs(bed.attributes.position.getY(0) - (level - 0.045)) < 0.0001);
    const direct = reef.reflectedBed.reefFloor.value;
    reef.refreshBed();
    for (let i = 0; i < 350 && reef.reflectedBed.reefFloor.value === direct; i++) {
      dry(true);
      assert.equal(reef.evidence().draws, 0);
    }
    const prepared = reef.reflectedBed.reefFloor.value;
    assert.equal(retired.length, 2);
    watchFish();
    assert.notEqual(prepared, direct);
    assert.deepEqual(prepared.image.data, direct.image.data);
    assert.deepEqual(objects[0].geometry.attributes.position.array, bed.attributes.position.array);
    wet();
    assert.equal(reef.reflectedBed.reefFloor.value, prepared);
    reef.dispose();
    assert.equal(retired.length, 4);
    assert.equal(new Set(retired).size, 4);
  }
});

test("canopy coverage follows both layers of the actual kelp and leaves clear sand outside the stands", () => {
  for (const compact of [false, true]) {
    const root = new THREE.Group();
    const reef = createPacificUnderwater(root, { compact, bedAt: () => ({ height: -13, rock: 0.7, reach: 10 }), excluded: () => false });
    const dive = (seconds) => reef.view({ submerged: true, depth: 2 }, { seconds });
    const canopy = () => {
      const [bed] = root.children[0].children;
      const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "#include <opaque_fragment>" };
      bed.material.onBeforeCompile(shader);
      return shader.uniforms.reefCanopy.value;
    };
    dive(0);
    const texture = canopy();
    const { width, height, data } = texture.image;
    const [bed, kelp] = root.children[0].children;
    assert.ok(kelp.geometry.hasAttribute("diveMotion"));
    assert.equal(texture.format, THREE.RGFormat);
    assert.ok(data.byteLength < bed.geometry.attributes.position.count * 8, "fits within the former motion attribute");
    let upper = 0,
      lower = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 2 * (width * y + x);
        if (!x || !y || x === width - 1 || y === height - 1) assert.equal(data[i] + data[i + 1], 0);
        if (data[i] > 0) upper++;
        if (data[i + 1] > 0) lower++;
      }
    }
    assert.ok(upper > 0 && lower > 0 && upper + lower < width * height);
    let released = 0;
    texture.addEventListener("dispose", () => released++);
    dive(1);
    assert.equal(canopy(), texture);
    reef.refreshBed();
    dive(2);
    assert.equal(released, 1);
    const next = canopy();
    assert.notEqual(next, texture);
    assert.deepEqual(next.image.data, data);
    next.addEventListener("dispose", () => released++);
    reef.dispose();
    assert.equal(released, 2);
  }
});

test("kelp grows from sloping rock with fixed roots and attached blades within the original budget", () => {
  for (const compact of [true, false]) {
    const root = new THREE.Group();
    const bedAt = (x, z) => ({ height: -8.6 + 0.05 * z + 0.018 * x, rock: 0.7, reach: 10 });
    const view = createPacificUnderwater(root, { compact, bedAt, excluded: () => false });
    view.view({ submerged: true, depth: 2, floor: -11, surface: SEA_LEVEL }, { seconds: 0.9, daylight: 1 });
    const { kelp, draws } = view.evidence();
    assert.equal(draws, 6);
    const [bottom, plant] = root.children[0].children;
    const bed = bottom.geometry.getAttribute("position");
    const { position: p, diveMotion: m } = plant.geometry.attributes;
    const stride = p.count / kelp;
    assert.ok(kelp > 0 && stride <= (compact ? 289 : 685));
    assert.ok(plant.geometry.index.count / 3 <= kelp * (compact ? 360 : 856));
    for (let i = 0; i < p.count; i++) {
      assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)));
      assert.ok(p.getY(i) <= SEA_LEVEL - 0.28999);
    }
    for (let n = 0; n < kelp; n++) {
      const rock = bed.count - (kelp - n) * 22,
        base = n * stride;
      for (let j = rock; j < rock + 7; j++) {
        assert.ok(bed.getY(j) < bedAt(bed.getX(j), bed.getZ(j)).height - 0.045, "skirt is buried below the rendered slope");
      }
      const crown = bed.getY(rock + 21);
      for (const stem of [base, base + 27]) {
        assert.ok(p.getY(stem) < crown);
        for (let j = 0; j < 3; j++) assert.equal(m.getX(stem + j), 0);
      }
      const xyz = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
      assert.ok(xyz(base + 24).distanceTo(xyz(base + 51)) > 0.1, "canopy tips diverge");
      const blade = compact ? 18 : 30;
      for (let b = base + 55; b < base + stride; b += blade) {
        for (let j = b; j < b + blade; j += 3) {
          const lowEdge = Math.min(p.getY(j - 1), p.getY(j + 1));
          assert.ok(lowEdge < SEA_LEVEL - 0.29001, "a whole blade section must never flatten against the surface limit");
          assert.ok(Math.abs((p.getY(j - 1) + p.getY(j + 1)) / 2 - p.getY(j)) < 1e-6, "the edges roll around the midrib");
        }
        let attached = false;
        for (let s = base; s < base + 54; s += 3) {
          if (m.getX(s) !== m.getX(b) || m.getY(s) !== m.getY(b)) continue;
          const center = xyz(s)
            .add(xyz(s + 1))
            .add(xyz(s + 2))
            .multiplyScalar(1 / 3);
          if (center.distanceTo(xyz(b)) < 1e-5) attached = true;
        }
        assert.ok(attached, "the blade base shares its stem ring's center and sway");
      }
    }
    view.dispose();
  }
});

test("refined and compact habitats install lazily and render only while the eye is submerged", () => {
  for (const compact of [false, true]) {
    const root = new THREE.Group();
    const view = createPacificUnderwater(root, {
      compact,
      bedAt: (_x, z) => ({ height: -7.5 + z * 0.07, rock: 0, reach: 10 }),
      excluded: () => false,
    });
    assert.equal(view.evidence().draws, 0);
    const underwater = { submerged: true, depth: 0.62, floor: -10.34, surface: -7.36 };
    const light = { seconds: 0.4, daylight: 0.85, season: 0.7, sunDirection: new THREE.Vector3(0, 1, 0) };
    assert.equal(view.view(underwater, light), true);
    assert.equal(view.evidence().draws, 6);
    assert.ok(view.evidence().kelp > 0 && view.evidence().garibaldi > 1);
    view.view({ ...underwater, depth: 1 }, light);
    const shallow = view.color.clone();
    view.view({ ...underwater, depth: 8, floor: -17 }, light);
    const deep = view.color.clone();
    assert.ok(shallow.r / shallow.b > (3 * deep.r) / deep.b);
    const autumn = view.visibility();
    view.view({ ...underwater, depth: 1 }, { ...light, sunDirection: new THREE.Vector3(1, 0.05, 0), season: 0 });
    assert.ok(view.color.g < shallow.g * 0.7);
    assert.ok(view.color.r / view.color.b > shallow.r / shallow.b);
    assert.ok(view.visibility() < autumn);
    assert.equal(view.view(null, light), false);
    assert.equal(view.evidence().draws, 0);
    view.dispose();
    assert.equal(root.children.length, 0);
  }
});

test("a waist-deep swimmer lowers their eye without passing through the bottom and uncurls on return", () => {
  const shore = { ...water, floor: -8.4 };
  const collision = field();
  const capsule = { ...position, foot: shore.floor + DIVE.bottomClearance };
  let tuck = 0;
  for (const mode of ["dive", "surface"]) {
    const swim = { mode, depth: DIVE.initialDepth };
    for (let i = 0; i < 210; i++) {
      stepFlight(capsule, collision, { dt, swim, waterAt: () => shore });
      tuck = diveTuck(shore, capsule.foot, swim, tuck, dt);
      assert.ok(capsule.foot >= shore.floor);
      assert.ok(capsule.foot + DIVE.eyeHeight - tuck >= shore.floor + 0.28);
    }
    assert.equal(diveHasSurfaced(shore, capsule.foot - tuck), mode === "surface");
    if (mode === "dive") assert.ok(depth(capsule) + tuck > 0.5);
  }
  assert.ok(tuck < 0.001);
});

test("a steep dive spends the stroke on depth without pulling a sideways kick off course", () => {
  for (const yaw of [0, 1.4, Math.PI]) {
    for (const pitch of [-WALK.pitchLimit, -0.6, 0, WALK.pitchLimit]) {
      const right = walkDirection(yaw, 1, 0);
      assert.deepEqual(walkDirection(yaw, 1, 0, pitch), right);
      for (const [side, forward] of [[0, 1], [0, -0.25], unitDisc(1, 1)]) {
        const [x, z] = walkDirection(yaw, side, forward, pitch);
        const vertical = (2 - diveDepth(2, forward, pitch, 1)) / 1.18;
        assert.ok(Math.abs(Math.hypot(x, z, vertical) - Math.hypot(side, forward)) < 1e-12);
        assert.ok(Math.abs(x * right[0] + z * right[1] - side) < 1e-12);
        assert.ok(Math.abs(x * Math.sin(yaw) + z * Math.cos(yaw) - forward * Math.cos(pitch)) < 1e-12);
      }
    }
  }
});

test("the swimmer can reach eight metres, surface offshore and return to the walk field", () => {
  const collision = field(),
    capsule = { ...position };
  const waterAt = (_, z) => ({ ...water, floor: water.floor + 0.14 * (z + 25) });
  const swim = { mode: "dive", depth: DIVE.initialDepth };
  for (let i = 0; i < 1850; i++) {
    swim.depth = diveDepth(swim.depth, 1, -0.9, dt);
    stepFlight(capsule, collision, { dt, dz: -1.4 * dt, waterAt, swim });
    assert.ok(capsule.foot >= waterAt(0, capsule.z).floor);
  }
  assert.ok(capsule.z < -67);
  assert.ok(depth(capsule) > 8);
  for (let i = 0; i < 420; i++) stepFlight(capsule, collision, { dt, waterAt, swim: { mode: "surface" } });
  assert.ok(diveHasSurfaced(water, capsule.foot));
  for (let i = 0; i < 1850; i++) stepFlight(capsule, collision, { dt, dz: 1.4 * dt, waterAt });
  assert.ok(capsule.z > -26 && capsule.wet);
});

test("the waterline follows actual camera rays, even when pitched beyond the visible horizon", () => {
  const root = new THREE.Group();
  const crossing = createCrossing(root),
    ray = new THREE.Raycaster();
  const horizon = root.children[0].material.uniforms.horizon.value;
  for (const [fov, aspect] of [
    [62, 1.6],
    [90, 390 / 844],
    [24, 1.2],
  ]) {
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 500);
    for (const pitch of [0, -0.46, 0.46, -1.32, 1.32, Math.PI / 2]) {
      for (const roll of [0, 0.22]) {
        camera.rotation.set(pitch, 1.26, roll, "YXZ");
        if (roll) camera.setViewOffset(1000 * aspect, 1000, 30, 60, 800 * aspect, 800);
        else camera.clearViewOffset();
        camera.updateMatrixWorld();
        crossing.update({ depth: 0, submerged: false }, 1, camera, 1, 0.7, "realistic");
        for (const x of [-1, 0, 1]) {
          for (const y of [-1, -0.3, 0, 0.6, 1]) {
            ray.setFromCamera({ x, y }, camera);
            const elevation = horizon.dot(new THREE.Vector3(x, y, 1));
            if (Math.abs(ray.ray.direction.y) < 1e-9) assert.ok(Math.abs(elevation) < 1e-9);
            else assert.equal(Math.sign(elevation), Math.sign(ray.ray.direction.y));
            if (!pitch && !roll) assert.equal(elevation, y);
          }
        }
      }
    }
  }
  crossing.dispose();
});

test("one waterline pass follows the crossing, clears on exit and stays out of other looks", () => {
  const root = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500);
  const crossing = createCrossing(root),
    film = root.children[0];
  const draw = (depth, t, style = "realistic") =>
    crossing.update(depth === null ? null : { depth, submerged: depth > 0 }, t, camera, 0.8, 0.4, style);
  draw(-0.7, 0);
  assert.ok(!film.visible);
  for (const d of [-0.18, -0.05, 0, 0.05, 0.18]) {
    draw(d, d + 1);
    assert.ok(film.visible);
  }
  draw(1, 2);
  assert.ok(!film.visible);
  draw(-0.5, 3);
  assert.ok(film.visible && film.material.uniforms.drops.value === 1);
  draw(-0.5, 5);
  assert.ok(!film.visible);
  draw(-0.03, 6, "illustrated");
  assert.ok(!film.visible);
  draw(null, 7);
  assert.ok(!film.visible);
  crossing.dispose();
  assert.equal(root.children.length, 0);
});

test("larger suspended grains settle faster in the same still water", () => {
  const fine = settlingSpeed(0.00013),
    coarse = settlingSpeed(0.00044);
  assert.equal(settlingSpeed(0), 0);
  assert.ok(fine > 0.009 && fine < 0.014);
  assert.ok(coarse > 0.05 && coarse < 0.07);
  assert.ok(fine < settlingSpeed(0.00025) && settlingSpeed(0.00025) < coarse);
});

test("a wave retreating under a tucked swimmer leaves a continuous rise to standing", () => {
  for (const hz of [10, 30, 60, 120]) {
    let tucked = DIVE.maxTuck;
    const foot = -7.3;
    const first = diveTuck(null, foot, null, tucked, 1 / hz);
    assert.ok(first > 0 && first < tucked);
    assert.equal(first, diveTuck({ id: "pacific", y: foot + 0.01, floor: foot }, foot, null, tucked, 1 / hz));
    assert.equal(diveTuck(null, foot, null, tucked, 0), tucked);
    for (let i = 0; i < hz * 3; i++) {
      const next = diveTuck(null, foot, null, tucked, 1 / hz);
      assert.ok(next < tucked && next >= 0);
      tucked = next;
    }
    assert.ok(tucked < 0.001);
    assert.ok(Math.abs(tucked - DIVE.maxTuck * Math.exp(-3.4 * 3)) < 1e-10);
  }
});
