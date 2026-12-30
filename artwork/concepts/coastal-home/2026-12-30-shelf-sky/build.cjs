const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, PROBE } = process.env;
require(path.join(PROBE, "prepare-map.cjs"));
const file = path.join(WORK, "map.cjs");
let src = fs.readFileSync(file, "utf8");
const marker = "meta.surface.pmrem={width,height,bytes:new Uint8Array(pixels.buffer).toBase64()};";
assert.equal(src.split(marker).length, 2);
src = src.replace(
  marker,
  () =>
    marker +
    `
     gl.activeTexture(gl.TEXTURE0+values["directionalShadowMap[0]"]);
     const shadow=gl.getParameter(gl.TEXTURE_BINDING_2D);
     if(!shadow)throw Error("Missing shadow");
     gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadow,0);
     if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Shadow incomplete");
     const rect={x:1700,y:1500,width:348,height:260};
     const depth=new Uint8Array(rect.width*rect.height*4);
     gl.readPixels(rect.x,rect.y,rect.width,rect.height,gl.RGBA,gl.UNSIGNED_BYTE,depth);
     if(gl.getError()!==gl.NO_ERROR||!depth.some(x=>x>0))throw Error("Shadow unreadable");
     meta.surface.shadow={...rect,bytes:depth.toBase64()};
`
);
fs.writeFileSync(file, src);
