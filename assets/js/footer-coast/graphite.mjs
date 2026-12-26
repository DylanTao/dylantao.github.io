import * as THREE from "../three.module.min.js";
import { FullScreenQuad } from "../vendor/three-r164/postprocessing/Pass.js";

// Graphite noir for the coast at the foot of the page and the small La Jolla beside Connect
// (Sirui, December 7, 2026: "not applying a color filter should kind of more be something more
// substantial ... a bit more moody and emo in like graph noir"). The plates in plates.mjs
// reuse these two targets. Photoreal never fetches or compiles any of it.
//
// The coast is drawn again, not filtered. Each frame the scene is drawn twice:
//
//   beauty     the coast as lit, into a half-float target, only to say how much light falls on
//              each spot (never shown)
//   structure  the scene once more with one small material: each pixel's view normal, which
//              object is there (the sea and the far hills are marked) and how far away it is
//
// and one full-screen pass draws from them on a transparent canvas, so the page's own paper is
// the drawing's paper:
//
//   by day    graphite on white paper. Contour lines where the depth breaks, where two objects
//             meet and where a surface folds; the lines run a few pixels past their corners and
//             the outlines are drawn twice a little apart. Tone is hatching laid on the surface's
//             own plane (it stays on a wall as the view moves), crossed in the darks. Lit
//             surfaces stay bare paper. The sea is side-of-lead strokes along the swell.
//   by night  chalk on black paper: what is drawn is the light, not the dark. Lit windows, the one
//             street lamp and its pool, the fire and the glitter on the sea are chalk; the rest is
//             paper with faint chalk contours so the forms can still be read.
//
// The marks follow pencil-world.mjs (the 3D home's pencil): pressure-varied broken lines,
// hatch then cross-hatch as the value darkens, paper tooth. Nothing here is copied from a film or
// a drawing; the Spider-Verse reference Sirui gave is for the idea of a moodier world only.

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const LAMPS = 4;

