import * as T from "/assets/js/three.module.min.js";
import { shoreGridZ } from "/assets/js/home-scene/coastal-surf-material.mjs";
import {
  oceanFieldGLSL,
  oceanRipplesGLSL,
  OCEAN_WAVES,
  OCEAN_WIND,
  RIPPLES,
  bindOceanWind,
  syncOceanWind,
  WATER_IOR,
} from "/assets/js/home-scene/ocean-spectrum.mjs";
import { SEA_PLANE, SEA_LEVEL, seaOpticsGLSL, seaCausticsGLSL, seawaterIOPs } from "/assets/js/home-scene/sea-optics.mjs";
import { coastWind, COAST_GUSTS, COAST_GUST_BASE, windGLSLFloat } from "/assets/js/home-scene/wind-field.mjs";

const { uniforms } = bindOceanWind({ uniforms: {} }, { x: SEA_PLANE.center[0], z: SEA_PLANE.center[1] });
if (OCEAN_WAVES.length !== 10 || RIPPLES.length !== 12 || oceanFieldGLSL.includes("oceanFFTEnabled")) throw Error("Expected the analytic spectrum");
const size = SEA_PLANE.size;
export async function geometry() {
  // environment.mjs, surf-enabled public topology.
  const { beach } = await (await fetch("/assets/models/home/manifest.json")).json();
  const water = new T.PlaneGeometry(size, size, 160, 160);
  water.rotateX(-Math.PI / 2);
  const p = water.getAttribute("position");
  const nearZ = Array.from({ length: 161 }, (_, row) => shoreGridZ(row / 160, beach.samples, SEA_PLANE.center[1]));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (size / 2);
    p.setX(i, Math.sign(x) * x * x * (size / 2));
    p.setZ(i, nearZ[Math.floor(i / 161)]);
  }
  if (!(water.index.array instanceof Uint16Array)) throw Error("unexpected index format");
  return { vertices: p.array, indices: water.index.array };
}

export function state(phase, seconds = 22 + phase * 2, minute = 975) {
  coastWind.update({ seconds, minute, doors: 0 });
  syncOceanWind();
  // Move and dolly in open water, above the waves looking away from shore.
  const cam = new T.PerspectiveCamera(36, 16 / 9, 0.1, 500);
  cam.position.set(-2 + 4 * phase, SEA_LEVEL + 3.8 - 2.35 * phase, -43 - phase * 4);
  cam.lookAt(1.2 - phase, SEA_LEVEL, cam.position.z - (7.6 - 4.1 * phase));
  cam.updateMatrixWorld();
  const data = new Float32Array(216);
  data.set(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements);
  data.set([...cam.position.toArray(), seconds], 16);
  data.set(uniforms.oceanWindTurn.value, 20);
  data.set(uniforms.oceanWindOrigin.value, 22);
  data.set(uniforms.coastWindState.value, 24);
  data.set(uniforms.oceanWaveScale.value, 28);
  data.set(uniforms.oceanWaveA.value, 40);
  data.set(uniforms.oceanWaveB.value, 80);
  data.set(uniforms.oceanRippleA.value, 120);
  data.set(uniforms.oceanRippleB.value, 168);
  return data;
}

