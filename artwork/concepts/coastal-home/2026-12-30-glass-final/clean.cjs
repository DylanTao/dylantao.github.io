/** Repeat without fragment instrumentation. Address list from independent front geometry only. */
const fs = require("node:fs");
const assert = require("node:assert/strict");
const [original, geometry, target] = process.argv.slice(2);
let code = fs.readFileSync(original, "utf8").replaceAll("\r\n", "\n");
const fields = fs.readFileSync(geometry);
assert.equal(fields.length, 1718 * 160);
const addresses = Array.from({ length: 1718 }, (_, i) => {
  for (let j = 32; j < 40; j++) assert.equal(fields.readFloatLE(i * 160 + j * 4), 0);
  return fields.readFloatLE(i * 160 + 4) + 640 * fields.readFloatLE(i * 160 + 8);
});
assert.equal(new Set(addresses).size, 1718);
function between(start, end, extra) {
  const i = code.indexOf(start),
    j = code.indexOf(end, i);
  assert(i >= 0 && j > i, start);
  code = code.slice(0, i) + extra + code.slice(j);
}
between("      for(const obj of all){", "      const pyramid=(name,check=null)=>{", "");
between(
  "      meta.preflight=[];",
  "      meta.gpu=gpu;",
  `
      meta.preflight=[];
      for(let j=0;j<48;j++){
        if(j===24) await new Promise(resolve=>setTimeout(resolve,3000));
        renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene,camera);
        if(!j)pyramid('startup');
        const item={step:j,changed:[]};pyramid('startup',item);meta.preflight.push(item);
      }
      function state(shot,name){
        bridge={id:shot};
        captureOpaque=()=>pyramid(name+'OpaqueMip');
        picture(shot,'all',0,true);
        if(captureOpaque)throw Error('Missed opaque capture');
        pyramid(name+'Mip');bridge=null;
      }
      state('both','both');
      meta.draws=opaqueDraws;meta.lamps=emitters.size;
      if(emitters.size!==1)throw Error('Expect one diffuser');
      try {
        for(const [m] of emitters)m.emissiveIntensity=0;
        state('dark','black');state('blackAgain','blackAgain');
      }finally{
        for(const [m,intensity] of emitters)m.emissiveIntensity=intensity;
      }
      state('return','return');
      picture('restored','all',0,true);
      meta.projCam=Array.from(camera.projectionMatrix.elements);
      meta.textureFormat=[populated.texture.type,populated.texture.minFilter,populated.texture.magFilter];
`
);
const marker = " const result=draw.apply(this,arguments);";
assert.equal(code.split(marker).length, 2);
code = code.replace(
  "  let probe = null;",
  `
  let probe = null;
  const addresses=meta.mainAddresses=${JSON.stringify(addresses)};
  const lateCache=new Map();
  meta.lateInputs={};
`
);
code = code.replace(
  marker,
  marker +
    `
 if(watch && probe.taken && !(m.transmission>0) && ["both","dark","return","blackAgain"].includes(probe.name)){
    const i=probe.later.length-1;
    const buf=frontRead();
    const data=new Float32Array(addresses.length*4);
    addresses.forEach((j,k)=>data.set(buf.subarray(4*j,4*j+4),k*4));
    const key='late'+(['both','return'].includes(probe.name)?'Lit':'Dark')+i;
    const bytes=new Uint8Array(data.buffer).toBase64();
    if(["both","dark"].includes(probe.name)){
      lateCache.set(key,bytes);out[key]=bytes;
    }else if(lateCache.get(key)!==bytes){
      (probe.lateDrift ||= []).push(i);
    }
    if(probe.name==='both'){
      const prev=i?new Float32Array(Uint8Array.fromBase64(out['lateLit'+(i-1)]).buffer):null;
      const base=captures.get('frontLit');
      let changed=0;
      for(let j=0;j<data.length;j++)
        if(data[j] !== (prev?prev[j]:base[addresses[j>>2]*4+(j&3)]))changed++;
      if(changed){
        const info=meta.lateInputs[i]={material:m.name,object:o.name,changed,side:m.side,view:o.modelViewMatrix.elements.slice(),
          world:o.matrixWorld.elements.slice(),attributes:{},start:g.drawRange.start,count:g.drawRange.count,
          group:arguments[5]||null,blend:[m.blendSrc,m.blendDst,m.blendSrcAlpha,m.blendDstAlpha],
          ...stateForGlass()};
        if(g.attributes.position.count<40000 && !o.isInstancedMesh){
          for(const [key,a] of Object.entries(g.attributes)){
            if(a.itemSize>4)continue;
            const data=new Float32Array(a.count*a.itemSize);
            for(let j=0;j<data.length;j++)data[j]=a.getComponent(Math.floor(j/a.itemSize),j%a.itemSize);
            info.attributes[key]=a.itemSize;collect('later'+i+'-'+key,data);
          }
          if(g.index)collect('later'+i+'-idx',Uint32Array.from(g.index.array));
        }
      }
    }
 }
`
);
assert(!code.includes("labPass"));
fs.writeFileSync(target, code, { flag: "wx" });
