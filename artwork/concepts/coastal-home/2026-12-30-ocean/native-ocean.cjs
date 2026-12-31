// Native capture only. Reuse the archived beach setup, fixed clock, cameras, fourteen
// surfaces and exact same depth and ID tap. Render a fresh real mirror before each filter.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const detail = process.argv.includes("--detail");
const archive = fs.readFileSync(process.argv[6], "utf8").replaceAll("\r\n", "\n");
const key = 'hook("uniform float flightOwner;"';
assert(archive.indexOf(key) > 0);
let source = new Function("require", archive.slice(0, archive.indexOf(key)) + "return source;")(require);
function hook(a, b) {
  assert.equal(source.split(a).length, 2, a);
  source = source.replace(a, () => b);
}
function register() {
  const code = read("assets/js/home-scene/controller.mjs");
  const find = "container.labScene.captureSurfTime =";
  assert.equal(code.split(find).length, 2);
  return page.route(/\/assets\/js\/home-scene\/controller\.mjs/, (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: code.replace(
        find,
        () =>
          `
 window.oceanVisit=camera=>{
  pacific.followCamera(camera.position,camera.far*.85);
  withoutContactLighting(finish?.contactLighting,()=>pacific.reflect(camera,true));
 };
 ` + find
      ),
    })
  );
}
function reflect(i) {
  const render = renderer.render,
    filter = renderer.renderBufferDirect;
  let mirror = null,
    witness = null;
  renderer.renderBufferDirect = direct;
  renderer.render = function (s, c) {
    if (s === scene && c.userData?.seaClipHeight != null) {
      check(!mirror, "Duplicate mirror");
      mirror = renderer.getRenderTarget();
      witness = {
        w: mirror.width,
        h: mirror.height,
        eye: c.position.toArray(),
        view: c.matrixWorldInverse.toArray(),
        proj: c.projectionMatrix.toArray(),
        seaLevel: c.userData.seaClipHeight,
      };
    }
    return render.apply(this, arguments);
  };
  try {
    window.oceanVisit(camera);
    check(mirror && witness.eye[1] === 2 * witness.seaLevel - camera.position.y, "Stale mirror");
    const { w, h } = witness;
    check(mirror.texture.type === T.HalfFloatType && mirror.depthTexture.type === T.UnsignedIntType, "Mirror formats");
    const rgba = new Float32Array(w * h * 4);
    check(!gl.getError(), "Mirror draw failed");
    renderer.setRenderTarget(mirror);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, rgba);
    check(!gl.getError(), "Mirror color read failed");
    files[i + "-mirror-color"] = Float16Array.from(rgba);
    // Sample the real oblique depth texture by integer texel; WebGL2 readPixels cannot read depth.
    const copy = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
    const quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { raw: { value: mirror.depthTexture } },
        vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: "uniform sampler2D raw; void main(){gl_FragColor=vec4(texelFetch(raw,ivec2(gl_FragCoord.xy),0).r);}",
      })
    );
    quad.frustumCulled = false;
    try {
      const s = new T.Scene();
      s.add(quad);
      renderer.setRenderTarget(copy);
      renderer.render(s, new T.OrthographicCamera());
      renderer.readRenderTargetPixels(copy, 0, 0, w, h, rgba);
      const depth = (files[i + "-mirror-depth"] = new Float32Array(w * h));
      let land = 0;
      for (let k = 0; k < depth.length; k++) {
        depth[k] = rgba[4 * k];
        if (depth[k] < 1) land++;
      }
      const err = gl.getError();
      check(!err && land > 0, "Invalid reflection depth " + err + " at " + i + " land " + land);
      witness.covered = land;
    } finally {
      renderer.setRenderTarget(target);
      quad.geometry.dispose();
      quad.material.dispose();
      copy.dispose();
    }
    return witness;
  } finally {
    renderer.render = render;
    renderer.renderBufferDirect = filter;
  }
}
let meta = archive.slice(archive.indexOf("function beach("), archive.indexOf(key));
const insert = "if (!sizes[name]) throw Error";
assert(meta.includes(insert));
meta = meta.replace('["color", "normal", ...Object.keys(attributes)]', "Object.keys(attributes)").replace(
  insert,
  `
 if(name==="coastalReflection"||name==="coastalReflectionDepth"){
 check(renderer.properties.get(tex).__webglTexture===texture,"Mirror mismatch");
 const {width:w,height:h}=tex.image;
 tables[name]={file:name==="coastalReflection"?"{i}-mirror-color":"{i}-mirror-depth",w,h,format:name==="coastalReflection"?"rgba16float":"r32float",minFilter:tex.minFilter,magFilter:tex.magFilter};
 continue;
 }
 if(tex?.image?.data&&!sizes[name]){
 check(renderer.properties.get(tex).__webglTexture===texture,"Texture binding "+name);
 const {width:w,height:h,data}=tex.image;
 const file="tex-"+name.toLowerCase();
 files[file]=data.slice();
 tables[name]={file,w,h,format:tex.type===T.HalfFloatType?"rgba16float":"rgba32float",minFilter:tex.minFilter,magFilter:tex.magFilter,wrapS:tex.wrapS,wrapT:tex.wrapT};
 continue;
 }
 ` + insert
);
const taps = detail
  ? {
      bottom: "vec4(bottomLight,bedDepth)",
      lambert: "vec4(lambert,material.roughness)",
      indirect: "vec4(reflectedLight.indirectSpecular,blockedSun.x)",
      glitter: "vec4(glitter,cosEye)",
      sun: "vec4(seaSunSpecular,footprint)",
      view: "vec4(normal,material.roughness)",
    }
  : { normal: "vec4(waveNormal,roughnessFactor)", leaving: "vec4(waterLeaving,foam)" };
