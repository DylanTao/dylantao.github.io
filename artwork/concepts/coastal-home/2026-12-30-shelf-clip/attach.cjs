const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [edge, dir] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(edge, "assets.json"), path.join(dir, "assets.json"));
const dest = path.join(dir, "rigged");
fs.mkdirSync(dest, { recursive: true });
const wgsl = fs.readFileSync(path.join(__dirname, "skin.wgsl"), "utf8").replaceAll("\r\n", "\n") + "\n";
for (const name of ["identity", "independent", "coverage", "samples"]) {
  let code = fs.readFileSync(path.join(edge, "supported", name === "identity" ? "coverage.cjs" : name + ".cjs"), "utf8").replaceAll("\r\n", "\n");
  function edit(a, b) {
    assert.equal(code.split(a).length, 2, a);
    code = code.replace(a, () => b);
  }
  edit("const input={surface:", 'const input={skeletons:JSON.parse(read(path.dirname(__dirname),"rig.json")),surface:');
  edit("async function execute({ surface,", "async function execute({ skeletons, surface,");
  edit(
    "  for (const d of draws) {\n    d.startInstance",
    `  for (const d of draws) {
    if(d.skin){
      if(bindingsByDraw.has(d.id)||!skeletons[d.id]||d.instances!==1)throw Error("Skin metadata");
      const {matrices,attributes,verts:n}=skeletons[d.id];
      const base=verts.length/4;
      for(const v of new Float32Array(Uint8Array.fromBase64(matrices).buffer))verts.push(v);
      const offset=verts.length/4;
      for(const v of new Float32Array(Uint8Array.fromBase64(attributes).buffer))verts.push(v);
      if(verts.length/4!==offset+3*n)throw Error('Bad stream');
      bindingsByDraw.set(d.id,[0,offset,0,-1-base]);
    }
    d.startInstance`
  );
  edit("@vertex fn vs(", JSON.stringify(wgsl).slice(1, -1) + "@vertex fn vs(");
  edit("d.model*vec4f(xyz,1.)", "d.model*vec4f(posed(xyz,vid,d),1.)");
  if (name === "identity") {
    edit("...(bindingsByDraw.get(d.id)||[0,0,0,0]),", "...(bindingsByDraw.get(d.id)||[0,0,0,0]).map((v,i)=>i===2?d.id+1:v),");
    edit("if(incoming.direct.x==0.){return vec4f(0.);}", "");
    edit("intent[slot]=incoming.direct.x;", "intent[slot]=incoming.direct.z;");
    edit('["coverage","again"]', '["identity","check"]');
  }
  fs.writeFileSync(path.join(dest, name + ".cjs"), code);
}
