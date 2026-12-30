// Override the winning foundation fragment only, retaining all other draws,
// visibility, depth, transparent overlays and original reflected colours.
const proto = WebGL2RenderingContext.prototype,
  source = proto.shaderSource;
proto.shaderSource = function (s, code) {
  if (code.includes("float sandHeight = -.012*iron") && code.includes("PhysicalMaterial material;") && code.includes("#define USE_ENVMAP")) {
    code = code.replace("void main() {", "uniform bool labActive;uniform highp sampler2D labLookup;\nvoid main() {");
    code = code.slice(0, code.lastIndexOf("}")) + "\nif(labActive)gl_FragColor=texelFetch(labLookup,ivec2(gl_FragCoord.xy),0);\n}";
  }
  return source.call(this, s, code);
};
window.captureMirror = (renderer, scene, camera, target) => {
  if (!window.readReflection) return renderer.render(scene, camera);
  const gl = renderer.getContext(),
    direct = renderer.renderBufferDirect,
    drawElements = gl.drawElements,
    drawArrays = gl.drawArrays;
  const images = {},
    w = target.width,
    h = target.height;
  let data = null,
    selected = false,
    draws = [],
    seen = 0;
  const unit = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) - 1;
  function dispatch(fn, args) {
    if (!selected) return fn.apply(gl, args);
    seen++;
    if (data === null) {
      draws.push({ count: args[0] === gl.TRIANGLES ? (fn === drawElements ? args[1] : args[2]) : NaN });
      return fn.apply(gl, args);
    }
    const prog = gl.getParameter(gl.CURRENT_PROGRAM);
    const flag = gl.getUniformLocation(prog, "labActive");
    if (!flag || unit <= 5) throw Error("Missing foundation input");
    const previous = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0 + unit);
    const old = gl.getParameter(gl.TEXTURE_BINDING_2D);
    try {
      gl.bindTexture(gl.TEXTURE_2D, data);
      gl.uniform1i(gl.getUniformLocation(prog, "labLookup"), unit);
      gl.uniform1i(flag, 1);
      return fn.apply(gl, args);
    } finally {
      gl.uniform1i(flag, 0);
      gl.uniform1i(gl.getUniformLocation(prog, "labLookup"), 0);
      gl.bindTexture(gl.TEXTURE_2D, old);
      gl.activeTexture(previous);
    }
  }
  gl.drawElements = function () {
    return dispatch(drawElements, arguments);
  };
  gl.drawArrays = function () {
    return dispatch(drawArrays, arguments);
  };
  renderer.renderBufferDirect = function (cam, s, g, m, o) {
    selected = cam === camera && renderer.getRenderTarget() === target && /^coast_continuous_cliff_foundation(?:_[234])?$/.test(o.name);
    try {
      return direct.apply(this, arguments);
    } finally {
      selected = false;
    }
  };
  try {
    for (const [key, enc] of Object.entries({ first: null, ...window.swap, repeat: null })) {
      if (enc) {
        data = gl.createTexture();
        const old = gl.getParameter(gl.TEXTURE_BINDING_2D);
        gl.bindTexture(gl.TEXTURE_2D, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(Uint8Array.fromBase64(enc).buffer));
        gl.bindTexture(gl.TEXTURE_2D, old);
      }
      seen = 0;
      draws = [];
      renderer.clear();
      renderer.render(scene, camera);
      const a = new Uint16Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, a);
      if (seen !== 4 || gl.getError() !== gl.NO_ERROR) throw Error("Foundation draws " + seen);
      images[key] = new Uint8Array(a.buffer).toBase64();
      if (data) {
        gl.deleteTexture(data);
        data = null;
      }
    }
    if (images.first !== images.repeat) throw Error("Control changed");
    window.readReflection.snapshot = { draws, images, calls: draws.length, triangles: draws.reduce((n, d) => n + d.count / 3, 0) };
  } finally {
    renderer.renderBufferDirect = direct;
    gl.drawArrays = drawArrays;
    gl.drawElements = drawElements;
  }
};