const outputs = ["lit", ...Object.keys(taps)],
  names = JSON.stringify(outputs);
const declarations = outputs.map((k, i) => "layout(location=" + (i + 1) + ") out highp vec4 out_" + k + ";").join(" ");
const debug = Object.entries(taps)
  .map(([k, v]) => "out_" + k + "=" + v + ";")
  .join("");
const blanks = Object.keys(taps)
  .map((k) => "out_" + k + "=vec4(0.);")
  .join("");
hook("uniform float flightOwner;", declarations + " uniform float flightOwner;");
hook(
  '"if(flightOwner>0.)gl_FragColor',
  `(water?"out_lit=vec4(gl_FragColor.rgb,flightOwner);${debug}":"out_lit=vec4(0.,0.,0.,flightOwner);${blanks}")+"if(flightOwner>0.)gl_FragColor`
);
hook("new T.WebGLRenderTarget(w, h, { type:", "new T.WebGLRenderTarget(w, h, { count:" + (outputs.length + 1) + ",type:");
hook("const candidates = [];", meta + "\n" + reflect.toString() + "\n const tables={},handles=new Map();let water;const candidates=[];");
hook(
  "order.push(id);",
  `
 if(id===12){
 water={...beach(id,m,o,g,program,null,get),id,count,key:"Pacific",model:o.matrixWorld.toArray(),modelView:get("modelViewMatrix")};
 check(water.uniforms.reflectionStrength===1&&water.uniforms.seabedReady===1,"Missing reflection or seabed");
 }
 order.push(id);`
);
hook("order = [];sand=[];", "const mirror=reflect(i);order = [];sand=[];");
hook("order, sand, counts,", "order, sand, counts, mirror, water,");
hook(
  "check(!gl.getError() && !gl.isContextLost()",
  `
 for(const [j,name]of ${names}.entries()){
 const out=files[i+"-gl-"+name]=new Float32Array(w*h*4);
 gl.readBuffer(gl.COLOR_ATTACHMENT1+j);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,out);
 }
 gl.readBuffer(gl.COLOR_ATTACHMENT0);
 const lit=files[i+"-gl-lit"];
 check(!gl.getError() && !gl.isContextLost()`
);
hook("owners[k] = id;", `check(lit[4*k+3]===id&&Number.isFinite(lit[4*k]+lit[4*k+1]+lit[4*k+2]),"Surface ID/color");owners[k]=id;`);
hook("return { ocean, frames, gpu:", "return { ocean, frames,tables, gpu:");
hook("const { ocean, frames, gpu } = record;", "const { ocean, frames, tables, gpu } = record;");
hook(
  "assets[name] = { bytes: b.length, hash: hash(b) };\n    save(name, b);",
  `
 const file=name.replace(/-(vert|frag)$/,".$1");
 assets[file]={bytes:b.length,hash:hash(b)};
 save(file,b);`
);
hook(
  "assert.equal(Object.keys(assets).length,22);",
  `
 for(const [k,tex]of Object.entries(tables)){
 if(tex.file.includes("{i}"))continue;
 tex.hash=assets[tex.file].hash;
 }
 frames[0].maps=tables;
 save("inputs.json",json({w,h,frames,assets,gpu,browser:browser.version(),source:hash(source),cliffs:hash(JSON.stringify(baseline.assets))}));
 const reference=JSON.parse(fs.readFileSync(path.join(process.argv[5],"inputs.json")));
 for(const [k,v] of Object.entries(reference.assets))assert.deepEqual(assets[k],v,"Changed "+k);
 for(const [k,tex]of Object.entries(tables))if(baseline.frames[0].maps[k])assert.deepEqual(tex,baseline.frames[0].maps[k],"Wrong table "+k);
 for(const k of ["12.vert","12.frag"])assert(assets[k],k);
 for(const name of ["mirror-depth","mirror-color","gl-lit",...${names}.slice(1).map(k=>"gl-"+k)]){
 assert.equal(new Set(frames.slice(1,6).map((f,i)=>assets[(i+1)+"-"+name].hash)).size,5,"Expected motion "+name);
 assert.equal(assets["1-"+name].hash,assets["6-"+name].hash,"Repeat "+name);
 }
 console.log("Matched all waterline buffers, shared lighting and repeat",Object.keys(tables));`
);
hook(
  'save(\n    "inputs.json",\n    json({ w, h, frames, assets, gpu, browser: browser.version(), source: hash(source), cliffs: hash(JSON.stringify(baseline.assets)) })\n  );',
  ""
);
hook("const visit = part(", "const visit = part(");
hook(
  'assert(visit.includes("const frames = [0]"));',
  `
 assert(visit.includes("const frames = [0]"));
 const routed=visit.replace("await page.addInitScript(install);","await page.addInitScript(install); await ("+(${register.toString()}).toString()+")();");
 assert(routed!==visit);`
);
const transport = process.env.OCEAN_BUFFER_COLLECTOR;
if (transport) {
  const { localCollect } = require(transport);
  // Replace the in-page collection method without touching the camera or shaders.
  hook(
    " + visit + launch",
    " + routed.replace('async function collect(page) {',()=>" +
      JSON.stringify(localCollect.toString() + "\nasync function collect(page) {return localCollect(page);") +
      " ) + launch"
  );
} else hook(" + visit + launch", " + routed + launch");
new Function("require", source)(require);
