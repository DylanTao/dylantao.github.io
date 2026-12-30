// Repeat only in the controlled browser. The final mirror and uniforms
// must return to the original values before the site draws another pass.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = process.env.WORK;
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
let script = read("capture.js");
const start = script.indexOf("    pass = -1;\n    renderer.clear();");
assert(start > 0);
const extra = `
    function sample(isolated){
      pass=isolated?outputs.length:-1;
      seen=0;
      renderer.clear();
      renderer.render(scene,camera);
      if(isolated&&seen!==8)throw Error("Wrong draw count");
      const pix=new Uint16Array(w*h*4);
      renderer.readRenderTargetPixels(target,0,0,w,h,pix);
      return encode(pix);
    }
    const firstFull=sample(false);
    const sun=sunlight.shadow;
    const before=[sun.normalBias,sun.bias];
    const matrix=sun.matrix.elements.slice();
    const span=1/Math.hypot(matrix[0],matrix[4],matrix[8]);
    const far=sun.camera.near+1/Math.hypot(matrix[2],matrix[6],matrix[10]);
    let aligned,alignedFull;
    try{
      sun.normalBias=2.5*span/sun.mapSize.x+.03;
      sun.bias=-.004/far;
      aligned=sample(true);
      alignedFull=sample(false);
    }finally{
      [sun.normalBias,sun.bias]=before;
    }
    if(sample(true)!==images[0]||sample(false)!==firstFull)throw Error("GL control failed");
    if(matrix.some((v,i)=>v!==sun.matrix.elements[i]))throw Error("Shadow matrix changed");
    const trial={extent:span*.5,normal:2.5*span/sun.mapSize.x+.03,depth:-.004/far,aligned,alignedFull};
`;
script = script.slice(0, start) + extra + script.slice(start);
script = script.replace(
  "snapshot = { draws, maps, images, calls, triangles, fit }",
  "snapshot = { draws, maps, images, calls, triangles, fit, trial }"
);
assert(script.includes("triangles, fit, trial"));
fs.writeFileSync(path.join(root, "interleave.js"), script);
const harness = read("matched.cjs").replace('"capture.js"', '"interleave.js"');
assert(harness.includes("interleave.js"));
fs.writeFileSync(path.join(root, "window.cjs"), harness);
