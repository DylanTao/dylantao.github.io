import * as THREE from "../three.module.min.js";
import { POOL_BED, POOL_EXTENT } from "./pool-bed.mjs?v=tidal-20261229";
import { COASTAL_SURF } from "./coastal-surf.mjs";

export const coastalSurfGLSL = `
uniform sampler2D surfAtlas, surfLine;
uniform vec4 surfBounds, surfPool[4];
uniform vec2 surfSize;
uniform float surfEnabled;
uniform int surfPoolCount;
bool coastalPool(vec2 p) {
  for (int i=0; i<surfPoolCount; i++) {
    vec2 offset=(p-surfPool[i].xy)/surfPool[i].zw;
    if (dot(offset,offset)<=1.) return true;
  }
  return false;
}
vec4 coastalSurfAt(vec2 p, out float weight) {
  weight=0.;
  if(surfEnabled<.5||p.x<surfBounds.x||p.x>surfBounds.y) return vec4(0.);
  float along=(p.x-surfBounds.x)/(surfBounds.y-surfBounds.x);
  float lane=(.5+along*(surfSize.x-1.))/surfSize.x;
  float s=p.y-texture2D(surfLine,vec2(lane,.5)).r;
  if (s<surfBounds.z||s>surfBounds.w) return vec4(0.);
  float cross=(s-surfBounds.z)/(surfBounds.w-surfBounds.z);
  float row=(.5+cross*(surfSize.y-1.))/surfSize.y;
  weight=smoothstep(surfBounds.z,surfBounds.z+2.2,s)*smoothstep(0.,3.4,min(p.x-surfBounds.x,surfBounds.y-p.x));
  return texture2D(surfAtlas,vec2(row,lane));
}
`;

// The same wet substrate and bubble breakup used by the water and exposed sand.
export const coastalSurfAppearanceGLSL = `
float coastalFoamHash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float coastalFoamNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(coastalFoamHash(i),coastalFoamHash(i+vec2(1.,0.)),f.x),
             mix(coastalFoamHash(i+vec2(0.,1.)),coastalFoamHash(i+vec2(1.,1.)),f.x),f.y);
}
float coastalBubbleCover(vec2 p, float mass, float footprint) {
  // Rafts have openings several hands across. Bubble mass fills these
  // openings progressively. Returning water can still reflect the cliff
  // between them, even when the neighbouring breaking lip is white.
  vec2 coast=vec2(.94*p.x+.34*p.y,-.34*p.x+.94*p.y);
  vec2 raft=coast*vec2(1.4,2.7);
  float bend=coastalFoamNoise(raft*.52+7.3)-.5;
  float pools=coastalFoamNoise(raft+vec2(bend*2.4,-bend*1.7));
  float grain=coastalFoamNoise(coast*vec2(6.2,11.4)+vec2(2.3*bend,11.7));
  grain=mix(grain,.5,smoothstep(.025,.12,footprint));
  float scatter=mix(coastalFoamNoise(coast*vec2(15.,23.)+raft*.4),.5,smoothstep(.015,.065,footprint));
  float edge=pools+.39*(grain-.5)+.21*(scatter-.5);
  float threshold=mix(.73,.35,clamp(mass,0.,1.));
  float sheet=smoothstep(threshold-.19,threshold+.25,edge);
  float meanCover=1.-exp(-1.30*mass);
  float closeCover=.14*meanCover+smoothstep(.012,.39,mass)*sheet*(.65+.24*scatter);
  return mix(closeCover,meanCover,smoothstep(.10,.50,footprint));
}
vec3 coastalWetSand(float wet) {
  return mix(vec3(1.),vec3(.66,.73,.77),clamp(wet,0.,1.));
}
float coastalCausticContrast(float depth, float bubbles, float weight) {
  // A water film has little focal distance. Aerated run-up scatters the remaining focused light.
  float film=smoothstep(.105,.53,depth);
  float clear=1.-.75*smoothstep(.012,.29,bubbles);
  return mix(1.,film*clear,weight);
}
`;

