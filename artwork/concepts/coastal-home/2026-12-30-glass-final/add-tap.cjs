/** Add a read-only tap between the main transmissive and transparent passes.
 * Run once in a fresh folder. This writes a local probe only, never a served file. */
const fs = require("node:fs");
const assert = require("node:assert/strict");
const [original, target] = process.argv.slice(2);
let code = fs.readFileSync(original, "utf8").replaceAll("\r\n", "\n");
function before(anchor, source) {
  assert.equal(code.split(anchor).length, 2, anchor);
  code = code.replace(anchor, () => source + "\n" + anchor);
}
before(
  "  renderer.renderBufferDirect = function (cam, s, g, m, o) {",
  `
  let probe = null;
  const captures = new Map();
  const passes = new Set(["full", "after", "both", "return", "dark", "blackAgain", "restored"]);
  meta.frontPass = {};
  meta.frontState = {};
  function frontRead() {
    if (gl.getParameter(gl.SAMPLES)!==0 ||
       !gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) ||
       gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)!==gl.getParameter(gl.READ_FRAMEBUFFER_BINDING))
      throw Error("Expected single-sample main framebuffer");
    const buf=new Float32Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,buf);
    if(gl.getError()!==gl.NO_ERROR)throw Error("Main glass tap failed");
    return buf;
  }
  function snapshot() {
    if (!probe || !probe.seen.length || probe.taken) return;
    const buf = frontRead();
    probe.taken = true;
    const id = ["dark","blackAgain"].includes(probe.name) ? "frontDark" : "frontLit";
    if(!captures.has(id)){
      captures.set(id,buf);
      collect(id,buf);
    }
    let unequal = 0, peak = 0;
    const ref=captures.get(id), a=new Uint32Array(buf.buffer), b=new Uint32Array(ref.buffer);
    for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
      unequal++;
      peak=Math.max(peak,Math.abs(buf[i]-ref[i]));
    }
    probe.unequal = unequal;
    probe.peak = peak;
    probe.source = id;
  }
  function stateForGlass() {
    const program = gl.getParameter(gl.CURRENT_PROGRAM), values={};
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) {
      const u=gl.getActiveUniform(program,i);
      const v=Array.from({length:u.size},(_,k)=>{
        const key=u.name.replace("[0]","["+k+"]");
        const value=gl.getUniform(program,gl.getUniformLocation(program,key));
        return ArrayBuffer.isView(value) ? Array.from(value) : value;
      });
      values[u.name]=v.length===1 ? v[0] : v;
    }
    return {values,shaders:gl.getAttachedShaders(program).map(s=>gl.getShaderSource(s))};
  }
`
);
before(
  " const result=draw.apply(this,arguments);",
  `
 const watch=probe && cam===camera && renderer.getRenderTarget()===rt;
 if(watch){
   if(m.transmission>0){
     if(probe.taken)throw Error("Transmission resumed after a transparent draw");
     probe.seen.push(m.name);
   }else if(probe.seen.length){
     snapshot();
     probe.later.push([o.name,m.name,m.type,m.blending,m.depthWrite,m.transparent]);
   }
 }
`
);
before(
  ' if(!identifying&&shelfTarget&&o.name==="core_facade__dark_bronze"',
  `
 if (watch && m.transmission>0 && probe.name==="both" &&
     ["bar olive bottle","bar amber bottle","coffee hopper glass"].includes(m.name))
     meta.frontState[m.name]=stateForGlass();
`
);
before(
  "    renderer.render(scene, camera);",
  `
    if(passes.has(name))probe={name,seen:[],later:[],taken:false};
`
);
before(
  "    const a = new Float32Array(w * h * 4);",
  `
    if(probe){
      snapshot();
      if(!probe.taken)throw Error("Missing main transmission draws in "+name);
      meta.frontPass[name]=probe;
      probe=null;
    }
`
);
fs.writeFileSync(target, code, { flag: "wx" });
