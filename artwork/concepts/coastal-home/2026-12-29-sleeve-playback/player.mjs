// Positions in this test are in avatar-root axes. Reconstruct after bone
// motion, translating the correction back to the bind mesh for Three's shader.
import * as T from "/assets/js/three.module.min.js";

export function unpack(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length),
    clips = [];
  for (let p = 0; p < bytes.length; ) {
    const end = p + 4 + dv.getUint32(p, true);
    p += 4;
    const nl = bytes.indexOf(10, p);
    const clip = JSON.parse(new TextDecoder().decode(bytes.subarray(p, nl)));
    p = nl + 1;
    const count = 3 * (clip.rows - 1) * clip.cols;
    const values = new Float32Array(clip.keys.length * count),
      last = new Int8Array(count);
    if (end !== p + values.length || end > bytes.length) throw Error("invalid clip");
    for (let i = 0; i < values.length; i++) {
      last[i % count] += bytes[p++];
      values[i] = last[i % count] * clip.step * 0.001;
    }
    clips.push({ ...clip, count, values });
  }
  return clips;
}

export function makePlayer(shirt, clips) {
  const g = shirt.geometry,
    sk = shirt.skeleton,
    { position, skinIndex, skinWeight } = g.attributes;
  const rest = position.array.slice(),
    identity = new T.Matrix4();
  if (!shirt.bindMatrix.equals(identity) || !shirt.matrixWorld.equals(identity)) throw Error("expected native root pose");
  const a = new T.Vector3(),
    b = new T.Vector3(),
    v = new T.Vector3(),
    mat = new T.Matrix3();
  const supports = clips.flatMap((c) => c.indices.slice(c.cols));
  const offsets = new Float32Array(3 * supports.length);
  // Smoothly taper from each support to the surrounding shirt over 32 mm.
  const influences = [];
  for (let i = 0; i < position.count; i++) {
    a.fromArray(rest, 3 * i);
    const weights = [];
    let total = 0,
      falloff = 0;
    for (let k = 0; k < supports.length; k++) {
      const d = a.distanceTo(b.fromArray(rest, 3 * supports[k])) / 0.032;
      if (d >= 1) continue;
      const w = (1 - d) ** 2 / Math.max(d * d, 1e-12);
      weights.push(3 * k, w);
      total += w;
      falloff = Math.max(falloff, 1 - d * d * (3 - 2 * d));
    }
    if (total) {
      for (let k = 1; k < weights.length; k += 2) weights[k] *= falloff / total;
      influences.push([3 * i, weights]);
    }
  }
  function closeQuietLoop() {
    // A two-key clip contains only a linear drift. Test its mean as a
    // constant correction for the whole cycle, retaining both source keys.
    for (const c of clips) {
      if (c.keys.length !== 2) throw Error("expected two endpoints");
      for (let i = 0; i < c.count; i++) {
        const mean = (c.values[i] + c.values[c.count + i]) * 0.5;
        c.values[i] = c.values[c.count + i] = mean;
      }
    }
  }
  // Gather the faces touching a weighted vertex, then include all faces
  // sharing any corner with those faces so the boundary has complete normals.
  const changed = new Set(influences.map(([i]) => i / 3)),
    edges = new Set(),
    faces = [];
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    if (changed.has(ix[i]) || changed.has(ix[i + 1]) || changed.has(ix[i + 2])) {
      edges.add(ix[i]);
      edges.add(ix[i + 1]);
      edges.add(ix[i + 2]);
    }
  }
  const slots = Int32Array.from(edges, (k) => k * 3);
  for (let i = 0; i < ix.length; i += 3) {
    if (edges.has(ix[i]) || edges.has(ix[i + 1]) || edges.has(ix[i + 2])) {
      for (let k = i; k < i + 3; k++) faces.push(ix[k] * 3, edges.has(ix[k]) ? 1 : 0);
    }
  }
  const list = new Int32Array(faces);
  function normals() {
    const n = g.attributes.normal,
      arr = n.array,
      p = position.array;
    for (let k = 0; k < slots.length; k++) {
      const i = slots[k];
      arr[i] = arr[i + 1] = arr[i + 2] = 0;
    }
    for (let k = 0; k < list.length; k += 6) {
      b.fromArray(p, list[k + 2]);
      a.fromArray(p, list[k]).sub(b);
      v.fromArray(p, list[k + 4])
        .sub(b)
        .cross(a);
      for (let j = k; j < k + 6; j += 2) {
        if (!list[j + 1]) continue;
        const i = list[j];
        arr[i] += v.x;
        arr[i + 1] += v.y;
        arr[i + 2] += v.z;
      }
    }
    for (let k = 0; k < slots.length; k++) {
      const i = slots[k];
      a.fromArray(arr, i).normalize().toArray(arr, i);
    }
    n.needsUpdate = true;
  }
  function tick(frame, gain = 1) {
    let q = 0;
    for (const c of clips) {
      const { keys, values, count } = c;
      let k = 0;
      while (k + 1 < keys.length && keys[k + 1] <= frame) k++;
      const j = (k + 1) % keys.length;
      const t = (frame - keys[k]) / ((j ? keys[j] : c.frames) - keys[k]);
      for (let h = 0; h < count; h += 3) {
        const id = supports[q / 3];
        const m = mat.elements;
        m.fill(0);
        for (let n = 0; n < 4; n++) {
          const w = skinWeight.getComponent(id, n);
          if (!w) continue;
          const start = 16 * skinIndex.getComponent(id, n);
          for (let r = 0; r < 9; r++) m[r] += w * sk.boneMatrices[start + r + Math.floor(r / 3)];
        }
        v.fromArray(values, k * count + h).lerp(b.fromArray(values, j * count + h), t);
        v.applyMatrix3(mat.invert()).multiplyScalar(gain).toArray(offsets, q);
        q += 3;
      }
    }
    const arr = position.array;
    for (const [i, weights] of influences) {
      for (let axis = 0; axis < 3; axis++) {
        let d = 0;
        for (let k = 0; k < weights.length; k += 2) d += weights[k + 1] * offsets[weights[k] + axis];
        arr[i + axis] = rest[i + axis] + d;
      }
    }
    position.needsUpdate = true;
  }
  return {
    tick,
    supports,
    vertices: influences.length,
    normals,
    slots,
    closeQuietLoop,
  };
}
