import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createSeaReflection, setMirrorSize } from "../assets/js/home-scene/reflection.mjs";
import { SEA_LEVEL } from "../assets/js/home-scene/sea-optics.mjs";

function fixture() {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 300),
    ocean = new THREE.Mesh(),
    opaque = new THREE.Mesh();
  ocean.name = "ocean";
  opaque.name = "land";
  scene.add(ocean, opaque);
  camera.position.set(0, 3, 18);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  let target = { name: "beauty" };
  const frames = [],
    renderer = {
      shadowMap: { autoUpdate: true },
      toneMapping: THREE.ACESFilmicToneMapping,
      getRenderTarget: () => target,
      setRenderTarget(value) {
        target = value;
      },
      clear() {},
      render() {
        const visible = [];
        scene.traverseVisible((o) => {
          if (o.isMesh) visible.push(o.name);
        });
        frames.push(visible);
      },
    };
  const material = new THREE.MeshPhysicalMaterial();
  const reflection = createSeaReflection(renderer, scene, ocean, material);
  const glass = (name) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshPhysicalMaterial({ transmission: 0.5 }));
    mesh.name = name;
    scene.add(mesh);
    return mesh;
  };
  return { scene, camera, ocean, renderer, reflection, material, glass, frames };
}

test("preparing the first wildlife draw uses the actual mirror and skips synchronous compilers", () => {
  const { scene, camera, renderer, reflection, frames } = fixture();
  const animals = new THREE.Group();
  scene.add(animals);
  const saved = renderer.getRenderTarget(),
    tone = renderer.toneMapping;
  let parallel = false,
    target,
    view,
    calls = 0;
  renderer.extensions = { has: (name) => name === "KHR_parallel_shader_compile" && parallel };
  renderer.compile = (root, mirror, lights) => {
    calls++;
    assert.equal(root, animals);
    assert.equal(lights, scene);
    assert.equal(renderer.toneMapping, THREE.NoToneMapping);
    target = renderer.getRenderTarget();
    assert.equal(target.texture.type, THREE.HalfFloatType);
    view = mirror;
  };
  try {
    reflection.prepare(animals);
    assert.equal(calls, 0);
    parallel = true;
    reflection.prepare(animals);
    assert.equal(calls, 1);
    assert.equal(frames.length, 0);
    assert.equal(renderer.getRenderTarget(), saved);
    assert.equal(renderer.toneMapping, tone);
    renderer.render = (world, mirror) => {
      assert.equal(world, scene);
      assert.equal(renderer.getRenderTarget(), target);
      assert.equal(mirror, view);
    };
    reflection.update(camera, true, 10);
    assert.equal(reflection.evidence().captures, 1);
    renderer.compile = () => {
      throw new Error("compiler failed");
    };
    assert.throws(() => reflection.prepare(animals), /compiler failed/);
    assert.equal(renderer.getRenderTarget(), saved);
    assert.equal(renderer.toneMapping, tone);
    assert.equal(renderer.shadowMap.autoUpdate, true);
    reflection.update(camera, true, 20);
    assert.equal(reflection.evidence().reuses, 1);
  } finally {
    reflection.dispose();
  }
});

test("late model invalidation suppresses its transmission on the next mirror draw and preserves main visibility", () => {
  const f = fixture(),
    first = f.glass("first");
  f.reflection.update(f.camera, true);
  assert.deepEqual(f.frames.at(-1), ["land"]);
  const late = f.glass("late");
  f.reflection.update(f.camera, true);
  assert.ok(f.frames.at(-1).includes("late"), "negative control reproduces the old periodic-list gap");
  f.reflection.invalidate();
  f.reflection.update(f.camera, true);
  assert.deepEqual(f.frames.at(-1), ["land"]);
  assert.equal(first.visible, true);
  assert.equal(late.visible, true);
  assert.equal(f.ocean.visible, true);
  assert.equal(first.material.transmission, 0.5);
  assert.equal(late.material.transmission, 0.5);
  f.reflection.dispose();
});

test("the sea mirror skips an entire multi-material mesh if any group transmits light, and restores it on failure", () => {
  const f = fixture();
  const mixed = f.glass("mixed"),
    clear = mixed.material;
  const opaque = new THREE.MeshBasicMaterial();
  mixed.material = [opaque, clear];
  const solid = f.glass("solid");
  solid.material = [opaque, opaque];
  const render = f.renderer.render;
  f.renderer.render = () => {
    render();
    throw Error("skipped draw");
  };
  assert.throws(() => f.reflection.update(f.camera, true), /skipped draw/);
  assert.deepEqual(f.frames.at(-1), ["land", "solid"]);
  assert.equal(mixed.visible, true);
  // A previously hidden member must not be restored by the next pass.
  mixed.visible = false;
  f.renderer.render = render;
  f.reflection.update(f.camera, true);
  assert.equal(mixed.visible, false);
  mixed.visible = true;
  clear.transmission = 0;
  for (let i = 0; i < 61; i++) f.reflection.update(f.camera, true);
  assert.deepEqual(f.frames.at(-1), ["land", "mixed", "solid"]);
  f.reflection.dispose();
});

