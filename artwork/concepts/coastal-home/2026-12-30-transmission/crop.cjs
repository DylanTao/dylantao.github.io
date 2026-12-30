const fs = require("node:fs"),
  path = require("node:path");
const file = path.join(process.env.WORK, "record.cjs");
let src = fs.readFileSync(file, "utf8");
src = src
  .replace(
    "    if(o===ocean&&cam===camera){",
    "    if(cam===camera&&renderer.getRenderTarget()&&renderer.getRenderTarget()!==rt)populated=renderer.getRenderTarget();if(o===ocean&&cam===camera){"
  )
  .replace(
    '    picture("full", "all", 0, true);',
    '    camera.setViewOffset(w*24,h*24,w*(.48*24-.5),h*(.33*24-.5),w,h);meta.crop=[24,.48,.33];picture("full", "all", 0, true);'
  )
  .replace("rt.dispose();window.holdWater=false;", "camera.clearViewOffset();rt.dispose();window.holdWater=false;")
  .replace(
    "const positions=[[[5.8,-5.8,-36.7],[2,-4.8,-12],3],[[7,-4.7,-22],[5,-6.8,-9],3.35]];",
    "const positions=[[[5.8,-5.8,-36.7],[2,-4.8,-12],3]];"
  )
  .replace("if(bridge){", "if(false&&bridge){")
  .replace("assert(meta.mix===1&&meta.hits&&", "assert(meta.mix===1&&");
const start = src.indexOf('    picture("land", "land"'),
  end = src.indexOf("      meta.objects=[...objects.values()];", start);
if (start < 0 || end < 0) throw Error("Missing hook");
src =
  src.slice(0, start) +
  `    const activeHook=renderer.renderBufferDirect;
    const gpu='not run',live=null,dark=null;
    try{
      picture('after','all',0,true);
` +
  src.slice(end);
src = src.replace("}finally{live.dispose();dark.dispose();}", "}finally{}").replace('if (!hits) throw Error("No instrumented wave shader");', "");
fs.writeFileSync(path.join(process.env.WORK, "crop.cjs"), src);
