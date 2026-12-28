import * as THREE from "../three.module.min.js";
import { programAlive } from "./program-lifetime.mjs";

// Three.js compiles a material's shader program the first time it draws it, and the draw then
// blocks until the driver finishes. On ANGLE/D3D11 each of this scene's programs takes 0.1-1.8 s,
// so the first composed view froze the page for 13 s. With KHR_parallel_shader_compile the driver
// compiles on worker threads instead: create every program a frame will need, then wait without
// blocking. Programs are shared by cache key, so a proxy compiled under the same state as the real
// draw (target, lights, object) is the program that draw later finds.

// WebGLShadowMap draws front faces' backs (and vice versa) into the depth map.
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

function withTarget(renderer, target, compile) {
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  try {
    return compile();
  } finally {
    renderer.setRenderTarget(previous);
  }
}

// Compile every root against the scene's lights and fog. With no roots, the scene compiles itself.
function compileRoots(renderer, scene, camera, roots) {
  const compiled = new Set();
  for (const root of roots || [scene]) for (const material of renderer.compile(root, camera, scene)) compiled.add(material);
  return compiled;
}

// Compile `material` against the real meshes it will draw, then restore their own materials.
function compileAsOverride(renderer, scene, camera, material, accept, roots = null) {
  const swapped = [];
  for (const root of roots || [scene])
    root.traverse((object) => {
      if (!object.isMesh || !accept(object)) return;
      swapped.push([object, object.material]);
      object.material = material;
    });
  try {
    compileRoots(renderer, scene, camera, roots);
  } finally {
    for (const [object, original] of swapped) object.material = original;
  }
}

// Mirror WebGLShadowMap.getDepthMaterial: the depth proxy copies the caster's alpha, map, clipping,
// displacement, and shadow side, which with the mesh's skinning, morphs, and attributes select the
// depth program's variant. One proxy per distinct variant is kept for the renderer's lifetime: the
// shadow pass's own material shares its program, and disposing the proxy could release it.
const shadowProxies = new WeakMap();
// The shadow pass writes the same state onto a caster's custom depth material before every draw,
// so a double-sided plant's wind-depth material draws double-sided: compile it that way.
function copyShadowState(target, material) {
  Object.assign(target, {
    side: material.shadowSide ?? SHADOW_SIDE[material.side],
    alphaMap: material.alphaMap,
    alphaTest: material.alphaTest,
    map: material.map,
    clipShadows: material.clipShadows,
    clippingPlanes: material.clippingPlanes,
    clipIntersection: material.clipIntersection,
    displacementMap: material.displacementMap,
    displacementScale: material.displacementScale,
    displacementBias: material.displacementBias,
  });
}
const textureSlot = (texture) => (texture ? `t${texture.channel}` : "");
function casterVariant(object, material, light) {
  const geometry = object.geometry;
  return [
    light.isPointLight ? "distance" : "depth",
    object.isSkinnedMesh,
    object.isInstancedMesh,
    object.isBatchedMesh,
    Object.keys(geometry.morphAttributes).sort().join(),
    object.morphTargetInfluences?.length || 0,
    Object.keys(geometry.attributes).sort().join(),
    material.shadowSide ?? SHADOW_SIDE[material.side],
    textureSlot(material.map),
    textureSlot(material.alphaMap),
    material.alphaTest > 0,
    textureSlot(material.displacementMap),
    material.clipShadows && material.clippingPlanes?.length,
  ].join("|");
}
function compileShadowCasters(renderer, scene, camera, roots = null) {
  // The shadow pass draws without a scene, so its programs are keyed without fog.
  const fog = scene.fog;
  scene.fog = null;
  try {
    return compileShadowCastersWithoutFog(renderer, scene, camera, roots);
  } finally {
    scene.fog = fog;
  }
}
function compileShadowCastersWithoutFog(renderer, scene, camera, roots) {
  const lights = [];
  scene.traverseVisible((object) => {
    if (object.isLight && object.castShadow) lights.push(object);
  });
  if (!renderer.shadowMap.enabled || !lights.length) return [];
  let proxies = shadowProxies.get(renderer);
  if (!proxies) shadowProxies.set(renderer, (proxies = new Map()));
  const used = new Set(),
    pending = [];
  for (const light of lights) {
    const custom = light.isPointLight ? "customDistanceMaterial" : "customDepthMaterial";
    for (const root of roots || [scene])
      root.traverse((object) => {
        if (!object.isMesh || !object.castShadow) return;
        for (const material of [object.material].flat()) {
          if (!material) continue;
          if (object[custom]) {
            pending.push([object, object[custom], material]);
            continue;
          }
          const variant = casterVariant(object, material, light);
          if (used.has(variant)) continue;
          used.add(variant);
          let proxy = proxies.get(variant);
          if (!proxy) {
            proxy = light.isPointLight ? new THREE.MeshDistanceMaterial() : new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
            copyShadowState(proxy, material);
            proxies.set(variant, proxy);
          }
          pending.push([object, proxy]);
        }
      });
  }
  // Each proxy compiles against the caster that selects its variant, with the scene's lights.
  for (const [object, material, caster] of pending) {
    if (caster) copyShadowState(material, caster);
    const original = object.material;
    object.material = material;
    try {
      renderer.compile(object, camera, scene);
    } finally {
      object.material = original;
    }
  }
  return pending.map(([, material]) => material);
}

