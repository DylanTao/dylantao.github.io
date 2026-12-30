const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = process.argv[2];
let src = fs.readFileSync(path.join(out, "independent.cjs"), "utf8");
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
patch("@builtin(front_facing) facing:bool", "@builtin(front_facing) facing:bool,@builtin(sample_index) q:u32");
patch(
  "return vec4f(diffuseTerm+specularTerm+energy.rgb,1.);",
  "let rgb=diffuseTerm+specularTerm;var result=vec4f(0.);result[q]=f32((bitcast<u32>(rgb[u32(energy.x)])>>u32(energy.y))&2047u);return result;"
);
patch('for(const mode of ["dark","lit","repeat","restore"]){', "for(let mode=0;mode<9;mode++){");
patch(
  'new Float32Array([...(mode==="lit"||mode==="repeat"?surface.values.emissive:[0,0,0]),0])',
  "new Float32Array([Math.floor(mode/3),11*(mode%3),0,0])"
);
patch(
  "const results = await page.evaluate(execute, input);",
  `
  const planes = await page.evaluate(execute, input);
  const words=Array.from({length:9},(_,i)=>new Float32Array(Uint8Array.from(Buffer.from(planes[i],'base64')).buffer));
  const decoded=new Uint32Array(words[0].length*3);
  for(let j=0;j<9;j++)for(let i=0;i<words[j].length;i++){
    const v=words[j][i]*4;
    if(v<0||v>=2048||!Number.isInteger(v))throw Error('Invalid bit fragment');
    decoded[3*i+Math.floor(j/3)]|=v<<(11*(j%3));
  }
  const results={samples:Buffer.from(decoded.buffer).toString('base64')};
`
);
fs.writeFileSync(path.join(out, "samples.cjs"), src);
