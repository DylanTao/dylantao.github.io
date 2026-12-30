// Node 24. Use native-sky.cjs beside this file, with its completed native sky
// directory in argument 4. Record three extra RGBA32F draw buffers. The first
// attachment must still reproduce the uninstrumented color and camera inputs.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
let native = fs.readFileSync(path.join(__dirname, "native-sky.cjs"), "utf8").replaceAll("\r\n", "\n");
function hook(from, to) {
  assert.equal(native.split(from).length, 2, from);
  native = native.replace(from, () => to);
}
function inspect(fragment) {
  function after(code, text) {
    if (fragment.split(code).length !== 2) throw Error("Unexpected GLSL: " + code);
    fragment = fragment.replace(code, () => code + "\n" + text);
  }
  after(
    "uniform sampler2D farMap, farNear, farCanopy;",
    `
 layout(location=1) out highp vec4 testRay;
 layout(location=2) out highp vec4 testSlopes;
 layout(location=3) out highp vec4 testSurface;`
  );
  after("vec3 d = normalize(atmoDirection);", "testRay=vec4(d,-1.0); testSlopes=vec4(0.0); testSurface=vec4(0.0);");
  after("float t = farMarch(eye, d, seaKm * 1000.0, rasterExit);", "testRay.w=t;");
  after(
    "vec3 n = normalize(vec3(-hx, 2.0 * e, -hz));",
    `
 testSlopes=vec4(farSurface(p.xz - vec2(e, 0.0)),farSurface(p.xz + vec2(e, 0.0)),
                 farSurface(p.xz - vec2(0.0, e)),farSurface(p.xz + vec2(0.0, e)));`
  );
  after("float steep = 1.0 - smoothstep(0.55, 0.85, n.y);", "testSurface=vec4(scrub,rock,sand,n.y);");
  return fragment;
}
hook(
  "const dome = new T.Mesh(original.geometry, original.material),",
  inspect.toString() +
    `
 const {name,side,depthWrite,uniforms,vertexShader,fragmentShader}=original.material;
 const dome = new T.Mesh(original.geometry,new T.ShaderMaterial({name,side,depthWrite,uniforms,vertexShader,fragmentShader:inspect(fragmentShader)})),`
);
hook("target.dispose();", "dome.material.dispose();target.dispose();");
hook("new T.WebGLRenderTarget(w, h, { type:", "new T.WebGLRenderTarget(w, h, { count:4, type:");
const ref = "renderer.readRenderTargetPixels(target, 0, 0, w, h, image);";
hook(
  ref,
  ref +
    `
 for(const [j,name] of ["ray","slopes","surface"].entries()){
 const dst=files[i+"-gl-"+name]=new Float32Array(w*h*4);
 gl.readBuffer(gl.COLOR_ATTACHMENT0+1+j);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,dst);
 }
 gl.readBuffer(gl.COLOR_ATTACHMENT0);`
);
hook(
  "assert.equal(Object.keys(assets).length, 9);",
  `
 assert.equal(Object.keys(assets).length,30);
 assert.deepEqual(frames,baseline.frames);
 assert.deepEqual(geometry,baseline.geometry);
 assert.deepEqual(textures,baseline.textures);
 for(const k of ["ray","slopes","surface"])assert(files["1-gl-"+k].equals(files["6-gl-"+k]),"Repeat "+k);`
);
hook(
  'console.log("Sky", i, "linear range", lo, hi);',
  `
 const [ray,slopes,surface]=["ray","slopes","surface"].map(k=>{const data=files[i+"-gl-"+k];return new Float32Array(data.buffer,data.byteOffset,w*h*4);});
 let hits=0;
 for(let j=0;j<ray.length;j+=4){
 const t=ray[j+3];
 if(!(Math.abs(ray[j]**2+ray[j+1]**2+ray[j+2]**2-1)<1e-5&&(t===-1||t>0)))throw Error("Ray "+i+" "+j/4);
 if(t>0)hits++;
 for(let c=j;c<j+4;c++)if(!Number.isFinite(surface[c]+slopes[c])||(t<0&&(surface[c]!==0||slopes[c]!==0)))throw Error("Terrain "+i+" "+j/4);
 }
 console.log("Terrain",i,hits,"land hits; original color match",assets[i+"-gl-sky"].hash===baseline.assets[i+"-gl-sky"].hash);
 `
);
hook(
  'console.log("Sky varying", varying);',
  'for(const k of Object.keys(baseline.assets))assert.deepEqual(assets[k],baseline.assets[k],"Diagnostic changed "+k);'
);
if (process.argv.includes("--check")) {
  const shaders = ["atmosphere", "far-field"].map((k) => fs.readFileSync("assets/js/home-scene/" + k + ".mjs", "utf8")).join("\n");
  inspect(shaders);
}
new Function("require", native)(require);
