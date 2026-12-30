// Node 24. Add the two opaque sand surfaces to the existing measured visit.
// Usage as for native-sea.cjs with its original path appended as argument 5.
const assert = require("node:assert/strict");
const fs = require("node:fs");
let source = fs.readFileSync(process.argv[5], "utf8").replaceAll("\r\n", "\n");
function patch(from, to) {
  assert.equal(source.split(from).length, 2, "Unexpected capture source: " + from);
  source = source.replace(from, () => to);
}
patch("const stone =", 'const stone = code.includes("float sandWaveWeight;") || code.includes("uniform bool dryBeach;") ||');
patch(
  "assert.equal(keys.length, 11);",
  'assert.equal(keys.length,11); keys.push("Pacific","coast_long_sloping_beach/dry beach sand","coast_long_sloping_beach_1/wet tideline sand");'
);
patch("let camera,", "let sand, camera,");
patch("order = [];", "order = [];sand=[];");
patch("order.length === 12 && new Set(order).size === 12", "order.length === 14 && new Set(order).size===14 && sand.length===2");
patch("Array(13).fill(0)", "Array(15).fill(0)");
patch("id <= 12", "id <= 14");
patch(
  "order.push(id);",
  [
    "if(id===13||id===14){",
    " check(count===(id===13?17196:36564) && !m.transparent && m.depthWrite && m.depthTest, 'Changed sand topology/state '+id);",
    " const model=o.matrixWorld.toArray(), modelView=get('modelViewMatrix');",
    " check(same(get('modelMatrix'),model.map(Math.fround)),'Sand world matrix '+id);",
    " sand.push({id,key:keys[id-1],side:m.side,depthWrite:m.depthWrite,depthTest:m.depthTest,type,count,model,modelView});",
    "}",
    "order.push(id);",
  ].join("\n")
);
patch("order,\n        counts,", "order, sand, counts,");
patch("if (/^\\d+-(idx|position)$/.test(name)) {", "if (/^\\d+-(idx|position)$/.test(name) && Number.parseInt(name)<13) {");
patch("Object.keys(assets).length, 18", "Object.keys(assets).length,22");
patch('console.log("Pacific", i, f.counts[12],', 'console.log("Dry, wet, Pacific", i, f.counts[13],f.counts[14],f.counts[12],');
new Function("require", source)(require);
