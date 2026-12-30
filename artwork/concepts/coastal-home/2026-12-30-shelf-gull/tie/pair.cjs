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
patch("projCam, draws, rig", "projCam,draws,skeletons:rig,format,rule");
patch("gl.depthFunc(depth[d.func])", "gl.depthFunc(gl[rule])");
patch("gl.DEPTH_COMPONENT24", "gl[format]");
patch(
  "gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, d.start * 4);",
  `for(const j of [1399,4243]){gl.uniform1f(loc.tag,j+1);gl.drawElements(gl.TRIANGLES,3,gl.UNSIGNED_INT,(d.start+3*j)*4);}`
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
patch("pass.drawIndexed(d.count, d.instances, d.start, 0, d.startInstance);", "for(const j of [1399,4243])pass.drawIndexed(3,1,d.start+3*j,0,j);");
patch("intent[slot]=incoming.direct.z;", "intent[slot]=select(incoming.direct.z%128.,floor(incoming.direct.z/128.),energy.x>0.);");
patch('["identity","check"]', '["low","high"]');
patch('mode==="lit"||mode==="repeat"?surface.values.emissive', 'mode==="high"?[1,1,1]');
patch(
  "const results = await page.evaluate(execute, input);",
  `
    const results={}; input.arrays=input.arrays.map((a,id)=>id===166?a:['AAAAAA==','AAAAAA==']);input.materials=input.materials.filter(m=>m.id===166);
    for(const rule of ['ALWAYS','NEVER','LESS','LEQUAL']){
     const glfn=eval('('+require('./gl.cjs').toString().replace('gl[rule]',rule==='NEVER'?'gl.ALWAYS':'gl[rule]').replace('[1399,4243]',rule==='NEVER'?'[4243,1399]':'[1399,4243]')+')')
     results['gl'+rule]=await page.evaluate(glfn,{...input,format:'DEPTH_COMPONENT24',rule})
    }
    for(const rule of ['ALWAYS','NEVER','LESS','LEQUAL','proj','vertex','z','view','order','precise','split']){
     const flip=rule==='NEVER'
     const cmp=({ALWAYS:'always',NEVER:'always',LESS:'less'})[rule]||'less-equal'
     const exec=eval('('+execute.toString().replace('[1399,4243]',flip?'[4243,1399]':'[1399,4243]').replace('d.test ? formats[d.func] : "always"','"'+cmp+'"').replaceAll('depth24plus',rule==='stencil'?'depth24plus-stencil8':'depth24plus')+')')
     let shader=input.code
     const mv='fn mv(m:mat4x4f,p:vec4f)->vec4f{return fma(m[3],vec4f(p.w),fma(m[2],vec4f(p.z),fma(m[1],vec4f(p.y),m[0]*p.x)));} '
     if(rule==='proj')shader=shader.replace('@vertex fn vs',mv+'@vertex fn vs').replace('scene.projection*v','mv(scene.projection,v)')
     if(rule==='vertex')shader=shader.replace('@builtin(position) clip','@builtin(position) @invariant clip')
     if(rule==='z')shader=shader.replace('(q.z+q.w)*0.5','fma(q.z,.5,q.w*.5)')
     if(rule==='view')shader=shader.replace('@vertex fn vs',mv+'@vertex fn vs').replace('d.view*(','mv(d.view,')
     if(rule==='order')shader=shader.replace('scene.projection*v','scene.projection*d.view*(d.model*vec4f(posed(xyz,vid,d),1.))')
     if(rule==='precise')shader=shader.replace('@vertex fn vs',mv.replace('fma(m[3],vec4f(p.w),fma(m[2],vec4f(p.z),fma(m[1],vec4f(p.y),m[0]*p.x)))','fma(m[0],vec4f(p.x),fma(m[1],vec4f(p.y),fma(m[2],vec4f(p.z),m[3]*p.w)))')+'@vertex fn vs').replace('d.view*(','mv(d.view,')
     if(rule==='split')shader=shader.replace('scene.projection*v','scene.projection[2]*v.z+scene.projection[3]*v.w+scene.projection[0]*v.x+scene.projection[1]*v.y')
     const r=await page.evaluate(exec,{...input, code:shader})
     for(const k of ['low','high'])results[rule+k]=r[k]
    }
`
);
fs.writeFileSync(path.join(dir, "rigged/runner.cjs"), s);
