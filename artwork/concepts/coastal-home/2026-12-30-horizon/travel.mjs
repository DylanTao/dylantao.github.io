// The ray arithmetic differs between D3D shader compilers. Keep the terrain, sky and colour paths unchanged.
import assert from "node:assert/strict";
import { prepareSky as base, createSky } from "./visible.mjs";
export { createSky };
export function fuseTravel(code, mode = "full") {
  assert(["point", "full"].includes(mode));
  function edit(from, to, count = 1) {
    assert.equal(code.split(from).length - 1, count, from);
    code = code.replaceAll(from, to);
  }
  edit("camera.eye.xyz+d*t", "fma(d,vec3f(t),camera.eye.xyz)", 2);
  edit("let q=eye+d*m;", "let q=fma(d,vec3f(m),eye);");
  if (mode === "full") {
    edit("p.y-drop*t*t", "fma(-drop*t,t,p.y)");
    edit("q.y-drop*m*m", "fma(-drop*m,m,q.y)");
    edit("max(.6+t*.035,min(gap*.5,40.+t*.12))", "max(fma(t,.035,.6),min(gap*.5,fma(t,.12,40.)))");
  }
  return code;
}
export async function prepareSky(root) {
  const result = await base(root);
  result.config.dome = fuseTravel(result.config.dome, process.env.SKY_TRAVEL);
  return result;
}
