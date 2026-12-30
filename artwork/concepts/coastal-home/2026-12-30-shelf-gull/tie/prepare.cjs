const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [base, clip, dir] = process.argv.slice(2);
fs.mkdirSync(path.join(dir, "rigged"), { recursive: true });
for (const k of ["assets.json", "rig.json"]) fs.copyFileSync(path.join(base, k), path.join(dir, k));
let s = fs.readFileSync(path.join(clip, "gl.cjs"), "utf8").replaceAll("\r\n", "\n");
function patch(a, b) {
  assert.equal(s.split(a).length, 2, a);
  s = s.replace(a, () => b);
}
patch("projCam, draws, rig", "projCam,draws,skeletons:rig,format");
patch("gl.DEPTH_COMPONENT24", "gl[format]");
patch(
  "gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, d.start * 4);",
  `for(let j=0;j<d.count/3;j++){gl.uniform1f(loc.tag,j+1);gl.drawElements(gl.TRIANGLES,3,gl.UNSIGNED_INT,(d.start+3*j)*4);}`
);
patch("const a = render(),\n    b = render();", "const a=render(),b=render();gl.getExtension('WEBGL_lose_context').loseContext();");
fs.writeFileSync(path.join(dir, "rigged/gl.cjs"), s);
s = fs.readFileSync(path.join(base, "rigged/identity.cjs"), "utf8").replaceAll("\r\n", "\n");
patch("const keys =", "draws.splice(0,draws.length,draws.find(d=>d.id===166));const keys =");
patch("const arrays = keys.map", "const arrays = Array.from({length:167},(_,i)=>i).map");
patch("draws.find((d) => d.lamp).lamp.fog", "false");
patch(
  "const items = upload",
  "const source=packets.splice(0);for(let j=0;j<draws[0].count/3;j++){source[34]=j+1;packets.push(...source);} const items = upload"
);
patch("pass.drawIndexed(d.count, d.instances, d.start, 0, d.startInstance);", "for(let j=0;j<d.count/3;j++)pass.drawIndexed(3,1,d.start+3*j,0,j);");
patch("intent[slot]=incoming.direct.z;", "intent[slot]=select(incoming.direct.z%128.,floor(incoming.direct.z/128.),energy.x>0.);");
patch('["identity","check"]', '["low","high"]');
patch('mode==="lit"||mode==="repeat"?surface.values.emissive', 'mode==="high"?[1,1,1]');
patch(
  "const results = await page.evaluate(execute, input);",
  `
    const results={};
    for(const fmt of ['DEPTH_COMPONENT24','DEPTH_COMPONENT32F']){
     results[fmt]=await page.evaluate(require('./gl.cjs'),{...input,format:fmt});
    }
    for(const fmt of ['depth24plus','depth32float']){
     const exec=eval('('+execute.toString().replaceAll('depth24plus',fmt)+')')
     const r=await page.evaluate(exec,input);
     for(const k of ['low','high'])results[fmt+k]=r[k]
    }
`
);
fs.writeFileSync(path.join(dir, "rigged/runner.cjs"), s);
