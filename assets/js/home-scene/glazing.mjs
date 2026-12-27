import * as THREE from "../three.module.min.js";

// Anti-reflective low-iron glass for the cave front and the terrace balustrade
// (bin/refresh_coastal_facade.py), the kind used where the view is the point: about 1 % reflectance
// head-on instead of plain glass's 4 %, so the house reads through it by day. The pane is drawn over
// whatever is behind it with premultiplied blending: its colour is only what it reflects (sky, sun
// glint), and the view through is dimmed only by that reflected share plus a little absorption.
// Toward grazing angles the Schlick term still turns the pane into sky, as real glass does. A
// transmission material would refract a copy of the opaque scene instead, and lose the
// transparent onsen water and steam behind the front.
export const GLASS_NAME = "facade low-iron glass";

export function createGlazing() {
  const material = new THREE.MeshPhysicalMaterial({
    name: GLASS_NAME,
    color: 0x000000,
    metalness: 0,
    roughness: 0.035,
    ior: 1.5,
    // F0 = 0.04 x 0.25: the coating's 1 % reflectance at normal incidence.
    specularIntensity: 0.25,
    envMapIntensity: 1,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float glazingCos = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float glazingFresnel = 0.01 + 0.99 * pow(1.0 - glazingCos, 5.0);
      gl_FragColor = vec4(outgoingLight, clamp(glazingFresnel + 0.02, 0.0, 1.0));`
    );
    // Fog would add its colour at full strength over a premultiplied pane.
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", "");
  };
  material.customProgramCacheKey = () => "coastal-glazing-v2";
  return material;
}

// The glass neither occludes the contact pass, the volume depth or the static light field, nor
// casts a shadow; its frames do all of that.
export function glaze(mesh, material) {
  mesh.material = material;
  mesh.castShadow = false;
  mesh.renderOrder = 2;
  Object.assign(mesh.userData, { fixedMaterial: true, noOcclusion: true, noContactOcclusion: true, noVolumeDepth: true, glazing: true });
}

// Seaward leaves only. Rays return to the interior rails and the two strips
// above the cabin. Most of these lights are behind the visitor, off screen.
// Dimensions in car metres from coastal_cliff_lift.py and refine_coastal_cliff_passage.py.
const cabGlassGLSL = `
varying vec3 cabSurface, cabEye;
varying float cabFront;
float cabBand(float d, float radius) {
  float w=max(.0005,.7*fwidth(d));
  return 1.-smoothstep(radius-w,radius+w,abs(d));
}
vec3 cabinReturn(vec3 p, vec3 ray) {
  vec2 back = p.xy+ray.xy*((.856-p.z)/max(.01,ray.z));
  float rail = cabBand(back.y-.921,.012)*cabBand(back.x,.681);
  vec2 corner = p.xy+ray.xy*((.901-p.z)/max(.01,ray.z));
  float frame = cabBand(abs(corner.x)-.764,.011)*cabBand(corner.y-1.07,1.07);
  vec2 ceiling = p.xz+ray.xz*((2.084-p.y)/max(.001,ray.y));
  float strip = cabBand(abs(ceiling.x-.01)-.6645,.0075)*cabBand(ceiling.y+.013,.731)*step(.01,ray.y);
  return vec3(1.,.63,.32)*(strip*3.8+rail*.86+frame*.39);
}
void reflectCabin(inout vec4 glass, float fresnel) {
  vec3 incoming = normalize(cabSurface-cabEye);
  vec3 ray = vec3(incoming.xy, -incoming.z);
  // Light reflected at the second interface travels through 8 mm of glass twice.
  vec3 inside = refract(incoming,vec3(0.,0.,1.),1./1.5);
  vec3 offset = vec3(inside.xy*(.016/max(.1,-inside.z)),0.);
  vec3 reflected = cabinReturn(cabSurface,ray) + .68*cabinReturn(cabSurface+offset,ray);
  float inCar = (1.-smoothstep(.68,.78,abs(cabEye.x))) * (1.-smoothstep(.81,.9,abs(cabEye.z))) *
                 (1.-smoothstep(.98,1.06,abs(cabEye.y-1.06)));
  glass.rgb += cabFront*inCar*min(.06,fresnel)*reflected;
}
`;

export function createCabGlazing(plan) {
  const m = createGlazing();
  const glaze = m.onBeforeCompile;
  // These leaves are authored in world space at the top stop. Only the
  // vertical translation belongs to the car. A sliding leaf moves across
  // the reflection without dragging the rail or the strip lights with it.
  const centre = new THREE.Vector3(plan.center[0], plan.stops.top.height, plan.center[1]);
  m.onBeforeCompile = (shader) => {
    glaze(shader);
    shader.uniforms.cabCentre = { value: centre };
    shader.vertexShader =
      "uniform vec3 cabCentre; varying vec3 cabSurface,cabEye; varying float cabFront;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
       vec3 origin = cabCentre + vec3(0.,modelMatrix[3].y,0.);
       cabSurface=(modelMatrix*vec4(transformed,1.)).xyz-origin;
       cabEye=cameraPosition-origin;
       cabFront=step(.99,(mat3(modelMatrix)*normal).z);`
      );
    shader.fragmentShader =
      cabGlassGLSL +
      shader.fragmentShader.replace(
        "#include <tonemapping_fragment>",
        `reflectCabin(gl_FragColor,glazingFresnel);
       #include <tonemapping_fragment>`
      );
  };
  m.customProgramCacheKey = () => "coastal-lift-glazing-v1";
  return m;
}
