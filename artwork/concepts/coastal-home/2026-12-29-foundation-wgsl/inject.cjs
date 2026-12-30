const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.env.WORK;
assert(dir);
const src = fs
  .readFileSync(path.join(dir, "frames.cjs"), "utf8")
  .replaceAll("\r\n", "\n")
  .replace('path.join(__dirname,"capture.js")', 'path.join(__dirname,"inject.js")')
  .replace(
    "      const { full, hdr, depth, snapshot, ...meta }",
    `
      const group=check?"crossing":"approach";
      const id=group+i;
      const reference=JSON.parse(fs.readFileSync(path.join(__dirname,"raw-"+group,"captures",i+".json"))).images[0];
      const staged=k=>fs.readFileSync(path.join(__dirname,process.env.RUN,id+"-"+k+".bin")).toString("base64");
      await p.evaluate(data=>{window.swap=data},{reference,material:staged(0),control:staged(3)});
      const { full, hdr, depth, snapshot, ...meta }`
  )
  .replace(
    '        fs.writeFileSync(path.join(out, i + ".json"),',
    `
        for(const [k,s] of Object.entries(snapshot.images))fs.writeFileSync(path.join(out,i+"-"+k+".hdr"),Buffer.from(s,"base64"));
        delete snapshot.images;
        fs.writeFileSync(path.join(out, i + ".json"),`
  );
assert(src.includes("inject.js") && src.includes("window.swap") && src.includes("snapshot.images"));
fs.writeFileSync(path.join(dir, "swap.cjs"), src);
if (path.resolve(dir) !== path.resolve(__dirname)) fs.copyFileSync(path.join(__dirname, "inject.js"), path.join(dir, "inject.js"));
