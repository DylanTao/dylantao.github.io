// A single clear-afternoon sky. The function is self-contained for an offline
// browser module. Supply an updated Three camera or GL column-major matrices.
function createOptics(THREE, initial) {
  const block = new Float32Array(initial);
  if (block.length !== 1588 || !block.every(Number.isFinite)) throw Error("Expected one 6,352-byte haze block");
  const matrix = new THREE.Matrix4();
  function write(source, offset, inverse) {
    const values = source?.elements ?? source;
    if (values?.length !== 16) throw Error("Expected a camera matrix");
    matrix.fromArray(values);
    if (!(Math.abs(matrix.determinant()) > 1e-12)) throw Error("Singular camera");
    if (inverse) matrix.invert();
    matrix.toArray(block, offset);
  }
  return function update(camera) {
    const projection = camera.projectionMatrix ?? camera.projection ?? camera.proj;
    const p = projection?.elements ?? projection;
    if (!(p && Math.abs(p[11] + 1) < 1e-6 && p[10] < -1 && p[14] < 0 && p[15] === 0)) throw Error("Expected a finite OpenGL perspective projection");
    const view = camera.matrixWorldInverse ?? camera.view;
    write(projection, 0, true);
    write(view ?? camera.matrixWorld ?? camera.world, 16, view != null);
    // This is the sole camera-dependent scalar outside the two transforms.
    const far = p[14] / (p[10] + 1);
    block[47] = Math.min(0.6 * far, camera.hazeDissolve?.[0] ?? Infinity);
    if (!(block[29] > block[35] && block[47] > 0 && Number.isFinite(block[47])))
      throw Error("Expected an above-water camera with positive land visibility");
    for (let i = 0; i < 32; i++) if (!Number.isFinite(block[i])) throw Error("Invalid transform");
    return block;
  };
}

// Node source adapter. One queue write and one pose per submit. Keep all
// archived textures, postprocessing, ID validation and ownership unchanged.
function flightPostSource(create) {
  let source = create.toString().replaceAll("\r\n", "\n");
  function patch(pattern, replacement) {
    if (source.split(pattern).length !== 2) throw Error("Coast-loop host shape changed: " + pattern);
    source = source.replace(pattern, replacement);
  }
  patch(
    'const cameras = uniforms.map((values, i) => group(haze, [uniform("Camera " + i, values), ...views]));',
    'if(uniforms.length!==1) throw Error("Only the initial camera may be supplied");\n    const camera = uniform("Camera", uniforms[0]);'
  );
  patch("const byFrame = indices.map((i) => cameras[i]);", "const bindings = group(haze,[camera,...views]);");
  patch("function encode(encoder, frameIndex, options)", "function encode(encoder, block, options)");
  patch(
    'if (destroyed || !Number.isInteger(frameIndex) || !byFrame[frameIndex]) throw Error("Invalid downstream frame");',
    'if(destroyed || !(block instanceof Float32Array) || block.length!==1588) throw Error("Invalid haze block");\n      device.queue.writeBuffer(camera.buffer,0,block,0,48);'
  );
  patch("pass.setBindGroup(0, byFrame[frameIndex]);", "pass.setBindGroup(0, bindings);");
  return source;
}
module.exports = { createOptics, flightPostSource };
