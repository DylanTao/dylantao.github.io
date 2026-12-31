// Discarded and diagnostic choices. Render via WAVE_VARIANT and SURFACE_FILE.
const port = require("./surface.cjs");
const variants = {
  A: (src) =>
    src
      .replace("(.5+(p.x-b.x)/(b.y-b.x)*(size.x-1.))", "fma((p.x-b.x)/(b.y-b.x),size.x-1.,.5)")
      .replace("(.5+(s-b.z)/(b.w-b.z)*(size.y-1.))", "fma((s-b.z)/(b.w-b.z),size.y-1.,.5)"),
  B: (src) =>
    src
      .replace("let lane = (.5+(p.x-b.x)/(b.y-b.x)*(size.x-1.))/size.x;", "let lane = fma((p.x-b.x)*(1./(b.y-b.x)),size.x-1.,.5)*(1./size.x);")
      .replace("let row = (.5+(s-b.z)/(b.w-b.z)*(size.y-1.))/size.y;", "let row=fma((s-b.z)*(1./(b.w-b.z)),size.y-1.,.5)*(1./size.y);"),
  C: (src) =>
    src.replace(
      "mix(wave.displacement,vec3f(0.,shore.state.r,0.),shore.weight)",
      "fma(vec3f(shore.weight),vec3f(0.,shore.state.r,0.)-wave.displacement,wave.displacement)"
    ),
  D: (src) => src.replace("let w = smoothstep(b.z,b.z+2.2,s)*", "let t=saturate((s-b.z)*(1./2.2));let w=t*t*(3.-2.*t)*"),
  E: (src) => src.replaceAll("dpdx(", "dpdxFine(").replaceAll("dpdy(", "dpdyFine("),
  F: (src) =>
    src
      .replace("let w = smoothstep(b.z,b.z+2.2,s)*", "let t=saturate((s-b.z)*(1./2.2));let w=saturate(t*t)*(3.-2.*t)*")
      .replace("rot*BEND1+41.", "fma(rot,vec2f(BEND1),vec2f(41.))")
      .replace("vec2f(.8*p.x-.6*p.y,.6*p.x+.8*p.y)", "vec2f(fma(.8,p.x,-.6*p.y),fma(.6,p.x,.8*p.y))"),
  G: (src) =>
    src
      .replace("let f = fract(p);", "let f = clamp(p-floor(p),vec2f(0),vec2f(1));")
      .replace("let w = smoothstep(b.z,b.z+2.2,s)*", "let t=saturate((s-b.z)*(1./2.2));let w=abs(t*t)*(3.-2.*t)*"),
  H: (src) =>
    src
      .replace("fn seaNoise(p: vec2f) -> f32 {", "fn shiftedNoise(p: vec2f,offset: f32) -> f32 {")
      .replace("vec2i(floor(p))", "vec2i(floor(p+offset))")
      .replace("fn gust(world:", "fn seaNoise(p: vec2f)->f32{return shiftedNoise(p,0.);}\nfn gust(world:")
      .replace("seaNoise(rot*BEND1+41.)", "shiftedNoise(rot*BEND1,41.)"),
  I: (src) =>
    src
      .replace("fn seaNoise(p: vec2f) -> f32 {", "fn shiftedNoise(p: vec2f,offset: f32) -> f32 {")
      .replace("vec2i(floor(p))", "vec2i(floor(p+offset))")
      .replace("fn gust(world:", "fn seaNoise(p: vec2f)->f32{return shiftedNoise(p,0.);}\nfn gust(world:")
      .replace("seaNoise(rot*BEND1+41.)", "shiftedNoise(rot*BEND1,41.)")
      .replace("vec2f(.8*p.x-.6*p.y,.6*p.x+.8*p.y)", "vec2f(fma(.8,p.x,-.6*p.y),fma(.6,p.x,.8*p.y))"),
  J: (src) =>
    src
      .replace("fn seaNoise(p: vec2f) -> f32 {", "fn shiftedNoise(p: vec2f,offset: f32) -> f32 {")
      .replace("vec2i(floor(p))", "vec2i(floor(p)+offset)")
      .replace("fn gust(world:", "fn seaNoise(p: vec2f)->f32{return shiftedNoise(p,0.);}\nfn gust(world:")
      .replace("seaNoise(rot*BEND1+41.)", "shiftedNoise(rot*BEND1,41.)"),
};
function shade(...args) {
  const change = variants[process.env.WAVE_VARIANT];
  if (!change) throw Error("Choose WAVE_VARIANT A through J");
  const src = port.shade(...args);
  const code = change(src);
  // A and B were no-op attempts. Their archived shader digests match
  // the original. Preserve this fact rather than silently rerunning them.
  const unchanged = ["A", "B"].includes(process.env.WAVE_VARIANT);
  if ((code === src) !== unchanged) throw Error("Unexpected diagnostic change");
  return code;
}
module.exports = { ...port, shade };
