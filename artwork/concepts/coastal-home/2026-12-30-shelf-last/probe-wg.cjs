const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [input, output] = process.argv.slice(2);
let src = fs.readFileSync(path.join(input, "samples.cjs"), "utf8");
function inject(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
inject("fn ashTerms(", "var<private> gradAsh:vec3f; var<private> grainAsh:vec3f; fn ashTerms(");
inject(
  "let height=(1.-smoothstep(.025,.12,width))*grain(p*vec3f(95.,24.,2.5))*.0007;",
  "let height=(1.-smoothstep(.025,.12,width))*grain(p*vec3f(95.,24.,2.5))*.0007;gradAsh=vec3f(dpdx(height),dpdy(height),height);grainAsh=vec3f(pigment,width,fade);"
);
inject(
  "let rgb=select(diffuseTerm+specularTerm,brassLight,isBrass);",
  `
 var rgb=p;
 if(energy.z==1.){rgb=nv;}
 if(energy.z==2.){rgb=gradAsh;}
 if(energy.z==3.){rgb=sum;}
 if(energy.z==4.){rgb=grainAsh;}
`.replaceAll("\n", " ")
);
inject("mode<9", "mode<45");
inject("Math.floor(mode/3),11*(mode%3),0,0", "Math.floor(mode/3)%3,11*(mode%3),Math.floor(mode/9),0");
inject("length:9", "length:45");
inject("words[0].length*3", "words[0].length*15");
inject("j<9", "j<45");
inject("decoded[3*i+", "decoded[15*i+");
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, "probe.cjs"), src);
