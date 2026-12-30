const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.env.WORK;
let src = fs.readFileSync(path.join(dir, "last.cjs"), "utf8");
function inject(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
inject(
  "const raf=window.requestAnimationFrame.bind(window);",
  `
const gl=WebGL2RenderingContext.prototype,orig=gl.shaderSource;
gl.shaderSource=function(shader,code){
 if(code.includes("float fibers = grainNoise")&&code.includes("if(installActive>0.5)")){
  code=code.replace("float hash31(vec3 p)","uniform highp int ashChannel;\\nfloat hash31(vec3 p)").replace("if(installActive>0.5)",[
    "if(ashChannel==1){gl_FragColor=vec4(surfacePoint,pigment);return;}",
    "if(ashChannel==2){gl_FragColor=vec4(normal,height);return;}",
    "if(ashChannel==3){gl_FragColor=vec4(dFdx(height),dFdy(height),xScale,yScale);return;}",
    "if(ashChannel==4){gl_FragColor=vec4(installationIrradiance(installWorldPosition,inverseTransformDirection(normal,viewMatrix)),material.roughness);return;}",
    "if(installActive>0.5)"
  ].join('\\n'));
 }
 return orig.call(this,shader,code);
};
const raf=window.requestAnimationFrame.bind(window);`
);
inject("meta.wood={values,attrs,shaders,bindings};", "window.woodHandle=program;meta.wood={values,attrs,shaders,bindings};");
inject(
  "  identifying=true;\n  for(let q=0;q<4;q++){",
  `
  const loc=gl.getUniformLocation(window.woodHandle,"ashChannel");
  if(!loc)throw Error("No wood channel");
  function ashRead(k){
    const active=gl.getParameter(gl.CURRENT_PROGRAM);
    gl.useProgram(window.woodHandle);gl.uniform1i(loc,k);gl.useProgram(active);
  }
  for(let k=1;k<=4;k++){
   ashRead(k);
   for(let q=0;q<4;q++){
    rem=n;isolate=q;
    captureOpaque=()=>{if(rem>0)throw Error("No samples");pyramid('sampleAsh'+k+'q'+q+'Mip');};
    picture('scratch','all',0);isolate=-1;
   }
  }
  ashRead(0);
  identifying=true;
  for(let q=0;q<4;q++){`
);
fs.writeFileSync(path.join(dir, "wood-check.cjs"), src);
