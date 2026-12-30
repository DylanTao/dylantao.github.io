const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const work = process.env.WORK;
let src = fs.readFileSync(path.join(work, "line.cjs"), "utf8");
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
patch("const stable=true;", "const stable=false;");
patch("@fragment fn fs", "@group(0) @binding(2) var<storage,read_write> geometrySample:array<vec4f>; @fragment fn fs");
patch(
  "result[id]=incoming.direct[channel]*term;",
  "if(facing&&incoming.direct.x>0.){let addr=(u32(incoming.clip.y)*640u+u32(incoming.clip.x))*8u+2u*id;geometrySample[addr]=vec4f(incoming.point,term);geometrySample[addr+1u]=vec4f(worldNormal,1.);} result[id]=incoming.direct[channel]*term;"
);
patch(
  "const groupLayout = device.createBindGroupLayout(",
  `
const sz=w*h*4*32;
const gbuffer=device.createBuffer({size:sz,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});
const groupLayout = device.createBindGroupLayout(`
);
patch("...extra,", '{binding:2,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"storage"}},...extra,');
patch("[items, scene].map", "[items, scene, gbuffer].map");
patch("size: w * h * 8, usage: GPUBufferUsage.COPY_DST", "size: sz, usage: GPUBufferUsage.COPY_DST");
patch("const pass = encoder.beginRenderPass(", "encoder.clearBuffer(gbuffer);const pass = encoder.beginRenderPass(");
patch(
  "encoder.copyTextureToBuffer({ texture: resolved }, { buffer: out, bytesPerRow: w * 8 }, [w, h]);",
  "encoder.copyBufferToBuffer(gbuffer,0,out,0,sz);"
);
src =
  src.slice(0, src.indexOf("const data = new Float16Array(out")) +
  `
const data=new Float32Array(out.getMappedRange()),store=[];
for(let i=0;i<data.length;i+=8) if(data[i+7])store.push(i/8,...data.subarray(i,i+7));
const forward=new Float32Array(store);
` +
  src.slice(src.indexOf("out.unmap();"));
patch('file("lineStable2")', 'file("wgSamples")');
const dest = path.join(work, "record.cjs");
fs.writeFileSync(dest, src);
require(dest);
