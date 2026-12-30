const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [old, out, mode = "all"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const read = (base, file) => fs.readFileSync(path.join(base, file), "utf8").replaceAll("\r\n", "\n");
const write = (name, value) => fs.writeFileSync(path.join(out, name), value);
const p = path.join(old, "trial/measurement/captures");
const f = JSON.parse(read(p, "frames.json")).data[0];
const base = path.join(old, "results");
const orig = read(base, "final.wgsl");
const find = (from, to) => {
  const i = orig.indexOf(from),
    j = orig.indexOf(to, i);
  assert(i >= 0 && j > i, from);
  return orig.slice(i, j);
};
const fn = (name) => find("fn " + name + "(", "\n}") + "\n}";
const tags = [
  ["brass", "Cube690", 0],
  ["rail", "core_facade__dark_bronze", 0],
  ["door", "core_facade_door_lounge_1", 0],
  ["cloth", "library-upper__linen", 1],
  ["wood", "core_private_bar__honey_ash", 2],
  ["surface", "core_private_bar_shelf_light__estate_warm_opal_diffuser", 3],
];
const useAssets = !["base", "vertex"].includes(mode);
if (useAssets) {
  const groups = JSON.parse(read(path.dirname(out), "assets.json"));
  for (const [key, obj] of Object.entries(groups)) {
    f[key] = obj;
    tags.push([key, obj.proof.name, obj.proof.kind]);
  }
}
if (mode === "supported") {
  const report = JSON.parse(read(path.dirname(out), "preflight.json"));
  const ready = report.groups.filter((g) => g.covered).map((g) => g.group);
  for (let i = tags.length - 1; i >= 0; i--) if (!ready.includes(tags[i][0])) tags.splice(i, 1);
  assert.equal(tags.length, ready.length);
}
const table = tags.map(([group, name, kind]) => {
  const ids = f.draws.filter((x) => x.object === name);
  assert.equal(ids.length, 1, name);
  const d = ids[0],
    m = f[group];
  assert.equal(d.instances, 1);
  assert.equal(fs.statSync(path.join(p, "0-xyz" + d.id + ".bin")).size / 12, m.attrs.normal.length);
  assert(!m.values.contactEnabled);
  return { name, group, id: d.id, kind, u: m.values };
});
const u = table[0].u;
const array = (tag, type, data) => {
  assert(Array.isArray(data) && data.every((x) => x !== undefined), tag);
  const list = data.map((x) => (Array.isArray(x) ? type + "(" + x.join(",") + ")" : x));
  return "const " + tag + "=array<" + type + "," + data.length + ">(" + list.join(",") + ");";
};
const fields = [];
for (const key of ["Min", "Max", "Axis", "Frame"]) {
  const a = u["slfRegion" + key + "[0]"];
  fields.push(array("cage" + key, "vec" + a[0].length + "f", a));
}
for (const [lower, upper, props] of [
  ["point", "Point", ["Color", "Position", "Cone", "Min", "Max"]],
  ["line", "Line", ["Color", "A", "B", "Min", "Max"]],
]) {
  for (const key of props) {
    const a = u["install" + upper + key + "[0]"];
    fields.push(array(lower + key, "vec" + a[0].length + "f", a));
  }
}
fields.push(array("shadeThrough", "f32", u["installShadeTransmission[0]"]));
for (const [name, type, member] of [
  ["roughMetals", "f32", "roughness"],
  ["diffMetals", "vec3f", "diffuse"],
  ["metalValues", "f32", "metalness"],
  ["intensityValues", "f32", "envMapIntensity"],
  ["normalValues", "mat3x3f", "normalMatrix"],
  ["transforms", "mat4x4f", "modelMatrix"],
]) {
  fields.push(
    array(
      name,
      type,
      table.map((t) => t.u[member])
    )
  );
}
fields.push(
  array(
    "materialKind",
    "u32",
    table.map((t) => t.kind + "u")
  )
);
const named = [
  "invPi",
  "worldToView",
  "shadow",
  "bias",
  "normalBias",
  "fallback",
  "sunDir",
  "sunRgb",
  "bulbPosition",
  "bulbColor",
  "bulbRange",
  "fiber",
];
const constants = orig.split("\n").filter((l) => named.some((k) => l.startsWith("const " + k + "=")) || /^@group\(0\) @binding\([234589]\)/.test(l));
let light = fn("shadeBrass").replace("shadeBrass", "shadeSurface");
const replace = (from, to, v) => {
  const i = light.indexOf(from),
    j = light.indexOf(to, i);
  assert(i >= 0 && j > i);
  light = light.slice(0, i) + v + light.slice(j);
};
replace(
  "let textile=",
  "let intensityBrass=",
  `
 let s=linenTerms(p,eye,geometric);
 let t=ashTerms(p,eye,geometric);
 let kind=materialKind[ix];
 let terms=select(select(vec4f(geometric,1.),s,kind==1u),t,kind==2u);
 let nv=terms.xyz;
 let roughBrass=roughMetals[ix];
 let diffBrass=diffMetals[ix]*terms.w;
 `
);
replace(
  "// The supported installation",
  "let ndv=saturate",
  `
 direct+=installed(p,n)*(diffusePart*invPi);
 let irradiance=regionLight(p,n);
 `
);
light = light.replace("if(ix!=3u)", "if(kind!=1u)");
const probe =
  "fn regionSamples(p:vec3f,n:vec3f,i:u32,pt:vec3f)->vec3f{\n" +
  find("let f=clamp((p-limitsLo", "return mix(fallbackValue")
    .replace("(p-limitsLo", "(pt-limitsLo")
    .replaceAll("limitsLo", "cageMin")
    .replaceAll("limitsHi", "cageMax")
    .replace("select(56u,80u,i==3u)", "i*8u") +
  "return result/max(1e-6,total);\n}";
const functions = ["hash31", "grain", "stone", "ashTerms", "linenTerms", "line", "cellMoment", "environment", "brassSun", "directBRDF", "fuzz"].map(
  fn
);
const structs = find("struct Draw", "@vertex");
let code = [
  "diagnostic(off,derivative_uniformity);",
  structs,
  ...constants,
  ...fields,
  ...functions,
  probe,
  read(__dirname, "lights.wgsl"),
  light,
  read(__dirname, "draw.wgsl"),
].join("\n");
if (mode !== "base") {
  code = code
    .replace("direct:vec3f,", "direct:vec3f,@location(5) sun:vec4f,")
    .replace("n,d.energy.rgb);", "n,d.energy.rgb,shadow*vec4f(world+normalize(n*worldToView)*normalBias,1.));")
    .replace("fn brassSun(p:vec3f,n:vec3f)->f32{\n let q=shadow*vec4f(p+n*normalBias,1.);", "fn brassSun(q:vec4f)->f32{")
    .replace("fn shadeSurface(p:vec3f,", "fn shadeSurface(q:vec4f,p:vec3f,")
    .replace("shadeSurface(incoming.point,", "shadeSurface(incoming.sun,incoming.point,")
    .replace("let intensity=brassSun(p,n);", "let intensity=brassSun(q);");
  assert(code.includes("fn brassSun(q:vec4f)"));
}
write(
  "table.json",
  JSON.stringify(
    table.map(({ u, ...m }) => m),
    null,
    2
  )
);
write("room.wgsl", code);
let src = read(base, "independent.cjs");
function block(a, b, value) {
  const i = src.indexOf(a),
    j = src.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  src = src.slice(0, i) + value + src.slice(j);
}
function edit(a, b) {
  assert(src.includes(a), a);
  src = src.replace(a, () => b);
}
block("let code=", ";\nconst mip", "let code=" + JSON.stringify(code));
block(
  "const input = {surface:",
  "  w,\n  h,",
  "const input={surface:manifest.data[0].surface,materials:" +
    JSON.stringify(table.map((t) => [t.group, t.id])) +
    ".map(([key,id])=>({id,attrs:manifest.data[0][key].attrs})),\n"
);
edit("surface, wood, brass, extraMats,", "surface, materials,");
edit("  const items = upload(", "  const items = upload(");
edit(
  "  for (const d of draws) {\n    d.startInstance",
  `
  const verts=[],bindingsByDraw=new Map();
  for(const [i,m] of materials.entries()){
   bindingsByDraw.set(m.id,[i+1,verts.length/4,0,i+1]);
   for(const [j,n] of m.attrs.normal.entries())verts.push(...n,0,...(m.attrs.color?.[j]||[1,1,1]).slice(0,3),1);
  }
  for (const d of draws) {
    d.startInstance`
);
block("...(d.lamp ? [...d.lamp.radiance, 1]", "...input", "...(bindingsByDraw.get(d.id)||[0,0,0,0]),\n        ");
block("  const normals=upload", ' const bytes=["slfPositions"', " const attributes=upload(new Float32Array(verts),GPUBufferUsage.STORAGE);\n");
if (useAssets)
  edit("const input={surface:", 'Object.assign(manifest.data[0],JSON.parse(read(path.dirname(__dirname),"assets.json")));const input={surface:');
write("independent.cjs", src);
let v = read(path.join(old, "trial"), "variants.cjs");
v = v
  .replace("return vec4f(diffuseTerm+specularTerm+energy.rgb,1.);", "return vec4f(light+emission,1.);")
  .replace("let rgb=select(diffuseTerm+specularTerm,brassLight,isBrass);", "let rgb=light;");
write("variants.cjs", v);

if (mode === "supported") {
  const select = code
    .replace("@builtin(front_facing) facing:bool", "@builtin(front_facing) facing:bool,@builtin(sample_index) slot:u32")
    .replace("return vec4f(light+emission,1.);", "var intent=vec4f(0.);intent[slot]=incoming.direct.x;return intent;");
  const proof = src.replace(JSON.stringify(code), () => JSON.stringify(select)).replace('["dark","lit","repeat","restore"]', '["coverage","again"]');
  assert(proof.includes("intent[slot]") && proof.includes('"coverage"'));
  write("coverage.cjs", proof);
}
