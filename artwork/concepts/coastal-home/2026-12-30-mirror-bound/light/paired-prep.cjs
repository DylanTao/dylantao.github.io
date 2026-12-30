// Build the paired Walk control from the original low camera, using
// independent colour and depth for the two offscreen controls.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.env.WORK;
let s = fs.readFileSync(path.join(dir, "diagnose.cjs"), "utf8").replaceAll("\r\n", "\n");
function patch(key, value) {
  assert.equal(s.split(key).length, 2, key);
  s = s.replace(key, () => value);
}
const start = s.indexOf("  ref=ref.replace("),
  end = s.lastIndexOf("return ref");
assert(start > 0 && end > start);
const key = "renderer.setRenderTarget(target);\n        renderer.clear();\n        renderer.render(scene, mirror);";
const body = `
const arm=window.probeArm;
if(!window.spareTarget){
 const spare=target.clone();
 spare.depthTexture=new THREE.DepthTexture(target.width,target.height,THREE.UnsignedIntType);
 window.spareTarget=spare;
}
renderer.setRenderTarget(arm==='L'||arm==='H'?window.spareTarget:target);
renderer.clear();
const original=renderer.renderBufferDirect;
const off=[];
try{
 if(arm==='L')scene.traverseVisible(o=>{if(o.isMesh&&/^curtain /.test(o.name))off.push(o);});
 off.forEach(o=>o.visible=false);
 if(arm==='H')renderer.renderBufferDirect=()=>{};
 renderer.render(scene,mirror);
}finally{
 renderer.renderBufferDirect=original;
 off.forEach(o=>o.visible=true);
}`;
s = s.slice(0, start) + "  ref=ref.replace(" + JSON.stringify(key) + "," + JSON.stringify(body) + ");\n" + s.slice(end);
patch("AABBACADAEAFA", "AABBAHALAAAABBBA");
patch(
  "    await p.clock.setFixedTime",
  `    if(process.argv.includes('--prior')){
 await p.route(/\\/sheer-fabric\\.mjs(?:\\?|$)/,async r=>{
   const response=await r.fetch();
   const source=await response.text();
   const hook=/[a-zA-Z_$][\\w$]*\\.onBeforeShadow\\s*=\\s*setShadowNormal;/;
   assert.equal(source.split(hook).length,2);
   await r.fulfill({response, body:source.replace(hook,'')});
 });
 }
 await p.clock.setFixedTime`
);
patch(
  "let initial,baseline;",
  `
const saved=renderer.renderBufferDirect;
const expected=new T.Matrix3();
renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
 if(row&&object.userData.sheerFabric && material===object.customDepthMaterial){
  expected.getNormalMatrix(object.modelViewMatrix);
  const d=Math.max(...expected.elements.map((a,i)=>Math.abs(object.normalMatrix.elements[i]-a)));
  (row.shadow??=[]).push([object.name,d]);
 }
 return saved.apply(this,arguments);
};
let initial,baseline;`
);
patch("return {images,backend", "renderer.renderBufferDirect=saved;return {images,backend");
fs.writeFileSync(path.join(dir, "paired.cjs"), s);
