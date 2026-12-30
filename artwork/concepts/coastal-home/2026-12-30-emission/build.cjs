const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, STABLE } = process.env;
process.env.WARM = "2";
require(path.join(STABLE, "build.cjs"));
let src = fs.readFileSync(path.join(WORK, "ladder.cjs"), "utf8").replaceAll("\r\n", "\n");
const patch = (a, b) => {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
};
patch(
  "const extent={},objects=new Map();let populated;",
  `const extent={},objects=new Map();let populated;
 const geometries=new Map(),emitters=new Map(),opaqueDraws=[];
 const saveGeometry=(g,m,o,group)=>{
   const geometryID=geometries.size;
   const posed=o.isSkinnedMesh||o.morphTargetInfluences?.some(Boolean);
   const key=posed?o:g;
   if(!geometries.has(key)){
     const pos=g.attributes.position;
     const xyz=new Float32Array(pos.count*3),v=new T.Vector3();
     for(let i=0;i<pos.count;i++){
       if(posed)o.getVertexPosition(i,v);else v.fromBufferAttribute(pos,i);
       v.toArray(xyz,3*i);
     }
     const indices=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:pos.count},(_,i)=>i);
     collect('xyz'+geometryID,xyz);collect('idx'+geometryID,indices);
     geometries.set(key,{id:geometryID,count:indices.length});
   }
   const entry=geometries.get(key);
   const start=Math.max(0,g.drawRange.start,group?.start??0);
   const end=Math.min(entry.count,g.drawRange.start+g.drawRange.count,group?group.start+group.count:Infinity);
   const lamp=o.userData.installationGlow==='private-bar-shelf';
   if(lamp&&!emitters.has(m))emitters.set(m,m.emissiveIntensity);
   const own=o.isInstancedMesh?o.count:1;
   const rec={name:m.name,id:entry.id,start,count:end-start,instances:own,view:o.modelViewMatrix.elements.slice(),
     reverse:o.matrixWorld.determinant()<0,side:m.side,test:m.depthTest,write:m.depthWrite,func:m.depthFunc,
     offset:m.polygonOffset?[m.polygonOffsetFactor,m.polygonOffsetUnits]:null,cut:m.alphaTest,
     shader:!!m.isShaderMaterial,skin:!!posed,transmission:m.transmission||0,
     flags:[!!m.displacementMap,!!m.wireframe,!!o.isBatchedMesh,!!g.isInstancedBufferGeometry],
     instanced:o.isInstancedMesh?Array.from(o.instanceMatrix.array.subarray(0,own*16)):null,
     lamp:lamp?{radiance:m.emissive.toArray().map(v=>v*m.emissiveIntensity),intensity:m.emissiveIntensity,map:!!m.emissiveMap,fog:m.fog}:null
   };
   opaqueDraws.push(rec);
 };`
);
patch(
  "if(o===ocean&&cam===camera){",
  `if(cam===camera&&renderer.getRenderTarget()!==rt&&bridge?.id==='both')saveGeometry(g,m,o,arguments[5]);
 if(o===ocean&&cam===camera){`
);
patch(
  "const source=bridge.second===live?'bothMip':'noRefractedMip';",
  "const source=mode==='dark'?'blackMip':bridge.second===live?'bothMip':'noRefractedMip';"
);
patch(
  "meta.records=streams.length/40;",
  `meta.records=streams.length/40;
 meta.draws=opaqueDraws;
 meta.lamps=emitters.size;
 if(emitters.size!==1)throw Error('Expected one shelf light. Found '+emitters.size);
 focus=null;channel.value=0;bridge={id:'dark',first:live,second:live};
 mode='dark';
 try{
   for(const [m] of emitters)m.emissiveIntensity=0;
   picture('dark','all',0,true);pyramid('blackMip');
   const without=[];
   for(const [i,obj] of all.entries()){
     focus=obj;
     const a=pass(8);
     for(let j=0;j<streams.length;j+=40){
       if(streams[j]!==i)continue;
       const k=streams[j+2]*w+streams[j+1];
       without.push(...a.subarray(4*k,4*k+4));
     }
   }
   collect('without',new Float32Array(without));
   focus=null;channel.value=0;
   picture('blackAgain','all',0,true);pyramid('blackAgainMip');
 }finally{for(const [m,intensity] of emitters)m.emissiveIntensity=intensity;}`
);
if (process.env.REAR === "1") {
  patch("const geometries=new Map()", "let captureOpaque=null;const geometries=new Map()");
  patch(
    "opaqueDraws.push(rec);",
    `
  if(m.transmission>0){
    const normals=g.attributes.normal;
    const a=new Float32Array(normals.count*3);
    for(let j=0;j<normals.count;j++)a.set([normals.getX(j),normals.getY(j),normals.getZ(j)],3*j);
    collect("normal"+entry.id,a);
    rec.optics={color:m.color.toArray(),ior:m.ior,thickness:m.thickness,roughness:m.roughness,metalness:m.metalness,attenuationColor:m.attenuationColor.toArray(),
      attenuationDistance:Number.isFinite(m.attenuationDistance)?m.attenuationDistance:-1,specularIntensity:m.specularIntensity,specularColor:m.specularColor.toArray(),
      maps:[!!m.normalMap,!!m.roughnessMap,!!m.map],world:o.matrixWorld.elements.slice(),normal:o.normalMatrix.elements.slice()};
  }
  opaqueDraws.push(rec);`
  );
  patch(
    "if(o===ocean&&cam===camera){",
    "if(captureOpaque&&cam===camera&&m.transmission>0&&renderer.getRenderTarget()!==rt){captureOpaque();captureOpaque=null;}if(o===ocean&&cam===camera){"
  );
  patch(
    "picture(id,'all',0,true);",
    "captureOpaque=()=>pyramid(id+'OpaqueMip');picture(id,'all',0,true);if(captureOpaque)throw Error('Missing opaque image');"
  );
  patch(
    "picture('dark','all',0,true);",
    "captureOpaque=()=>pyramid('blackOpaqueMip');picture('dark','all',0,true);if(captureOpaque)throw Error('Missing opaque background');"
  );
  patch("picture('blackAgain','all',0,true);", "captureOpaque=()=>pyramid('blackAgainOpaqueMip');picture('blackAgain','all',0,true);");
  patch("picture('return','all',0,true);", "captureOpaque=()=>pyramid('returnOpaqueMip');picture('return','all',0,true);");
}
fs.writeFileSync(path.join(WORK, "source.cjs"), src);
