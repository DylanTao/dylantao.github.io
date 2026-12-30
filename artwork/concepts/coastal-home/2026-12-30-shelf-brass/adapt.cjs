const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [root, out] = process.argv.slice(2);
const f = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0];
const b = f.brass,
  u = b.values;
const id = f.draws.find((d) => d.object === "Cube690" && d.name === "brushed brass").id;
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
assert(b.bindings.normal && b.bindings.position && !u.contactEnabled);
const v = (a) => "vec3f(" + a.slice(0, 3).join(",") + ")";
const arr = (a) => "array<vec3f," + a.length + ">(" + a.map(v).join(",") + ")";
const lights = (key) => arr(Array.from({ length: 7 }, (_, i) => u["pointLights[" + i + "]." + key]));
const points = (key) => u["installPoint" + key + "[0]"].slice(0, 3);
const header = `
const transform=mat4x4f(${u.modelMatrix.join(",")});
const transformN=mat3x3f(${u.normalMatrix.join(",")});
const roughBrass=${u.roughness};
const diffBrass=${v(u.diffuse)};
const metalBrass=${u.metalness};
const intensityBrass=${u.envMapIntensity};
const fallback=${arr(u["slfFallback[0]"])};
const sunDir=${v(u["directionalLights[0].direction"])};
const sunRgb=${v(u["directionalLights[0].color"])};
const bulbPosition=${lights("position")};
const bulbColor=${lights("color")};
const bulbRange=array<f32,7>(${Array.from({ length: 7 }, (_, i) => u["pointLights[" + i + "].distance"]).join(",")});
const fixtureMin=${v(points("Min")[0])};
const fixtureMax=${v(points("Max")[0])};
const fixtureLocation=${arr(points("Position"))};
const fixtureColor=${arr(points("Color"))};
const fixtureAxis=${arr(points("Cone"))};
const fixtureCut=array<f32,3>(${points("Cone")
  .map((s) => s[3])
  .join(",")});
const fixtureFade=array<f32,3>(${points("Color")
  .map((s) => s[3])
  .join(",")});
`;
edit("@location(0) point:vec3f,", "@location(4) paint:vec3f,@location(0) point:vec3f,");
edit(
  "return Out(vec4f(q.xy,(q.z+q.w)*0.5,q.w),xyz,-v.xyz,normalMatrix*normal,d.energy.rgb);",
  `
 var color=vec3f(1.);
 var world=xyz;
 var viewN=normalMatrix*normal;
 if(d.energy.a==3.){
   viewN=transformN*brassStream[2u*vid].xyz;
   color=brassStream[2u*vid+1u].xyz;
   world=(transform*vec4f(xyz,1.)).xyz;
 }
 return Out(vec4f(q.xy,(q.z+q.w)*0.5,q.w),color,world,-v.xyz,viewN,d.energy.rgb);`
);
edit("vec2i(1700,1500)", "vec2i(1536,1408)");
edit("vec2i(348,260)", "vec2i(512,384)");
edit("c.x+348*c.y", "c.x+512*c.y");
edit("let wood=incoming.direct.x>1.;", "let isBrass=incoming.direct.x>2.5;let wood=incoming.direct.x==2.;");
edit(
  "if(!fullyOccluded(p,n))",
  "var brassLight=vec3f(0.);if(isBrass){brassLight=shadeBrass(p,incoming.toEye,surface,incoming.paint);}if(!isBrass&&!fullyOccluded(p,n))"
);
edit(
  "if(wood){return vec4f(diffuseTerm+specularTerm,1.);}",
  "if(wood){return vec4f(diffuseTerm+specularTerm,1.);}if(isBrass){return vec4f(brassLight,1.);}"
);
w += header + fs.readFileSync(path.join(__dirname, "brass.wgsl"), "utf8");
patch(raw, JSON.stringify(w));
patch("wood:manifest.data[0].wood,", "wood:manifest.data[0].wood,brass:manifest.data[0].brass,");
patch("surface, wood, w,", "surface, wood, brass, w,");
patch("?[2,0,0,2]:[0,0,0,0]", "?[2,0,0,2]:d.id===" + id + "?[3,0,0,3]:[0,0,0,0]");
patch(
  "const groupLayout = device.createBindGroupLayout({",
  `
 const metal=upload(new Float32Array(brass.attrs.normal.flatMap((n,i)=>[...n,0,...brass.attrs.color[i].slice(0,3),1])),GPUBufferUsage.STORAGE);
 extra.push({binding:7,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}});
 bindings.push({binding:7,resource:{buffer:metal}});
 const groupLayout = device.createBindGroupLayout({`
);
fs.writeFileSync(file, src);
fs.writeFileSync(path.join(out, "brass-material.wgsl"), w);