const fragmentShader = /* glsl */ `
  uniform sampler2D tBeauty, tStructure;
  uniform vec2 uRes;          // drawing buffer, pixels
  uniform vec4 uFrustum;      // the orthographic camera's left, bottom, right, top
  uniform mat4 uWorld;        // the camera's world matrix
  uniform float uPPU;         // drawing-buffer pixels per world unit
  uniform float uPx;          // drawing-buffer pixels per CSS pixel
  uniform float uExposure;
  uniform float uDark;        // 0 graphite on white paper, 1 chalk on black paper
  uniform vec3 uMist;         // how much the sea mist is in, and the depths where it begins and ends
  uniform float uTime;
  uniform vec4 uLamps[${LAMPS}];       // world position, strength
  uniform vec4 uLampScreen[${LAMPS}];  // uv, strength, radius of the light in pixels
  uniform float uRain;
  uniform vec4 uTone;         // where the day's scale starts and ends, and the night's
  uniform vec3 uKey;
  uniform vec4 uQuiet;        // the footer's own words, in canvas uv (left, bottom, right, top); zero when none
  uniform float uNightLine;   // how strongly the chalk contours show where no light falls          // toward the sun
  varying vec2 vUv;

  const vec3 LUM = vec3(.2126, .7152, .0722);
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float lightAt(vec4 b) {
    vec3 h = max(b.rgb / max(b.a, 1e-4), 0.) * uExposure;
    return dot(sqrt(h / (h + .34)), LUM);
  }
  vec3 worldAt(vec2 uv, float depth) {
    vec2 v = mix(uFrustum.xy, uFrustum.zw, uv);
    return (uWorld * vec4(v, -depth, 1.)).xyz;
  }
  // One family of pencil lines in a plane measured in pixels: pressure widens them, and they
  // break where the lead lifts.
  float pencilLine(vec2 q, float angle, float spacing, float pressure, float seed) {
    vec2 d = vec2(cos(angle), sin(angle));
    float along = dot(q, d), across = dot(q, vec2(-d.y, d.x));
    float phase = across / spacing + .18 * sin(along / spacing * .23 + seed) + .05 * sin(along / spacing * .9);
    float w = max(fwidth(phase), .02);
    float dist = abs(fract(phase + .5) - .5);
    float radius = .09 + .2 * pressure;
    float covered = 1. - smoothstep(radius - .5 * w, radius + .5 * w, dist);
    float lift = .5 + .5 * smoothstep(-.7, .8, sin(along / spacing * .31 + floor(phase + .5) * 2.17 + seed));
    return covered * lift;
  }
  // How strongly two neighbouring pixels of the structure differ: a break in depth or a change of
  // object (an outline), or a turn of the surface (a fold, lighter).
  vec2 breakBetween(vec4 a, vec4 b, float across) {
    bool sa = a.w > 0., sb = b.w > 0.;
    if (!sa && !sb) return vec2(0.);
    if (sa != sb) return vec2(1., 0.);
    // The ground seen at this camera's pitch climbs about two and a half pixels of depth a pixel;
    // a break is several times that.
    float jump = abs(a.w - b.w) * uPPU / uPx;
    float outline = smoothstep(3.5 + 2. * across, 9. + 2. * across, jump);
    if (abs(a.z - b.z) > .5) outline = max(outline, .85);
    float fold = smoothstep(.22, .6, length(a.xy - b.xy));
    return vec2(outline, fold);
  }
  vec2 edgeH(vec2 uv, vec2 px) {
    return breakBetween(texture2D(tStructure, uv), texture2D(tStructure, uv + vec2(0., px.y)), 1.);
  }
  vec2 edgeV(vec2 uv, vec2 px) {
    return breakBetween(texture2D(tStructure, uv), texture2D(tStructure, uv + vec2(px.x, 0.)), 0.);
  }
  float busyAt(vec2 uv, vec4 s) {
    vec4 o = texture2D(tStructure, uv);
    return step(.5, abs(o.z - s.z)) + step(.35, length(o.xy - s.xy));
  }
  // Short slanted streaks falling through the lamp's light.
  float rain(vec2 frag) {
    vec2 q = frag / uPx;
    q.x += q.y * .16;
    q.y += uTime * 380.;
    vec2 cellSize = vec2(7., 70.);
    vec2 cell = floor(q / cellSize), f = fract(q / cellSize);
    float h = hash(cell);
    float x = .5 + .3 * (hash(cell + 7.1) - .5);
    float streak = (1. - smoothstep(.35, .9, abs(f.x - x) * cellSize.x)) * smoothstep(.0, .1, f.y) * (1. - smoothstep(.5, .78, f.y));
    return streak * step(.42, h) * (.65 + .35 * hash(cell + 3.3));
  }

  // Side-of-lead strokes along the swell, fixed to the water's own plane.
  float seaStroke(vec3 p) {
    vec2 w = vec2(p.x * uPPU / (30. * uPx), p.z * uPPU / (4.6 * uPx));
    w.y += .3 * sin(w.x * .8) + .12 * sin(w.x * 2.3 + w.y);
    w.x += hash(vec2(floor(w.y), 3.7)) * 4.;
    vec2 cell = floor(w), f = fract(w);
    float seed = hash(cell);
    float dash = smoothstep(.04, .16, f.x) * (1. - smoothstep(.5 + .3 * seed, .95, f.x));
    return dash * (1. - smoothstep(.12, .24, abs(f.y - .5 - .2 * (seed - .5)))) * step(.3, seed);
  }

  void main() {
    vec2 px = 1. / uRes;
    vec4 s = texture2D(tStructure, vUv);
    vec4 b = texture2D(tBeauty, vUv);
    float lit = lightAt(b);
    bool drawn = s.w > 0.;
    float sea = drawn && s.z < -.5 && s.z > -1.5 ? 1. : 0.;
    float hills = drawn && s.z < -1.5 ? 1. : 0.;
    float solid = drawn && s.z > .5 ? 1. : 0.;
    vec3 p = worldAt(vUv, s.w);
    vec3 n = normalize(mat3(uWorld) * vec3(s.xy, sqrt(max(0., 1. - dot(s.xy, s.xy)))));
    // Hatch on the surface's own plane, so a wall keeps its strokes as the view moves.
    vec3 an = abs(n);
    vec2 plane = an.y > max(an.x, an.z) ? p.xz : (an.x > an.z ? p.zy : p.xy);
    vec2 q = plane * uPPU;
    float spacing = 4.2 * uPx;
    float grain = hash(floor(gl_FragCoord.xy));

    // Contours: horizontal lines run on past their ends, vertical lines likewise, by up to six
    // pixels, the way a ruled line crosses its corner.
    float o = 3. * uPx;
    vec2 h0 = edgeH(vUv, px), v0 = edgeV(vUv, px);
    vec2 h1 = max(edgeH(vUv + vec2(o * px.x, 0.), px), edgeH(vUv - vec2(o * px.x, 0.), px));
    vec2 h2 = max(edgeH(vUv + vec2(2. * o * px.x, 0.), px), edgeH(vUv - vec2(2. * o * px.x, 0.), px));
    vec2 v1 = max(edgeV(vUv + vec2(0., o * px.y), px), edgeV(vUv - vec2(0., o * px.y), px));
    vec2 v2 = max(edgeV(vUv + vec2(0., 2. * o * px.y), px), edgeV(vUv - vec2(0., 2. * o * px.y), px));
    // Only outlines run on; folds stop where they stop.
    vec2 edge = max(h0, v0);
    edge.x = max(edge.x, max(.6 * max(h1.x, v1.x), .3 * max(h2.x, v2.x)));
    // A strong outline is drawn twice, the second pass a pixel and a half off and lighter.
    vec2 twin = vUv + vec2(1.4, -1.1) * uPx * px;
    float second = smoothstep(.8, 1., max(edgeH(twin, px).x, edgeV(twin, px).x)) * (1. - edge.x);
    // Clutter (leaves, small parts): where the structure changes object or turns in most
    // directions within a few pixels, a pencil leaves the mass to its tone and draws one thin
    // line, not every edge with its run-on and its double (the house's clutterStrength).
    float busy = busyAt(vUv + vec2(4., 4.) * uPx * px, s) + busyAt(vUv + vec2(-4., 4.) * uPx * px, s)
      + busyAt(vUv + vec2(4., -4.) * uPx * px, s) + busyAt(vUv + vec2(-4., -4.) * uPx * px, s);
    float clutter = smoothstep(3., 6., busy) * solid;
    edge.x = mix(edge.x, max(h0.x, v0.x) * .5, clutter);
    edge.y *= 1. - .7 * clutter;
    second *= 1. - clutter;
    // Mist: the farther a thing stands, the fewer lines it keeps.
    float far = smoothstep(uMist.y, uMist.z, s.w);
    float thin = 1. - uMist.x * far * .85;
    float faint = mix(1., .45, hills);

    float deposit;
    if (uDark < .5) {
      // Graphite on paper. Pressure follows the darkness; bare paper is the light.
      // The coast at noon sits in the upper half of the scale: stretched so a sunlit wall is bare
      // paper and a wall turned from the sun is hatched.
      float value = clamp((lit - uTone.x) / (uTone.y - uTone.x), 0., 1.);
      // A wall turned from the sun is shade, however bright the sky makes it.
      float facing = smoothstep(-.05, .45, dot(n, uKey));
      value = min(value, mix(.3, 1., facing) + (1. - solid));
      // Cast shadow: a surface that faces the sun but is dark in the light pass, and the undersides
      // of the cliffs and the overhangs, take the cross-hatch.
      float shadowed = facing * (1. - smoothstep(.45, .75, clamp((lit - uTone.x + .2) / (uTone.y - uTone.x), 0., 1.)));
      float under = 1. - smoothstep(-.6, -.15, n.y);
      value = min(value, 1. - .78 * max(shadowed, under) * solid);
      float pressure = 1. - smoothstep(.12, .62, value);
      float broad = 1. - smoothstep(.36, .8, value);
      float crossed = 1. - smoothstep(.2, .48, value);
      float deepest = 1. - smoothstep(.1, .3, value);
      float hatchA = pencilLine(q, .95, spacing, pressure, 1.3);
      float hatchB = pencilLine(q, -.62, spacing * 1.35, pressure, 4.1);
      float smudge = .4 * deepest + .12 * broad;
      float tone = smudge + (1. - smudge) * (broad * hatchA * .82 + crossed * hatchB * .62);
      float line = edge.x * (.58 + .3 * pressure) + edge.y * (.12 + .2 * pressure) + second * .22;
      deposit = clamp(tone * solid * faint + line * faint, 0., 1.);
      if (sea > .5) {
        // Side-of-lead strokes along the swell; the sun's path on the water stays bare paper.
        float stroke = seaStroke(p);
        float darkness = 1. - smoothstep(.2, .78, lit);
        deposit = clamp(.07 + .2 * darkness + stroke * (.26 + .5 * darkness) + edge.x * .5, 0., .78);
      }
      if (!drawn && b.a > .01) {
        // Whatever the sky drew behind the coast (the hills where they have no relief): a faint
        // rubbing by its darkness and nothing more.
        deposit = .18 * (1. - smoothstep(.35, .85, lit)) * b.a * pencilLine(gl_FragCoord.xy, .95, spacing * 1.6, .2, 2.);
      }
      deposit *= thin;
      deposit *= .8 + .2 * grain;
    } else {
      // Chalk on black paper: the light is what gets drawn.
      // Moonlight alone stays black paper; only what a lamp, a window or the fire lights is drawn.
      float value = smoothstep(uTone.z, uTone.w, lit);
      // The lamps' pools on the ground and the deck, and the light they throw about them.
      float pool = 0., halo = 0., rainLight = 0., column = 0.;
      for (int i = 0; i < ${LAMPS}; i++) {
        vec4 lamp = uLamps[i];
        if (lamp.w <= 0.) continue;
        vec3 to = lamp.xyz - p;
        float d = length(to);
        float facing = clamp(dot(n, to / max(d, 1e-3)) * .7 + .3, 0., 1.);
        pool = max(pool, lamp.w * (1. - smoothstep(.15, 3.2, d)) * facing * (solid + sea + hills));
        vec4 screen = uLampScreen[i];
        float r = length((vUv - screen.xy) * uRes) / max(screen.w, 1.);
        halo = max(halo, screen.z * (exp(-r * r * 3.) * .4 + exp(-r * r * 900.)));
        // The light's broken path on the water, straight down from it.
        vec2 off = (vUv - screen.xy) * uRes / max(screen.w, 1.);
        column = max(column, screen.z * sea * exp(-off.x * off.x * 30.) * (1. - smoothstep(-.3, 0., off.y)) * smoothstep(-6., -1., off.y));
        rainLight = max(rainLight, screen.z * (1. - smoothstep(.15, 1.5, r)));
      }
      value = max(value, pool * .9);
      float hatchA = pencilLine(q, .95, spacing * 1.1, value, 1.3);
      float hatchB = pencilLine(q, -.62, spacing * 1.5, value, 4.1);
      float rubbed = smoothstep(.55, .95, value);
      float tone = rubbed * .85 + (1. - rubbed) * (smoothstep(.12, .5, value) * hatchA * .55 + smoothstep(.3, .7, value) * hatchB * .3);
      // Faint chalk contours so the forms stay legible in the dark, stronger where light falls.
      float line = (edge.x * (uNightLine + .55 * value) + edge.y * (.25 * uNightLine + .12 * value) + second * .05) * faint;
      deposit = clamp(tone * (solid + sea * .9 + hills * .5) + line, 0., 1.);
      if (sea > .5) {
        // Moonlit swell: a few chalk strokes, and the lamp's path broken by them.
        float stroke = seaStroke(p);
        // The moon's own broken path down the middle of the bay, and a faint swell everywhere else.
        float moonPath = exp(-pow((vUv.x - .62) * 3.2, 2.)) * smoothstep(.0, .6, vUv.y);
        float moon = .3 + .2 * smoothstep(.35, .8, hash(floor(p.xz * vec2(.35, 1.1)))) + .45 * moonPath;
        deposit = max(deposit, stroke * (moon + .5 * value + .85 * column));
        deposit = max(deposit, seaStroke(p * vec3(1.7, 1., 2.3) + 11.) * .2 * (1. + moonPath));
      }
      if (!drawn) deposit = smoothstep(.32, .75, lit) * b.a * .9;
      deposit = max(deposit, halo * (.6 + .4 * grain));
      deposit = max(deposit, rain(gl_FragCoord.xy) * rainLight * uRain * .9);
      deposit *= .78 + .22 * grain;
    }
    // Where the footer's own words sit, the drawing goes faint under them, feathered so no edge shows:
    // the credit keeps its contrast over the strokes, the moon's path and the reflections.
    if (uQuiet.z > uQuiet.x) {
      vec2 outside = max(max(uQuiet.xy - vUv, vUv - uQuiet.zw), 0.) * uRes / uPx;
      float quiet = (1. - smoothstep(4., 34., outside.x)) * (1. - smoothstep(4., 22., outside.y));
      deposit = min(deposit, mix(1., mix(.24, .2, step(.5, uDark)), quiet));
    }
    float ink = mix(.15, .9, step(.5, uDark));
    gl_FragColor = vec4(vec3(ink) * deposit, deposit);
  }
`;

