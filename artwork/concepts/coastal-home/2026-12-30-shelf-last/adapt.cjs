const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [root, out] = process.argv.slice(2);
const f = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0];
const ids = ["core_facade__dark_bronze", "core_facade_door_lounge_1", "library-upper__linen"].map(
  (name) => f.draws.find((d) => d.object === name).id
);
const mats = [f.brass, f.rail, f.door, f.cloth];
const u = mats.map((m) => m.values);
const file = path.join(out, "independent.cjs");
let src = fs.readFileSync(file, "utf8"),
  raw = src.split("let code=")[1].split(";\nconst mip")[0],
  w = JSON.parse(raw);
function replace(s, a, b) {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
}
const edit = (a, b) => (w = replace(w, a, b)),
  patch = (a, b) => (src = replace(src, a, b));
const array = (type, values) => "array<" + type + ",4>(" + values.map((x) => (Array.isArray(x) ? type + "(" + x.join(",") + ")" : x)).join(",") + ")";
const params = [
  ["roughMetals", "f32", "roughness"],
  ["diffMetals", "vec3f", "diffuse"],
  ["metalValues", "f32", "metalness"],
  ["intensityValues", "f32", "envMapIntensity"],
  ["normalValues", "mat3x3f", "normalMatrix"],
  ["transforms", "mat4x4f", "modelMatrix"],
]
  .map(
    ([name, type, k]) =>
      "const " +
      name +
      "=" +
      array(
        type,
        u.map((x) => x[k])
      ) +
      ";"
  )
  .join("\n");
const lo = array(
  "vec3f",
  [7, 7, 7, 10].map((i) => u[0]["slfRegionMin[0]"][i])
);
const hi = array(
  "vec3f",
  [7, 7, 7, 10].map((i) => u[0]["slfRegionMax[0]"][i])
);
w += "\n" + params + "\nconst limitsLo=" + lo + ";const limitsHi=" + hi + ";\n" + fs.readFileSync(path.join(__dirname, "field.wgsl"), "utf8");
w = w.replaceAll("1536,1408", "1280,1280").replaceAll("512,384", "768,512").replaceAll("512*c.y", "768*c.y");
edit(
  "return Out(vec4f(q.xy,",
  `
 if(d.energy.a>3.){
  let ix=u32(d.energy.a)-3u;
  let pointer=u32(d.energy.y)+2u*vid;
  viewN=normalValues[ix]*detail[pointer].xyz;
  color=detail[pointer+1u].xyz;
  world=(transforms[ix]*vec4f(xyz,1.)).xyz;
 }
 return Out(vec4f(q.xy,`
);
edit("shadeBrass(p,incoming.toEye,surface,incoming.paint)", "shadeBrass(p,incoming.toEye,surface,incoming.paint,u32(incoming.direct.x)-3u)");
edit(
  "fn shadeBrass(p:vec3f,eye:vec3f,nv:vec3f,paint:vec3f)->vec3f{",
  `
 fn shadeBrass(p:vec3f,eye:vec3f,geometric:vec3f,paint:vec3f,ix:u32)->vec3f{
 let textile=linenTerms(p,eye,geometric);
 let nv=select(geometric,textile.xyz,ix==3u);
 let roughBrass=roughMetals[ix];
 let diffBrass=diffMetals[ix]*select(1.,textile.w,ix==3u);
 let intensityBrass=intensityValues[ix];
 let metalBrass=metalValues[ix];`
);
edit("let delta=max(abs(dpdx(nv)),abs(dpdy(nv)));", "let delta=max(abs(dpdx(geometric)),abs(dpdy(geometric)));");
edit(
  "let irradiance=max(vec3f(0.),fallback[0]+fallback[1]*n.x+fallback[2]*n.y+fallback[3]*n.z);",
  `
 if(ix==3u){
    direct+=lights[1]*line(p,n,endA[1],endB[1])*(diffusePart*invPi);
 }
 let irradiance=ambient(p,n,ix);`
);
patch(raw, JSON.stringify(w));
patch(
  "brass:manifest.data[0].brass,",
  "brass:manifest.data[0].brass,extraMats:[manifest.data[0].rail,manifest.data[0].door,manifest.data[0].cloth],"
);
patch("wood, brass, w,", "wood, brass, extraMats, w,");
let pos = 0;
const tests = ids
  .map((id, i) => {
    const result = "d.id===" + id + "?[" + (i + 4) + "," + pos + ",0," + (i + 4) + "]:";
    pos += mats[i + 1].attrs.normal.length * 2;
    return result;
  })
  .join("");
patch("?[3,0,0,3]:[0,0,0,0]", "?[3,0,0,3]:" + tests + "[0,0,0,0]");
patch(
  "const groupLayout = device.createBindGroupLayout({",
  `
 const attributes=upload(new Float32Array(extraMats.flatMap(m=>m.attrs.normal.flatMap((n,i)=>[...n,0,...(m.attrs.color?.[i]||[1,1,1]).slice(0,3),1]))),GPUBufferUsage.STORAGE);
 const bytes=["slfPositions","slfCoefficients","slfMoments"].flatMap(k=>Array.from(Uint8Array.fromBase64(surface[k])));
 const fieldData=upload(new Uint8Array(bytes),GPUBufferUsage.STORAGE);
 extra.push({binding:8,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:9,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}});
 bindings.push({binding:8,resource:{buffer:attributes}},{binding:9,resource:{buffer:fieldData}});
 const groupLayout = device.createBindGroupLayout({`
);
fs.writeFileSync(file, src);
fs.writeFileSync(path.join(out, "final.wgsl"), w);
