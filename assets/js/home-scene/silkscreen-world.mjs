import * as THREE from "../three.module.min.js";
import { FullScreenQuad } from "../vendor/three-r164/postprocessing/Pass.js";

// Silkscreen: the house drawn the way a screen-printed travel poster draws a place (the seventh look,
// asked for by Sirui on December 7, 2026; docs/look-worlds.md section 3). The craft, not any one
// poster: warm paper, five flat inks pulled one after another, large shapes anyone can name, no
// outline drawn round them (the dark ink only cuts an edge where one form stands in front of
// another), speckle where the ink was dry, and the picture breaking up into bare paper toward its
// edges instead of ending at a rectangle. No gradient, no glow, no soft shadow: a shadow is another
// flat ink.
//
// Every pixel is one of six colours: the paper or one of the hour's five inks. Which ink a surface
// takes comes from its own colour (the structure's albedo) and whether the light reaches it:
//
//   light   the brightest ink: sand or peach by day, the lamp yellow by night; lit things and lamps
//   green   the plants' ink
//   accent  warm wood, terracotta, the hearth's red
//   cool    the sea, the sky's band, and every shadow on a pale surface
//   dark    the ink that carries the small sharp things: edges, figures, deep shade
//
// A pale surface in full light is not printed at all: it is the paper. So the house's lit walls,
// most of the sky and the margins are bare sheet, as in the posters.
//
// Everything that varies is fixed to the sheet (the paper), never to time, so a still view is
// perfectly still and nothing boils.

const hex = (value) => [0, 2, 4].map((i) => parseInt(value.slice(1 + i, 3 + i), 16) / 255);
export const SILK_PAPER = "#f3eee3";
// The hour's inks, chosen from the house's own light at that hour (display sRGB): light, green,
// accent, cool, dark; and `sky`, how much of the sky above the horizon band is laid in the cool ink
// (0 bare paper, 1 the whole sky).
const NIGHT = { name: "night", inks: ["#f4c95f", "#2f4a4b", "#6a3f5e", "#2e375c", "#13141f"], sky: 1 };
export const SILK_HOURS = Object.freeze([
  { at: 0, ...NIGHT },
  { at: 330, ...NIGHT },
  { at: 420, name: "dawn", inks: ["#f2b89c", "#7c8f7b", "#cf7f74", "#7a84a8", "#262a3a"], sky: 0.35 },
  { at: 600, name: "morning", inks: ["#efbd96", "#8fa483", "#d58468", "#6f8899", "#22303a"], sky: 0 },
  { at: 780, name: "noon", inks: ["#e6cc98", "#5e7b4e", "#c4663f", "#86b2c8", "#1d2b36"], sky: 0 },
  { at: 930, name: "afternoon", inks: ["#e4a64f", "#4f7356", "#bd5a3b", "#3f7b80", "#262229"], sky: 0 },
  { at: 1035, name: "dusk", inks: ["#f0a96a", "#4b5f56", "#b55a5f", "#5b5e8c", "#221d2c"], sky: 0.25 },
  { at: 1140, name: "evening", inks: ["#f2c25a", "#3a5254", "#7d4a66", "#3c4573", "#181727"], sky: 0.85 },
  { at: 1290, ...NIGHT },
]);

// The inks at a minute of the day. Between two hours each ink moves from one to the next, so the
// screen still holds only six colours at any moment.
export function silkInksAt(minute = 780) {
  const m = ((Number(minute) % 1440) + 1440) % 1440;
  let next = SILK_HOURS.findIndex((hour) => hour.at > m);
  if (next < 0) next = SILK_HOURS.length;
  const a = SILK_HOURS[next - 1],
    b = SILK_HOURS[next % SILK_HOURS.length],
    span = (next < SILK_HOURS.length ? b.at : 1440) - a.at,
    t = span > 0 ? (m - a.at) / span : 0;
  const inks = a.inks.map((ink, i) => hex(ink).map((value, c) => value + (hex(b.inks[i])[c] - value) * t));
  return { name: t < 0.5 ? a.name : b.name, paper: hex(SILK_PAPER), inks, sky: a.sky + (b.sky - a.sky) * t };
}