test("disabled/style intervals defer invalidation, and hidden objects and render state survive a failed capture", () => {
  const f = fixture(),
    hidden = f.glass("hidden");
  hidden.visible = false;
  f.reflection.invalidate();
  f.reflection.invalidate();
  f.reflection.update(f.camera, false);
  assert.equal(f.frames.length, 0);
  const late = f.glass("late"),
    original = f.renderer.getRenderTarget(),
    tone = f.renderer.toneMapping;
  f.renderer.render = () => {
    throw new Error("capture failure");
  };
  assert.throws(() => f.reflection.update(f.camera, true), /capture failure/);
  assert.equal(hidden.visible, false);
  assert.equal(late.visible, true);
  assert.equal(f.ocean.visible, true);
  assert.equal(f.renderer.getRenderTarget(), original);
  assert.equal(f.renderer.toneMapping, tone);
  assert.equal(f.renderer.shadowMap.autoUpdate, true);
  f.reflection.dispose();
});

test("the existing mirror draw binds actual oblique depth and reconstructs its world witness", () => {
  const f = fixture(),
    positions = [new THREE.Vector3(1, -4, -10), new THREE.Vector3(-3, 2, -23)];
  const shader = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <lights_fragment_end>" };
  f.material.onBeforeCompile(shader);
  f.renderer.render = (scene, mirror) => {
    const target = f.renderer.getRenderTarget();
    assert.equal(mirror.userData.seaClipHeight, SEA_LEVEL);
    assert.equal(f.camera.userData.seaClipHeight, undefined);
    assert.deepEqual([target.width, target.height], [620, 350]);
    assert.deepEqual(shader.uniforms.coastalMirrorTexel.value.toArray(), [1 / 620, 1 / 350]);
    assert.equal(target.depthTexture, shader.uniforms.coastalReflectionDepth.value);
    assert.equal(target.texture, shader.uniforms.coastalReflection.value);
    for (const position of positions) {
      const ndc = position.clone().project(mirror);
      const sample = new THREE.Vector4(ndc.x, ndc.y, ndc.z, 1).applyMatrix4(shader.uniforms.coastalWorldFromClip.value);
      const recovered = new THREE.Vector3(sample.x, sample.y, sample.z).divideScalar(sample.w);
      assert.ok(recovered.distanceTo(position) < 1e-8, "the depth witness uses the actual clipped projection inverse");
    }
  };
  try {
    setMirrorSize(620, 350);
    f.reflection.update(f.camera, true);
    assert.equal(f.reflection.evidence().depthReprojection, true);
  } finally {
    setMirrorSize(384, 384);
    f.reflection.dispose();
  }
});

test("the visible water keeps a reflection margin even at the four beauty-viewport corners", () => {
  const f = fixture();
  f.camera.lookAt(-1, -9, 1);
  f.camera.updateMatrixWorld();
  const shader = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <lights_fragment_end>" };
  f.material.onBeforeCompile(shader);
  const water = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEA_LEVEL);
  f.renderer.render = () => {
    const projection = shader.uniforms.coastalProjection.value;
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        const direction = new THREE.Vector3(x, y, 0.5).unproject(f.camera).sub(f.camera.position).normalize();
        const hit = new THREE.Ray(f.camera.position, direction).intersectPlane(water, new THREE.Vector3());
        assert.ok(hit, "the beauty ray reaches the water");
        const uv = new THREE.Vector4(...hit.toArray(), 1).applyMatrix4(projection);
        const edge = Math.min(uv.x / uv.w, 1 - uv.x / uv.w, uv.y / uv.w, 1 - uv.y / uv.w);
        assert.ok(edge > 0.07, "the visible water is inside the full reflection and blur footprint");
      }
    }
    assert.deepEqual([f.renderer.getRenderTarget().width, f.renderer.getRenderTarget().height], [384, 384]);
  };
  try {
    f.reflection.update(f.camera, true);
  } finally {
    f.reflection.dispose();
  }
});

test("a swimmer sees the same mirror margin over troughs and crests", () => {
  const { camera, material, reflection } = fixture();
  const shader = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <lights_fragment_end>" };
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /modelMatrix \* vec4\(transformed.x,-transformed.y,transformed.z,1.0\)/);
  assert.ok(shader.fragmentShader.includes("rainSurfaceWorld+ray*reach"), "wave-directed rays still start on the real surface");
  camera.fov = 62;
  camera.position.set(-6, SEA_LEVEL + 0.3, -33);
  camera.lookAt(-6, SEA_LEVEL + 0.3 - Math.tan(0.86), -34);
  try {
    for (const aspect of [390 / 884, 1440 / 900]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      reflection.update(camera, true);
      const projection = shader.uniforms.coastalProjection.value;
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const direction = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
          const ray = new THREE.Ray(camera.position, direction);
          for (const height of [-0.2, 0, 0.2]) {
            const hit = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -SEA_LEVEL - height), new THREE.Vector3());
            const uv = new THREE.Vector4(hit.x, SEA_LEVEL - height, hit.z, 1).applyMatrix4(projection);
            const u = uv.x / uv.w,
              v = uv.y / uv.w;
            assert.ok(Math.min(u, 1 - u, v, 1 - v) > 0.07);
            // The mirror reverses horizontal handedness and covers 1.18 times the view.
            assert.ok(Math.abs(u - (0.5 - x / 2 / 1.18)) < 1e-6 && Math.abs(v - (0.5 + y / 2 / 1.18)) < 1e-6);
          }
        }
      }
    }
  } finally {
    reflection.dispose();
  }
});

