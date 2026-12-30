// Generate the standalone independent depth-and-light variant from the prior
// 4x line pass, keeping draw states and geometry intact.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [root, line, probe, out] = process.argv.slice(2);
assert.notEqual(path.resolve(out), path.resolve(root));
let src = fs.readFileSync(line, "utf8").replaceAll("\r\n", "\n");
const { surface, draws } = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0];
const pack = JSON.parse(fs.readFileSync(probe));
const u = surface.values;
assert.equal(surface.pmrem.width, 768);
assert.equal(surface.pmrem.height, 1024);
assert.deepEqual([surface.shadow.x, surface.shadow.y, surface.shadow.width, surface.shadow.height], [1700, 1500, 348, 260]);
assert(Math.abs(u.roughness - 0.4) < 1e-7 && u.metalness === 0);
assert.equal(u.envMapIntensity, 1);
assert(!u.contactEnabled);
assert.deepEqual(
  pack.probes.map((p) => p.p),
  [86, 87]
);
assert.deepEqual(
  draws.filter((o) => o.lamp).map((o) => o.name),
  ["estate warm opal diffuser"]
);
const fluid = (a) => a.map((x) => Number(x).toString()).join(",");
const vec = (v) => "vec3f(" + fluid(v) + ")";
const arr = (vs) => "array<vec3f," + vs.length + ">(" + vs.map(vec).join(",") + ")";
const lines = (k) => arr([10, 16, 17].map((i) => u["installLine" + k + "[0]"][i].slice(0, 3)));
const pre = `
const invPi=0.3183098861837907;
const diffuse=${vec(u.diffuse)};
const worldToView=mat3x3f(${fluid([0, 1, 2].flatMap((i) => u.viewMatrix.slice(i * 4, i * 4 + 3)))});
const normalMatrix=mat3x3f(${fluid(u.normalMatrix)});
const endA=${lines("A")};
const endB=${lines("B")};
const lower=${lines("Min")};
const upper=${lines("Max")};
const lights=${lines("Color")};
const low=${vec(u["slfRegionMin[0]"][10])};
const high=${vec(u["slfRegionMax[0]"][10])};
const shadow=mat4x4f(${fluid(u["directionalShadowMatrix[0]"])});
const bias=${u["directionalLightShadows[0].shadowBias"]};
const normalBias=${u["directionalLightShadows[0].shadowNormalBias"]};
const probes=${arr(pack.probes.map((p) => p.position))};
const coeff=${arr(pack.probes.flatMap((p) => [0, 3, 6, 9].map((j) => p.v.slice(j, j + 3))))};
const samples=array<vec2f,128>(${pack.probes.flatMap((p) => Array.from({ length: 64 }, (_, i) => "vec2f(" + fluid(p.moments.slice(i * 4, i * 4 + 2)) + ")")).join(",")});
`;
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
const raw = src.split("let code=")[1].split(";\nconst mip")[0];
let wgsl = JSON.parse(raw)
  .split("@fragment")[0]
  .replace("const stable=true;", "const stable=false;")
  .replace("@location(0) point:vec3f,", "@location(0) point:vec3f,@location(3) toEye:vec3f,")
  .replace("xyz,normal,d.energy.rgb", "xyz,-v.xyz,normalMatrix*normal,d.energy.rgb");
wgsl = pre + wgsl + fs.readFileSync(path.join(__dirname, "diffuser.wgsl"), "utf8");
patch(raw, JSON.stringify(wgsl));
patch("const input = {", "const input = {surface:manifest.data[0].surface,");
patch("async function execute({ w,", "async function execute({ surface, w,");
patch(
  "  const groupLayout = device.createBindGroupLayout({",
  `
  const sky=device.createTexture({format:"rgba16float",size:[768,1024],usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
  const data=new Float32Array(Uint8Array.fromBase64(surface.pmrem.bytes).buffer);
  const packed=new Float16Array(data);
  if(packed.some((x,i)=>x!==data[i]))throw Error("Lossy PMREM");
  device.queue.writeTexture({texture:sky},packed,{bytesPerRow:768*8},[768,1024]);
  const linear=device.createSampler({minFilter:"linear",magFilter:"linear"});
  const shadow=upload(Uint8Array.fromBase64(surface.shadow.bytes),GPUBufferUsage.STORAGE);
  const energy=upload(new Float32Array(4),GPUBufferUsage.UNIFORM);
  const fragment=GPUShaderStage.FRAGMENT;
  extra.push({binding:2,visibility:fragment,texture:{}},{binding:3,visibility:fragment,sampler:{}},{binding:4,visibility:fragment,buffer:{type:"read-only-storage"}},{binding:5,visibility:fragment,buffer:{type:"uniform"}});
  bindings.push({binding:2,resource:sky.createView()},{binding:3,resource:linear},{binding:4,resource:{buffer:shadow}},{binding:5,resource:{buffer:energy}});
  const groupLayout = device.createBindGroupLayout({`
);
patch(
  '  for (const mode of rear ? ["rear"] : ["opaque"]) {',
  `
  for(const mode of ["dark","lit","repeat","restore"]){
    device.queue.writeBuffer(energy,0,new Float32Array([...(mode==="lit"||mode==="repeat"?surface.values.emissive:[0,0,0]),0]));`
);
patch("    const image = await run(mode);", '    const image = await run("opaque");');
patch("if (image !== (await run(mode)))", 'if (image !== (await run("opaque")))');
patch('file("lineStable2")', 'path.join(process.argv[3],"shader-"+variant+".bin")');
fs.writeFileSync(path.join(out, "independent.cjs"), src);
fs.writeFileSync(path.join(out, "assembled.wgsl"), wgsl);
