// Replay the unmodified scene geometry as captured, without Three.js.
async function glcheck({ w, h, arrays, projCam, draws, rig }) {
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
  if (!gl.getExtension("EXT_color_buffer_float")) throw Error("Float render targets");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (!gl.getParameter(info.UNMASKED_RENDERER_WEBGL).includes("NVIDIA")) throw Error("renderer");
  const ms = gl.createFramebuffer(),
    resolve = gl.createFramebuffer();
  function attach(fb, fmt, key, n) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, key, gl.RENDERBUFFER, rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("frame");
  }
  attach(ms, gl.RGBA32F, gl.COLOR_ATTACHMENT0, 4);
  attach(ms, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, 4);
  if (gl.getParameter(gl.SAMPLES) !== 4) throw Error("samples");
  attach(resolve, gl.RGBA32F, gl.COLOR_ATTACHMENT0, 0);
  const translated = [];
  function shader(v) {
    const prog = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, "uniform float tag;out vec4 col;void main(){col=vec4(tag);}"],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    return { program: prog, loc: Object.fromEntries(["mv", "proj", "model", "tag", "palette[0]"].map((k) => [k, gl.getUniformLocation(prog, k)])) };
  }
  const erase = shader("void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}");
  const drawsGL = [false, true].map((inst) =>
    shader(
      "layout(location=0) in vec3 xyz;uniform mat4 mv,proj,model;void main(){vec4 v=vec4(xyz,1.);" +
        (inst ? "v=model*v;" : "") +
        "v=mv*v;gl_Position=proj*v;}"
    )
  );
  const skin = shader(`layout(location=0) in vec3 xyz;
 layout(location=1) in vec4 joint;
 layout(location=2) in vec4 weight;
 uniform mat4 palette[128];
 uniform mat4 mv,proj;
 void main(){
   vec4 a=palette[0]*vec4(xyz,1.);
   vec4 s=vec4(0.);
   s+=palette[2+int(joint.x)]*a*weight.x;
   s+=palette[2+int(joint.y)]*a*weight.y;
   s+=palette[2+int(joint.z)]*a*weight.z;
   s+=palette[2+int(joint.w)]*a*weight.w;
   vec4 v=mv*vec4((palette[1]*s).xyz,1.);
   gl_Position=proj*v;
 }`);
  const vao = arrays.map(([x, i], j) => {
    const r = rig?.[j];
    if (r) x = r.attributes;
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    for (const [type, raw] of [
      [gl.ARRAY_BUFFER, x],
      [gl.ELEMENT_ARRAY_BUFFER, i],
    ]) {
      const b = gl.createBuffer();
      gl.bindBuffer(type, b);
      gl.bufferData(type, Uint8Array.fromBase64(raw), gl.STATIC_DRAW);
    }
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, r ? 48 : 12, 0);
    if (r)
      for (let k = 1; k <= 2; k++) {
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, 16 * k);
      }
    return v;
  });
  gl.viewport(0, 0, w, h);
  const depth = [gl.NEVER, gl.ALWAYS, gl.LESS, gl.LEQUAL, gl.EQUAL, gl.GEQUAL, gl.GREATER, gl.NOTEQUAL];
  function render() {
    const slots = new Float32Array(w * h * 4),
      temp = new Float32Array(slots.length);
    for (let s = 0; s < 4; s++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const d of draws) {
        if (!d.write || d.transmission > 0) continue;
        const r = rig?.[d.id];
        const { program, loc } = r ? skin : drawsGL[+!!d.instanced];
        gl.useProgram(program);
        gl.bindVertexArray(vao[d.id]);
        if (r) gl.uniformMatrix4fv(loc["palette[0]"], false, new Float32Array(Uint8Array.fromBase64(r.matrices).buffer));
        gl.uniformMatrix4fv(loc.proj, false, projCam);
        gl.uniformMatrix4fv(loc.mv, false, d.view);
        gl.uniform1f(loc.tag, d.id + 1);
        if (d.test) gl.enable(gl.DEPTH_TEST);
        else gl.disable(gl.DEPTH_TEST);
        gl.depthFunc(depth[d.func]);
        if (d.side === 2) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);
        gl.frontFace(d.reverse !== !!d.side && d.side !== 2 ? gl.CW : gl.CCW);
        if (d.offset) {
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(...d.offset);
        } else gl.disable(gl.POLYGON_OFFSET_FILL);
        for (let k = 0; k < d.instances; k++) {
          if (d.instanced) gl.uniformMatrix4fv(loc.model, false, d.instanced.slice(k * 16, k * 16 + 16));
          gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, d.start * 4);
        }
      }
      gl.useProgram(erase.program);
      gl.bindVertexArray(null);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.SAMPLE_COVERAGE);
      for (const [v, i] of [
        [
          [0.5, false],
          [0.25, false],
        ],
        [[0.75, false]],
        [[0.25, true]],
        [
          [0.5, true],
          [0.75, true],
        ],
      ][s]) {
        gl.sampleCoverage(v, i);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SAMPLE_COVERAGE);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolve);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, resolve);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, temp);
      if (gl.getError() !== gl.NO_ERROR) throw Error("GL replay");
      for (let j = 0; j < w * h; j++) slots[j * 4 + s] = temp[j * 4];
    }
    return new Uint8Array(slots.buffer).toBase64();
  }
  const a = render(),
    b = render();
  if (a !== b) throw Error("GL repeat");
  return a;
}
module.exports = glcheck;
