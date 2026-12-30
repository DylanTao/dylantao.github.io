// Loaded only inside the private lab browser.
window.captureMirror = (renderer, scene, camera, target) => {
  if (!window.readReflection) return renderer.render(scene, camera);
  const gl = renderer.getContext(),
    original = renderer.renderBufferDirect,
    metric = renderer.info.render;
  const shaders = new Map(),
    programs = [],
    draws = [],
    images = {};
  function describe(program) {
    if (!shaders.has(program)) {
      const id = shaders.size;
      function active(parameters, read) {
        return Array.from({ length: gl.getProgramParameter(program, parameters) }, (_, i) => {
          const { name, type, size } = read.call(gl, program, i);
          return { name, size, type };
        });
      }
      const code = gl.getAttachedShaders(program).map((s) => gl.getShaderSource(s));
      programs.push({
        id,
        uniforms: active(gl.ACTIVE_UNIFORMS, gl.getActiveUniform),
        attributes: active(gl.ACTIVE_ATTRIBUTES, gl.getActiveAttrib),
        code,
      });
      shaders.set(program, id);
    }
    return shaders.get(program);
  }
  function splitRock(label) {
    if (/core_carved_mainland001/.test(label)) return "ceiling";
    if (/core_carved_mainland002/.test(label)) return label.endsWith("_1") ? "carveb" : "carvea";
    if (/coast_continuous_cliff_foundation/.test(label)) return label.endsWith("_1") ? "baseb" : label.endsWith("_5") ? "basec" : "basea";
    throw Error(label);
  }
  let omit = null;
  function hdr() {
    const a = new Uint16Array(target.width * target.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, a);
    return new Uint8Array(a.buffer).toBase64();
  }
  renderer.renderBufferDirect = function (cam, s, g, m, o, group) {
    if (cam !== camera || renderer.getRenderTarget() !== target) return original.apply(this, arguments);
    let path = [];
    for (let obj = o; obj; obj = obj.parent) if (obj.name) path.unshift(obj.name);
    const label = path.join("/");
    const kind = o.userData.skyDome
      ? "dome"
      : m.transparent
        ? "transparent"
        : /core_carved_mainland|coast_continuous/.test(label)
          ? splitRock(label)
          : /core_flora_/.test(label)
            ? "flora"
            : /(^|\/)room-/.test(label)
              ? "room"
              : /^active-/.test(label)
                ? "resident"
                : /(^|\/)coast_/.test(label)
                  ? "coast"
                  : "rest";
    const skip = kind === omit;
    const color = renderer.state.buffers.color,
      calls = metric.calls,
      triangles = metric.triangles;
    if (skip) {
      color.setMask(false);
      color.setLocked(true);
    }
    try {
      const result = original.apply(this, arguments);
      const dc = metric.calls - calls,
        dt = metric.triangles - triangles;
      if (dc && omit === null) {
        const id = describe(gl.getParameter(gl.CURRENT_PROGRAM));
        const textures = Object.keys(m).filter((k) => m[k]?.isTexture);
        draws.push({ id, label, name: m.name, type: m.type, dc, dt, textures, kind, write: m.depthWrite, color: m.colorWrite, blend: m.transparent });
      }
      return result;
    } finally {
      if (skip) {
        color.setLocked(false);
        color.setMask(true);
      }
    }
  };
  try {
    const first = { calls: metric.calls, triangles: metric.triangles };
    renderer.render(scene, camera);
    const calls = metric.calls - first.calls,
      triangles = metric.triangles - first.triangles;
    images.first = hdr();
    for (const key of [...new Set(draws.map((d) => d.kind)), "repeat"]) {
      omit = key;
      const initialCalls = metric.calls,
        initialTris = metric.triangles;
      renderer.clear();
      renderer.render(scene, camera);
      images[key] = hdr();
      if (metric.calls - initialCalls !== calls || metric.triangles - initialTris !== triangles) throw Error("draw set changed: " + key);
    }
    window.readReflection.snapshot = { draws, programs, calls, triangles, images };
  } finally {
    renderer.renderBufferDirect = original;
  }
};
