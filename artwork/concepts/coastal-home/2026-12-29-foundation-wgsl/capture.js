// Browser-only capture. Read real program constants and individual lighting lookups.
const outputs = [
  "natural",
  "vec4(material.diffuseColor,1.)",
  "vec4(normal,material.roughness)",
  "vec4(iblIrradiance,1.)",
  "vec4(radiance,1.)",
  "vec4(directLight.color,1.)",
  "vec4(installActive>0.5?installationIrradiance(installWorldPosition,inverseTransformDirection(normal,viewMatrix)):vec3(0.),1.)",
  "vec4(irradiance,contactEnabled?texture2D(contactTexture,gl_FragCoord.xy/contactResolution).r:1.)",
];
const proto = WebGL2RenderingContext.prototype,
  source = proto.shaderSource;
proto.shaderSource = function (s, code) {
  if (code.includes("float sandHeight = -.012*iron") && code.includes("PhysicalMaterial material;") && code.includes("#define USE_ENVMAP")) {
    code = code.replace("void main() {", "uniform int labPass;\nvoid main() {");
    const end = code.lastIndexOf("}");
    code =
      code.slice(0, end) +
      outputs
        .slice(1)
        .map((expr, i) => "\nif(labPass==" + (i + 1) + ")gl_FragColor=" + expr + ";")
        .join("") +
      "\n}";
  }
  return source.call(this, s, code);
};
window.captureMirror = (renderer, scene, camera, target) => {
  if (!window.readReflection) return renderer.render(scene, camera);
  const gl = renderer.getContext(),
    direct = renderer.renderBufferDirect,
    drawElements = gl.drawElements,
    drawArrays = gl.drawArrays;
  const draws = [],
    images = [],
    maps = {},
    w = target.width,
    h = target.height;
  const encode = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength).toBase64();
  let pass = -1,
    record = null,
    seen = 0;
  function before(kind, mode, count, start) {
    if (!record) return;
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    const loc = gl.getUniformLocation(p, "labPass");
    if (!loc || mode !== gl.TRIANGLES) throw Error("Unidentified foundation program");
    gl.uniform1i(loc, pass);
    seen++;
    if (pass !== 0) return;
    const { o, g, m } = record;
    function attr(name) {
      const a = g.attributes[name],
        out = new Float32Array(3 * a.count);
      for (let i = 0; i < a.count; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], 3 * i);
      return encode(out);
    }
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name, size } = gl.getActiveUniform(p, i),
        v = gl.getUniform(p, gl.getUniformLocation(p, name));
      uniforms[name] = ArrayBuffer.isView(v) ? Array.from(v) : v;
      for (let j = 1; j < size; j++) {
        const k = name.replace("[0]", "[" + j + "]");
        const item = gl.getUniform(p, gl.getUniformLocation(p, k));
        uniforms[k] = ArrayBuffer.isView(item) ? Array.from(item) : item;
      }
    }
    if (draws.length === 0) {
      const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
        active = gl.getParameter(gl.ACTIVE_TEXTURE);
      const fb = gl.createFramebuffer();
      try {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
        const sizes = {
          slfPositions: [128, 1],
          slfMoments: [8, 1024],
          slfCoefficients: [4, 128],
          "directionalShadowMap[0]": uniforms["directionalLightShadows[0].shadowMapSize"],
          envMap: [768, 1024],
        };
        for (const [key, [w, h]] of Object.entries(sizes)) {
          gl.activeTexture(gl.TEXTURE0 + uniforms[key]);
          const texture = gl.getParameter(gl.TEXTURE_BINDING_2D);
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
          if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Missing texture " + key);
          const isByte = key.startsWith("directional"),
            isHalf = key === "envMap";
          const array = isByte ? new Uint8Array(w * h * 4) : new Float32Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, isByte ? gl.UNSIGNED_BYTE : gl.FLOAT, array);
          const err = gl.getError();
          if (err !== gl.NO_ERROR) throw Error("Texture " + key + " " + err);
          maps[key] = {
            w,
            h,
            format: isByte ? "rgba8unorm" : isHalf ? "rgba16float" : "rgba32float",
            data: encode(isHalf ? Float16Array.from(array) : array),
          };
        }
      } finally {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous);
        gl.activeTexture(active);
        gl.deleteFramebuffer(fb);
      }
    }
    const indices =
      kind === "indexed" ? Uint32Array.from(g.index.array.subarray(start, start + count)) : Uint32Array.from({ length: count }, (_, k) => k + start);
    if (
      gl.isEnabled(gl.CULL_FACE) ||
      !gl.isEnabled(gl.DEPTH_TEST) ||
      gl.getParameter(gl.DEPTH_FUNC) !== gl.LEQUAL ||
      !gl.getParameter(gl.DEPTH_WRITEMASK) ||
      gl.isEnabled(gl.BLEND) ||
      gl.isEnabled(gl.POLYGON_OFFSET_FILL) ||
      indices.length !== count
    )
      throw Error("Unsupported render state");
    draws.push({
      name: o.name,
      material: m.name,
      ccw: gl.getParameter(gl.FRONT_FACE) === gl.CCW,
      uniforms,
      count,
      indices: encode(indices),
      position: attr("position"),
      normal: attr("normal"),
      color: attr("color"),
    });
  }
  function clearPass() {
    if (record) {
      const p = gl.getParameter(gl.CURRENT_PROGRAM);
      gl.uniform1i(gl.getUniformLocation(p, "labPass"), 0);
    }
  }
  gl.drawElements = function (mode, count, type, offset) {
    before("indexed", mode, count, offset / (type === gl.UNSIGNED_INT ? 4 : type === gl.UNSIGNED_SHORT ? 2 : 1));
    drawElements.apply(this, arguments);
    clearPass();
  };
  gl.drawArrays = function (mode, start, count) {
    before("linear", mode, count, start);
    drawArrays.apply(this, arguments);
    clearPass();
  };
  renderer.renderBufferDirect = function (cam, s, g, m, o) {
    if (pass < 0 || cam !== camera || renderer.getRenderTarget() !== target) return direct.apply(this, arguments);
    if (!/^coast_continuous_cliff_foundation(?:_[234])?$/.test(o.name)) return;
    record = { o, g, m };
    try {
      return direct.apply(this, arguments);
    } finally {
      record = null;
    }
  };
  try {
    for (pass = 0; pass <= outputs.length; pass++) {
      seen = 0;
      renderer.clear();
      renderer.render(scene, camera);
      const a = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, a);
      if (seen !== 4 || gl.getError() !== gl.NO_ERROR) throw Error("Foundation draws " + seen);
      images.push(encode(a));
    }
    if (images[0] !== images.at(-1)) throw Error("Control changed");
    pass = -1;
    renderer.clear();
    renderer.render(scene, camera);
    const calls = draws.length,
      triangles = draws.reduce((n, d) => n + d.count / 3, 0);
    window.readReflection.snapshot = { draws, maps, images, calls, triangles };
  } finally {
    renderer.renderBufferDirect = direct;
    gl.drawArrays = drawArrays;
    gl.drawElements = drawElements;
  }
};
