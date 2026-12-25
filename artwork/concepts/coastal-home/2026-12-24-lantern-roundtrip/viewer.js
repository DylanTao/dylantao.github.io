// One camera, one 512 px target. The mesh preview uses simple studio shading.
// Physical light response is measured independently with Cycles.
function createViewer() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  document.body.replaceChildren(canvas);
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw Error("WebGL2 is required for the offline comparison");
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const backend = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : "unknown";
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const queries = [];
  function link(vs, fs) {
    const program = gl.createProgram();
    for (const [kind, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, "#version 300 es\nprecision highp float;\n" + src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return { program, view: gl.getUniformLocation(program, "view"), gain: gl.getUniformLocation(program, "gain") };
  }
  const start = performance.now();
  const triangles = link(
    `uniform mat3 view;
    uniform float gain;
    layout(location=0) in vec4 data;
    out vec3 point;
    flat out int surface;
    void main(){
      point=data.xyz;
      surface=int(data.w);
      vec3 p=view*point;
      gl_Position=vec4(gain*p.xy,-p.z,1.3-p.z);
    }`,
    `in vec3 point;
    flat in int surface;
    out vec4 colour;
    void main(){
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      float d=max(0.,dot(n,normalize(vec3(-0.6,0.68,0.42))));
      vec3 c=vec3(1.11,0.85,0.56)*(0.8+0.18*cos(point.y*10.)+0.12*d);
      if(surface==1)c=vec3(.48,.29,.13)*(0.85+0.4*d);
      if(surface==2)c=vec3(.52,.43,.34);
      if(surface==3)c=vec3(.07,.23,.30)+vec3(.14,.37,.39)*d+0.67*pow(max(0.,dot(n,normalize(vec3(-.41,.53,.742)))),66.);
      colour=vec4(c,1.);
    }`
  );
  const meshProgramMs = performance.now() - start;
  const splats = link(
    `uniform mat3 view;
    uniform float gain;
    uniform highp sampler2D cloud;
    layout(location=0) in uint idx;
    out vec2 delta;
    flat out vec3 quad;
    flat out vec4 colour;
    vec4 lane(int slot){
      return texelFetch(cloud,ivec2(4*(int(idx)%256)+slot,int(idx)/256),0);
    }
    vec3 spin(vec4 q,vec3 axis){
      return axis+2.*cross(q.xyz,cross(q.xyz,axis)+q.w*axis);
    }
    void main(){
      vec4 center=lane(0);
      vec3 scale=lane(1).xyz;
      vec4 q=normalize(lane(2));
      colour=vec4(lane(3).xyz,center.w);
      vec3 p=view*center.xyz;
      float dist=1.3-p.z;
      float focal=gain*256./dist;
      // Apply the perspective Jacobian to each axis and sum their contributions.
      mat2 cov=mat2(0.09);
      for(int k=0;k<3;k++){
        vec3 a=vec3(0);
        a[k]=scale[k];
        vec3 v=view*spin(q,a);
        vec2 slope=focal*(v.xy+p.xy*v.z/dist);
        cov+=outerProduct(slope,slope);
      }
      mat2 inv=inverse(cov);
      quad=vec3(inv[0].x,2.*inv[0].y,inv[1].y);
      delta=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*3.*sqrt(vec2(cov[0].x,cov[1].y));
      gl_Position=vec4((focal*p.xy+delta)/256.,0.,1.);
    }`,
    `in vec2 delta;
    flat in vec3 quad;
    flat in vec4 colour;
    out vec4 fragment;
    void main(){
      float r2=dot(quad,delta.xxy*delta.xyy);
      if(r2>9.)discard;
      fragment=vec4(colour.rgb,colour.a*exp(-0.5*r2));
    }`
  );
  const splatProgramMs = performance.now() - start - meshProgramMs;
  function upload(data, isCloud) {
    const buffer = gl.createBuffer(),
      vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    if (!isCloud) {
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { vao, buffer, count: data.length / 4, bytes: data.byteLength };
    }
    const n = data.length / 16;
    const depth = new Float32Array(n),
      order = Uint32Array.from({ length: n }, (_, i) => i);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const h = Math.ceil(n / 256),
      padded = new Float32Array(h * 4096);
    padded.set(data);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, h, 0, gl.RGBA, gl.FLOAT, padded);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bufferData(gl.ARRAY_BUFFER, order, gl.DYNAMIC_DRAW);
    gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 4, 0);
    gl.vertexAttribDivisor(0, 1);
    return { vao, buffer, texture, data, depth, order, count: n, bytes: padded.byteLength + order.byteLength };
  }
  function draw(obj, [yaw, tilt, width], probe = false) {
    const a = (yaw * Math.PI) / 180,
      b = (tilt * Math.PI) / 180;
    const ca = Math.cos(a),
      sa = Math.sin(a),
      cb = Math.cos(b),
      sb = Math.sin(b);
    const view = [ca, -sa * sb, sa * cb, 0, cb, sb, -sa, -ca * sb, ca * cb];
    const { texture, buffer, vao, order, depth, data, count } = obj;
    const pass = texture ? splats : triangles;
    let sortMs = 0;
    if (texture) {
      const t = performance.now();
      for (let i = 0, j = 0; i < count; i++, j += 16) {
        depth[i] = view[2] * data[j] + view[5] * data[j + 1] + view[8] * data[j + 2];
        order[i] = i;
      }
      order.sort((i, j) => depth[i] - depth[j]);
      sortMs = performance.now() - t;
    }
    if (probe && timer) {
      const query = gl.createQuery();
      queries.push(query);
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    }
    gl.clearColor(0.745, 0.835, 0.864, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pass.program);
    gl.uniformMatrix3fv(pass.view, false, view);
    gl.uniform1f(pass.gain, 2.6 / width);
    gl.bindVertexArray(vao);
    if (texture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, order);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    } else {
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    }
    if (probe && timer) gl.endQuery(timer.TIME_ELAPSED_EXT);
    return sortMs;
  }
  function readTimers() {
    if (!timer) return [];
    const good = !gl.getParameter(timer.GPU_DISJOINT_EXT);
    const times = [];
    for (const q of queries.splice(0)) {
      if (good && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    return times;
  }
  function pixels() {
    const data = new Uint8Array(512 * 512 * 4);
    gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error("Invalid or lost WebGL2 context");
    return data;
  }
  return {
    upload,
    draw,
    pixels,
    readTimers,
    canvas,
    meta: { backend, meshProgramMs, splatProgramMs, antialias: gl.getContextAttributes().antialias, timer: Boolean(timer) },
  };
}
