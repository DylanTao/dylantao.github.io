// Generate only in external WORK. Use the same served controller and harness
// as the moving mirror study, adding a single measured cache intervention.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = "artwork/concepts/coastal-home/2026-12-29-reflected/frames.cjs";
const read = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
const sub = (s, a, b) => {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
};
let s = read(base);
s = s.slice(0, s.indexOf("      window.trialEnd = () => {"));
assert(s.includes("function readHDR"));
s = sub(s, "viewport: { width: 1600, height: 900 }", "viewport: process.argv.includes('--4k')?{width:3840,height:2160}:{width:2560,height:1440}");

const i = s.indexOf("        body: ref.replace("),
  j = s.indexOf("      })\n    );", i);
assert(i > 0 && j > i);
s = s.slice(0, i) + "        body: instrument(ref),\n" + s.slice(j);
s += String.raw`      const lab=e.labScene;
      const gl=renderer.getContext(), info=renderer.info.render;
      const ext=gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const backend=gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
      const one=new Uint8Array(4);
      const next=()=>new Promise(ok=>requestAnimationFrame(ok));
      let seed=null,row=null,t0=0,last=0,mirror=null;
      window.mStudy={
        before(camera,target,resize,generation,frameTime){
          if(!row)return false;
          mirror=target;
          row.timed=Number.isFinite(frameTime);
          const pose=camera.matrixWorld.elements.concat(camera.projectionMatrix.elements,camera.layers.mask,generation);
          row.same=!resize&&!!seed&&camera===seed.camera&&target===seed.target&&pose.every((x,i)=>x===seed.pose[i]);
          row.width=target.width;row.height=target.height;
          if(row.arm==="B"&&row.same){row.result="held";return true;}
          seed={camera,target,pose};
          row.prior=info.calls;
          return false;
        },
        event(result){
          if(!row)return;
          row.result=result;
          row.mirrorCalls=info.calls-row.prior;
          delete row.prior;
        }
      };
      const difference=(a,b)=>{
        let changed=0,peak=0;
        for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d){changed++;peak=Math.max(peak,d);}}
        return {changed,peak};
      };
      function sample(){
        const canvas=new Uint8Array(W*H*4);
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
        const hdr=readHDR(mirror),depth=readDepth(mirror);
        return {canvas,hdr,depth};
      }
      window.runMeasure=async(order)=>{
        const live=order==="live";
        const rows=[],queries=[],checks=[],warm=8,size=live?64:48;
        let initial,baseline;
        seed=null;last=0;
        if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT);
        try{
         await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error("Timeout after "+rows.length+" frames")),90000);
          window.trialStart=()=>{
            const i=rows.length-warm;
            const arm=live?"C":i<0?"A":i>=size?"ABBA"[i-size]:order[i%4];
            row={arm,mirrorCalls:0};
            row.scenario=i<0?"warm":i<size?"sample":"image";
            if(!live&&ext&&i>=0&&i<size){
              const q=gl.createQuery();
              queries.push([q,row]);
              gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
            }
            t0=performance.now();
            row.interval=last?t0-last:null;
            last=t0;
          };
          window.trialEnd=()=>{
            try{
              if(!live&&row.scenario==="sample"&&ext)gl.endQuery(ext.TIME_ELAPSED_EXT);
              row.submit=performance.now()-t0;
              if(!live)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one);
              row.ms=performance.now()-t0;
              row.calls=info.calls;row.triangles=info.triangles;
              if(!row.result)throw Error("No mirror: "+JSON.stringify(row));
              if(row.scenario==="image"){
                const now=sample();
                if(!initial){
                  initial=now;
                  baseline=renderer.domElement.toDataURL("image/png").split(",")[1];
                }
                checks.push({arm:row.arm,canvas:difference(initial.canvas,now.canvas),hdr:difference(initial.hdr,now.hdr),depth:difference(initial.depth,now.depth)});
              }
              if(!live&&gl.getError()!==gl.NO_ERROR)throw Error("GL error");
              rows.push(row);row=null;
              if(rows.length>=warm+size+(live?0:4)){
                clearTimeout(timer);delete window.trialStart; delete window.trialEnd;resolve();
              }else if(!live)requestAnimationFrame(()=>lab.requestFrame());
            }catch(error){clearTimeout(timer);reject(error);}
          };
          lab.requestFrame();
         });
        }finally{delete window.trialStart;delete window.trialEnd;row=null;}
        const disjoint=ext&&gl.getParameter(ext.GPU_DISJOINT_EXT);
        for(const [q,record] of queries){
          for(let i=0;i<24&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);i++)await next();
          if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))record.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
          gl.deleteQuery(q);
        }
        return {backend,order,width:W,height:H,eye:lab.camera.position.toArray(),disjoint,rows,checks,baseline};
      };
    });
    const eye=[5.8,-5.8,-36.7],focus=[2,-4.8,-12];
    const [x,y,z]=eye.map((v,i)=>v-focus[i]),radius=Math.hypot(x,y,z);
    await host.evaluate((e,pose)=>{
      if(!e.labScene.captureSurfTime(3))throw Error("clock");
      e.setLabCamera(pose);
    },{target:focus,radius,fov:48,yaw:Math.atan2(x,z),pitch:Math.asin(y/radius)});
    await frame(17);
    const report={date:"2026-12-25T16:15:00-08:00",browser:b.version(),hashes,eye,focus,results:[]};
    for(const order of ["ABBA","BAAB","live"]){
      if(order==="live"){
        await p.emulateMedia({reducedMotion:"no-preference"});
        await frame(4);
      }
      const data=await host.evaluate((e,name)=>window.runMeasure(name),order);
      if(data.baseline)fs.writeFileSync(path.join(out,order+".png"),Buffer.from(data.baseline,"base64"));
      delete data.baseline;
      report.results.push(data);
      report.errors=errors;
      fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));
      console.log(order,data.eye,data.width,data.height,data.disjoint,data.checks.map(c=>[c.canvas.changed,c.hdr.changed,c.depth.changed]),data.rows.filter(r=>r.result==="held").length,data.rows.filter(r=>r.result==="reused").length);
      assert.match(data.backend,/NVIDIA/);
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
`;
s += "\n" + instrument.toString() + "\n";
fs.writeFileSync(path.join(process.env.WORK, "run.cjs"), s);
function instrument(ref) {
  const hook = "      const timed = Number.isFinite(frameTime)";
  const exit = "        reuses++;";
  const draw = "      captures++;";
  for (const key of [hook, exit, draw]) assert.equal(ref.split(key).length, 2);
  return ref
    .replace(hook, ["      if(window.mStudy?.before(camera,target,resize,generation,frameTime)) return;", hook].join("\n"))
    .replace(exit, exit + "\n        window.mStudy?.event('reused');")
    .replace(draw, draw + "\n      window.mStudy?.event('drawn');");
}