// A transmissive, double-sided, opaque material also draws its back faces into the transmission
// target, a variant WebGLRenderer.compile does not create (it splits only transparent materials).
function compileTransmissionBackfaces(renderer, scene, camera, roots = null) {
  const materials = [];
  for (const root of roots || [scene])
    root.traverse((object) => {
      if (!object.isMesh) return;
      for (const material of [object.material].flat()) {
        if (!(material?.transmission > 0) || material.side !== THREE.DoubleSide || material.transparent) continue;
        material.side = THREE.BackSide;
        material.needsUpdate = true;
        try {
          renderer.compile(object, camera, scene);
        } finally {
          material.side = THREE.DoubleSide;
          material.needsUpdate = true;
        }
        materials.push(material);
      }
    });
  return materials;
}

// Even an empty compile asks Three to gather the whole scene's lights. Check the
// masked tree, including any descendants that arrived since the previous batch.
function hasBatchMaterial(object) {
  const material = object.material;
  return (Array.isArray(material) ? material.length > 0 : Boolean(material)) || object.children.some(hasBatchMaterial);
}

// Creating a program is synchronous JavaScript (assembling and preprocessing its source): for this
// scene's first view, 0.1-1.6 s in a single task, which froze scrolling and the loading bar. Batches
// of a few materials with a task boundary between them keep the page responsive. Each batch is an
// ordinary compile of the whole scene with the other meshes' materials set aside, so the lights,
// fog and environment, and therefore every program key, are those compile(scene) would use.
// The driver compiles on a worker pool as wide as the CPU, and this scene's first view is about
// 35 s of D3D11 compiler time. Submitting every batch at once kept the test machine's 22 logical
// cores busy, and the page's own thread then waited up to 1.5 s for a turn while doing 3-7 ms of
// work. Each batch waits until no more than `slots` programs are compiling.
async function compileSceneInBatches(renderer, scene, camera, target, queue, slots, onBatch, roots, collectArrivals) {
  const holders = [],
    seen = new Set(),
    all = [],
    size = 6;
  function enqueue(material) {
    if (!material || seen.has(material)) return;
    seen.add(material);
    all.push(material);
  }
  function scan(collect) {
    holders.length = 0;
    const visit = (object) => {
      const material = object.material;
      if (!material) return;
      holders.push(object);
      if (!collect) return;
      if (Array.isArray(material)) material.forEach(enqueue);
      else enqueue(material);
    };
    for (const root of roots || [scene]) root.traverse(visit);
  }
  scan(true);
  const initial = all.length;
  let lastYield = performance.now(),
    submitted = 0;
  for (let start = 0; start < all.length; start += size) {
    if (!queue.active()) return;
    // The opening pass yields while rooms attach. Three traverses the live tree, so
    // every new holder must be masked too or it joins ALL subsequent batches.
    // Queue newcomers only during the original sweep. The final full pass catches
    // later changes without letting a stream of replacements extend this pass forever.
    if (collectArrivals && start) scan(start < initial);
    const batch = new Set(all.slice(start, start + size)),
      compiled = [];
    // Materials are read at each batch, not at the start: a warmup spans tasks while models load,
    // and restoring an earlier snapshot would undo a receiver or style binding made meanwhile.
    const current = holders.map((object) => object.material);
    withTarget(renderer, target, () => {
      try {
        holders.forEach((object, i) => {
          const material = current[i];
          object.material = Array.isArray(material) ? material.filter((entry) => batch.has(entry)) : batch.has(material) ? material : null;
        });
        const active = roots?.length > 1 ? roots.filter((root) => root === scene || hasBatchMaterial(root)) : roots;
        for (const material of compileRoots(renderer, scene, camera, active)) compiled.push(material);
      } finally {
        holders.forEach((object, i) => (object.material = current[i]));
      }
    });
    queue.add(compiled);
    // Discovery can grow the denominator while the visitor is watching.
    submitted = Math.max(submitted, Math.min(1, (start + size) / all.length));
    onBatch?.(submitted);
    // Cached materials submit in microseconds. Share one short task among them so a coast
    // visit does not wait for hundreds of separate turns behind the running scene.
    if (performance.now() - lastYield >= 5 || start + size >= all.length) {
      await new Promise((resolve) => later(resolve, 0));
      lastYield = performance.now();
    }
    await queue.drain(slots);
  }
}

