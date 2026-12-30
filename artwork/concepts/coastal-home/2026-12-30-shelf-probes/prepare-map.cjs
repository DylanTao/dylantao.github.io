// Prepare only. User controls any subsequent local capture.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, SURFACE } = process.env;
require(path.join(SURFACE, "capture.cjs"));
let src = fs.readFileSync(path.join(WORK, "surface.cjs"), "utf8");
const marker = "meta.surface={attrs,values,shaders};";
assert.equal(src.split(marker).length, 2);
src = src.replace(
  marker,
  () =>
    marker +
    `
   // Read the independent PMREM input bound to the actual shelf shader.
   const prev=gl.getParameter(gl.ACTIVE_TEXTURE);
   const fb=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
   const fbo=gl.createFramebuffer();
   try{
     gl.activeTexture(gl.TEXTURE0+values.envMap);
     const texture=gl.getParameter(gl.TEXTURE_BINDING_2D);
     if(!texture)throw Error("Missing 2D environment");
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);
     gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
     if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Environment incomplete");
     const size=name=>Math.round(1/Number(shaders.join(' ').split("#define CUBEUV_TEXEL_"+name+" ")[1].split("\\n")[0]));
     const width=size("WIDTH"),height=size("HEIGHT");
     if(width!==768||height!==1024)throw Error("Unexpected environment extent");
     const pixels=new Float32Array(width*height*4);
     gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,pixels);
     if(gl.getError()!==gl.NO_ERROR||!pixels.every(Number.isFinite)||!pixels.some(x=>x>0))throw Error("PMREM unreadable");
     meta.surface.pmrem={width,height,bytes:new Uint8Array(pixels.buffer).toBase64()};
   }finally{
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
     gl.activeTexture(prev);
     gl.deleteFramebuffer(fbo);
   }
`
);
fs.writeFileSync(path.join(WORK, "map.cjs"), src);