// One screen is laid every PULL_MS when the look arrives (docs/look-worlds.md: "one ink at a time,
// lightest first, the outline last").
export const PULL_MS = 240;

export function createSilkscreenDrawing(uniforms) {
  const own = {
    silkPaper: { value: new THREE.Vector3(...hex(SILK_PAPER)) },
    silkInks: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) },
    silkSky: { value: 0 },
    // How many screens have been pulled: 0 to 5, lightest ink first and the dark ink last.
    silkPull: { value: 5 },
  };
  let pulledFrom = null;
  const material = new THREE.ShaderMaterial({
    name: "Silkscreen · five flat inks on paper",
    uniforms: { ...uniforms, ...own },
    vertexShader: /* glsl */ `
      varying vec2 sheet;
      void main() { sheet = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tStructure, tAlbedo, tDiffuse;
      uniform vec2 printResolution;
      uniform vec4 printCamera, printSea, printDay;
      uniform vec3 printHorizon;
      uniform float printDive, printWave, printNight, toneMappingExposure;
      uniform mat4 printWorld;
      uniform vec3 silkPaper;
      uniform vec3 silkInks[5];
      uniform float silkSky, silkPull;
      varying vec2 sheet;

      const int LIGHT = 0, GREEN = 1, ACCENT = 2, COOL = 3, DARK = 4, PAPER = 5;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { return .55 * vnoise(p) + .3 * vnoise(p * 2.03 + 7.1) + .15 * vnoise(p * 4.1 + 3.7); }
      vec3 placed(vec2 uv, float z) {
        vec2 onLens = (uv - .5) * printResolution * printCamera.w;
        return vec3(onLens * mix(1., z, printCamera.z), -z);
      }
      // Björn Ottosson's OKLab, for a surface's own lightness, chroma and hue.
      vec3 oklab(vec3 c) {
        vec3 lms = mat3(.4122214708, .2119034982, .0883024619, .5363325363, .6806995451, .2817188376, .0514459929, .1073969566, .6299787005) * c;
        lms = pow(max(lms, 0.), vec3(1. / 3.));
        return mat3(.2104542553, 1.9779984951, .0259040371, .793617785, -2.428592205, .7827717662, -.0040720468, .4505937099, -.808675766) * lms;
      }
      vec3 ink(int i) {
        if (i == PAPER) return silkPaper;
        if (i == LIGHT) return silkInks[0];
        if (i == GREEN) return silkInks[1];
        if (i == ACCENT) return silkInks[2];
        if (i == COOL) return silkInks[3];
        return silkInks[4];
      }

      // Which ink a surface takes, from its own colour and whether the light reaches it. Pale things in
      // full light are the bare paper; sandstone and sand take the light ink and, in shade, the accent;
      // wood and terracotta the accent; plants the green, and the dark ink in deep shade; whatever is
      // dark of itself takes the dark ink. A shadow is never a darker copy of a colour: it is the next
      // ink.
      int surfaceInk(vec3 linear, bool lit, float night) {
        vec3 lab = oklab(linear);
        float L = lab.x;
        float chroma = length(lab.yz);
        float hue = mod(degrees(atan(lab.z, lab.y)) + 360., 360.);
        bool green = chroma > .03 && hue > 95. && hue < 175.;
        bool warm = chroma > .022 && hue > 18. && hue < 95.;
        bool blue = chroma > .04 && hue > 190. && hue < 280.;
        // At night the land is one silhouette against the cool sky and sea: plants in the green, the
        // pale stone and sand in the accent, the rest in the dark ink; only lamplight takes the light ink.
        if (night > .5) {
          if (lit) return L > .25 ? LIGHT : DARK;
          if (green) return L > .3 ? GREEN : DARK;
          return L > .45 ? ACCENT : DARK;
        }
        if (L < .27) return DARK;
        if (lit) {
          if (green) return GREEN;
          if (blue) return COOL;
          if (warm) return L > .6 ? LIGHT : ACCENT;
          return L > .74 ? PAPER : L > .5 ? LIGHT : COOL;
        }
        if (green) return L > .45 ? GREEN : DARK;
        if (blue) return COOL;
        if (warm) return L > .5 ? ACCENT : DARK;
        return L > .55 ? COOL : DARK;
      }

      // The structure target holds opaque surfaces and sky. It cannot see through
      // the water film to the moving kelp. Separate the inks from the light
      // reaching the swimmer instead. Distant blades lose yellow first.
      int reefInk(vec3 light) {
        float sun = clamp(printDay.x, 0., 1.);
        vec3 dye = sqrt(light / (light + mix(.018, .115, sun)));
        float tone = dot(dye, vec3(.2126, .7152, .0722));
        float blue = dye.g - dye.r;
        float deep = smoothstep(1., 8., printDive);
        // A blue sky turns almost white above the evening swell. Save the
        // lamp ink for the narrow line of warm reflections on the crest.
        float dusk = (1. - sun) * (1. - smoothstep(.1, .65, printDive));
        if (tone > 1. - .46 * dusk && blue < .16) return dye.r - dye.b > .025 ? LIGHT : DARK;
        if (tone < .56 * dusk && blue > .09) return COOL;

        // Through a long column of water the blades lose yellow. The sand
        // and silver fish below them still return more blue than the leaves.
        float gold = dye.g - dye.b + .1 * (1. - sun) + .09 * deep;
        if (blue > .26 && tone > mix(.63, .74, sun) + .19 * (1. - smoothstep(.1, .8, printDive)) - .12 * deep) return LIGHT;
        if (gold > .053) {
          if (blue > .55 - .15 * deep) return tone > .45 ? COOL : DARK;
          if (tone > mix(.658, .711, sun)) return LIGHT;
          if (gold > .233 && tone > .61) return ACCENT;
          if (tone < .52 - .19 * deep) return DARK;
          return GREEN;
        }
        if (tone > mix(.78, .88, sun)) return PAPER;
        if (blue < .16 && tone > mix(.54, .69, sun)) return sun > .5 ? PAPER : DARK;
        return tone < .45 ? DARK : COOL;
      }

      int coastInk(vec2 at, vec2 frag, float scale, vec2 px, vec3 light) {
        vec4 shape = texture2D(tStructure, at);
        vec4 coat = texture2D(tAlbedo, at);
        vec3 hdr = light * toneMappingExposure;
        float bright = dot(hdr, vec3(.2126, .7152, .0722));
        vec3 here = (printWorld * vec4(placed(at, shape.w), 1.)).xyz;
        vec3 ray = normalize(mat3(printWorld) * placed(at, 1.));
        vec3 eye = printWorld[3].xyz;
        float sun = clamp(printDay.x, 0., 1.);
        float night = clamp(printNight, 0., 1.) * (1. - sun);
        bool sky = shape.z < .5;
        int chosen = PAPER;
        bool fineInk = false;
        float depth = sky ? 1e5 : shape.w;

        if (!sky) {
          float bits = floor(coat.a * 255. + .5);
          float kind = floor(bits / 64.);
          float open = mod(floor(bits / 32.), 2.);
          float key = mod(bits, 32.) / 31.;
          vec3 linear = kind > 2.5 ? hdr / (hdr + .35) : coat.rgb * coat.rgb;
          // Light: under the open sky, where the key light reaches; in a room, what the frame shows lit.
          bool lit = open > .5 ? key > .5 : bright > .11;
          // At night what the lamps light is printed in the lamp ink: windows, a room seen from outside.
          if (night > .5) lit = bright > .2;
          bool figure = kind > 1.5 && kind < 2.5;
          // Give a nearby figure the flat colours of the daylight plate. Otherwise a
          // shaded face, both hands and the chair all print as a single dark shape.
          chosen = surfaceInk(linear, lit || figure, night);
          if (kind > .5 && kind < 1.5) chosen = LIGHT;
          if (figure) {
            // Close the plate with distance, dark fabric first. At night only
            // surfaces facing a lamp pick up the light ink.
            float closePlate = 1. - smoothstep(3.5, 7., shape.w);
            if (night > .5) chosen = bright * closePlate > .052 ? LIGHT : DARK;
            else {
              float value = dot(linear, vec3(.2126, .7152, .0722));
              if (value * closePlate <= .022) chosen = DARK;
              fineInk = value < .14 && closePlate > .5;
            }
          }
          // The sky dome, the far sea and the hills behind are drawn by the scene with no colour of their
          // own (kind 3): what is blue there is the sky, and the sky is paper; the land behind is one flat
          // shape in the cool ink, as a poster lays in a far range of hills.
          if (kind > 2.5 && shape.w > 200.) {
            vec3 seen = oklab(hdr / max(max(hdr.r, hdr.g), max(hdr.b, 1e-4)));
            float hue = mod(degrees(atan(seen.z, seen.y)) + 360., 360.);
            if (hue > 185. && hue < 290. && length(seen.yz) > .02) sky = true;
            else chosen = night > .5 ? DARK : COOL;
          }
          // Beyond the land a poster leaves the distance out.
          if (shape.w + 400. * (vnoise(vec2(frag.x * .003, 7.)) - .5) > 2600.) sky = true;
        }
        if (sky) {
          chosen = PAPER;
          depth = 1e5;
          // The sky: bare paper by day, with a low band of the light ink along the horizon and a few
          // flat clouds; toward night the cool ink fills it from the top.
          float lift = (printHorizon.x - at.y) * -1.; // sheet heights above the horizon
          float above = lift / max(printHorizon.y, 1e-3);
          float az = atan(ray.x, -ray.z);
          float el = asin(clamp(ray.y, -1., 1.));
          float band = .055 + .02 * (vnoise(vec2(az * 9., 1.)) - .5);
          if (el > 0. && el < band) chosen = LIGHT;
          float cloud = fbm(vec2(az * 3.2, el * 15.)) - .68 + .25 * smoothstep(.06, .25, el) * 0.;
          float cloudBody = smoothstep(.08, .5, el) * (1. - smoothstep(.5, .7, el));
          if (cloud * cloudBody > .015 && silkSky < .6) chosen = LIGHT;
          if (silkSky > 0. && el > mix(.6, band, smoothstep(0., .8, silkSky)) + .04 * (vnoise(vec2(az * 6., 3.)) - .5)) chosen = COOL;
          if (silkSky > .6 && cloud * cloudBody > .03) chosen = DARK;
          // The moon, a disc of paper, at night.
        }

        // The sea: the cool ink on its true plane, with loose horizontal dashes of paper and of the
        // light ink where the light lies on it, thinning to bare paper at the horizon.
        // 2050 is the swimmer after the displaced ocean's depth test.
        if (shape.z != 2050. && printSea.w > .5 && eye.y > printSea.x && ray.y < -.0002) {
          float t = (printSea.x - eye.y) / ray.y;
          if (t * dot(ray, -printWorld[2].xyz) < depth - .02) {
            vec3 p = eye + t * ray;
            depth = t;
            chosen = COOL;
            // Dashes keep about the same size on the sheet: their rows widen with distance.
            float rowH = .22 + t * .0042;
            float row = floor(p.z / rowH);
            float along = p.x / (rowH * 16.);
            float dash = vnoise(vec2(along, row * 1.37)) * step(.35, fract(p.z / rowH));
            float glint = smoothstep(200., 900., t);
            if (dash > .82 - .2 * glint) chosen = night > .5 ? LIGHT : PAPER;
            if (t > 1500. + 500. * vnoise(vec2(p.x * .002, 2.))) chosen = night > .5 ? COOL : PAPER;
          }
        }

        // The dark ink cuts an edge only where one form stands in front of another.
        float line = 0.;
        if (shape.z > .5) {
          vec2 taps[4] = vec2[4](vec2(1, 0), vec2(0, 1), vec2(-1, 0), vec2(0, -1));
          float reach = 1.5 * scale;
          vec4 centre = texture2D(tStructure, sheet);
          for (int i = 0; i < 4; i++) {
            vec4 other = texture2D(tStructure, sheet + taps[i] * reach * px);
            float gap = (other.z < .5 ? 1e5 : other.w) - centre.w;
            line = max(line, step(.12 + centre.w * .06, gap));
            // The spectacles and shirt have much the same value. The wire
            // is all edge, the shirt has room for a field of cool ink.
            if (fineInk && other.z != shape.z) line = 1.;
          }
          // Far forms are shapes without edges; a dry screen breaks the line here and there.
          line *= 1. - smoothstep(30., 90., centre.w);
          line *= step(.16, vnoise(frag * .07 + 13.));
        }
        return line > .5 ? DARK : chosen;
      }

      void main() {
        float scale = printResolution.y / 1080.;
        vec2 frag = gl_FragCoord.xy / scale; // the sheet, in pixels of a frame 1080 high
        vec2 sheetSize = printResolution / scale;
        vec2 px = 1. / printResolution;
        // A hand-cut edge: every fill is read a pixel or two off, by a field fixed to the paper.
        vec2 cut = (vec2(vnoise(frag * .09), vnoise(frag * .09 + 31.7)) - .5) * 3.2
                 + (vec2(vnoise(frag * .45 + 9.), vnoise(frag * .45 + 51.)) - .5) * 1.1;
        vec2 at = sheet + cut * px * scale;
        vec3 light = max(texture2D(tDiffuse, at).rgb, 0.);
        // As the displaced wave rises, pull the next plate from the foot of
        // the sheet. Keep each spot a single ink, including at the waterline.
        float seam = .1 + .8 * sheet.y + cut.x * .04;
        int chosen;
        if (printWave >= seam) chosen = reefInk(light);
        else chosen = coastInk(at, frag, scale, px, light);

        // Dry ink: flecks of paper in every fill, thicker where the squeegee ran light.
        if (chosen != PAPER) {
          float dry = smoothstep(.55, .9, vnoise(frag * .012 + 4.));
          float fleck = hash(floor(frag * .8));
          if (fleck > .985 - .06 * dry) chosen = PAPER;
        }

        // The picture breaks up into bare paper toward its edges: a dry edge on the sides and top, and
        // loose horizontal dashes along the foot.
        float edge = min(min(frag.x, sheetSize.x - frag.x), sheetSize.y - frag.y);
        float ragged = 26. + 70. * fbm(frag * .006 + 2.);
        if (edge < ragged) chosen = PAPER;
        float footBand = 50. + 70. * fbm(vec2(frag.x * .004, 5.));
        if (frag.y < footBand) {
          float streak = vnoise(vec2(frag.x * .018, frag.y * .32));
          if (streak > frag.y / footBand) chosen = PAPER;
        }

        // While the look arrives, an ink not yet pulled leaves its paper bare.
        int rank = chosen == LIGHT ? 0 : chosen == COOL ? 1 : chosen == GREEN ? 2 : chosen == ACCENT ? 3 : 4;
        if (chosen != PAPER && float(rank) >= silkPull) chosen = PAPER;

        gl_FragColor = vec4(ink(chosen), 1.);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  return {
    // The flame is drawn over the print. Use the same ink vectors as the sheet,
    // including the hour between two swatches.
    hearthInks: [own.silkInks.value[0], own.silkInks.value[2], own.silkPaper.value],
    // Each frame: the hour's inks, and how far the print has been pulled. A still view (reduced or
    // paused motion) is printed whole at once.
    setHour(minute, still = true) {
      const { inks, sky } = silkInksAt(minute);
      inks.forEach((value, i) => own.silkInks.value[i].set(...value));
      own.silkSky.value = sky;
      const now = performance.now();
      pulledFrom ??= now;
      own.silkPull.value = still ? 5 : Math.min(5, (now - pulledFrom) / PULL_MS);
    },
    // The look was chosen again: pull the print again.
    restart() {
      pulledFrom = null;
    },
    render: (renderer) => quad.render(renderer),
    dispose() {
      material.dispose();
      quad.dispose();
    },
  };
}