test("the distant slope average needs open sky in both the planar and wave-directed samples", () => {
  const f = fixture();
  try {
    const shader = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <lights_fragment_end>" };
    f.material.onBeforeCompile(shader);
    const source = shader.fragmentShader;
    assert.match(source, /float depth=texture2D\(coastalReflectionDepth,clamp\(planarUv/);
    assert.match(source, /if\(depth>=\.999999&&footprint>\.18&&meanCosine<\.29&&swashWeight<\.02\)/);
    assert.ok(source.includes("smoothstep(16.,32.,range)"), "the wider angular average starts beyond the near shore");
    assert.match(source, /float resolvedDepth=texture2D\(coastalReflectionDepth,clamp\(reflectedUv/);
    assert.match(source, /if\(resolvedDepth>=\.999999\)\{[^}]*fresnel=mix\(fresnel,seaFresnel\(meanCosine\)/s);
    assert.ok(source.includes("reflectedColor*fresnel"), "the accepted reflectance reaches the rendered mirror");
  } finally {
    f.reflection.dispose();
  }
});

test("stationary animated frames reuse color and depth only until the original capture reaches 90 ms", () => {
  const { reflection, camera, frames } = fixture();
  try {
    for (const ms of [0, 16, 42, 89.9]) reflection.update(camera, true, ms);
    assert.equal(frames.length, 1);
    assert.equal(reflection.evidence().reuses, 3);
    assert.equal(reflection.evidence().active, true);
    reflection.update(camera, true, 90);
    assert.equal(frames.length, 2);
    reflection.update(camera, true, 105);
    assert.equal(frames.length, 2);
    reflection.update(camera, true, 104);
    assert.equal(frames.length, 3, "a reversed clock breaks continuity");
    reflection.update(camera, true, 104);
    assert.equal(frames.length, 4, "duplicate timestamps require a fresh draw");
    for (const ms of [undefined, undefined, NaN, Infinity, -1, 120]) reflection.update(camera, true, ms);
    assert.equal(frames.length, 10, "untimed photos and invalid clocks never seed a timed frame");
  } finally {
    reflection.dispose();
  }
});

test("position, rotation, projection, layers, camera identity and target size each require a new mirror", () => {
  const { reflection, camera, frames } = fixture();
  try {
    reflection.update(camera, true, 0);
    // The camera can move between animation and drawing before a matrix update.
    camera.position.x += 0.00001;
    reflection.update(camera, true, 5);
    camera.rotateY(0.01);
    reflection.update(camera, true, 10);
    camera.fov += 1;
    camera.updateProjectionMatrix();
    reflection.update(camera, true, 15);
    camera.layers.enable(1);
    reflection.update(camera, true, 20);
    const other = camera.clone();
    reflection.update(other, true, 25);
    setMirrorSize(660, 330);
    reflection.update(other, true, 30);
    reflection.update(other, true, 35);
    assert.equal(frames.length, 7);
    assert.equal(reflection.evidence().width, 660);
    assert.equal(reflection.evidence().reuses, 1);
  } finally {
    setMirrorSize(384, 384);
    reflection.dispose();
  }
});

test("a disabled, invalidated or failed mirror cannot be reused on the next frame", () => {
  const { reflection, camera, renderer, frames, glass } = fixture();
  try {
    const draw = renderer.render;
    reflection.update(camera, true, 0);
    reflection.update(camera, false, 1);
    assert.equal(reflection.evidence().active, false);
    reflection.update(camera, true, 2);
    assert.equal(frames.length, 2);
    glass("late");
    reflection.invalidate();
    reflection.update(camera, true, 3);
    assert.deepEqual(frames[2], ["land"]);
    renderer.render = () => {
      throw Error("incomplete capture");
    };
    camera.position.x++;
    assert.throws(() => reflection.update(camera, true, 4), /incomplete capture/);
    renderer.render = draw;
    camera.position.x--;
    reflection.update(camera, true, 5);
    assert.equal(frames.length, 4, "restoring the original camera still needs a complete target");
    renderer.render = () => {
      draw();
      reflection.invalidate();
    };
    reflection.invalidate();
    reflection.update(camera, true, 6);
    renderer.render = draw;
    reflection.update(camera, true, 7);
    assert.equal(frames.length, 6);
    assert.equal(reflection.evidence().captures, 6);
  } finally {
    reflection.dispose();
  }
});
