const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [root, out] = process.argv.slice(2);
const f = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0];
const { wood, draws } = f,
  u = wood.values;
assert(wood.attrs.color.every((row) => row.every((x) => x === 1)));
assert(!u.arrivalTread && Math.abs(u.roughness - 0.48) < 1e-6);
const id = draws.findIndex((o) => o.object === "core_private_bar__honey_ash");
assert(id >= 0);
const file = path.join(out, "independent.cjs");
let src = fs.readFileSync(file, "utf8");
const raw = src.split("let code=")[1].split(";\nconst mip")[0];
let w = JSON.parse(raw);
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
function edit(a, b) {
  assert.equal(w.split(a).length, 2, a);
  w = w.replace(a, () => b);
}
w = "diagnostic(off, derivative_uniformity);\n" + fs.readFileSync(path.join(__dirname, "ash.wgsl"), "utf8") + "\n" + w;
edit(
  "if(d.energy.a==1.){normal=normals[vid];}",
  "if(d.energy.a==1.){normal=normals[vid];}else if(d.energy.a==2.){normal=vec3f(ashNormal[3u*vid],ashNormal[3u*vid+1u],ashNormal[3u*vid+2u]);}"
);
edit(
  "let nv=normalize(incoming.normal)*orient;",
  `
 let wood=incoming.direct.x>1.;
 let rgh=select(.4,${u.roughness},wood);
 let surface=normalize(incoming.normal)*orient;
 let terms=ashTerms(p,incoming.toEye,surface);
 let nv=select(surface,terms.xyz,wood);
 let base=select(diffuse,vec3f(${u.diffuse.join(",")})*terms.w,wood);`
);
edit("let r=.4*vec4f", "let r=rgh*vec4f");
edit("nv,.4*.4", "nv,rgh*rgh");
edit("fn environment(d:vec3f)", "fn environment(d:vec3f,level:f32)");
edit("face*16.+96.", "face*16.+(4.-level)*48.");
edit(
  "let skyTerm=environment(normalize(reflected*worldToView))*single;",
  `
 let dir=normalize(reflected*worldToView);
 let mip=(.8-rgh)*(3./.4)-1.;
 let skyTerm=mix(environment(dir,1.),environment(dir,2.),mip-1.)*select(1.,${u.envMapIntensity},wood)*single;`
);
edit("sum*(diffuse*invPi)+diffuse*", "sum*(base*invPi)+base*");
edit(
  "return vec4f(diffuseTerm+specularTerm+energy.rgb,1.);",
  "if(wood){return vec4f(diffuseTerm+specularTerm,1.);}return vec4f(diffuseTerm+specularTerm+energy.rgb,1.);"
);
patch(raw, JSON.stringify(w));
patch("surface:manifest.data[0].surface,", "surface:manifest.data[0].surface,wood:manifest.data[0].wood,");
patch("async function execute({ surface,", "async function execute({ surface, wood,");
patch(
  "...(d.lamp ? [...d.lamp.radiance, 1] : [0, 0, 0, 0]),",
  "...(d.lamp ? [...d.lamp.radiance, 1] : d.id===" + draws[id].id + "?[2,0,0,2]:[0,0,0,0]),"
);
patch(
  "const groupLayout = device.createBindGroupLayout({",
  `
  const normals=upload(new Float32Array(wood.attrs.normal.flat()),GPUBufferUsage.STORAGE);
  extra.push({binding:6,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}});
  bindings.push({binding:6,resource:{buffer:normals}});
  const groupLayout = device.createBindGroupLayout({`
);
fs.writeFileSync(file, src);
fs.writeFileSync(path.join(out, "combined.wgsl"), w);
