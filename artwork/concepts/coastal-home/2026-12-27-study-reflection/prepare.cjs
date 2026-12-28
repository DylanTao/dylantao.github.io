const { readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const c = path.resolve(process.env.OUT);
const src = readFileSync("bin/bake_coastal_static_light.cjs", "utf8")
  .replaceAll("__dirname", 'path.resolve("bin")')
  .replaceAll('require("./coastal_', 'require("../../../bin/coastal_')
  .replaceAll('import("./coastal_', 'import("../../../bin/coastal_')
  .replaceAll('import("../assets/', 'import("../../../assets/')
  .replace(
    "const { bakeLoungeSolar }",
    `
        for (const [name,values] of Object.entries(geometry)) {
          await fs.writeFile(path.join(__OUT, name+".f32"),Buffer.from(values.buffer,values.byteOffset,values.byteLength));
        }
        await fs.writeFile(path.join(__OUT,"snapshot.json"),JSON.stringify({geometryFingerprint,triangleFingerprint,snapshot}));
        console.log("COLLECTED",signature,geometryFingerprint,snapshot.statistics.triangles);
        return;
        const { bakeLoungeSolar }`
  );
if (
  !src.includes('console.log("COLLECTED"') ||
  !src.includes("    const body = JSON.stringify(packStaticLightSnapshot") ||
  !src.includes("  } finally {")
)
  throw Error("Could not find extraction point");
writeFileSync(
  path.join(c, "collect.cjs"),
  "const __OUT=__dirname;\n" +
    src.substring(0, src.indexOf("    const body = JSON.stringify(packStaticLightSnapshot")) +
    "    throw Error('No triangle access');\n" +
    src.slice(src.lastIndexOf("  } finally {"))
);
