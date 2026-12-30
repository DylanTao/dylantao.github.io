const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const src = fs.readFileSync("artwork/concepts/coastal-home/2026-12-29-reflected/frames.cjs", "utf8").replaceAll("\r\n", "\n");
const file = src
  .replace('const geometry = process.argv.includes("--geometry");', "const geometry = true;")
  .replace('path.resolve(__dirname, "../2026-12-29-mirror-geometry/capture.js")', 'path.join(__dirname,"inspect.js")')
  .replace(
    "console.log(snapshot.calls, snapshot.triangles, snapshot.arrays.length);",
    "console.log(snapshot.calls, snapshot.triangles, snapshot.programs.length);"
  )
  .replace(
    'fs.writeFileSync(path.join(out, i + ".json"),',
    'for (const [name, enc] of Object.entries(snapshot.images)) fs.writeFileSync(path.join(out,i+"-"+name+".hdr"), Buffer.from(enc, "base64")); delete snapshot.images; fs.writeFileSync(path.join(out, i + ".json"),'
  )
  .replace("}, 9500);", "}, 45000);");
assert(file.includes("inspect.js") && file.includes("snapshot.images"));
const work = process.env.WORK;
assert(work && fs.existsSync(work));
fs.writeFileSync(path.join(work, "frames.cjs"), file);
const source = path.join(__dirname, process.argv.includes("--split") ? "split.js" : "inspect.js");
if (path.resolve(source) !== path.resolve(work, "inspect.js")) fs.copyFileSync(source, path.join(work, "inspect.js"));
const archive = "artwork/concepts/coastal-home/2026-12-29-reflected";
const base = fs.readFileSync(path.join(archive, "study.cjs"), "utf8").replaceAll("\r\n", "\n");
const driver = base.slice(0, base.indexOf("(async () => {")).replaceAll("__dirname", JSON.stringify(archive));
const runner = base
  .slice(base.indexOf("(async () => {"), base.indexOf("    await page.exposeFunction"))
  .replace(/  const key = process[\s\S]+?  const browser =/, "  let frames; const browser =")
  .replace('file === "draw.mjs" ? draw : surface', "file === \"draw.mjs\" ? draw+'\\n'+experiment : surface")
  .replace("[0-9]{1,2}\\.", "[0-9]{1,2}(?:-[a-z]+)?\\.");
const experiment = fs.readFileSync(path.join(__dirname, "waves.mjs"), "utf8");
const end = `
const rows=["camera,offset,family,covered,any,over2,peak,mae"];
for(const [group,ids] of Object.entries({approach:[0,2,7],crossing:[0,16]})){
 frames=path.join(__dirname,group,"captures");
 await page.goto(origin);
 for(const [idx,id] of ids.entries()){
 const raw=JSON.parse(fs.readFileSync(path.join(frames,id+".json")));
 const kinds=["first","repeat",...new Set(raw.draws.map(d=>d.kind))];
 const result=await page.evaluate(async params=>(await import("/draw.mjs")).waves(params),{shader,kinds,id,idx});
 assert(/NVIDIA/i.test(result.name));
 console.log(group,id,result.name,result.data.length);
 for(const row of result.data)rows.push([group+id,...row].join(","));
 }
}
assert.deepEqual(errors,[]);
fs.writeFileSync(path.join(__dirname,"waves.csv"),rows.join("\\n")+"\\n");
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
`;
fs.writeFileSync(path.join(work, "water.cjs"), driver + "\nconst experiment=" + JSON.stringify(experiment) + ";\n" + runner + end);
