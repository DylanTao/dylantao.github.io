// Run at the site root. The live shader may use either return convention.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

async function main() {
  const file = path.resolve("assets/js/home-scene/atmosphere.mjs");
  const { atmosphereConstantsGLSL, atmosphereSkyGLSL, SEA_LEVEL } = await import(pathToFileURL(file));
  const body = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n").split("const skyFragment = `")[1].split("`;")[0];
  const source = body
    .replace("${atmosphereConstantsGLSL}", atmosphereConstantsGLSL)
    .replace("${atmosphereSkyGLSL}", atmosphereSkyGLSL)
    .replace("${glslFloat(SEA_LEVEL)}", SEA_LEVEL.toFixed(2))
    .replace(/#include .*$/gm, "");
  assert(!source.includes("${") && source.includes("float farSurface(") && source.includes("vec3 atmoBackground("));
  process.stdout.write(
    "#version 300 es\nprecision highp float;\n#define texture2D texture\n#define varying in\n#define gl_FragColor outColor\nout vec4 outColor;uniform vec3 cameraPosition; uniform mat4 viewMatrix;\n" +
      source
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
