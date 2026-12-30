const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const [root, out] = process.argv.slice(2);
const m = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0].cloth;
const u = m.values;
assert(m.shaders.some((s) => s.includes("#define USE_SHEEN")));
assert(u.sheenRoughness >= 0.25 && u.sheenRoughness <= 1);
const file = path.join(out, "independent.cjs");
let src = fs.readFileSync(file, "utf8"),
  raw = src.split("let code=")[1].split(";\nconst mip")[0],
  w = JSON.parse(raw);
function edit(a, b) {
  assert.equal(w.split(a).length, 2);
  w = w.replace(a, () => b);
}
w +=
  "\nconst fiber=vec3f(" +
  u.sheenColor.join(",") +
  ");const floss=" +
  u.sheenRoughness +
  ";" +
  `
fn fuzz(l:vec3f,rad:vec3f,n:vec3f,v:vec3f)->vec3f{
 let nv=saturate(dot(n,v)); let nl=saturate(dot(n,l));
 let nh=saturate(dot(n,normalize(l+v)));
 let inv=1./(floss*floss);
 let charlie=(2.+inv)*pow(max(1.-nh*nh,.0078125),.5*inv)*(.5*invPi);
 let neubelt=saturate(1./max(4.*(nl+nv-nl*nv),1e-8));
 return nl*rad*fiber*(charlie*neubelt);
}
`;
edit("var direct=directBRDF(sunDir", "var glint=fuzz(sunDir,sunRgb*intensity,nv,v);var direct=directBRDF(sunDir");
edit("direct+=directBRDF(normalize(l)", "glint+=fuzz(normalize(l),bulbColor[j]*strength,nv,v);direct+=directBRDF(normalize(l)");
edit(
  "return direct+(diffuseIbl+multi)*(irradiance*invPi)+indirect*single;",
  `
 let result=direct+(diffuseIbl+multi)*(irradiance*invPi)+indirect*single;
 if(ix!=3u){return result;}
 let sq=floss*floss;
 let ca=-8.48*sq+14.3*floss-9.95;
 let cb=1.97*sq-3.27*floss+.72;
 let ibl=saturate((exp(ca*ndv+cb)+.1*(floss-.25))*invPi);
 let balance=1.-.157*max(fiber.x,max(fiber.y,fiber.z));
 return result*balance + glint + irradiance*fiber*ibl;`
);
fs.writeFileSync(
  file,
  src.replace(raw, () => JSON.stringify(w))
);
fs.writeFileSync(path.join(out, "final.wgsl"), w);