export function createSurfMaterials(surf, pools) {
  const packed = new Uint16Array(surf.atlas.length);
  const lineData = new Uint16Array(surf.lanes);
  const line = new THREE.DataTexture(lineData, surf.lanes, 1, THREE.RedFormat, THREE.HalfFloatType);
  const atlas = new THREE.DataTexture(packed, surf.cells, surf.lanes, THREE.RGBAFormat, THREE.HalfFloatType);
  for (const texture of [line, atlas]) texture.magFilter = texture.minFilter = THREE.LinearFilter;
  const poolData = Array.from({ length: 4 }, (_, i) => {
    const p = pools[i];
    return p ? new THREE.Vector4(p.center[0], p.center[2], p.radii[0] + 0.06, p.radii[1] + 0.06) : new THREE.Vector4();
  });
  const { minX, maxX, minS, maxS } = surf.bounds;
  const uniforms = {
    surfAtlas: { value: atlas },
    surfLine: { value: line },
    surfBounds: { value: new THREE.Vector4(minX, maxX, minS, maxS) },
    surfSize: { value: new THREE.Vector2(surf.lanes, surf.cells) },
    surfEnabled: { value: 0 },
    surfPool: { value: poolData },
    surfPoolCount: { value: Math.min(pools.length, poolData.length) },
  };
  // Blend a film over the visible bottom in the existing surface draw. No
  // transmission pass. The clock is shared with the paused / moving ocean.
  const glass = new WeakSet();
  let bed;
  function paintPool(material, clock) {
    if (glass.has(material) || pools.length !== 2 || !material.isMeshStandardMaterial) return;
    glass.add(material);
    if (!bed) {
      const values = Uint8Array.from(POOL_BED, (code) => code.charCodeAt(0) - 48);
      bed = new THREE.DataTexture(values, 64, 64, THREE.RGFormat, THREE.UnsignedByteType);
      bed.magFilter = bed.minFilter = THREE.LinearFilter;
      bed.needsUpdate = true;
    }
    const compile = material.onBeforeCompile,
      key = material.customProgramCacheKey.call(material);
    material.transparent = true;
    material.depthWrite = false;
    material.metalness = 0;
    material.roughness = 0.11;
    material.envMapIntensity = 0.95;
    material.color.setRGB(0.036, 0.164, 0.18);
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, { poolDepth: { value: bed }, poolClock: clock, surfPool: uniforms.surfPool });
      shader.vertexShader =
        "varying vec2 vBasin;\n" +
        shader.vertexShader.replace("#include <project_vertex>", "vBasin=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>");
      shader.fragmentShader =
        "uniform sampler2D poolDepth; uniform float poolClock; uniform vec4 surfPool[4]; varying vec2 vBasin;\n" +
        shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
      bool westPool=distance(vBasin,surfPool[0].xy)<distance(vBasin,surfPool[1].xy);
      vec4 rim=westPool?surfPool[0]:surfPool[1];
      vec2 offset=vBasin-rim.xy;
      vec2 uvBed=offset/((rim.zw-.06)*${POOL_EXTENT});
      vec2 depthPair=texture2D(poolDepth,.5+.5*uvBed).rg;
      float depthBasin=.255*(westPool?depthPair.r:depthPair.g);
      // Small wind waves pass the rock and spread into the lee.
      float poolT=poolClock;
      vec2 wind=offset+.026*sin(offset.yx*vec2(12.,9.)+poolT*.82)+.015*sin((offset.xy+offset.yx)*17.-poolT*1.7);
      vec4 phaseA=vec4(dot(wind,vec2(6.,26.)),dot(wind,vec2(-9.,41.)),dot(wind,vec2(16.,57.)),dot(wind,vec2(-22.,-13.)))-poolT*vec4(4.,6.4,8.1,3.7);
      vec4 phaseB=vec4(dot(wind,vec2(41.,28.)),dot(wind,vec2(38.,168.)),dot(wind,vec2(67.,-39.)),dot(wind,vec2(-51.,187.)))-poolT*vec4(8.,12.,10.,12.8);
      vec4 rippleA=cos(phaseA)*(1.-smoothstep(vec4(.35),vec4(2.45),fwidth(phaseA)));
      vec4 rippleB=cos(phaseB)*(1.-smoothstep(vec4(.35),vec4(2.45),fwidth(phaseB)));
      vec2 slope=vec2(dot(rippleA,vec4(.14,-.10,.09,-.24)),dot(rippleA,vec4(.6,.48,.31,-.14)))+
                 vec2(dot(rippleB,vec4(.17,.06,.12,-.04)),dot(rippleB,vec4(.13,.27,-.09,.21)));
      float film=smoothstep(.0,.031,depthBasin+.0012*slope.y);
      normal=normalize(normal+mat3(viewMatrix)*vec3(.09*slope.x,0.,.09*slope.y));
      float skim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      float glint=smoothstep(1.,1.58,slope.y+.85*slope.x);
      // Where sand thins out over the rock, deepen the tint gradually.
      float cover=smoothstep(.018,.074,depthBasin);
      diffuseColor.a=clamp(.048+.698*film+.38*skim+.032*slope.y+.245*cover,0.,.986);
      diffuseColor.rgb+=.047*vec3(.36,.64,.51)*cover;
      diffuseColor.rgb*=1.+.2*film*slope.y;
      diffuseColor.rgb+=vec3(.82,.97,1.)*film*(.21*glint+.11*skim);
      `
        );
    };
    material.customProgramCacheKey = () => key + "|pool-film-v2";
    material.needsUpdate = true;
  }
  const sand = new WeakSet();
  function upload(rebuilt = false) {
    for (let i = 0; i < packed.length; i++) packed[i] = THREE.DataUtils.toHalfFloat(surf.atlas[i]);
    atlas.needsUpdate = true;
    if (rebuilt) {
      for (let i = 0; i < lineData.length; i++) lineData[i] = THREE.DataUtils.toHalfFloat(surf.lines[i]);
      line.needsUpdate = true;
      uniforms.surfEnabled.value = 1;
    }
  }
  function paintSand(material) {
    if (sand.has(material)) return;
    sand.add(material);
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = "varying vec2 vCoastalSand;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        "vCoastalSand=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>"
      );
      shader.fragmentShader = "varying vec2 vCoastalSand;\n" + coastalSurfGLSL + coastalSurfAppearanceGLSL + shader.fragmentShader;
      // The beach finish appends the sand and its grain after color_fragment
      // and roughnessmap_fragment. Apply run-up last, in either hook order.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <alphamap_fragment>",
        `
        float sandWaveWeight;
        vec4 sandWave=coastalSurfAt(vCoastalSand,sandWaveWeight);
        float sandWet=sandWave.a*sandWaveWeight;
        float sandFootprint=max(length(dFdx(vCoastalSand)),length(dFdy(vCoastalSand)));
        if (sandWaveWeight>.001 && !coastalPool(vCoastalSand)) {
          diffuseColor.rgb*=coastalWetSand(sandWet);
          float stranded=sandWaveWeight*coastalBubbleCover(vCoastalSand,sandWave.b,sandFootprint)*(1.-smoothstep(.004,.025,sandWave.g));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.76,.73),min(.59,stranded));
        }
        #include <alphamap_fragment>`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <metalnessmap_fragment>",
        "roughnessFactor=mix(roughnessFactor,.35,sandWet*.78);\n#include <metalnessmap_fragment>"
      );
    };
    material.customProgramCacheKey = () => key + ":swash-sand-v4";
    material.needsUpdate = true;
  }
  return {
    uniforms,
    upload,
    paintSand,
    paintPool,
    dispose() {
      bed?.dispose();
      line.dispose();
      atlas.dispose();
    },
  };
}

// Keep the wide ocean's existing vertex and triangle counts. Give the 3D
// shore cross-section 108 of the original 160 rows, with tapered spacing
// outside the active run-up band.
export function shoreGridZ(unit, rows, centerZ) {
  const lo = -Math.max(...rows.map((r) => r[3])) + COASTAL_SURF.offshore - 1.2 - centerZ;
  const hi = -Math.min(...rows.map((r) => r[3])) + COASTAL_SURF.inland + 1.2 - centerZ;
  const first = 26 / 160;
  const last = 134 / 160;
  if (unit < first) return lo - (lo + 200) * (1 - unit / first) ** 2;
  if (unit > last) return hi + (200 - hi) * ((unit - last) / (1 - last)) ** 2;
  return lo + ((hi - lo) * (unit - first)) / (last - first);
}
