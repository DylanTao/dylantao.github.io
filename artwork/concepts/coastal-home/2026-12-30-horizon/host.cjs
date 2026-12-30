// Reuse the verified 14 draws and render sky directly in the same encoder.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const parent = path.resolve("artwork/concepts/coastal-home/2026-12-30-waterline/join.cjs");
let src = fs.readFileSync(parent, "utf8").replaceAll("\r\n", "\n");
function change(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
change("const camera = new THREE.", "const sky=await createSky(device,cfg.sky,load,rock.lit,rock.depth);\nconst camera = new THREE.");
change("sand?.encode(enc, camera);", "sand?.encode(enc, camera);\nsky.encode(enc,camera);");
change("x > (sand ? 14 : 12)", "x > 15");
change('await put("id", ids);', 'await put("id", ids);await put("light",new Uint8Array(raw.buffer));');
change("sand: sand?.bytes", "sand: sand?.bytes,sky:sky.bytes");
change("sand?.destroy();", "sky.destroy();sand?.destroy();");
change('data.config.sand = process.argv.includes("--sand");', "data.config.sand=true;");
change('  await run("bare", poses[3], { surf: false });', "");
change('  await run("later", poses[3], { time: ocean.pacificTime + 0.25 });', "");
change(
  "  let code = process.argv.includes",
  [
    "const inputs=await prepareSky(process.cwd(),dir);",
    "data.config.sky=inputs.config;",
    'data.source+="\\n"+createSky.toString()+"\\n";',
    "for(const [name,b] of Object.entries(inputs.blobs)){",
    "assert(!(name in data.config.ranges));assert(Buffer.isBuffer(b));",
    "const align=(4-offset%4)%4;if(align){resources.push(Buffer.alloc(align));offset+=align}",
    "data.config.ranges[name]=[offset,b.length];hashes[name]=sha(b);offset+=b.length;resources.push(b)",
    "}",
    "  let code = process.argv.includes",
  ].join("\n")
);
change("(depth|id)$", "(depth|id|light)$");
change('m[2] === "depth" ? 4 : 1', 'm[2]==="light"?16:m[2] === "depth" ? 4 : 1');
change('["depth", "id"]', '["depth", "id", "light"]');
change("shader: sha(code),", "shader: sha(code),sky:sha(JSON.stringify(inputs.config)),");
change("main().catch((e)", "return main().catch((e)");
if (process.argv.includes("--up")) {
  change("moveCamera(THREE, camera, pose);", "moveCamera(THREE, camera, pose);camera.rotateX(1.05);camera.updateMatrixWorld(true);");
  change("sky.encode(enc,camera);", "sky.encode(enc,camera,{clear:true});");
}
if (process.env.SKY_TAP) {
  change(
    "const raw = new Float32Array(lit.getMappedRange()),",
    "const zread = new Float32Array(depth.getMappedRange()), raw = new Float32Array(lit.getMappedRange()),"
  );
  change("const x = raw[4 * j + 3];", "const x = zread[j] === 1 ? 15 : raw[4 * j + 3];");
  change("new Uint8Array(depth.getMappedRange())", "new Uint8Array(zread.buffer)");
}
// Later material experiments can reuse the same camera, sky and readback checks.
if (require.main !== module) {
  module.exports = { source: src, load: createRequire(parent) };
} else if (process.argv.includes("--check")) {
  const parse = new Function("require", "prepareSky", "createSky", src);
  console.log("Host ready");
} else {
  const moduleFile = process.env.SKY_HOST_FILE || path.join(__dirname, "travel.mjs");
  import(require("node:url").pathToFileURL(moduleFile).href)
    .then(({ prepareSky, createSky }) => {
      return new Function("require", "prepareSky", "createSky", src)(createRequire(parent), prepareSky, createSky);
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
}