// Full-screen passes draw a position/uv triangle with no lights (Pass.js FullScreenQuad).
const fullscreenGeometry = new THREE.BufferGeometry();
fullscreenGeometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
fullscreenGeometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
const fullscreenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

function programsOf(renderer, materials) {
  const programs = new Set();
  for (const material of materials) {
    const properties = renderer.properties.get(material);
    for (const program of properties.programs?.values() || []) programs.add(program);
  }
  return programs;
}

// Driver completion is wall-clock work, so polling uses the browser scheduler where it exists:
// timers and animation frames can be virtualized (a paused test clock would otherwise hold
// streamed rooms back indefinitely). The deadline counts polls for the same reason.
const later = (callback, delay) =>
  globalThis.scheduler?.postTask ? globalThis.scheduler.postTask(callback, { delay }).catch(() => {}) : setTimeout(callback, delay);

// Later rooms often share the programs linked for the first view. Remember a successful
// resolution only for that exact GL handle. A replacement or restored context must link again.
const linkedHandles = new WeakMap();

// A finished program still needs a main-thread link resolution on first use (about 0.1 s each for
// this scene's largest programs on ANGLE/D3D11). Resolve each one in its own task as soon as the
// driver reports it complete, so the first frame does not pay for all of them at once.
function createCompileQueue(renderer, timeout, shouldContinue) {
  // A context can already be lost while its loss event is still queued.
  // A disposed scene can also leave a healthy context behind.
  const active = () => (shouldContinue?.() ?? true) && !renderer.getContext?.()?.isContextLost?.();
  const seen = new Set(),
    compiling = new Set();
  let waited = 0,
    resolved = 0;
  return {
    active,
    get seen() {
      return seen.size;
    },
    get resolved() {
      return resolved;
    },
    add(materials) {
      for (const program of programsOf(renderer, materials)) {
        if (seen.has(program)) continue;
        seen.add(program);
        if (programAlive(program) && linkedHandles.get(program) === program.program) resolved++;
        else compiling.add(program);
      }
    },
    // Resolves to whether no more than `limit` programs are still compiling; false once the
    // timeout (counted in polls) has run out.
    async drain(limit, onResolved) {
      while (compiling.size > limit && waited <= timeout) {
        if (!active()) return false;
        for (const program of compiling) {
          // Another queue (e.g. a finish arriving with its room) can resolve
          // this exact handle between polls. A replacement still needs a link.
          if (programAlive(program) && linkedHandles.get(program) !== program.program) continue;
          compiling.delete(program);
          resolved++;
          onResolved?.();
        }
        if (compiling.size <= limit) break;
        const ready = [...compiling].find((program) => program.isReady());
        if (ready) {
          compiling.delete(ready);
          ready.getUniforms();
          ready.getAttributes();
          linkedHandles.set(ready, ready.program);
          resolved++;
          onResolved?.();
        } else waited += 16;
        await new Promise((resolve) => later(resolve, ready ? 0 : 16));
      }
      return compiling.size <= limit && active();
    },
  };
}

// Normally reserve half the logical cores for the page, compositor and GPU process.
// With streamed rooms now inside the batches, 14 outstanding programs worked better
// in the 20-core opening trial. Keep the smaller machines and final pass unchanged.
function compileSlots(collectArrivals) {
  const cores = globalThis.navigator?.hardwareConcurrency || 4;
  const normal = Math.max(2, Math.floor(cores / 2));
  return collectArrivals && cores >= 20 ? Math.max(normal, 14) : normal;
}

