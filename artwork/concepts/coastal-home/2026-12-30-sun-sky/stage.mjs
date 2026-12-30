// Keep one implementation. Restore only the changed shader expressions
// for the failed runs so their original source digests remain checkable.
import assert from "node:assert/strict";
import fs from "node:fs";
const code = (k) => fs.readFileSync(new URL(k + ".wgsl", import.meta.url), "utf8").replaceAll("\r\n", "\n");
export function shaders(phase) {
  assert(Number.isInteger(phase) && phase > 0 && phase <= 6);
  let dome = code("dome"),
    blur = code("blur");
  const ray = code(phase === 6 ? "ray" : "analytic");
  if (phase < 6) {
    blur = blur
      .replace("fn lookup", "@group(0) @binding(3) var blurred:texture_storage_2d<rgba16float,write>;\nfn lookup")
      .replace(
        "@fragment fn sweep(q:Corner)->@location(0) vec4f{\n let d=q.d;",
        "@compute @workgroup_size(8,8)\nfn sweep(@builtin(global_invocation_id) id:vec3u){\n let d=cubeDir(id.xy,b.dims.y,1.);"
      )
      .replace("return vec4f(c,1.);", "textureStore(blurred,id.xy+vec2u(b.dims.w,b.steps.y),vec4f(c,1.));");
  }
  if (phase < 5) {
    dome = dome.replace(/ let disc=max\(fma[\s\S]*?above\);/, " let dist=select((-b-sqrt(max(b*b-c,0.)))*1000.,60000.,above);");
  }
  if (phase < 4) {
    dome = dome
      .replace(/struct Face [\s\S]*?\nconst PI/, "@group(0) @binding(6) var outputMap:texture_storage_2d<rgba16float,write>;\nconst PI")
      .replace(
        "@fragment fn dome(q:Varying)->@location(0) vec4f{\n let d=normalize(q.direction);",
        "@compute @workgroup_size(8,8)\nfn dome(@builtin(global_invocation_id) id:vec3u){\n let d=normalize(cubeDir(id.xy,256u,0.));"
      )
      .replace("return vec4f(color*T+(1.-T)*s.ambient.w*horizon,1.);", "textureStore(outputMap,id.xy,vec4f(color*T+(1.-T)*s.ambient.w*horizon,1.));");
  }
  return { dome: ray + dome, blur: ray + blur, cover: phase > 1 ? code("cover") : undefined };
}
