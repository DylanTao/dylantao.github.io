// Diagnostic entry point for the same renderer. Alpha carries one of four raw values.
import assert from "node:assert/strict";
import { prepareSky as base, createSky } from "./visible.mjs";
export { createSky };
export async function prepareSky(root) {
  const result = await base(root);
  const tap = process.env.SKY_TAP,
    cfg = result.config;
  assert(["ray", "slopes", "surface"].includes(tap));
  function edit(a, b) {
    assert.equal(cfg.dome.split(a).length, 2, a);
    cfg.dome = cfg.dome.replace(a, b);
  }
  const slope = "vec4f(surface(p.xz-dx),surface(p.xz+dx),surface(p.xz-dx.yx),surface(p.xz+dx.yx))";
  const value = tap === "ray" ? "vec4f(d,hit)" : "survey";
  if (tap !== "ray") {
    cfg.dome = "var<private> survey:vec4f;\n" + cfg.dome;
    edit(" let steep=", ` survey=${tap === "slopes" ? slope : "vec4f(scrub,rock,sand,n.y)"};\n let steep=`);
  }
  // The alternate branch keeps all native bind slots and the normal colour path present.
  edit("return vec4f(color*T+", `if(camera.limits.z==0.){return ${value};}\n return vec4f(color*T+`);
  return result;
}
