const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [root, mode] = process.argv.slice(2);
const out = path.join(root, "opal", "quad" + mode);
fs.mkdirSync(out, { recursive: true });
let src = fs.readFileSync(path.join(root, "results", "independent.cjs"), "utf8");
function edit(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
edit("const input = {surface:", 'const input = {angles:fs.readFileSync(path.join(process.argv[3],"..","angles-' + mode + '.bin"),"base64"),surface:');
edit("async function execute({ surface,", "async function execute({ angles,surface,");
edit(
  "const groupLayout = device.createBindGroupLayout({",
  `
 const integral=upload(Uint8Array.fromBase64(angles),GPUBufferUsage.STORAGE);
 extra.push({binding:10,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}});
 bindings.push({binding:10,resource:{buffer:integral}});
 const groupLayout = device.createBindGroupLayout({`
);
edit("@builtin(front_facing) facing:bool", "@builtin(front_facing) facing:bool,@builtin(sample_index) sampleID:u32");
edit("fn ashTerms(", "@group(0) @binding(10) var<storage,read> integral:array<vec4f>; fn ashTerms(");
edit(
  "let diffuseTerm=sum*",
  "if(!wood&&!isBrass){let value=integral[4u*(640u*u32(incoming.clip.y)+u32(incoming.clip.x))+sampleID]; if(value.w!=1.){return vec4f(32000.);} sum=value.xyz;} let diffuseTerm=sum*"
);
fs.writeFileSync(path.join(out, "angle.cjs"), src);
