import * as T from "/assets/js/three.module.min.js";
import { DRACOLoader } from "/assets/js/vendor/three-r164/loaders/DRACOLoader.js";
import { GLTFLoader } from "/assets/js/vendor/three-r164/loaders/GLTFLoader.js";

const width = 768,
  height = 432;
async function init() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  document.body.append(renderer.domElement);
  const gl = renderer.getContext(),
    debug = gl.getExtension("WEBGL_debug_renderer_info");
  const backend = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  console.log(backend);
  const draco = new DRACOLoader().setDecoderPath("/assets/js/vendor/three-r164/libs/draco/");
  const model = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/assets/models/home/coast.glb");
  draco.dispose();
  model.scene.updateMatrixWorld(true);
  const meshes = [];
  model.scene.traverse((o) => {
    if (o.isMesh && o.name.startsWith("coast_continuous_cliff")) meshes.push(o);
  });
  const scene = new T.Scene();
  scene.background = new T.Color(0xc3d9e1);
  const camera = new T.PerspectiveCamera(45, width / height, 0.1, 300);
  return { renderer, gl, backend, meshes, scene, camera };
}
// Build three triangle banks per patch. Position keys lock seams shared by different patches,
// including duplicated GLB vertices. Every tier retains every boundary vertex.
const v3 = () => new T.Vector3();
const attribute = (a, n = 3) => new T.BufferAttribute(new Float32Array(a), n);
function compile(meshes) {
  const positions = [],
    colors = [],
    normals = [],
    tiles = new Map(),
    ownership = new Map(),
    faces = [],
    keys = [];
  const sun = v3().set(0.76, 0.67, -0.3).normalize();
  for (const mesh of meshes) {
    const g = mesh.geometry,
      a = g.attributes,
      start = positions.length / 3;
    for (let i = 0; i < a.position.count; i++) {
      const x = v3().fromBufferAttribute(a.position, i).applyMatrix4(mesh.matrixWorld);
      normals.push(...v3().fromBufferAttribute(a.normal, i).transformDirection(mesh.matrixWorld).toArray());
      const light = 0.32 + 0.68 * Math.max(0, v3().fromBufferAttribute(a.normal, i).transformDirection(mesh.matrixWorld).dot(sun));
      const col = new T.Color(0xdfb987).multiplyScalar(light * a.color.getX(i));
      positions.push(...x.toArray());
      colors.push(...col.toArray());
      keys.push(
        x
          .toArray()
          .map((t) => Math.round(t * 10000))
          .join(",")
      );
    }
    for (let i = 0; i < g.index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => start + g.index.getX(i + k));
      const [a, b, c] = ids.map((id) => v3().fromArray(positions, id * 3));
      const center = a
        .clone()
        .add(b)
        .add(c)
        .multiplyScalar(1 / 3);
      const key = [Math.floor(center.x / 8), Math.floor(center.z / 8)].join();
      if (!tiles.has(key)) tiles.set(key, { full: [], box: new T.Box3(), splats: [] });
      const patch = tiles.get(key);
      for (const id of ids) {
        const tag = keys[id];
        if (!ownership.has(tag)) ownership.set(tag, key);
        else if (ownership.get(tag) !== key) ownership.set(tag, null);
        patch.full.push(id);
      }
      patch.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      // Two independent barycentric differences span the ellipse. Their lengths and
      // orientation follow the triangle, including narrow slivers and grazing faces.
      const u = b
        .clone()
        .sub(a)
        .multiplyScalar(1 / Math.sqrt(2));
      const v = c
        .clone()
        .multiplyScalar(2)
        .sub(a)
        .sub(b)
        .multiplyScalar(1 / Math.sqrt(6));
      if (u.clone().cross(v).lengthSq() < 1e-15) continue;
      patch.splats.push(faces.length / 12);
      faces.push(...center.toArray(), ...u.toArray(), ...v.toArray(), ...[0, 1, 2].map((k) => ids.reduce((s, j) => s + colors[3 * j + k] / 3, 0)));
    }
  }
  const sourceVertices = positions.length / 3;
  function reduce(patch, step) {
    const cells = new Map(),
      remap = new Map();
    for (const i of patch.full) {
      if (remap.has(i)) continue;
      if (ownership.get(keys[i]) === null) {
        remap.set(i, i);
        continue;
      }
      const key = [0, 1, 2].map((k) => Math.floor(positions[3 * i + k] / step)).join(",");
      if (!cells.has(key)) {
        cells.set(key, { id: positions.length / 3, n: 0 });
        positions.push(0, 0, 0);
        colors.push(0, 0, 0);
      }
      const cell = cells.get(key);
      cell.n++;
      remap.set(i, cell.id);
      for (let k = 0; k < 3; k++) for (const bank of [positions, colors]) bank[3 * cell.id + k] += bank[3 * i + k];
    }
    for (const { id, n } of cells.values()) for (let k = 0; k < 3; k++) for (const bank of [positions, colors]) bank[3 * id + k] /= n;
    const ids = [];
    for (let j = 0; j < patch.full.length; j += 3) {
      const a = remap.get(patch.full[j]),
        b = remap.get(patch.full[j + 1]),
        c = remap.get(patch.full[j + 2]);
      if (a !== b && b !== c && a !== c) ids.push(a, b, c);
    }
    return Uint32Array.from(ids);
  }
  const patches = [...tiles.values()];
  const rawCount = faces.length / 12;
  for (const p of patches) {
    p.full = Uint32Array.from(p.full);
    p.mid = reduce(p, 0.38);
    p.far = reduce(p, 0.78);
    p.splats = Uint32Array.from(p.splats);
    // Large, low-frequency facets are cheaper and more precise as triangles.
    // Keep these opaque and use fewer, slightly tighter ellipses at the lowest LOD.
    const keep = [],
      sparse = [];
    for (let j = 0; j < p.far.length; j += 3) {
      const ids = p.far.subarray(j, j + 3);
      const a = v3().fromArray(positions, ids[0] * 3),
        b = v3().fromArray(positions, ids[1] * 3),
        c = v3().fromArray(positions, ids[2] * 3);
      const length = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      const u = b
          .clone()
          .sub(a)
          .multiplyScalar(0.84 / Math.sqrt(2)),
        v = c
          .clone()
          .multiplyScalar(2)
          .sub(a)
          .sub(b)
          .multiplyScalar(0.84 / Math.sqrt(6));
      if (length > 1.45 || u.clone().cross(v).length() < 0.04) {
        keep.push(...ids);
        continue;
      }
      sparse.push(faces.length / 12);
      const center = a
        .clone()
        .add(b)
        .add(c)
        .multiplyScalar(1 / 3);
      faces.push(...center.toArray(), ...u.toArray(), ...v.toArray(), ...[0, 1, 2].map((k) => ids.reduce((s, j) => s + colors[3 * j + k] / 3, 0)));
    }
    p.keep = Uint32Array.from(keep);
    p.sparse = Uint32Array.from(sparse);
  }
  const statsFull = patches.reduce((s, p) => s + p.full.length / 3, 0);

  // Compare a fixed, denser target against the same refinement selected by the camera.
  // Hermite midpoint tangent estimates only on shared edges inside a tile. Do not
  // change silhouettes on open seams, reframe large flats, or bridge sharp cuts.
  const detailStart = positions.length / 3;
  for (const p of patches) {
    const edgeMap = new Map();
    const edgeKey = (i, j) => (i < j ? i * sourceVertices + j : j * sourceVertices + i);
    for (let j = 0; j < p.full.length; j += 3)
      for (let k = 0; k < 3; k++) {
        const key = edgeKey(p.full[j + k], p.full[j + ((k + 1) % 3)]);
        edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
      }
    const mids = new Map();
    function midpoint(i, j) {
      const key = edgeKey(i, j);
      if (edgeMap.get(key) !== 2) return -1;
      if (mids.has(key)) return mids.get(key);
      const a = v3().fromArray(positions, 3 * i),
        b = v3().fromArray(positions, 3 * j);
      const n = v3().fromArray(normals, 3 * i),
        m = v3().fromArray(normals, 3 * j),
        d = b.clone().sub(a);
      if (n.dot(m) < 0.68 || d.length() > 1.5) return -1;
      const bend = n
        .clone()
        .multiplyScalar(-n.dot(d) / 8)
        .addScaledVector(m, m.dot(d) / 8);
      if (bend.length() < 0.0035) return -1;
      const id = positions.length / 3;
      positions.push(...a.lerp(b, 0.5).add(bend.clampLength(0, 0.025)).toArray());
      for (let k = 0; k < 3; k++) colors.push((colors[3 * i + k] + colors[3 * j + k]) * 0.5);
      mids.set(key, id);
      return id;
    }
    const fine = [];
    for (let j = 0; j < p.full.length; j += 3) {
      const v = Array.from(p.full.subarray(j, j + 3));
      const m = v.map((a, i) => midpoint(a, v[(i + 1) % 3]));
      const n = m.filter((k) => k >= 0).length;
      if (n === 0) fine.push(...v);
      else if (n === 3) fine.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else {
        const k = m.findIndex((a, i) => a >= 0 && (n === 1 || m[(i + 1) % 3] >= 0));
        const a = v[k],
          b = v[(k + 1) % 3],
          c = v[(k + 2) % 3],
          h = m[k],
          l = m[(k + 1) % 3];
        fine.push(a, h, c);
        if (n === 1) fine.push(h, b, c);
        else fine.push(h, b, l, h, l, c);
      }
    }
    p.fine = Uint32Array.from(fine);
  }
  const fineVertices = positions.length / 3 - detailStart;
  const fineTriangles = patches.reduce((s, p) => s + p.fine.length / 3, 0);
  if (fineTriangles !== 2 * fineVertices + statsFull) throw Error("split topology");

  const counts = Object.fromEntries(
    ["full", "mid", "far", "splats"].map((k) => [k, patches.reduce((s, p) => s + p[k].length, 0) / (k === "splats" ? 1 : 3)])
  );
  const triBytes = detailStart * 24 + counts.full * 12;
  const sourceBytes = sourceVertices * 24 + counts.full * 12;
  const splatBytes = rawCount * 48 + 60;
  const sparseBytes = (faces.length / 12 - rawCount) * 48 + 60;
  return {
    patches,
    positions: attribute(positions),
    colors: attribute(colors),
    data: Float32Array.from(faces),
    stats: {
      counts,
      fineVertices,
      fineTriangles,
      rawCount,
      guardedCount: faces.length / 12 - rawCount,
      tiles: patches.length,
      nominalGeometryGpuBytes: {
        full: sourceBytes,
        rebuild: rawCount * 72,
        cull: sourceBytes,
        dense: sourceBytes + fineVertices * 24 + (fineTriangles - statsFull) * 12,
        detail: triBytes + fineVertices * 24 + (fineTriangles - statsFull) * 12,
        adaptive: triBytes,
        conservative: triBytes,
        splats: splatBytes,
        hybrid: triBytes + splatBytes,
        guarded: triBytes + sparseBytes,
      },
    },
  };
}
function build(scene, banks) {
  const { positions, colors, patches, data, stats } = banks;
  const g = new T.BufferGeometry();
  g.setAttribute("position", positions);
  g.setAttribute("color", colors);
  const streams = new Map();
  const rock = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  rock.frustumCulled = false;
  scene.add(rock);
  const cloud = new T.InstancedBufferGeometry();
  cloud.setAttribute("position", attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  cloud.setIndex([0, 1, 2, 0, 2, 3]);
  const sorted = new T.InstancedInterleavedBuffer(new Float32Array(stats.rawCount * 12), 12).setUsage(T.DynamicDrawUsage);
  for (const [i, name] of ["center", "u", "v", "shade"].entries()) cloud.setAttribute(name, new T.InterleavedBufferAttribute(sorted, 3, 3 * i));
  const mist = new T.Mesh(
    cloud,
    new T.ShaderMaterial({
      vertexShader:
        "attribute vec3 center, u, v, shade; varying vec2 d; varying vec3 paint; void main(){ d=position.xy*2.65; paint=shade; gl_Position=projectionMatrix*modelViewMatrix*vec4(center+0.72*(u*d.x+v*d.y),1.); }",
      fragmentShader:
        "varying vec2 d; varying vec3 paint; void main(){ float r=dot(d,d); if(r>7.)discard; gl_FragColor=vec4(paint,0.985*exp(-0.5*r));\n#include <colorspace_fragment>\n}",
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    })
  );
  mist.frustumCulled = false;
  scene.add(mist);

  // Retain the original ordered, signed face basis. This is more information than
  // a covariance. It permits inversion without solving for topology or visibility.
  const reconstructed = new T.BufferGeometry();
  const xyz = new T.BufferAttribute(new Float32Array(stats.rawCount * 9), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(stats.rawCount * 9), 3).setUsage(T.DynamicDrawUsage);
  reconstructed.setAttribute("position", xyz);
  reconstructed.setAttribute("color", tint);
  const soup = new T.Mesh(reconstructed, rock.material);
  soup.frustumCulled = false;
  scene.add(soup);
  const rebuild = () => {
    for (let j = 0, k = 0; j < stats.rawCount * 12; j += 12, k += 9)
      for (let c = 0; c < 3; c++) {
        const center = data[j + c],
          du = data[j + c + 3] / Math.sqrt(2),
          dv = data[j + c + 6] / Math.sqrt(6);
        xyz.array[k + c] = center - du - dv;
        xyz.array[k + c + 3] = center + du - dv;
        xyz.array[k + c + 6] = center + 2 * dv;
        tint.array[k + c] = tint.array[k + c + 3] = tint.array[k + c + 6] = data[j + c + 9];
      }
    xyz.needsUpdate = tint.needsUpdate = true;
  };

  const frustum = new T.Frustum(),
    proj = new T.Matrix4(),
    nearest = v3(),
    heads = new Int32Array(1024),
    next = new Int32Array(data.length / 12);

  return (camera, mode) => {
    soup.visible = mode === "rebuild";
    if (soup.visible) {
      rock.visible = mist.visible = false;
      const t = performance.now();
      rebuild();
      return { triangles: stats.rawCount, splats: 0, cpuRebuildMs: performance.now() - t };
    }
    camera.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const v = camera.matrixWorldInverse.elements;
    const chosen = [],
      gaussian = [];
    const levels = { full: 0, mid: 0, far: 0, splats: 0, mixed: 0, fine: 0 };
    let plan = mode;
    for (const p of patches) {
      if (mode !== "full" && mode !== "dense" && !frustum.intersectsBox(p.box)) {
        plan += "-";
        continue;
      }
      p.box.clampPoint(camera.position, nearest);
      const px = (height * camera.projectionMatrix.elements[5]) / (2 * Math.max(0.1, camera.position.distanceTo(nearest)));
      const threshold = mode === "conservative" ? 2.5 : 5;
      let level = px * 0.38 > threshold ? "full" : px * 0.78 > threshold ? "mid" : "far";
      if (mode === "dense" || (mode === "detail" && px >= 32)) level = "fine";
      if (mode === "guarded" && level === "far") level = "mixed";
      if (mode === "full" || mode === "cull") level = "full";
      if (mode === "splats" || (mode === "hybrid" && level === "far")) level = "splats";
      plan += level.slice(0, 3);
      levels[level]++;
      if (level === "mixed") {
        chosen.push(p.keep);
        gaussian.push(p.sparse);
      } else if (level === "splats") gaussian.push(p.splats);
      else chosen.push(p[level]);
    }
    if (!streams.has(mode))
      streams.set(mode, {
        index: new T.BufferAttribute(
          new Uint32Array((mode === "dense" || mode === "detail" ? stats.fineTriangles : stats.counts.full) * 3),
          1
        ).setUsage(T.DynamicDrawUsage),
        len: 0,
      });
    const stream = streams.get(mode),
      index = stream.index;
    g.setIndex(index);
    if (plan !== stream.plan) {
      let len = 0;
      for (const ids of chosen) {
        index.array.set(ids, len);
        len += ids.length;
      }
      stream.len = len;
      if (len) {
        index.clearUpdateRanges();
        index.addUpdateRange(0, len);
        index.needsUpdate = true;
      }
      stream.plan = plan;
    }
    g.setDrawRange(0, stream.len);
    rock.visible = stream.len > 0;
    // View-depth bucket sort, far to near. All four attributes move together.
    let k = 0;
    mist.visible = gaussian.length > 0;
    if (mist.visible) {
      heads.fill(-1);
      for (const samples of gaussian)
        for (let j = 0; j < samples.length; j++) {
          const id = samples[j],
            i = id * 12;
          const z = -(v[2] * data[i] + v[6] * data[i + 1] + v[10] * data[i + 2] + v[14]);
          const cell = Math.max(0, Math.min(heads.length - 1, Math.floor(z * 4)));
          next[id] = heads[cell];
          heads[cell] = id;
        }
      for (let b = heads.length - 1; b >= 0; b--)
        for (let id = heads[b]; id >= 0; id = next[id]) {
          for (let i = 0; i < 12; i++) sorted.array[k++] = data[id * 12 + i];
        }
      sorted.clearUpdateRanges();
      sorted.addUpdateRange(0, k);
      sorted.needsUpdate = true;
    }
    cloud.instanceCount = k / 12;
    return { levels, triangles: g.drawRange.count / 3, splats: cloud.instanceCount };
  };
}
const modes = ["full", "cull", "adaptive", "conservative", "splats", "hybrid", "guarded", "dense", "detail", "rebuild"];
const views = { near: [7, -1, -22, 8, -5, -4], middle: [14, 5, -53, 14, -4, -2], far: [25, 26, -112, 20, -4, 0] };
function compare(full, seen, prev, prevFull) {
  let sum = 0,
    n = 0,
    unstable = 0,
    big = 0,
    mismatched = 0;
  const bg = full.slice(0, 3);
  for (let i = 0; i < full.length; i += 4) {
    const on = (j) => Math.abs(j[i] - bg[0]) + Math.abs(j[i + 1] - bg[1]) + Math.abs(j[i + 2] - bg[2]) > 12;
    if (!on(full) && !on(seen) && !(prev && (on(prev) || on(prevFull)))) continue;
    n++;
    if (on(full) !== on(seen)) mismatched++;
    let mae = 0;
    for (let c = i; c < i + 3; c++) {
      const err = seen[c] - full[c];
      mae += Math.abs(err) / 3;
      if (prev) unstable += Math.abs(err - (prev[c] - prevFull[c])) / 3;
    }
    sum += mae;
    if (mae > 15) big++;
  }
  if (!n) throw Error("blank frame");
  return { pixels: n, mae: sum / n, over15Pct: (big / n) * 100, coverageDeltaPct: (mismatched / n) * 100, motionResidual: unstable / n };
}
const round = (n) => Math.round(1000 * n) / 1000;
const stat = (a, q) => round(a.slice().sort((a, b) => a - b)[Math.floor((a.length - 1) * q)]);
export async function run() {
  const { renderer, gl, backend, meshes, scene, camera } = await init();
  const t0 = performance.now();
  const banks = compile(meshes);
  if (banks.stats.counts.full < 110000) throw Error("missing source");
  const update = build(scene, banks);
  const result = { backend, views, ...banks.stats, prepMs: round(performance.now() - t0), rows: {}, images: {} };
  console.log(JSON.stringify(banks.stats));
  const sample = new Uint8Array(4);
  function draw(mode) {
    const stats = update(camera, mode);
    renderer.render(scene, camera);
    gl.readPixels(width >> 1, height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
    stats.calls = renderer.info.render.calls;
    stats.submitted = renderer.info.render.triangles;
    if (stats.submitted !== stats.triangles + 2 * stats.splats) throw Error("unexpected primitive counts " + JSON.stringify(stats));
    return stats;
  }
  for (const [name, [x, y, z, a, b, c]] of Object.entries(views)) {
    const times = {},
      previous = {},
      cpu = [];
    const pixels = Object.fromEntries(modes.map((mode) => [mode, new Uint8Array(width * height * 4)]));
    for (const mode of modes) times[mode] = [];
    const pose = (t) => {
      camera.position.set(x + t * 2.1, y, z + t * 1.7);
      camera.lookAt(a + t * 1.3, b, c);
    };
    pose(0);
    for (const mode of modes) {
      const stats = draw(mode);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels[mode]);
      result.images[name + "-" + mode] = renderer.domElement.toDataURL();
      result.rows[name + "-" + mode] = { ...stats, ...compare(pixels.full, pixels[mode]) };
    }
    for (const k of ["full", "cull", "adaptive", "conservative", "detail"])
      result.rows[name + "-" + k].vsDense = round(compare(pixels.dense, pixels[k]).mae);

    let mismatches = 0,
      worstCode = 0;
    for (let i = 0; i < pixels.dense.length; i++) {
      const delta = Math.abs(pixels.dense[i] - pixels.detail[i]);
      if (delta > 0) mismatches++;
      worstCode = Math.max(worstCode, delta);
    }
    result.rows[name + "-detail"].changedChannelsFromDense = mismatches;
    result.rows[name + "-detail"].maxCodeDeltaFromDense = worstCode;
    for (let i = -10; i < 60; i++) {
      pose(Math.sin(i * 0.17));
      for (let j = 0; j < modes.length; j++) {
        const mode = modes[(j + i + modes.length) % modes.length];
        const t = performance.now();
        const cost = draw(mode);
        if (i >= 0 && mode === "rebuild") cpu.push(cost.cpuRebuildMs);
        if (i >= 0) times[mode].push(performance.now() - t);
      }
    }
    const motion = Object.fromEntries(modes.map((mode) => [mode, []]));
    for (let i = 0; i < 12; i++) {
      pose(i / 11 - 0.5);
      for (const mode of modes) {
        draw(mode);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels[mode]);
        if (i) motion[mode].push(compare(pixels.full, pixels[mode], previous[mode], previous.full).motionResidual);
      }
      for (const mode of modes) previous[mode] = pixels[mode].slice();
    }
    for (const mode of modes) {
      const row = result.rows[name + "-" + mode];
      if (mode === "rebuild") {
        row.cpuRebuildMs = stat(cpu, 0.5);
        row.cpuP95Ms = stat(cpu, 0.95);
      }
      row.samplesMs = times[mode].map(round);
      row.p50Ms = stat(times[mode], 0.5);
      row.p95Ms = stat(times[mode], 0.95);
      row.motionResidual = stat(motion[mode], 0.5);
      row.maxMotionResidual = round(Math.max(...motion[mode]));
      for (const k of ["mae", "over15Pct", "coverageDeltaPct"]) row[k] = round(row[k]);
      console.log(name, mode, row.triangles, row.splats, row.submitted, row.p50Ms, row.p95Ms, row.mae, row.motionResidual);
    }
  }
  // A continuous dolly exercises tier transitions missed by small framing moves.
  const tracked = ["full", "adaptive", "conservative", "detail", "guarded"];
  const last = {},
    rest = {},
    dolly = {};
  for (const mode of tracked) {
    rest[mode] = new Uint8Array(width * height * 4);
    dolly[mode] = { maxError: 0, maxResidual: 0, peakTriangles: 0, changes: 0 };
  }
  for (let i = 0; i <= 72; i++) {
    const u = i / 72,
      z = -22 - 90 * u;
    camera.position.set(7 + 18 * u, -1 + 27 * u, z);
    camera.lookAt(8 + 12 * u, -5 + u, -4 + 4 * u);
    for (const mode of tracked) {
      const stats = draw(mode);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rest[mode]);
      const d = dolly[mode],
        metrics = compare(rest.full, rest[mode], last[mode], last.full);
      d.maxError = Math.max(d.maxError, round(metrics.mae));
      d.maxResidual = Math.max(d.maxResidual, round(metrics.motionResidual));
      d.peakTriangles = Math.max(d.peakTriangles, stats.submitted);
      if (i && d.prev !== stats.submitted) d.changes++;
      d.prev = stats.submitted;
    }
    for (const mode of tracked) last[mode] = rest[mode].slice();
  }
  for (const d of Object.values(dolly)) delete d.prev;
  result.dolly = dolly;
  console.log(JSON.stringify(dolly));
  if (gl.getError() !== gl.NO_ERROR) throw Error("WebGL failure");
  return result;
}
