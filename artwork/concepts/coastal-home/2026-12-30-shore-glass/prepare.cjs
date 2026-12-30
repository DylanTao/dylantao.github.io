// Generate the same two captured scenes. Inject the WebGPU result before
// Three's own transmission resolve and mip generation, never by location.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const archive = process.env.SHORE,
  root = process.env.WORK;
assert(root && archive && root !== archive);
const read = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
const old = (k) => read(path.join(archive, k));
const patch = (text, a, b) => {
  assert.equal(text.split(a).length, 2, a);
  return text.replace(a, () => b);
};
const cut = (text, a, b) => {
  const i = text.indexOf(a),
    j = text.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  return text.slice(i, j);
};
execFileSync(process.execPath, [path.join(archive, "prepare.cjs")]);
const replay = old("replay.cjs");
const preamble = cut(replay, "const study = ", "const dir = ").replace(
  'path.join(__dirname, "join.wgsl")',
  JSON.stringify(path.join(archive, "join.wgsl"))
);
const shader = new Function("read", "assert", preamble + "\nreturn shader;")(read, assert);
// The input set is restricted to physical fields from the live material.
// The original water-only and complete render are reserved for measurement.
const dispatch =
  "async function dispatch(m,inputs,shader){\n" +
  cut(replay, "  const adapter = ", "  for (const [j, key] of files.slice(2, 12).entries())") +
  '  for (const [j,key] of ["hit","world","normal","slope","base","terms","light"].entries())' +
  cut(replay, " {\n    const v = new Float32Array(inputs[key]);", "  const images = ") +
  [
    " const rendered=await run(1,2), control=await run(0,2);",
    " if(rendered!==await run(1,2))throw Error('Repeat failed');",
    " const unpack=s=>{ const data=new Float32Array(Uint8Array.fromBase64(s).buffer);",
    " const rgb=new Float32Array(pixels*4);",
    " for(let i=0;i<pixels;i++){const k=16*i+8;rgb.set(data.subarray(k,k+3),4*i);rgb[4*i+3]=+(data[k+3]<1);}",
    " return rgb;};",
    " device.destroy();return {gpu:adapter.info.vendor,computed:unpack(rendered),off:unpack(control)};",
    "}",
  ].join("\n");
let driver = read(path.join(root, "capture.cjs"));
driver = patch(driver, "async function capture(e, { w, h }) {", "async function capture(e, { w, h, shaderCode, seconds }) {\n" + dispatch);
driver = patch(
  driver,
  "host.evaluate(capture,{w:640,h:360})",
  "host.evaluate(capture,{w:640,h:360,seconds,shaderCode:" + JSON.stringify(shader) + "})"
);
driver = patch(
  driver,
  "  const flag = { value: 0 };",
  ["  const flag={value:0};let binding;let bridge=null;const deliveries={};", "  const extent={},objects=new Map();"].join("\n")
);
driver = patch(
  driver,
  "    if (suppress && m.transmission > 0) return;",
  [
    "    if(o===ocean&&cam===camera){",
    "       const destination=renderer.getRenderTarget();",
    "       const secondary=destination!==rt;",
    '       const role=secondary?"transmission":"main";',
    "       if(destination)extent[role]=[destination.width,destination.height,destination.samples];",
    "       if(bridge){",
    "         const input=secondary?bridge.second:bridge.first;",
    '         if(!input)throw Error("Missing source");',
    "         const slot=deliveries[bridge.id]??={main:0,transmission:0};slot[role]++;",
    "         const save=binding.value;",
    "         try{flag.value=13;binding.value=input;return draw.apply(this,arguments);}",
    "         finally{binding.value=save;flag.value=0;}",
    "       }",
    "    }",
    "    if(cam===camera && renderer.getRenderTarget()===rt && m.transmission>0){",
    "       if(!objects.has(o))objects.set(o,{material:m.name,transmission:m.transmission,roughness:m.roughness});",
    "       if(o===suppress)return;",
    "    }",
  ].join("\n")
);
driver = patch(
  driver,
  "      shader.uniforms.joinedPass = flag;",
  "      shader.uniforms.joinedPass = flag;binding=shader.uniforms.coastalReflection;"
);
driver = patch(driver, '"vec4(.27,.64,.12,1.)",', '"vec4(.27,.64,.12,1.)","texelFetch(coastalReflection,ivec2(gl_FragCoord.xy),0)",');
const start = driver.indexOf("    suppress = true;"),
  stop = driver.indexOf("    if (!hits)", start);
assert(start > 0 && stop > start);
driver = driver.slice(0, start) + read(path.join(__dirname, "inject.txt")) + "\n" + driver.slice(stop);
driver = patch(
  driver,
  "const errors = [];",
  [
    "await p.addInitScript(()=>{",
    " const raf=window.requestAnimationFrame.bind(window);",
    " window.requestAnimationFrame=(f)=>raf(function step(t){if(window.holdWater)raf(step);else f(t);});",
    "});",
    "const errors = [];",
  ].join("\n")
);
driver = patch(driver, "await frame(17);", "await frame(64);");
driver = patch(driver, "  const out = {},", "  window.holdWater=true;\n  const out = {},");
driver = patch(driver, "    rt.dispose();", "    rt.dispose();window.holdWater=false;");
fs.writeFileSync(path.join(root, "through.cjs"), driver);
