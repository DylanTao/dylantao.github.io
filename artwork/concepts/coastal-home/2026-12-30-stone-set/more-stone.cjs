// Add two surface types to the existing cliff material, without changing the
// sandstone branch, signed control IDs, shadow receiver bit or light code.
// Run from the portfolio repository root. Works for materialCode() in both studies.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = (path) => fs.readFileSync("artwork/concepts/coastal-home/2026-12-30-" + path, "utf8").replaceAll("\r\n", "\n");
const lime = source("shelf-plaster/lime/lime.wgsl");
const rock = source("shelf-rock/stone.wgsl");
function between(text, begin, end) {
  const i = text.indexOf(begin),
    j = text.indexOf(end, i + begin.length);
  assert(i >= 0 && j > i && i === text.lastIndexOf(begin), begin);
  return text.slice(i, j);
}
const noiseNames = (s) => s.replaceAll("grain(", "grainNoise(").replaceAll("stone(", "stoneNoise(");
module.exports = function addStone(raw) {
  assert(!raw.includes("fn cliffFinish("), "the cliff material was already extended");
  const main = raw.includes("flags:vec4f, view:mat4x4f");
  const view = main ? "u.view" : "scene.view";
  assert(raw.includes("vec4f(v.normal,0.)*" + view), "missing orientation matrix");
  assert.equal(raw.split("fn sandstone(").length, 2);
  const marker = main ? "sandstone(v,facing)" : "sandstone(v,front)";
  assert.equal(raw.split(marker).length, 2);
  const plaster = noiseNames(lime).replace("normal*worldToView", "(vec4f(normal,0.)*" + view + ").xyz");
  assert(!plaster.includes("worldToView"));
  const cut = noiseNames(between(rock, "let pores=", " let bands="));
  const bump = between(rock, "var x=dpdx(-eye);", " return Rock(").replaceAll("(-eye)", "(v.eye)");
  const helper = `
${plaster}
// Both exterior lime finishes use trowelStrength = 1. Cut stone has
// neither a formwork joint nor the bar paving's slab pattern.
fn cliffFinish(v:Vary, front:bool)->Material{
 if(u.flags.x>=0.){return sandstone(v,front);}
 let normal=normalize(v.normal)*select(-1.,1.,front);
 let p=v.world;
 let width=max(length(dpdx(p)),length(dpdy(p)));
 let fade=1.-smoothstep(.025,.12,width);
 var c=u.diffuse.rgb*v.color;
 var rough=u.diffuse.w;
 var height=0.;
 if(u.flags.x== -1.){
  let lime=limeTerms(p,v.normal,width);
  c*=lime.paint;
  rough=mix(rough,.3,lime.burnish);
  height=fade*lime.height;
 }else{
  ${cut}
  c*=base;
  height=fade*(stoneNoise(p*32.)*.001);
 }
 ${bump}
 let dxy=max(abs(dpdx(normal)),abs(dpdy(normal)));
 return Material(c,norm,min(1.,max(rough,.0525)+max(max(dxy.x,dxy.y),dxy.z)));
}
`;
  return raw.replace(marker, marker.replace("sandstone", "cliffFinish")) + helper;
};
