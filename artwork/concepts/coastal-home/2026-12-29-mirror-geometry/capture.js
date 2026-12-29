// Optional instrumentation in the lab browser. Keep the actual oblique
// projection, draw ranges, index order and instance matrices of each draw.
window.captureMirror = (renderer, scene, camera, target) => {
  if (!window.readReflection) return renderer.render(scene, camera);
  const arrays = new Map();
  const draws = [];
  const encode = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength).toBase64();
  function read(g, posed) {
    const p = g.attributes.position;
    const xyz = new Float32Array(p.count * 3);
    const vertex = posed?.position.clone();
    for (let i = 0; i < p.count; i++) {
      if (posed) {
        posed.getVertexPosition(i, vertex).toArray(xyz, 3 * i);
        continue;
      }
      xyz[3 * i] = p.getX(i);
      xyz[3 * i + 1] = p.getY(i);
      xyz[3 * i + 2] = p.getZ(i);
    }
    return { positions: encode(xyz), index: g.index ? encode(Uint32Array.from(g.index.array)) : null };
  }
  const original = renderer.renderBufferDirect;
  const metric = renderer.info.render;
  const initial = { calls: metric.calls, triangles: metric.triangles };
  renderer.renderBufferDirect = function (cam, s, g, m, o, group) {
    if (cam !== camera || renderer.getRenderTarget() !== target) return original.apply(this, arguments);
    const calls = metric.calls,
      triangles = metric.triangles;
    const result = original.apply(this, arguments);
    const dc = metric.calls - calls,
      dt = metric.triangles - triangles;
    if (!dc) return result;
    const start = Math.max(0, g.drawRange.start, group?.start || 0);
    const end = Math.min(
      g.index?.count ?? g.attributes.position.count,
      g.drawRange.start + g.drawRange.count,
      group ? group.start + group.count : Infinity
    );
    const count = end - start,
      instances = o.isInstancedMesh ? o.count : 1;
    const posed = o.isSkinnedMesh || o.morphTargetInfluences?.some((v) => v !== 0) ? o : null;
    const key = posed || g;
    if (!arrays.has(key)) arrays.set(key, { id: arrays.size, ...read(g, posed) });
    const unsupported = dc !== 1 || !o.isMesh || g.isInstancedBufferGeometry || m.wireframe || dt !== (instances * count) / 3 || o.isBatchedMesh;
    const flags = [
      o.isSkinnedMesh && "skin",
      o.morphTargetInfluences?.some((v) => v !== 0) && "morph",
      m.displacementMap && "height",
      m.isShaderMaterial && "shader",
      m.alphaTest > 0 && "cutout",
      m.onBeforeCompile !== Object.getPrototypeOf(m).onBeforeCompile && "injected",
      unsupported && "other",
    ].filter(Boolean);
    draws.push({
      geometry: arrays.get(key).id,
      dc,
      dt,
      start,
      count,
      instances,
      matrices: o.isInstancedMesh ? encode(o.instanceMatrix.array.subarray(0, 16 * instances)) : null,
      transform: o.modelViewMatrix.toArray(),
      negative: o.matrixWorld.determinant() < 0,
      side: m.side,
      write: m.depthWrite,
      test: m.depthTest,
      func: m.depthFunc,
      polygon: m.polygonOffset ? [m.polygonOffsetFactor, m.polygonOffsetUnits] : null,
      flags,
    });
    return result;
  };
  try {
    renderer.render(scene, camera);
    window.readReflection.snapshot = {
      draws,
      arrays: [...arrays.values()],
      projection: camera.projectionMatrix.toArray(),
      calls: metric.calls - initial.calls,
      triangles: metric.triangles - initial.triangles,
    };
  } finally {
    renderer.renderBufferDirect = original;
  }
};
