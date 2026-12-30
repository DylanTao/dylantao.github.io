// Generate the state probes after prepare.cjs. No shared scene files change.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = path.join(process.env.WORK, "run.cjs");
let src = fs.readFileSync(base, "utf8").replaceAll("\r\n", "\n");
function patch(key, value) {
  assert.equal(src.split(key).length, 2, key);
  src = src.replace(key, () => value);
}
patch('for(const order of ["ABBA","BAAB","live"])', 'for(const order of ["ABBA"])');
patch("size=live?64:48", 'size=8,sequence="AABBACADAEAFA".replaceAll(" ","")');
patch('?"ABBA"[i-size]', "?sequence[i-size]");
patch("warm+size+(live?0:4)", "warm+size+sequence.length");
patch('if(row.arm==="B"&&row.same)', 'window.probeArm=row.arm;if(row.arm==="B"&&row.same)');
patch(
  "return ref",
  [
    'ref=ref.replace("renderer.setRenderTarget(target);\\n        renderer.clear();",[',
    ' "const probe=window.probeArm;",',
    " \"const alt=['C','D','E','F'].includes(probe);\",",
    ' "renderer.setRenderTarget(alt ? (window.spareTarget??=target.clone()):target);renderer.clear();"',
    '].join("\\n")).replace("renderer.render(scene, mirror);",[',
    " \"if(probe==='D'){ /* bind, clear and release */ }\",",
    " \"else if(probe==='E'){renderer.render(new THREE.Scene(),mirror);}\",",
    " \"else if(probe==='F'){renderer.info.render.frame++;}\",",
    ' "else renderer.render(scene,mirror);"',
    '].join("\\n"));',
    "return ref",
  ].join("\n")
);
patch("let initial,baseline;", "let initial,baseline;const images=[];");
patch("const now=sample();", 'const now=sample();images.push(renderer.domElement.toDataURL("image/png").split(",")[1]);');
patch("return {backend,order,width:W", "return {images,backend,order,width:W");
patch(
  "delete data.baseline;",
  'for(const [i,s] of data.images.entries())fs.writeFileSync(path.join(out,i+"-"+data.checks[i].arm+".png"),Buffer.from(s,"base64")); delete data.images; delete data.baseline;'
);
fs.writeFileSync(path.join(process.env.WORK, "diagnose.cjs"), src);
