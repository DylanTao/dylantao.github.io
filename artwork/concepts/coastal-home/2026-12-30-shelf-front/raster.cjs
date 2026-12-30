const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { EMISSION, WORK } = process.env;
const get = (name) => fs.readFileSync(path.join(EMISSION, name), "utf8").replaceAll("\r\n", "\n");
let src = get("draw.cjs");
function block(a, b, value) {
  let i = src.indexOf(a),
    j = src.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  src = src.slice(0, i) + value + src.slice(j);
}
function edit(a, b) {
  assert(src.includes(a), a);
  src = src.replace(a, () => b);
}
const header = get("behind.wgsl").split("// BICUBIC")[0].replace("vec4f(-normal", "vec4f(normal");
const shader =
  header +
  `
struct Front{
 @location(0) point:vec4f,
 @location(1) direction:vec4f,
};
@fragment fn fs(incoming:Out,@builtin(front_facing) facing:bool)->Front{
 let d=packet[incoming.id];let e=normalize(incoming.normal);
 let n=select(-e,e,facing);
 let normal=normalize((vec4f(n,0.)*scene.view).xyz);
 let slope=max(abs(dpdx(n)),abs(dpdy(n)));
 let rough=min(1.,max(.0525,d.trans.z)+max(slope.x,max(slope.y,slope.z)));
 if(d.trans.x==0.){return Front(vec4f(0.),vec4f(0.));}
 return Front(vec4f(incoming.xyz,d.energy.w),vec4f(normal,rough));
}`;
block("const rear =", "const manifest =", "const rear=true, mip=null,code=" + JSON.stringify(shader) + ";\n");
block("const radiance =", "const input =", "const radiance=null;\n");
edit(
  "const keys =",
  `
for(const d of draws)if(d.optics){
 d.side=manifest.data[0].objects.find(o=>o.material===d.name).side; if(process.argv.includes("--backs"))d.side=1;
 d.transmissionID=manifest.data[0].objects.findIndex(o=>o.material===d.name)+1;
 assert(d.transmissionID);
}
const keys =`
);
edit("...(d.lamp ? [...d.lamp.radiance, 1] : [0, 0, 0, 0]),", "...[0,0,0,d.transmissionID||0],");
edit("if (!d.write && !d.lamp) continue;", "if (!d.write && !d.lamp && !d.optics) continue;");
block("  if (rear) {\n    const tex =", "  const groupLayout =", "");
edit('targets: [{ format: "rgba16float" }]', 'targets: [{format:"rgba32float"},{format:"rgba32float"}]');
edit("multisample: { count: 4 }", "multisample: { count: 1 }");
block(
  "  const multi =",
  "    pass.setBindGroup(0, group);",
  `
 const attachments=[0,1].map(()=>tex("rgba32float",1,GPUTextureUsage.COPY_SRC));
 const depth=tex("depth24plus",1);
 const bytes=w*h*16;
 const out=device.createBuffer({size:bytes*2,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
 async function run(mode){
   const encoder=device.createCommandEncoder();
   const pass=encoder.beginRenderPass({
     colorAttachments:attachments.map(t=>({view:t.createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'})),
     depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthStoreOp:'discard',depthClearValue:1}
   });
`
);
edit("if (!d.key ||", "if(d.transmissionID>mode)continue; if (!d.key ||");
block(
  "    encoder.copyTextureToBuffer",
  "  const issue =",
  `
   attachments.forEach((t,i)=>encoder.copyTextureToBuffer({texture:t},{buffer:out,bytesPerRow:w*16,offset:i*bytes},[w,h]));
   device.queue.submit([encoder.finish()]);
   await out.mapAsync(GPUMapMode.READ);
   const raw=new Uint8Array(out.getMappedRange()).toBase64();out.unmap();return raw;
 }
 const results={};
 for(const mode of draws.filter(d=>d.optics).map(d=>d.transmissionID)){
  const image=await run(mode);
  if(image!==await run(mode))throw Error("Repeat failed");
  const view=new Float32Array(Uint8Array.fromBase64(image).buffer);
  const data=[];
  for(let j=0;j<w*h;j++)if(view[4*j+3]===mode)data.push([mode-1,j%w,Math.floor(j/w),...view.slice(j*4,j*4+3),...view.slice(w*h*4+j*4,w*h*4+j*4+4)]);
  results[mode]=data;
 }
`
);
block(
  "    const blank =",
  "  } finally {",
  `
    console.log(Object.values(results).map(x=>x.length));
    fs.writeFileSync(path.join(process.env.WORK,'raster.json'),JSON.stringify(Object.values(results).flat()));
`
);
fs.writeFileSync(path.join(WORK, "raster-run.cjs"), src);
