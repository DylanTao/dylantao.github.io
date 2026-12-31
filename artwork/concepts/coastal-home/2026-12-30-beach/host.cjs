// One instance of the horizon renderer. Only the beach materials change.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const horizon = path.resolve("artwork/concepts/coastal-home/2026-12-30-horizon");
const host = require(path.join(horizon, "host.cjs"));
let src = host.source;
function edit(before, after) {
  assert.equal(src.split(before).length, 2, before);
  src = src.replace(before, () => after);
}
edit("createOcean(device, ocean, load, rock.lit, rock.depth)", "createOcean(device, ocean, load, rock.lit, rock.depth, rock.beach)");
edit("createOcean.toString()", "beachModule.withOcean(createOcean.toString())");
edit("sand: sand?.bytes", "sand:rock.beachBytes");
edit(
  "  let code = process.argv.includes",
  `
  const beachFiles = {};
  function input(name) {
    if (!/^[a-zA-Z0-9._-]+$/.test(name) || /gl-(lit|depth|id)|gpu-|^\\./.test(name)) throw Error("Invalid input " + name);
    const b = fs.readFileSync(path.join(stem+"-beach-gl/native"+n,name));
    beachFiles[name]=sha(b);
    return b;
  }
  function addBeach(k, b) {
    assert(!(k in data.config.ranges));
    assert(Buffer.isBuffer(b));
    const align=(4-offset%4)%4;
    if (align) {resources.push(Buffer.alloc(align));offset+=align;}
    data.config.ranges[k]=[offset,b.length];hashes[k]=sha(b);offset+=b.length;resources.push(b);
  }
  const beachReceipt = await beachModule.beach(data,input,addBeach,ocean,views);
  assert.equal(data.config.sand,false);
  let code = process.argv.includes`
);
edit("shader: sha(code),", "shader: sha(code),beachReceipt,beachFiles,material:sha(data.config.main.shader),");
edit(
  "const browser = await chromium.launch",
  `
  if (process.argv.includes("--prepare")) {
    console.log("Prepared",w,h,offset, Object.keys(beachFiles));
    return;
  }
  const browser = await chromium.launch`
);
const run = new Function("require", "prepareSky", "createSky", "beachModule", src);
async function main() {
  if (process.argv.includes("--check")) return console.log("Host ready");
  const { prepareSky, createSky } = await import(pathToFileURL(path.join(horizon, "travel.mjs")).href);
  const beach = require(process.env.BEACH_FILE || path.join(__dirname, "beach.cjs"));
  await run(host.load, prepareSky, createSky, beach);
}
// Later ocean trials keep the exact inputs and capture checks from the beach pass.
if (require.main !== module) {
  module.exports = { source: src, load: host.load };
} else {
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