export function constants() {
  const g = COAST_GUSTS,
    s = OCEAN_WIND,
    tau = Math.PI * 2,
    { u, kappa } = seawaterIOPs();
  const fields = {
    LAG: s.rippleLag,
    CELL: g.cell,
    RISE: g.rise,
    DECAY: g.decay,
    CUT0: g.cell * 0.9,
    CUT1: g.cell * 1.2,
    PRESENCE: g.presence,
    FREQ: tau / g.width,
    TAU: tau,
    BASE: COAST_GUST_BASE,
    AMP: g.amplitude,
    SLOPE0: s.slope[0],
    SLOPE1: s.slope[1],
    SLOPE_REF: s.slope[0] + s.slope[1] * s.reference,
    ON0: s.rippleOnset[0],
    ON1: s.rippleOnset[1],
    LO: s.rippleRange[0],
    HI: s.rippleRange[1],
    BEND0: RIPPLES[0].k / tau,
    BEND1: RIPPLES[1].k / tau,
    LEVEL: SEA_LEVEL,
    IOR: WATER_IOR,
    IOR2: WATER_IOR * WATER_IOR,
  };
  return (
    Object.entries(fields)
      .map(([k, v]) => "const " + k + ": f32 = " + windGLSLFloat(v) + ";")
      .join("\n") +
    "\nconst SEA_U = vec3f(" +
    u.map((v) => v.toFixed(9)).join(",") +
    ");\nconst KAPPA = vec3f(" +
    kappa.map((v) => v.toFixed(9)).join(",") +
    ");\n"
  );
}

function cut(source, start, end) {
  const i = source.indexOf(start),
    j = source.indexOf(end, i);
  if (i < 0 || j <= i) throw Error("missing GLSL block " + start);
  return source.slice(i, j);
}
const prelude = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 eyeTime;
${oceanFieldGLSL}
`;
export const vs =
  prelude +
  `
uniform mat4 projection;
uniform vec2 oceanWindOrigin;
layout(location=0) in vec3 point;
out vec2 p;
out vec3 world;
void main(){
  vec3 disp,tx,tz;float variance;
  oceanField(point.xz,eyeTime.w,1.1,disp,tx,tz,variance);
  p=point.xz;
  world=point+disp+vec3(oceanWindOrigin.x,${SEA_LEVEL},oceanWindOrigin.y);
  gl_Position=projection*vec4(world,1.);
}`;
const optics = seaOpticsGLSL();
const noise = cut(seaCausticsGLSL, "uint seaHash", "uniform vec4 seaCausticWave");
const coherent = noise.replace("f = fract(p)", "f = clamp(p-vec2(ivec2(i)),0.,1.)");
if (noise === coherent) throw Error("seaNoise changed, review the coherent-cell variant");
export const fs =
  prelude +
  `
${cut(oceanRipplesGLSL, "uniform vec4 coastWindState", "// Whitecaps")}
${location.search === "?coherent" ? coherent : noise}
${cut(optics, "const vec3 seaKappa", "// The reflected bottom")}
${cut(optics, "vec3 seaReflectance", "\n}") + "\n}"}
in vec2 p;
in vec3 world;
out vec4 rgba;
void main(){
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  vec3 disp,tx,tz;float variance;
  oceanField(p,eyeTime.w,footprint,disp,tx,tz,variance);
  vec3 ripple=oceanRipples(p,eyeTime.w,footprint);
  tx.y+=ripple.x;
  tz.y+=ripple.y;
  vec3 n=normalize(cross(tz,tx));
  float rough=clamp(pow(pow(.14,4.)+(variance+ripple.z),.25),.14,.65);
  vec3 eye=normalize(eyeTime.xyz-world);
  vec3 sun=normalize(vec3(.14,.28,-1.));
  float cosSun=-refract(-sun,vec3(0,1,0),1./${WATER_IOR}).y;
  float cosView=-refract(-eye,n,1./${WATER_IOR}).y;
  vec3 column;
  vec3 sea=seaReflectance(14.,vec3(0.),cosSun,cosView,vec3(1.),0.,column);
  vec3 ray=reflect(-eye,n);
  vec3 sky=mix(vec3(1.2,.84,.58),vec3(.14,.36,.69),smoothstep(0.,.58,ray.y));
  float width=rough*rough*rough*rough;
  float sunspot=width/pow(1.-clamp(dot(ray,sun),0.,1.)+width,2.);
  vec3 colour=mix(sea*(12.+9.*max(0.,dot(n,sun))),sky+vec3(1.,.74,.40)*sunspot*.19,seaFresnel(dot(n,eye)));
  rgba=vec4(pow(colour/(1.+colour),vec3(1./2.2)),1.);
}`;
