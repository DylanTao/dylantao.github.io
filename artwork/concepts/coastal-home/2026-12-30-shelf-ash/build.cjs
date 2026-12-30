const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, SKY } = process.env;
require(path.join(SKY, "build.cjs"));
const script = fs.readFileSync(path.join(WORK, "map.cjs"), "utf8");
const j = script.indexOf("if(!identifying&&shelfTarget&&");
const end = "meta.surface={attrs,values,shaders};";
const l = script.indexOf(end, j);
assert(j > 0 && l > j);
const extra =
  script
    .slice(j, l)
    .replaceAll("meta.surface", "meta.wood")
    .replace("o.userData.installationGlow==='private-bar-shelf'", "o.name==='core_private_bar__honey_ash'")
    .replace("['normal','color','uv']", "['normal','color','uv','color_1']") +
  `
   const bindings={};
   for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){
    const input=gl.getActiveAttrib(program,i),k=gl.getAttribLocation(program,input.name);
    if(k>=0)bindings[input.name]=[k,gl.getVertexAttrib(k,gl.VERTEX_ATTRIB_ARRAY_SIZE),gl.getVertexAttrib(k,gl.VERTEX_ATTRIB_ARRAY_TYPE),gl.getVertexAttrib(k,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)];
   }
   meta.wood={values,attrs,shaders,bindings};
 }
`;
fs.writeFileSync(path.join(WORK, "ash.cjs"), script.slice(0, j) + extra + script.slice(j));
