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
  return glazingMaterial();
}

function glazingMaterial(sheets) {
  const entrance = sheets === entrySheets;
  const shore = sheets === shoreSheets;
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
    let finish = "gl_FragColor = vec4(outgoingLight, clamp(glazingFresnel + 0.02, 0.0, 1.0));";
    if (shore) {
      finish = shoreFinish;
      shader.vertexShader =
        "varying vec3 vShore;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvShore = vec3(position.xy + vec2(13.51, 5.27), step(.9, -normal.z));"
        );
      shader.fragmentShader = "varying vec3 vShore;\n" + shader.fragmentShader;
    } else if (entrance) {
      finish = leafFinish;
      shader.vertexShader =
        "attribute vec2 leafSheet; varying vec2 vLeafSheet;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLeafSheet=leafSheet;");
      shader.fragmentShader = leafFunctions + "\n" + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float glazingCos = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float glazingFresnel = 0.01 + 0.99 * pow(1.0 - glazingCos, 5.0);
      ${finish}`
    );
    // Fog would add its colour at full strength over a premultiplied pane.
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", "");
  };
  material.customProgramCacheKey = () => (shore ? "coastal-shore-glazing-v1" : entrance ? "coastal-entry-glazing-v1" : "coastal-glazing-v2");
  return material;
}

// The four entrance leaves share the same pitched ellipse. Recover a separate
// grain direction on each pane from the model's two rings and centre. This is
// the original glass, so the collision surface, rims and rain system stay put.
const entranceName = "core_entry_leaf_laminated_glass__facade_low-iron_glass";
const springHeights = [10.724, 10.503, 10.372, 9.661];
function setLeafCoordinates(geometry) {
  if (geometry.getAttribute("leafSheet")) return true;
  const p = geometry.getAttribute("position");
  if (!p || !p.count) return false;
  const sheet = new Float32Array(p.count * 2);
  let found = 0;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 0.115) / 1.69;
    let best = 0.003,
      panel = -1;
    // The leaves overlap along the run. Height disambiguates the rim of
    // one leaf from the centre of the next. Allow 3 mm for compression.
    for (let j = 0; j < springHeights.length; j++) {
      const v = (31.8 - j * 1.3 - p.getZ(i)) / 0.92;
      const r2 = u * u + v * v;
      if (r2 > 1.006) continue;
      const error = Math.abs(p.getY(i) - (springHeights[j] + 0.17 * u + 0.095 * (1 - r2)));
      if (error < best) {
        panel = j;
        best = error;
        sheet[2 * i] = u;
        sheet[2 * i + 1] = v;
      }
    }
    if (panel === -1) return false;
    found |= 1 << panel;
  }
  if (found !== (1 << springHeights.length) - 1) return false;
  geometry.setAttribute("leafSheet", new THREE.BufferAttribute(sheet, 2));
  return true;
}

// Pixel coverage of a narrow strip. At a distance the fan becomes a single
// tint instead of a row of dots. Only the overhead glass uses this program.
const leafFunctions = `
varying vec2 vLeafSheet;
float leafStrip(float x, float width, float pixel) {
  float h = .5 * pixel;
  return max(0., min(x+h,width) - max(x-h,-width)) / pixel;
}`;
const leafFinish = `
  vec2 sheet = vLeafSheet;
  float period = 37. * sheet.x / (1. + .105 * sheet.y);
  float pixel = max(fwidth(period), .00001);
  float fine = leafStrip(fract(period+.5)-.5,.029,pixel);
  fine = mix(fine,.058,smoothstep(.38,.94,pixel));
  float bar = leafStrip((fract(period / 12. + .5)-.5)*12.,.126,pixel);
  float seam = leafStrip(sheet.y,.011,max(fwidth(sheet.y),.00001));
  float bronze = clamp(max(bar,seam)+fine*.63,0.,1.);
  float day = 0.;
  #if NUM_DIR_LIGHTS > 0
    day = smoothstep(.08,1.8,directionalLights[0].color.g);
  #endif
  vec3 haze = mix(vec3(.036,.028,.026),vec3(.84,.74,.55),day)*(.83+.17*smoothstep(-.14,.15,sheet.y));
  vec3 copper = mix(vec3(.025,.016,.006),vec3(.199,.092,.041),day);
  float diffusePart = .16+.11*smoothstep(.38,1.,length(sheet));
  float leafAlpha = mix(glazingFresnel,1.,diffusePart);
  gl_FragColor = vec4(mix(outgoingLight+diffusePart*haze,copper,bronze),mix(leafAlpha,.97,bronze));`;

// A satin horizon across the meeting panes, 1.18 m above the beach sill.
// Use the rest position so the halves travel apart with the two leaves.
// Print on the shore face only. The reverse face keeps its clear coating.
const shoreFinish = `
  vec2 p = vShore.xy;
  float pixel = max(.0001, length(fwidth(p)));
  float u = abs(p.x);
  float disc = max(length(p) - .046, .004 - p.y);
  float line = max(abs(p.y) - .003, u - .224);
  float sea = min(max(abs(p.y + .014) - .0025, u - .064), max(abs(p.y + .026) - .002, u - .033));
  float edge = max(.007 - u, min(disc, min(line, sea)));
  float bevel = .38 * (1. - smoothstep(.006 - .45 * pixel, .006 + .45 * pixel, u));
  // Fade the centre edge below the standing view out to sea.
  bevel *= 1. - smoothstep(.12, .26, p.y);
  float satin = vShore.z * max(bevel, 1. - smoothstep(-.45 * pixel, .45 * pixel, edge));
  float tint = .53 * satin * (1. - glazingFresnel);
  vec3 frit = vec3(.34, .28, .20);
  #if NUM_DIR_LIGHTS > 0
    frit *= 1. + .65 * smoothstep(.08, 1.8, directionalLights[0].color.g);
  #endif
  gl_FragColor = vec4(outgoingLight + tint * frit, clamp(glazingFresnel + .02 + tint, 0., 1.));`;

// One material per finish per scene. The shared glazing owns it even when
// streaming replaces the entry model before the visitor returns.
const shoreSheets = new WeakMap();
const entrySheets = new WeakMap();
const panoramaSheets = new WeakMap();
function finishedSheet(owner, sheets) {
  if (sheets.has(owner)) return sheets.get(owner);
  const sheet = glazingMaterial(sheets);
  // The two shaded lamps reflect in both windows above the bench. Spread
  // those highlights while leaving the transmitted view of the coast clear.
  if (sheets === panoramaSheets) sheet.roughness = 0.17;
  sheets.set(owner, sheet);
  function release() {
    owner.removeEventListener("dispose", release);
    sheets.delete(owner);
    sheet.dispose();
  }
  owner.addEventListener("dispose", release);
  return sheet;
}

// The glass neither occludes the contact pass, the volume depth or the static light field, nor
// casts a shadow; its frames do all of that.
export function glaze(mesh, material) {
  mesh.material = material;
  // The inner pair travels 540 mm. Outer panes travel only half as far.
  if (mesh.userData.cliffLiftPart === "beachGate" && Math.abs(mesh.userData.cliffLiftSlide) === 0.54) {
    mesh.material = finishedSheet(material, shoreSheets);
  }
  if (mesh.name === entranceName && setLeafCoordinates(mesh.geometry)) mesh.material = finishedSheet(material, entrySheets);
  if (mesh.name === "core_speakeasy_panorama__facade_low-iron_glass" || mesh.name === "core_speakeasy_window_sidelight__facade_low-iron_glass") {
    mesh.material = finishedSheet(material, panoramaSheets);
  }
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
