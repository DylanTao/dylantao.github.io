// Start with the measured scene and replace only the ocean pass. Use separate runs for diagnostics.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const archive = path.resolve("artwork/concepts/coastal-home/2026-12-30-");
const beach = require(archive + "beach/host.cjs");
let source = beach.source;
function edit(anchor, value) {
  assert.equal(source.split(anchor).length, 2, anchor);
  source = source.replace(anchor, () => value);
}
edit(
  "const script = 'import",
  `const captured=path.join(stem+"-ocean-gl",(process.env.OCEAN_REFERENCE||"native")+n);
 const enabled=new Set(["inputs.json","12.frag","12.vert"]);
 const read=k=>{assert(enabled.has(k),k);return fs.readFileSync(path.join(captured,k))};
 const native=JSON.parse(read("inputs.json"));
 const maps=native.frames[0].maps;
 enabled.add(maps.seabedMap.file);
 assert.equal(native.browser,data.browser);
 assert.equal(native.w,w);assert.equal(native.h,h);
 for(const [i,v] of views.entries())assert.deepEqual(native.frames[i+1].pose,v);
 const surfaceReceipt=port.prepare(ocean,read,addBeach);
 const stage=process.argv[6]||"normal";
 const standard=["normal","rough","view"].includes(stage);
 const lighting=standard?null:await optics.prepare(ocean,native,data,addBeach,stage,captured,views);
 const output=standard?stage:lighting.output;
 code=port.shade(code,output);
 if(!standard)code=optics.vertex(code,stage);
 data.source=data.source.replace("const beach={atlas,line};","const beach={atlas,line,shadow:(await shadow).view,env:env.createView(),source:shared[11],probes:lights};");
 assert(data.source.includes("beach={atlas,line,shadow:"));
 const assemble=port.extend(beachModule.withOcean(createOcean.toString()));
 const pass=standard?assemble:optics.install(assemble,stage);
 const script = 'import`
);
edit(" + beachModule.withOcean(createOcean.toString()) + ", " + pass + ");
edit(
  "oceanLast: data.config.oceanLast,",
  "oceanLast: data.config.oceanLast,reference:process.env.OCEAN_REFERENCE||'native',stage,surfaceReceipt,lighting:lighting?.receipt,"
);
edit('if (m.type() === "error") {', 'if (m.type() === "error" || /validation|shader.*error/i.test(m.text())) {');
edit("const browser = await chromium.launch", 'save("ocean.wgsl",code);save("pass.js",pass);const browser = await chromium.launch');
edit("const info = await page.evaluate((poses) => window.go(poses), views);", "const info=await page.evaluate((poses)=>window.go(poses),views);");
const run = new Function("require", "prepareSky", "createSky", "beachModule", "port", "optics", source);
async function main() {
  if (process.argv.includes("--check")) return console.log("Ocean host ready");
  const { prepareSky, createSky } = await import(pathToFileURL(archive + "horizon/travel.mjs").href);
  const port = require(process.env.SURFACE_FILE || path.join(__dirname, "surface.cjs"));
  const optics = ["normal", "rough", "view"].includes(process.argv[6] || "normal") ? null : require("./light.cjs");
  await run(beach.load, prepareSky, createSky, require(archive + "beach/beach.cjs"), port, optics);
}
module.exports = { source };
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
