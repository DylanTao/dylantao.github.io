const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { BRASS, WORK } = process.env;
require(path.join(BRASS, "build.cjs"));
const source = fs.readFileSync(path.join(WORK, "brass.cjs"), "utf8");
const marker = "if(!identifying&&shelfTarget&&",
  i = source.indexOf(marker),
  j = source.indexOf(marker, i + 1);
assert(i > 0 && j > i);
let more = "";
for (const [name, node] of [
  ["rail", "core_facade__dark_bronze"],
  ["door", "core_facade_door_lounge_1"],
  ["cloth", "library-upper__linen"],
]) {
  more += source
    .slice(i, j)
    .replaceAll("meta.brass", "meta." + name)
    .replace("o.name==='Cube690'&&m.name==='brushed brass'", "o.name===" + JSON.stringify(node));
}
const shadow = "meta.surface.shadow={...rect,bytes:depth.toBase64()};";
const result = (source.slice(0, i) + more + source.slice(i))
  .replace("x:1536,y:1408,width:512,height:384", "x:1280,y:1280,width:768,height:512")
  .replace(
    shadow,
    shadow +
      `
     for(const [key,w,h] of [['slfPositions',128,1],['slfCoefficients',4,128],['slfMoments',8,1024]]){
       gl.activeTexture(gl.TEXTURE0+values[key]);
       const field=gl.getParameter(gl.TEXTURE_BINDING_2D);
       if(!field)throw Error('No field '+key);
       gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,field,0);
       if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Field incomplete "+key);
       const data=new Float32Array(w*h*4);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data);
       if(gl.getError()!==gl.NO_ERROR||!data.every(Number.isFinite)||!data.some(x=>x!==0))throw Error('Invalid field '+key);
       meta.surface[key]=new Uint8Array(data.buffer).toBase64();
     }
`
  );
assert(result.includes("meta.cloth=") && result.includes("meta.surface[key]"));
fs.writeFileSync(path.join(WORK, "last.cjs"), result);
