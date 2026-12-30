const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, PREVIOUS } = process.env;
require(path.join(PREVIOUS, "prepare.cjs"));
let src = fs.readFileSync(path.join(WORK, "sample.cjs"), "utf8").replaceAll("\r\n", "\n");
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
patch("const geometries=new Map()", "let identifying=false;const ids=new Map();const geometries=new Map()");
patch("const rec={name:m.name,id:entry.id,", "const rec={name:m.name,object:o.name,id:entry.id,");
patch(
  "const result=draw.apply(this,arguments);",
  `
 const shelfTarget=cam===camera&&renderer.getRenderTarget()===populated;
 if(identifying&&shelfTarget&&!(m.transmission>0)){
   const i=opaqueDraws.findIndex(d=>d.transmission>0)-rem;
   const d=opaqueDraws[i];
   if(!d||d.object!==o.name||d.name!==m.name)throw Error("Draw order "+i);
   if(!ids.has(i)){
     const tag=new T.MeshBasicMaterial({side:m.side,depthWrite:m.depthWrite,depthTest:m.depthTest,depthFunc:m.depthFunc,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits,blending:T.NoBlending,fog:false,colorWrite:m.depthWrite});
     tag.color.setRGB(i+1,1,0);
     ids.set(i,tag);
   }
   arguments[3]=ids.get(i);
 }
 const result=draw.apply(this,arguments);
 if(!identifying&&shelfTarget&&o.userData.installationGlow==='private-bar-shelf'&&bridge?.id==='both'&&!meta.surface){
   const program=gl.getParameter(gl.CURRENT_PROGRAM);
   const attrs={};
   for(const name of ['normal','color','uv']){
     const a=g.attributes[name];
     if(a)attrs[name]=Array.from({length:a.count},(_,i)=>[a.getX(i),a.getY(i),...(a.itemSize>=3?[a.getZ(i)]:[])]);
   }
   const values={};
   for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
     const u=gl.getActiveUniform(program,i);
     const arr=Array.from({length:u.size},(_,k)=>{
       const key=u.name.replace('[0]','['+k+']');
       const value=gl.getUniform(program,gl.getUniformLocation(program,key));
       return ArrayBuffer.isView(value)?Array.from(value):value;
     });
     values[u.name]=arr.length===1?arr[0]:arr;
   }
   const shaders=gl.getAttachedShaders(program).map(shader=>gl.getShaderSource(shader));
   meta.surface={attrs,values,shaders};
 }
`
);
patch(
  "  change(T.HalfFloatType);captureOpaque=",
  `
  identifying=true;
  for(let q=0;q<4;q++){
    rem=n;isolate=q;
    captureOpaque=()=>{if(rem>0)throw Error("Empty ids");pyramid('sampleIds'+q+'Mip');};
    picture('scratch','all',0);
    isolate=-1;if(captureOpaque)throw Error("Missing id pass");
  }
  identifying=false;
  for(const tag of ids.values())tag.dispose();
  change(T.HalfFloatType);captureOpaque=`
);
fs.writeFileSync(path.join(WORK, "surface.cjs"), src);