// Create, in this task, the programs `roots` will draw with under the frame's state (target, lights,
// overrides, shadow casters), and return their materials; null when the driver cannot compile in
// parallel. For a change to materials already on screen: submit with the change applied, revert
// it before anything draws, then apply it again once waitForPrograms resolves.
export function submitPrograms(renderer, scene, camera, { target, overrides = [], roots }) {
  if (!canPreparePrograms(renderer)) return null;
  const materials = new Set();
  withTarget(renderer, target, () => {
    for (const material of compileRoots(renderer, scene, camera, roots)) materials.add(material);
    for (const { material, accept } of overrides) {
      compileAsOverride(renderer, scene, camera, material, accept, roots);
      materials.add(material);
    }
    for (const material of compileShadowCasters(renderer, scene, camera, roots)) materials.add(material);
    for (const material of compileTransmissionBackfaces(renderer, scene, camera, roots)) materials.add(material);
  });
  return materials;
}

// Wait, without blocking, until the programs already created for `materials` are ready: each
// program's link resolves in its own task once the driver reports it complete. For programs
// created outside a frame warmup (a drawn look's passes, prepared by a dry run of its draw).
export async function waitForPrograms(renderer, materials, { timeout = 12000, shouldContinue } = {}) {
  const queue = createCompileQueue(renderer, timeout, shouldContinue);
  if (!queue.active() || !canPreparePrograms(renderer)) return false;
  queue.add(materials);
  return queue.drain(0);
}

// Software rasterizers compile on the same few CPU cores that draw, so they
// keep the draw-time path and never need the detached roof representatives.
export function canPreparePrograms(renderer) {
  if (!renderer.extensions.has("KHR_parallel_shader_compile")) return false;
  if (!renderer.extensions.has("WEBGL_debug_renderer_info")) return true;
  const info = renderer.extensions.get("WEBGL_debug_renderer_info");
  return !/swiftshader|llvmpipe|softpipe|software/i.test(String(renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)));
}

/**
 * Create every program one composed frame needs and resolve once the driver has finished them.
 * `target` matches the beauty pass's render target; `overrides` are scene-wide override materials
 * with the meshes they draw; `passes` are full-screen materials with the target each draws into and
 * an optional `prepare(renderer)` that sets the defines the pass would set on its first draw.
 * `onProgress(fraction)` reports the work done for the loading bar: submitting the scene's batches
 * is the first 40%, programs the driver has finished the rest (counted once every program is known,
 * so the fraction never runs ahead of the work).
 * Resolves to true when every program is ready, false after `timeout` (a lost context never
 * reports completion; the first draw then falls back to the blocking path) or at once when the
 * driver cannot compile in parallel or is a software rasterizer.
 * With `wait: false` it resolves once every program has been submitted, without waiting for the
 * last of them: an early start for models already loaded, whose slowest programs then compile
 * while later models download. A later call that waits covers those programs too.
 */
export async function prepareFramePrograms(
  renderer,
  scene,
  camera,
  {
    target,
    overrides = [],
    passes = [],
    timeout = 12000,
    onProgress,
    wait = true,
    roots = null,
    lift = null,
    collectArrivals = false,
    shouldContinue,
  } = {}
) {
  const queue = createCompileQueue(renderer, timeout, shouldContinue);
  if (!queue.active() || !canPreparePrograms(renderer)) return false;
  const slots = compileSlots(collectArrivals);
  // Detached lift copies share the scene's lighting and beauty target. They never cast
  // shadows or participate in override passes. Keep the full scene's screen passes too.
  const beautyRoots = lift ? [lift, ...(roots ?? [scene])] : roots;
  await compileSceneInBatches(
    renderer,
    scene,
    camera,
    target,
    queue,
    slots,
    (fraction) => onProgress?.(0.4 * fraction),
    beautyRoots,
    collectArrivals
  );
  if (!queue.active()) return false;
  const extra = new Set();
  withTarget(renderer, target, () => {
    for (const { material, accept } of overrides) {
      compileAsOverride(renderer, scene, camera, material, accept, roots);
      extra.add(material);
    }
    for (const material of compileShadowCasters(renderer, scene, camera, roots)) extra.add(material);
    for (const material of compileTransmissionBackfaces(renderer, scene, camera, roots)) extra.add(material);
  });
  // Roots join a scene whose full-screen passes are already prepared.
  for (const { material, toScreen = false, prepare } of roots ? [] : passes) {
    prepare?.(renderer);
    withTarget(renderer, toScreen ? null : target, () => renderer.compile(new THREE.Mesh(fullscreenGeometry, material), fullscreenCamera));
    extra.add(material);
  }
  queue.add(extra);
  if (!wait) return false;
  const report = () => onProgress?.(0.4 + 0.6 * (queue.seen ? queue.resolved / queue.seen : 1));
  report();
  return queue.drain(0, report);
}
