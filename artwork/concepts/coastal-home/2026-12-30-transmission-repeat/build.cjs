const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, OLD } = process.env;
process.env.CHECK_PROBE = "1";
require(path.join(OLD, "prepare.cjs"));
require(path.join(OLD, "crop.cjs"));
let src = fs.readFileSync(path.join(WORK, "crop.cjs"), "utf8").replaceAll("\r\n", "\n");
const patch = (a, b) => {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
};
patch("const streams=[];", 'const streams=[];let mode="first";meta.controls=[];');
patch(
  "const check={object:all.indexOf(focus),k,unscoped,source,changed:[]};",
  "const check={object:all.indexOf(focus),k,unscoped,source,mode,changed:[]};"
);
patch(
  "if(new Uint8Array(a.buffer).toBase64()!==out[name+l])check.changed.push(l);",
  `if(new Uint8Array(a.buffer).toBase64()!==out[name+l]){
   check.changed.push(l);
   if(!l){
     const expected=new Float32Array(Uint8Array.fromBase64(out[name+l]).buffer);
     const mismatches=[];
     let peak=0;
     for(let j=0;j<expected.length;j+=4){
       let err=0;for(let q=0;q<4;q++)err=Math.max(err,Math.abs(expected[j+q]-a[j+q]));
       if(!err)continue;
       peak=Math.max(peak,err);mismatches.push(j/4);
     }
     check.n=mismatches.length;check.peak=peak;
     check.xy=mismatches.slice(0,4).map(x=>[x%w,Math.floor(x/w)]);
     check.raw=mismatches.slice(0,2).map(x=>[[...expected.subarray(4*x,4*x+4)],[...a.subarray(4*x,4*x+4)]]);
   }
 }`
);
patch(
  "const materials=new Map();",
  `const materials=new Map();\x20
  for(const [i,o] of all.entries()){
    const m=o.material;
    Object.assign(meta.objects[i],{side:m.side,transparent:m.transparent,blend:m.blending,depthWrite:m.depthWrite});
  }`
);
patch("if(m.colorWrite)m.blending=T.NoBlending;", "if(m.colorWrite&&mode!=='preserve')m.blending=T.NoBlending;");
patch(
  "const saved=[m.colorWrite,m.blending];",
  "if(mode==='vanilla')return activeHook.apply(this,arguments); const saved=[m.colorWrite,m.blending];"
);
patch(
  "collect('fields',new Float32Array(streams));",
  `for(const [name,k,backwards] of [['reverse',1,true],['preserve',1,false],['zero',0,false],['vanilla',0,true],['again',1,false]]){
   mode=name;
   for(const o of backwards?[...all].reverse():all){focus=o;pass(k);}
 }
 collect('fields',new Float32Array(streams));`
);

patch(
  "const errors = [];",
  `const errors = [];
const inputs={};
await p.route(/\\/(?:realism|onsen-water|arrival-rill|three.module.min)\\.(?:mjs|js)(?:\\?|$)/,async r=>{
 const response=await r.fetch({maxRetries:3});const code=await response.body();
 inputs[path.basename(new URL(r.request().url()).pathname)]=require('node:crypto').createHash("sha256").update(code).digest('hex');await r.fulfill({response});
});`
);
patch("data.push({...meta,focus,seconds});", "data.push({...meta,focus,seconds});Object.assign(hashes,inputs);");
const stage = src.slice(src.indexOf("        for(const [i,obj] of all.entries()){"), src.indexOf("for(const [name,k,backwards]"));
assert(stage.includes("streams.push(...row)"));
const repeat = stage
  .replace("all.entries()", "[...all.entries()].reverse()")
  .replace("meta.objects[i].coverage=mask.length;", 'if(meta.objects[i].coverage!==mask.length)throw Error("Coverage changed "+i);')
  .replace("streams.push", "repeat.push")
  .replace(/unscoped=true;[^\n]*/, "");
patch(
  "collect('fields',new Float32Array(streams));",
  `
 const repeat=[];
 mode="second";
 ${repeat}
 collect("repeatFields",new Float32Array(repeat));
 collect('fields',new Float32Array(streams));`
);

if (process.env.WARM === "1" || process.env.WARM === "2") {
  patch(
    "const streams=[];let mode=",
    `meta.preflight=[];
   for(let step=0;step<16;step++){
     focus=null;channel.value=0;
     renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,camera);
     if(step===0)pyramid('startup');
     const item={step,changed:[]};pyramid('startup',item);meta.preflight.push(item);
   }
   const streams=[];let mode=`
  );
  patch("pyramid(id+'Mip');", "pyramid(id+'Mip');const item={step:id,changed:[]};pyramid('startup',item);meta.preflight.push(item);");
}

if (process.env.WARM === "2") {
  patch("for(let step=0;step<16;step++){", "for(let step=0;step<48;step++){if(step===24)await new Promise(resolve=>setTimeout(resolve,3000));");
}
fs.writeFileSync(path.join(WORK, "ladder.cjs"), src);
