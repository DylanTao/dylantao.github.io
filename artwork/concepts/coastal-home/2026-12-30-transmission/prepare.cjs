const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, BASE } = process.env;
require(path.join(BASE, "prepare.cjs"));
const rd = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
let driver = rd(path.join(WORK, "through.cjs"));
const change = (a, b) => {
  assert.equal(driver.split(a).length, 2, a);
  driver = driver.replace(a, () => b);
};
change("const extent={},objects=new Map();", "const extent={},objects=new Map();let populated;");
change("const secondary=destination!==rt;", "const secondary=destination!==rt;if(secondary)populated=destination;");
const i = driver.indexOf("      for(const [id,first,second]"),
  j = driver.indexOf("      meta.gpu=gpu;", i);
assert(i > 0 && j > i);
driver = driver.slice(0, i) + rd(path.join(__dirname, "probe.txt")) + "\n\n\n" + driver.slice(j);
if (process.env.CHECK_PROBE === "1") {
  change("const channel={value:0};", "const channel={value:0};let unscoped=false;meta.passChecks=[];const pilot=[];");
  change(
    "if(!focus||cam!==camera||renderer.getRenderTarget()!==rt)return activeHook.apply(this,arguments);",
    "if(!focus||cam!==camera||renderer.getRenderTarget()!==rt){const old=channel.value;if(!unscoped)channel.value=0;try{return activeHook.apply(this,arguments);}finally{channel.value=old;}}"
  );
  change("const pyramid=name=>{", "const pyramid=(name,check=null)=>{");
  change("collect(name+l,a);", "if(check){if(new Uint8Array(a.buffer).toBase64()!==out[name+l])check.changed.push(l);}else collect(name+l,a);");
  change(
    'if(gl.getError()!==gl.NO_ERROR)throw Error("GL probe");',
    "if(gl.getError()!==gl.NO_ERROR)throw Error('GL probe');{const source=bridge.second===live?'bothMip':'noRefractedMip';const check={object:all.indexOf(focus),k,unscoped,source,changed:[]};pyramid(source,check);meta.passChecks.push(check);}"
  );
  change(
    "bridge.second=dark;fields.push(pass(8));bridge.second=live;",
    "bridge.second=dark;fields.push(pass(8));bridge.second=live;unscoped=true;const old=pass(8);unscoped=false;for(const k of mask)pilot.push(...old.subarray(4*k,4*k+4));"
  );
  change("collect('fields',new Float32Array(streams));", "collect('fields',new Float32Array(streams));collect('pilot',new Float32Array(pilot));");
}
fs.writeFileSync(path.join(WORK, "record.cjs"), driver);