const structureFragment = /* glsl */ `
  #define NORMAL
  uniform float uId;
  varying float vStructureDepth;
  #if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
    varying vec3 vViewPosition;
  #endif
  #include <common>
  #include <normal_pars_fragment>
  void main() {
    #include <normal_fragment_begin>
    gl_FragColor = vec4(normal.xy, uId, vStructureDepth);
  }
`;

// Objects are told apart by a number from 1 to 2047, which a half float holds exactly; the sea is
// -1 and the far hills' relief -2.
const objectId = (id) => ((Math.imul((id * 31 + 1) | 0, 2654435761) >>> 0) % 2047) + 1;

export function createGraphite(renderer, scene, { seaMaterial = null } = {}) {
  let plate = null;
  const groups = new WeakMap();
  const beauty = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const structure = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
  });
  const structureMaterial = new THREE.ShaderMaterial({
    name: "Coast structure",
    uniforms: { uId: { value: 0 } },
    vertexShader: THREE.ShaderLib.normal.vertexShader
      .replace("void main() {", "varying float vStructureDepth;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\n\tvStructureDepth = -mvPosition.z;"),
    fragmentShader: structureFragment,
    side: THREE.DoubleSide,
    defines: { DOUBLE_SIDED: "" },
  });
  structureMaterial.onBeforeRender = (_r, _s, _c, _g, object) => {
    const source = object.material;
    let id = objectId(object.id);
    if (seaMaterial && source === seaMaterial) id = -1;
    else if (object.name === "SourceDepthRelief") id = -2;
    else if (plate) {
      // A half float represents these integers exactly. Keep seven bits for the separate
      // objects within each family, so two buildings drawn in the same ink still meet.
      if (!groups.has(source)) groups.set(source, plate.group(source.name || object.name || ""));
      id = groups.get(source) * 128 + (id % 127) + 1;
    }
    structureMaterial.uniforms.uId.value = id;
    structureMaterial.uniformsNeedUpdate = true;
  };
  const lamps = Array.from({ length: LAMPS }, () => new THREE.Vector4());
  const lampScreen = Array.from({ length: LAMPS }, () => new THREE.Vector4());
  const material = new THREE.ShaderMaterial({
    name: "Graphite noir coast",
    uniforms: {
      tBeauty: { value: beauty.texture },
      tStructure: { value: structure.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uFrustum: { value: new THREE.Vector4() },
      uWorld: { value: new THREE.Matrix4() },
      uPPU: { value: 1 },
      uPx: { value: 1 },
      uExposure: { value: 1 },
      uDark: { value: 0 },
      uMist: { value: new THREE.Vector3(0, 40, 70) },
      uTime: { value: 0 },
      uLamps: { value: lamps },
      uLampScreen: { value: lampScreen },
      uRain: { value: 0 },
      uTone: { value: new THREE.Vector4(0.56, 0.95, 0.4, 0.82) },
      uKey: { value: new THREE.Vector3(0, 1, 0) },
      uInk: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
      uStored: { value: new THREE.Vector3() },
      uNightLine: { value: 0.2 },
      uQuiet: { value: new THREE.Vector4() },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  const hidden = [];
  const size = new THREE.Vector2();
  const point = new THREE.Vector3();
  let lampList = [];
  let rainSize = 90;
  const u = material.uniforms;
  // The footer's credit and its Back to top link: the extent of their text relative to the canvas,
  // read now and then (it moves with layout, not with scrolling).
  const canvas = renderer.domElement;
  const words = canvas.closest?.("footer")?.querySelector(":scope > .container") ?? null;
  let quietAge = Infinity;
  function measureQuiet() {
    quietAge = 0;
    const box = canvas.getBoundingClientRect();
    if (!words || !box.width || !box.height) return u.uQuiet.value.set(0, 0, 0, 0);
    const range = document.createRange();
    range.selectNodeContents(words);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) return u.uQuiet.value.set(0, 0, 0, 0);
    const left = Math.min(...rects.map((r) => r.left)),
      right = Math.max(...rects.map((r) => r.right)),
      top = Math.min(...rects.map((r) => r.top)),
      bottom = Math.max(...rects.map((r) => r.bottom));
    u.uQuiet.value.set(
      (left - box.left) / box.width,
      1 - (bottom - box.top) / box.height,
      (right - box.left) / box.width,
      1 - (top - box.top) / box.height
    );
  }

  function drawStructure(camera) {
    scene.traverse((object) => {
      if (!object.visible) return;
      const m = object.material;
      const skip =
        object.isPoints ||
        object.isLine ||
        object.isSprite ||
        object.isLight === true ||
        (object.isMesh && m && !Array.isArray(m) && m !== seaMaterial && (m.transparent || m.visible === false || m.colorWrite === false));
      if (skip && !object.isLight) {
        object.visible = false;
        hidden.push(object);
      }
    });
    const override = scene.overrideMaterial,
      fog = scene.fog,
      autoUpdate = renderer.shadowMap.autoUpdate;
    scene.overrideMaterial = structureMaterial;
    scene.fog = null;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(structure);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
    } finally {
      scene.overrideMaterial = override;
      scene.fog = fog;
      renderer.shadowMap.autoUpdate = autoUpdate;
      for (const object of hidden) object.visible = true;
      hidden.length = 0;
    }
  }

  return {
    // `lamps`: up to four lights the night drawing is lit by, { x, y, z, power }.
    set({
      key = null,
      nightLine = 0.2,
      dark = 0,
      mist = [0, 40, 70],
      lamps: nextLamps = [],
      rain = 0,
      rainRadius = 90,
      plate: nextPlate = null,
    } = {}) {
      if (plate?.look !== nextPlate?.look) {
        material.fragmentShader = nextPlate?.shader ?? fragmentShader;
        material.name = nextPlate ? nextPlate.look + " coast" : "Graphite noir coast";
        material.needsUpdate = true;
        quietAge = Infinity;
      }
      plate = nextPlate;
      if (plate) plate.inks.forEach((rgb, i) => u.uInk.value[i].fromArray(rgb));
      if (plate?.stored) u.uStored.value.fromArray(plate.stored);
      if (key) u.uKey.value.fromArray(key).normalize();
      u.uDark.value = dark;
      u.uNightLine.value = nightLine;
      u.uMist.value.set(...mist);
      u.uRain.value = rain;
      lampList = nextLamps.slice(0, LAMPS);
      rainSize = rainRadius;
    },
    resize() {
      renderer.getDrawingBufferSize(size);
      beauty.setSize(size.x, size.y);
      structure.setSize(size.x, size.y);
      u.uRes.value.copy(size);
      u.uPx.value = renderer.getPixelRatio();
      measureQuiet();
    },
    render(camera, time = 0) {
      renderer.getDrawingBufferSize(size);
      if (size.x !== beauty.width || size.y !== beauty.height) this.resize();
      camera.updateMatrixWorld();
      u.uFrustum.value.set(camera.left, camera.bottom, camera.right, camera.top);
      u.uWorld.value.copy(camera.matrixWorld);
      u.uPPU.value = size.x / (camera.right - camera.left);
      u.uExposure.value = renderer.toneMappingExposure;
      u.uTime.value = time;
      if (++quietAge > 30) measureQuiet();
      for (let i = 0; i < LAMPS; i++) {
        const lamp = lampList[i];
        if (!lamp) {
          lamps[i].set(0, 0, 0, 0);
          lampScreen[i].set(0, 0, 0, 1);
          continue;
        }
        lamps[i].set(lamp.x, lamp.y, lamp.z, lamp.power);
        point.set(lamp.x, lamp.y, lamp.z).project(camera);
        lampScreen[i].set((point.x + 1) / 2, (point.y + 1) / 2, lamp.halo ?? lamp.power, (lamp.radius ?? rainSize) * u.uPx.value);
      }
      const clear = renderer.getClearAlpha();
      renderer.setRenderTarget(beauty);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      drawStructure(camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0, clear);
      quad.render(renderer);
    },
    evidence() {
      return {
        look: plate?.look ?? "pencil",
        dark: u.uDark.value,
        mist: u.uMist.value.x,
        rain: u.uRain.value,
        lamps: lampList.length,
        quiet: u.uQuiet.value.toArray().map((v) => Math.round(v * 1000) / 1000),
        width: beauty.width,
        height: beauty.height,
      };
    },
    dispose() {
      beauty.dispose();
      structure.dispose();
      structureMaterial.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}
