// Node 24. Reuse the native waterline visit. The second color attachment gets
// shaded sand before the existing depth tap. No shader shading terms changed.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve("artwork/concepts/coastal-home/2026-12-30-waterline");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n");
const archive = read("native-sand.cjs")
  .replace("process.argv[5]", "path.join(root,'native-sea.cjs')")
  .replace('new Function("require", source)(require);', "return source;");
let source = new Function("require", "root", "path", archive)(require, root, path);
function hook(a, b) {
  assert.equal(source.split(a).length, 2, a);
  source = source.replace(a, () => b);
}
function beach(id, m, o, g, p, modelView, get) {
  const uniforms = {},
    maps = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name, size, type } = gl.getActiveUniform(p, i);
    for (let j = 0; j < size; j++) {
      const k = name.replace("[0]", "[" + j + "]");
      if (k === "flightOwner") continue;
      uniforms[k] = get(k);
      if (type === gl.SAMPLER_2D) maps[k] = uniforms[k];
    }
  }
  const attributes = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
    const { name } = gl.getActiveAttrib(p, i),
      a = g.getAttribute(name);
    check(a && a.itemSize >= 2 && a.itemSize <= 4, "Unexpected " + name);
    attributes[name] = { components: a.itemSize, count: a.count, normalized: a.normalized };
  }
  const hasColor = !!g.getAttribute("color");
  if (!frames.length) {
    const n = g.getAttribute("position").count;
    for (const name of new Set(["color", "normal", ...Object.keys(attributes)])) {
      if (name === "position") continue;
      const a = g.getAttribute(name),
        size = name === "color" ? 3 : a.itemSize;
      const data = (files[id + "-" + name] = new Float32Array(n * size));
      if (!a) {
        check(name === "color", "No " + name);
        data.fill(1);
        continue;
      }
      check(a.count === n, "Count " + name);
      for (let k = 0; k < n; k++) for (let c = 0; c < size; c++) data[k * size + c] = a[["getX", "getY", "getZ", "getW"][c]](k);
    }
    for (const s of gl.getAttachedShaders(p)) {
      const type = gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.VERTEX_SHADER ? "vert" : "frag";
      files[id + "-" + type] = new TextEncoder().encode(gl.getShaderSource(s));
    }
    const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
      active = gl.getParameter(gl.ACTIVE_TEXTURE),
      fb = gl.createFramebuffer();
    try {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
      const sizes = {
        slfPositions: [128, 1],
        slfMoments: [8, 1024],
        slfCoefficients: [4, 128],
        "directionalShadowMap[0]": uniforms["directionalLightShadows[0].shadowMapSize"],
        envMap: [768, 1024],
      };
      for (const [name, unit] of Object.entries(maps)) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        const texture = gl.getParameter(gl.TEXTURE_BINDING_2D),
          tex = renderer.properties.get(m).uniforms[name]?.value;
        if (handles.has(name)) {
          check(texture === handles.get(name), "Different " + name);
          continue;
        }
        handles.set(name, texture);
        if (name === "surfLine" || name === "surfAtlas") {
          const line = name === "surfLine",
            file = line ? "ocean-line" : "ocean-atlas";
          check(renderer.properties.get(tex).__webglTexture === texture, "Wrong surf texture");
          const { width: w, height: h, data } = tex.image;
          check(
            tex.type === T.HalfFloatType &&
              data instanceof Uint16Array &&
              files[file] &&
              data.length === files[file].length &&
              data.every((v, i) => v === files[file][i]),
            name + " mismatch"
          );
          tables[name] = { file, w, h, format: line ? "r16float" : "rgba16float" };
          continue;
        }
        if (name === "contactTexture") {
          check(uniforms.contactEnabled === false, "Unexpected interior contact pass");
          continue;
        }
        if (!sizes[name]) throw Error("Unsupported sampler " + name + " in " + JSON.stringify(maps));
        const [w, h] = sizes[name],
          byte = name.startsWith("directional"),
          half = name === "envMap";
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        check(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, "FBO " + name);
        const buffer = byte ? new Uint8Array(w * h * 4) : new Float32Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, byte ? gl.UNSIGNED_BYTE : gl.FLOAT, buffer);
        check(!gl.getError(), "Read " + name);
        const file = "map-" + Object.keys(sizes).indexOf(name);
        files[file] = half ? Float16Array.from(buffer) : buffer;
        tables[name] = { file, w, h, format: byte ? "rgba8unorm" : half ? "rgba16float" : "rgba32float" };
      }
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
      gl.activeTexture(active);
      gl.deleteFramebuffer(fb);
    }
  }
  return {
    uniforms,
    ccw: gl.getParameter(gl.FRONT_FACE) === gl.CCW,
    attributes,
    hasColor,
    object: o.name,
    material: m.name,
    diffuse: uniforms.diffuse,
    roughness: uniforms.roughness,
    mv: o.modelViewMatrix.toArray(),
    norm: o.normalMatrix.toArray(),
  };
}
hook("uniform float flightOwner;", "layout(location=1) out highp vec4 beachLit; uniform float flightOwner;");
hook("if(flightOwner>0.)gl_FragColor", "beachLit=vec4(flightOwner>12.?gl_FragColor.rgb:vec3(0.),flightOwner);if(flightOwner>0.)gl_FragColor");
hook("new T.WebGLRenderTarget(w, h, { type:", "new T.WebGLRenderTarget(w, h, { count:2,type:");
hook("const candidates = [];", beach.toString() + "\n const tables={},handles=new Map();const candidates=[];");
hook("sand.push({id,key:", "sand.push({...beach(id,m,o,g,program,modelView,get),id,key:");
hook(
  "check(!gl.getError() && !gl.isContextLost()",
  `
 const lit=files[i+"-gl-lit"]=new Float32Array(w*h*4);
 gl.readBuffer(gl.COLOR_ATTACHMENT1);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,lit);
 gl.readBuffer(gl.COLOR_ATTACHMENT0);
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
 const reference=JSON.parse(fs.readFileSync(path.join(process.argv[5],"inputs.json")));
 for(const [k,v] of Object.entries(reference.assets))assert.deepEqual(assets[k],v,"Changed "+k);
 for(const [k,tex]of Object.entries(tables)){
 tex.hash=assets[tex.file].hash;
 if(!k.startsWith("surf"))assert.deepEqual(tex,baseline.frames[0].maps[k],"Wrong table "+k);
 }
 frames[0].maps=tables;
 for(const id of [13,14])for(const suffix of [".vert",".frag","-position","-idx","-color","-normal"])assert(assets[id+suffix],id+suffix);
 console.log("Matched all waterline buffers, shared lighting maps and surf",Object.keys(tables));`
);
hook('["gl-depth", "gl-id"]', '["gl-depth","gl-id","gl-lit"]');
new Function("require", source)(require);
