const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [room, run] = process.argv.slice(2);
const source = path.resolve(room, "supported");
fs.mkdirSync(run, { recursive: true });
fs.copyFileSync(path.join(room, "assets.json"), path.join(run, "assets.json"));
for (const tag of ["forward", "float", "reverse", "direct"]) {
  const directory = path.join(run, tag);
  fs.mkdirSync(directory, { recursive: true });
  fs.copyFileSync(path.join(source, "table.json"), path.join(directory, "table.json"));
  for (const name of ["independent", "samples", "coverage", "identity", "primitive"]) {
    let code = fs
      .readFileSync(path.join(source, (name === "identity" || name === "primitive" ? "coverage" : name) + ".cjs"), "utf8")
      .replaceAll("\r\n", "\n");
    function edit(a, b) {
      assert.equal(code.split(a).length, 2, a);
      code = code.replace(a, () => b);
    }
    if (name === "identity" || name === "primitive") {
      edit("...(bindingsByDraw.get(d.id)||[0,0,0,0]),", "0,0,d.id+1,0,");
      edit("if(incoming.direct.x==0.){return vec4f(0.);}", "");
      edit("intent[slot]=incoming.direct.x;", "intent[slot]=incoming.direct.z;");
      edit('["coverage","again"]', '["identity","check"]');
    }
    if (name === "primitive") {
      // Repeat indexed triangles as a contiguous non-indexed stream, keeping winding and draw order.
      const first = code.indexOf("  const geometry = arrays.map"),
        last = code.indexOf("  const identity = [", first);
      assert(first >= 0 && last > first);
      code =
        code.slice(0, first) +
        `
  let baseTriangle=1;
  const geometry=draws.map((d,index)=>{
   if(d.id!==index)throw Error('Draw order');
   const a=arrays[d.id];
   const x=new Float32Array(Uint8Array.fromBase64(a[0]).buffer),t=new Uint32Array(Uint8Array.fromBase64(a[1]).buffer);
   let y=new Float32Array(d.count*3);
   for(let k=0;k<d.count;k++)for(let j=0;j<3;j++)y[3*k+j]=x[3*t[k+d.start]+j];
   d.base=baseTriangle;
   baseTriangle+=d.instances*d.count/3;
   if(baseTriangle>=2048**2)throw Error('Primitive id overflow');
   return [upload(y,GPUBufferUsage.VERTEX)];
  });
  ` +
        code.slice(last);
      edit("0,0,d.id+1,0,", "0,0,d.base+j*d.count/3,0,");
      edit('pass.setIndexBuffer(geometry[d.id][1], "uint32");', "");
      edit("pass.drawIndexed(d.count, d.instances, d.start, 0, d.startInstance);", "pass.draw(d.count,d.instances,0,d.startInstance);");
      edit("n,d.energy.rgb,shadow", "n,vec3f(0.,0.,d.energy.z+f32(vid/3u)),shadow");
      edit("intent[slot]=incoming.direct.z;", "intent[slot]=f32((u32(incoming.direct.z)>>u32(energy.x))&2047u);");
      edit('["identity","check"]', '["lo","hi"]');
      edit('...(mode==="lit"||mode==="repeat"?surface.values.emissive:[0,0,0])', 'mode==="lo"?0:11,0,0');
    }
    if (tag !== "forward") {
      assert.equal(code.split("depth24plus").length, 3);
      code = code.replaceAll("depth24plus", "depth32float");
    }
    if (tag === "reverse" || tag === "direct") {
      if (tag === "reverse") {
        edit(
          "const uniforms = [...projCam,",
          `
  // P' replaces row z by (w-z)/2 in double precision before uniform upload.
  const p=projCam.slice()
  for(let j=0;j<16;j+=4)p[j+2]=(projCam[j+3]-projCam[j+2])*0.5
  const uniforms=[...p,`
        );
        edit("(q.z+q.w)*0.5", "q.z");
      } else edit("(q.z+q.w)*0.5", "(q.w-q.z)*0.5");
      edit("depthClearValue: 1", "depthClearValue: 0");
      edit('"less", "less-equal", "equal", "greater-equal", "greater"', '"greater", "greater-equal", "equal", "less-equal", "less"');
      edit("depthBias: d.offset?.[1] || 0", "depthBias: -(d.offset?.[1] || 0)");
      edit("depthBiasSlopeScale: d.offset?.[0] || 0", "depthBiasSlopeScale: -(d.offset?.[0] || 0)");
    }
    fs.writeFileSync(path.join(directory, name + ".cjs"), code);
  }
}
