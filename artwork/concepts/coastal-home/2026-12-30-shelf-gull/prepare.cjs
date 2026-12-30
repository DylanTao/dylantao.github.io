const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [wide, clip, dir] = process.argv.slice(2);
const read = (d, k) => fs.readFileSync(path.join(d, k), "utf8").replaceAll("\r\n", "\n");
const write = (k, v) => fs.writeFileSync(path.join(dir, k), v);
fs.mkdirSync(dir, { recursive: true });
for (const n of ["assets.json", "lights.wgsl", "stone.wgsl", "preflight.py", "build.cjs", "draw.wgsl"]) write(n, read(path.join(wide, "work"), n));
let s = read(clip, "rig.mjs");
function patch(a, b) {
  assert.equal(s.split(a).length, 2, a);
  s = s.replace(a, () => b);
}
patch(
  "for (const d of draws) {",
  `const assets=JSON.parse(fs.readFileSync(path.join(dir,'assets.json')))
const normals={}
for(const d of draws){`
);
patch(
  " const bind = o.bindMatrix.elements",
  ` if(d.object.startsWith('WesternGull_skin_')){
  const m=o.material;
  assert(statsRow.different===0&&m.isMeshStandardMaterial&&!m.map&&!m.envMap&&!m.normalMap&&m.vertexColors&&m.name===d.name);
  const group='gull'+d.id;
  const attrs={normal:[],color:[]},posed=[];
  const flat=new Float32Array(o.skeleton.boneMatrices)
  for(let j=0;j<position.count;j++){
   const nor=new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.normal,j);
   const tint=new THREE.Vector3().fromBufferAttribute(o.geometry.attributes.color,j);
   attrs.normal.push(nor.toArray());attrs.color.push(tint.toArray());
   const mat=new THREE.Matrix4();mat.elements.fill(0);
   for(let k=0;k<4;k++){
    const index=skinIndex.getComponent(j,k),weight=skinWeight.getComponent(j,k);
    for(let q=0;q<16;q++)mat.elements[q]+=weight*flat[index*16+q]
   }
   nor.transformDirection(o.bindMatrixInverse.clone().multiply(mat).multiply(o.bindMatrix))
   posed.push(nor.toArray())
  }
  const mv=new THREE.Matrix4().fromArray(d.view);
  const round=x=>Array.from(new Float32Array(x))
  const values={modelMatrix:round(o.matrixWorld.elements),normalMatrix:round(new THREE.Matrix3().getNormalMatrix(mv).elements),
   diffuse:m.color.toArray(),roughness:m.roughness,metalness:m.metalness,envMapIntensity:f.surface.values.envMapIntensity}
  console.log(group,m.name,values.diffuse,values.roughness,attrs.color[0],attrs.color[100]);
  assets[group]={values,attrs,proof:{name:d.object,id:d.id,group,kind:6}}
  normals[group]=posed;
 }
 const bind=o.bindMatrix.elements`
);
patch(
  "wildlife.dispose();",
  `fs.writeFileSync(path.join(dir,'assets.json'),JSON.stringify(assets))
fs.writeFileSync(path.join(dir,'normals.json'),JSON.stringify(normals))
wildlife.dispose();`
);
write("rig.mjs", s);
s = read(wide, "work/preflight.py");
patch(
  "table=json.loads",
  `posed=json.loads((out/'normals.json').read_text())
for key,v in posed.items():assets[key]['attrs']['normal']=v
table=json.loads`
);
write("preflight.py", s);
