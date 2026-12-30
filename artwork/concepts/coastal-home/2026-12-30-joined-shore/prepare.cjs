// Reuse the archive's scene load, clock, depth readback and the real reflection target.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const read = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
let script = read("artwork/concepts/coastal-home/2026-12-29-reflected/frames.cjs");
script = script.replace("await r.fetch();", "await r.fetch({maxRetries:3});");
script = script.slice(0, script.indexOf("      window.trialEnd = () => {"));
assert(script.includes("function readHDR"));
script = script.replace("window.realMirror={", "window.joined={renderer,scene,ocean,camera,mirrorCam:mirror,transmissive};window.realMirror={");
script += "\n window.readZ=readDepth;window.readColour=readHDR;\n });\n";
script += capture.toString() + "\n";
script += String.raw`    const data=[];
    const positions=[[[5.8,-5.8,-36.7],[2,-4.8,-12],3],[[7,-4.7,-22],[5,-6.8,-9],3.35]];
    for(const [i,[eye,focus,seconds]] of positions.entries()){
      const [x,y,z]=eye.map((v,k)=>v-focus[k]),radius=Math.hypot(x,y,z);
      await host.evaluate((e,args)=>{
        if(!e.labScene.captureSurfTime(args.seconds))throw Error('Clock');
        e.setLabCamera(args.cam);
      },{seconds,cam:{target:focus,radius,fov:48,yaw:Math.atan2(x,z),pitch:Math.asin(y/radius)}});
      await frame(17);
      const {out:buffers,meta}=await host.evaluate(capture,{w:640,h:360});
      for(const [name,bytes] of Object.entries(buffers))fs.writeFileSync(path.join(out,i+'-'+name+'.bin'),Buffer.from(bytes,'base64'));
      assert(meta.mix===1&&meta.hits&&/NVIDIA/.test(meta.backend));
      assert(Math.hypot(...eye.map((v,k)=>v-meta.eye[k]))<.001);
      data.push({...meta,focus,seconds});
      fs.writeFileSync(path.join(out,"frames.json"),JSON.stringify({hashes,data,errors},null,2));
      console.log(i,meta.eye,meta.mw,meta.mh,meta.hits,meta.indices,errors.length);
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});`;
fs.writeFileSync(path.join(process.env.WORK, "capture.cjs"), script);
async function capture(e, { w, h }) {
  const T = await import("/assets/js/three.module.min.js");
  const { renderer, scene, ocean, camera } = window.joined;
  const { target: mirror, ...meta } = window.realMirror;
  const gl = renderer.getContext();
  if (!gl.getExtension("EXT_float_blend")) throw Error("Float blend unavailable");
  const out = {},
    collect = (key, a) => (out[key] = new Uint8Array(a.buffer).toBase64());
  collect("mirror", window.readColour(mirror));
  collect("mirrorZ", window.readZ(mirror));
  const rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) });
  const previous = renderer.getRenderTarget(),
    draw = renderer.renderBufferDirect,
    auto = renderer.shadowMap.autoUpdate;
  const material = ocean.material,
    compile = material.onBeforeCompile,
    key = material.customProgramCacheKey;
  const flag = { value: 0 };
  let suppress = false;
  let step = "all",
    hits = 0;
  renderer.renderBufferDirect = function (cam, s, g, m, o) {
    if (suppress && m.transmission > 0) return;
    if (cam === camera) {
      if (step === "land" && o === ocean) return;
      if (step === "wave" && o !== ocean) return;
    }
    return draw.apply(this, arguments);
  };
  function picture(name, mode, pass, depth = false) {
    step = mode;
    flag.value = pass;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    const a = new Float32Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, a);
    collect(name, a);
    if (depth) collect(name + "Z", window.readZ(rt));
    const err = gl.getError();
    if (err !== gl.NO_ERROR) throw Error("GL error " + name + " " + err);
  }
  try {
    renderer.shadowMap.autoUpdate = false;
    picture("full", "all", 0, true);
    picture("land", "land", 0, true);
    picture("wave", "wave", 0, true);
    material.customProgramCacheKey = () => key.call(material) + "|joined-lab-" + window.realMirror.frame;
    material.onBeforeCompile = function (shader, r) {
      compile.call(this, shader, r);
      const start = "if(reflectionStrength>.0";
      if (!shader.fragmentShader.includes(start)) throw Error("Ungrounded mirror source");
      hits++;
      shader.uniforms.joinedPass = flag;
      let src = "uniform int joinedPass;\n" + shader.fragmentShader.replace(start, "vec3 joinedBase=reflectedLight.indirectSpecular;\n" + start);
      const end = src.lastIndexOf("}");
      const records = [
        "reflectionPoint",
        "vec4(rainSurfaceWorld,swashWeight)",
        "vec4(waveNormal,max(0.,dot(normal,normalize(vViewPosition))))",
        "vec4(slopeVariance,roughnessFactor,footprint,bedDepth)",
        "vec4(joinedBase,foam)",
        "vec4(reflectedLight.indirectSpecular,film)",
        "vec4(reflectedLight.directSpecular+glitter+lampStreaks+waterLeaving+totalEmissiveRadiance,1.)",
        "vec4(lambert,1.)",
        "vec4(outgoingLight,1.)",
        "vec4(0.,0.,0.,1.)",
        "vec4(1.,1.,1.,1.)",
        "vec4(.27,.64,.12,1.)",
      ];
      shader.fragmentShader =
        src.slice(0, end) + records.map((expr, j) => "\nif(joinedPass==" + (j + 1) + ")gl_FragColor=" + expr + ";").join("") + "\n}";
    };
    material.needsUpdate = true;
    const keys = ["hit", "world", "normal", "slope", "base", "spec", "terms", "light", "final"];
    for (const [k, name] of keys.entries()) picture(name, "wave", k + 1);
    picture("black", "all", 10, true);
    picture("white", "all", 11, true);
    picture("swatch", "all", 12);
    picture("repeat", "wave", 0, true);
    suppress = true;
    picture("noGlass", "all", 0, true);
    picture("noGlassBlack", "all", 10);
    picture("noGlassWhite", "all", 11);
    picture("noGlassLand", "land", 0, true);
    const { mirrorCam, transmissive } = window.joined;
    const hidden = transmissive.filter((o) => o.visible),
      previousTone = renderer.toneMapping,
      originalVisible = ocean.visible;
    const mt = new T.WebGLRenderTarget(mirror.width, mirror.height, {
      type: T.HalfFloatType,
      depthTexture: new T.DepthTexture(mirror.width, mirror.height, T.UnsignedIntType),
    });
    const omit = new Set();
    let withholding = false;
    const counts = [];
    try {
      renderer.toneMapping = T.NoToneMapping;
      ocean.visible = false;
      for (const o of hidden) o.visible = false;
      renderer.renderBufferDirect = function (cam, s, g, m, o) {
        let tag = null;
        if (cam === mirrorCam && renderer.getRenderTarget() === mt) {
          for (let p = o; p; p = p.parent)
            if (/^(?:core_facade|core_estate_(?:guard|terrace|library)|room-)/.test(p.name)) {
              tag = p.name;
              break;
            }
        }
        const ink = renderer.state.buffers.color;
        if (tag) omit.add(tag);
        if (tag && withholding) {
          ink.setMask(false);
          ink.setLocked(true);
        }
        try {
          return draw.apply(this, arguments);
        } finally {
          if (tag && withholding) {
            ink.setLocked(false);
            ink.setMask(true);
          }
        }
      };
      for (const label of ["first", "noFacade", "again"]) {
        withholding = label === "noFacade";
        renderer.setRenderTarget(mt);
        renderer.clear();
        const calls = renderer.info.render.calls,
          triangles = renderer.info.render.triangles;
        renderer.render(scene, mirrorCam);
        counts.push([renderer.info.render.calls - calls, renderer.info.render.triangles - triangles]);
        collect(label, window.readColour(mt));
        collect(label + "Z", window.readZ(mt));
      }
    } finally {
      renderer.setRenderTarget(previous);
      renderer.renderBufferDirect = draw;
      renderer.toneMapping = previousTone;
      ocean.visible = originalVisible;
      for (const o of hidden) o.visible = true;
      mt.dispose();
    }
    meta.tags = omit.size;
    meta.counts = counts;
    if (!hits) throw Error("No instrumented wave shader");
  } finally {
    renderer.setRenderTarget(previous);
    renderer.shadowMap.autoUpdate = auto;
    renderer.renderBufferDirect = draw;
    material.onBeforeCompile = compile;
    material.customProgramCacheKey = key;
    material.needsUpdate = true;
    rt.dispose();
  }
  const u = camera.position.toArray();
  return {
    out,
    meta: {
      ...meta,
      eye: u,
      fog: scene.fog?.toJSON?.(),
      matrix: camera.matrixWorldInverse.elements,
      fogRGB: scene.fog?.color?.toArray(),
      w,
      h,
      mw: mirror.width,
      mh: mirror.height,
      hits,
      indices: ocean.geometry.index.count,
      backend: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
    },
  };
}
