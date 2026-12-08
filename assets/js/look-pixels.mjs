// The Style chooser's pictures (assets/js/site-media.mjs): one small pixel picture per look, all of
// the same view, so the only thing that changes from stop to stop is how the world is rendered.
// Everything here is drawn in code from the one label map below; nothing is downloaded and nothing is
// copied from anyone's sprites.
//
// The view is his house seen from the sea. It sits in a notch in the sandstone face, not on top of the
// cliff, and from the sea north is on the left (docs/house/sea-front-massing.md): the gym deep under
// its low rock shelf, the living room's tall glass under the arched lunette in the middle, the study's
// tall glass under the south canopy. The terrace and the pool are in front, rock above it all, the
// clifftop garden and a palm on top, the beach, its rocks and the sea below. At 27 pixels the lunette
// has to carry the picture, so it is drawn larger than life and everything else is simplified.
//
// A picture is 27 pixels tall and as wide as the chooser's window allows, shown four times larger with
// `image-rendering: pixelated`, so every pixel is a crisp 4 x 4 CSS px square (8 x 8 on a 2x screen).
// The house is anchored to the right edge: a narrower window loses the north headland on the left,
// never the house.
//
// To give a new look its picture, add one entry to `lookPictures`: its id (the same id as in
// window.siteArt.worlds, assets/js/theme.js), and a `draw(view)` that returns a picture for that view.
// Draw from the labels (view.at), not from the pixels of another look, and keep to the look's own law
// (docs/look-worlds.md). While the look is not built yet, give it a `name` and `live: false`: the live
// chooser shows only looks that are in window.siteArt.worlds, and the proof sheet shows every entry.
// When the look is built and added to that list, drop its `name` and `live: false` here: the slider
// gains a detent by itself. test/look-pixels.test.mjs checks each picture's size, its law, and that no
// two looks are alike; add the new look's law there too.

// Labels, one character per pixel:
//   . sky    o sun    - cloud    v a gull
//   ~ sea    ^ a glint on the water    * foam    s sand
//   # sandstone in sun    % sandstone in shade    : a bed line in the stone
//   g grass    | palm trunk    T palm fronds and the garden's trees
//   A the lunette's glass, which holds the sky    G glass    L a lit room    _ frames and mullions
//   W the terrace's pale stone    w its shaded front    P the pool    p someone on the terrace
// Every look also knows three labels this view does not use: = a far headland, c a sea cave, d a door.
// Edit the rows by hand. Every row stays as wide as the first (the test checks it), SCENE.sun stays on
// the o pixels, SCENE.horizon is the first row of sea and SCENE.skyLine the lowest row of sky.
const ROWS = [
  "...........................ooo..............................................################",
  "ggggggggggg...--..--......ooooo....v.v........................T.T.T........#################",
  "###########gg---------....ooooo.....v........................TTTTTTT......##################",
  "#############ggg..........ooooo..........TTT.................T..|..T.....###################",
  "################gg.........ooo..........TTTTT...................|........#######:::::::::###",
  "##################ggggggggggggggggggggggggggggggggggggggggggggggggggggggg###################",
  "##################################################%%%%________%%%%#####%%%%%%%%%%%##########",
  "###::::::::::###################################%%%___AAAAAAAA___%%%####________############",
  "###############################################%%__A_AAAAAAAAAA_A__%%###_GGG_GG_############",
  "###############################################%_AAA_AAAAAAAAAA_AAA_%###_GGG_GG_###::::::::#",
  "##############################################%%_AAA_AAAAAAAAAA_AAA_%%##_GGG_GG_############",
  "############################%%%%%%%%%%%%%%%%%#%_AAAA_AAAAAAAAAA_AAAA_%##_GGG_GG_############",
  "########:::::::::::::#########%%%%%%%%%%%%%%%##______________________###_GGG_GG_############",
  "##############################%%____________%##_GGGG_GGGG__GGGG_GGGG_###_LLL_GG_############",
  "##############################%%_GG_GGGG_GG_%##_GGGG_GGGG__GGGG_GGGG_###_LLL_LL_############",
  "##::::::::::##################%%_GG_GGGG_GG_%##_GGGG_GGGG__GGGG_GGGG_###_LLL_LL_###::::::::#",
  "##############################%%_GG_GLGG_GG_%##_GGGG_GLLG__GGLG_GGGG_#p#_LLL_LL_############",
  "##############################%%_GG_GLLG_GG_%##_GGGG_GLLG__GLLG_GGGG_#p#_LLL_LL_############",
  "############################gggggggggggggggggWWWWWWPPPPPPPPPPPPPPPPWWWWWWWWWWWWWW###########",
  "############################wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww###########",
  "######:::::::::::#########################################::::::::::::######################",
  "%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%",
  "sssss##ssssssssssssssssssss##ssssssssssss#sssssssssssss###ssssssssssssssssssssss##ssssss#sss",
  "ssss%%%%ssssssss%%ssssssss%%%%ssssssssss%%%sssssssssss%%%%%ssssss%%ssssssssssss%%%%ssss%%%ss",
  "*~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**~~*~~**",
  "~~~^~~~~~~~~~~~~~~~^~~~~~~~~^^~~~~~^~~~~~~~~~~~~~~~^~~~~~~~~^~~~~~~~~~~~~~~~^~~~~~~~~~~~~~^~",
  "~~~~~~~~~~~^~~~~~~~~~~~~~~~^~~^~~~~~~~~~~~~^~~~~~~~~~~~~~~~~~~~~~~~~^~~~~~~~~~~~~~~~^~~~~~~~",
];

export const SCENE = Object.freeze({
  width: ROWS[0].length,
  height: ROWS.length,
  horizon: 24,
  skyLine: 9,
  sun: Object.freeze({ x: 28.5, y: 2.5, r: 2.35 }),
  rows: ROWS,
});

// The window the chooser shows by default: 88 pixels, 352 CSS px at four times.
export const PICTURE_WIDTH = 88;

// A view of the scene `width` pixels wide, anchored to the right (the house) and to the top.
export function sceneView(width = PICTURE_WIDTH, { left = SCENE.width - width, top = 0, height = SCENE.height } = {}) {
  return {
    width,
    height,
    sx: (x) => x + left,
    sy: (y) => y + top,
    at(x, y) {
      const sx = Math.min(SCENE.width - 1, Math.max(0, x + left));
      const sy = Math.min(SCENE.height - 1, Math.max(0, y + top));
      return ROWS[sy][sx];
    },
  };
}

// ---- Drawing kit --------------------------------------------------------------------------------

function picture(width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}
function plot(pic, x, y, rgb) {
  const i = (y * pic.width + x) * 4;
  pic.data[i] = rgb[0];
  pic.data[i + 1] = rgb[1];
  pic.data[i + 2] = rgb[2];
  pic.data[i + 3] = 255;
}
function read(pic, x, y) {
  const i = (y * pic.width + x) * 4;
  return [pic.data[i], pic.data[i + 1], pic.data[i + 2]];
}
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const inks = (table) => Object.fromEntries(Object.entries(table).map(([name, value]) => [name, Array.isArray(value) ? value.map(rgb) : rgb(value)]));

// A 4 x 4 ordered dither, read in scene coordinates so a crop never shifts the pattern.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const threshold = (sx, sy) => (BAYER[(sy & 3) * 4 + (sx & 3)] + 0.5) / 16;
// Steps of a ramp, chosen between neighbours by the dither: the pixel way to make a gradient.
function ramp(steps, t, sx, sy) {
  const p = Math.min(1, Math.max(0, t)) * (steps.length - 1);
  const i = Math.min(steps.length - 2, Math.floor(p));
  return threshold(sx, sy) < p - i ? steps[i + 1] : steps[i];
}
// A fixed pseudo-random number per pixel.
export function hash(x, y, seed = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const sunDistance = (sx, sy) => Math.hypot(sx - SCENE.sun.x, sy - SCENE.sun.y);

// How near the viewer each label is. A pixel whose neighbour is farther back is on its shape's outer
// edge: that is where an inked outline goes.
const DEPTH = {
  ".": 0,
  o: 1,
  "-": 1,
  "=": 1,
  "~": 1,
  "^": 1,
  "*": 1,
  "#": 2,
  "%": 2,
  ":": 2,
  c: 1,
  g: 3,
  v: 3,
  "|": 4,
  T: 4,
  W: 4,
  w: 4,
  _: 4,
  G: 4,
  L: 4,
  d: 4,
  p: 5,
  P: 4,
  s: 1.5,
  A: 4,
};
function outerEdge(view, x, y) {
  const depth = DEPTH[view.at(x, y)];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx,
      ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= view.width || ny >= view.height) continue;
    if (DEPTH[view.at(nx, ny)] < depth) return true;
  }
  return false;
}
const above = (view, x, y) => (y > 0 ? view.at(x, y - 1) : ".");
const below = (view, x, y) => (y < view.height - 1 ? view.at(x, y + 1) : view.at(x, y));

// ---- Photoreal: full colour, a soft dithered sky, the warm lit window -----------------------------

const PHOTO = inks({
  sky: ["#5b98d3", "#7fb1de", "#a9cde9", "#d4e8f1"],
  glow: "#fbeec8",
  sunCore: "#fffbea",
  sunRim: "#ffdf8c",
  cloud: "#f8fafc",
  cloudShade: "#d3e0ea",
  gull: "#3b4650",
  far: "#8fa8b1",
  farShade: "#7b939e",
  sea: ["#5e93ba", "#3f76a3", "#295b86", "#1f4b72"],
  seaLight: "#88b4d1",
  glint: "#eef7fb",
  foam: "#f3f8f9",
  foamShade: "#cfe1e8",
  rock: "#d1a06a",
  rockLight: "#e2b883",
  rockShade: "#9c6c45",
  rockDark: "#7c5234",
  cave: "#2c211c",
  caveLight: "#4a3427",
  seam: "#ad7d4d",
  grass: "#78a24d",
  grassDark: "#5b8439",
  trunk: "#6f553a",
  frond: "#4c7d3e",
  frondLit: "#76a653",
  wall: "#f5f0e7",
  eave: "#ddd5c8",
  wallShade: "#c6beb1",
  roof: "#4a4643",
  glass: "#3d586c",
  glassSky: "#7c9db5",
  lit: "#ffbf5f",
  litCore: "#fff0c4",
  door: "#5c4434",
  person: "#2f3440",
  pool: "#3fbcc4",
  poolLight: "#8fe3df",
  sand: "#ead6ae",
  sandShade: "#d9c197",
  wetSand: "#c8ae86",
  lunette: "#9cbad0",
  lunetteLight: "#cadeea",
});

function photoreal(view) {
  const P = PHOTO,
    pic = picture(view.width, view.height),
    { horizon, skyLine, sun } = SCENE;
  for (let y = 0; y < view.height; y++)
    for (let x = 0; x < view.width; x++) {
      const sx = view.sx(x),
        sy = view.sy(y),
        label = view.at(x, y);
      let c;
      switch (label) {
        case "o":
          c = sunDistance(sx, sy) < sun.r - 1.2 ? P.sunCore : P.sunRim;
          break;
        case "-":
          c = below(view, x, y) !== "-" ? P.cloudShade : P.cloud;
          break;
        case "v":
          c = P.gull;
          break;
        case "=":
          c = threshold(sx, sy) < 0.25 + (sy - 13) * 0.12 ? P.farShade : P.far;
          break;
        case "~":
        case "^":
        case "*": {
          const t = (sy - horizon) / (SCENE.height - 1 - horizon);
          c = label === "^" ? P.glint : label === "*" ? (threshold(sx, sy) < 0.3 ? P.foamShade : P.foam) : ramp(P.sea, t, sx, sy);
          // The sun's path on the water.
          if (label === "~" && Math.abs(sx - sun.x) <= 2 - t && threshold(sx, sy) < 0.3) c = P.seaLight;
          break;
        }
        case "#":
          c = hash(sx, sy, 1) < 0.16 ? P.rockLight : hash(sx, sy, 2) < 0.08 ? P.seam : P.rock;
          break;
        case "%":
          c = hash(sx, sy, 3) < 0.18 ? P.rockDark : P.rockShade;
          break;
        case ":":
          c = P.seam;
          break;
        case "c":
          // Dark inside, a little light caught just under the arch.
          c = above(view, x, y) !== "c" && threshold(sx, sy) < 0.5 ? P.caveLight : P.cave;
          break;
        case "g":
          c = hash(sx, sy, 4) < 0.35 ? P.grassDark : P.grass;
          break;
        case "|":
          c = P.trunk;
          break;
        case "T":
          c = above(view, x, y) === "T" ? P.frond : P.frondLit;
          break;
        case "W":
          c = above(view, x, y) === "_" ? P.eave : P.wall;
          break;
        case "w":
          c = P.wallShade;
          break;
        case "_":
          c = P.roof;
          break;
        case "G":
          c = "GL".includes(above(view, x, y)) ? P.glass : P.glassSky;
          break;
        case "L":
          c = view.at(x - 1, y) === "L" && view.at(x + 1, y) === "L" ? P.litCore : P.lit;
          break;
        case "d":
          c = P.door;
          break;
        case "p":
          c = P.person;
          break;
        case "A":
          // The lunette's glass holds the sky.
          c = threshold(sx, sy) < 0.3 ? P.lunetteLight : P.lunette;
          break;
        case "P":
          c = threshold(sx, sy) < 0.35 ? P.poolLight : P.pool;
          break;
        case "s":
          // Dry sand catches the light; the row the sea reaches is darker and wet.
          c = below(view, x, y) === "~" || below(view, x, y) === "*" ? P.wetSand : hash(sx, sy, 6) < 0.18 ? P.sandShade : P.sand;
          break;
        default: {
          // Sky: four blues dithered from the zenith to the haze at the horizon, warmed around the sun.
          c = ramp(P.sky, sy / skyLine, sx, sy);
          const d = sunDistance(sx, sy) - sun.r;
          if (d < 4 && threshold(sx, sy) < (1 - d / 4) * 0.7) c = P.glow;
        }
      }
      plot(pic, x, y, c);
    }
  return pic;
}

// ---- Cosmic cel (to become Halftone): flat loud inks, dots for shadow, one plate off register ------

const HALF = inks({
  paper: "#fbf1dc",
  ink: "#1b1521",
  sky: "#35c4e6",
  skyDot: "#2a63d6",
  sun: "#ffd63c",
  far: "#6d7fe8",
  sea: "#2a5fd8",
  seaDot: "#152f86",
  rock: "#ff8b3e",
  rockShade: "#e2335e",
  grass: "#4fc256",
  trunk: "#9c3b2b",
  wall: "#fbf1dc",
  glass: "#1f3a94",
  lit: "#ffd63c",
  door: "#e2335e",
  pool: "#3fe0c8",
});

function halftone(view) {
  const P = HALF,
    pic = picture(view.width, view.height),
    { horizon } = SCENE;
  // Dots that grow with darkness: a quarter of the grid, then half.
  const dots = (level, sx, sy) => (level >= 2 ? (sx + sy) % 2 === 0 : level === 1 ? sx % 2 === 0 && sy % 2 === 0 : false);
  // The colour plates are printed one pixel right of the key (ink) plate.
  function plate(label, sx, sy) {
    switch (label) {
      case "o":
        return P.sun;
      case "-":
      case "^":
      case "*":
        return P.paper;
      case "v":
      case "_":
      case "p":
      case "c":
        return P.ink;
      case "=":
        return P.far;
      case "~":
        return dots(sy >= horizon + 2 ? 1 : 0, sx, sy) ? P.seaDot : P.sea;
      case "#":
      case ":":
        return P.rock;
      case "%":
        return P.rockShade;
      case "g":
      case "T":
        return P.grass;
      case "|":
        return P.trunk;
      case "W":
        return P.wall;
      case "w":
        return dots(2, sx, sy) ? P.skyDot : P.wall;
      case "G":
        return P.glass;
      case "L":
        return P.lit;
      case "d":
        return P.door;
      case "A":
        return P.sky;
      case "P":
        return P.pool;
      case "s":
        return dots(1, sx, sy) ? P.rock : P.paper;
      default:
        return dots(sy < 3 ? 2 : sy < 7 ? 1 : 0, sx, sy) ? P.skyDot : P.sky;
    }
  }
  for (let y = 0; y < view.height; y++)
    for (let x = 0; x < view.width; x++) {
      const sx = view.sx(x),
        sy = view.sy(y);
      const label = view.at(x, y);
      // The key plate: outer edges are inked where they really are.
      const key = outerEdge(view, x, y) && label !== "=";
      plot(pic, x, y, key ? P.ink : plate(view.at(x - 1, y), sx - 1, sy));
    }
  return pic;
}

// ---- Field notes (to become Silkscreen): muted flat colour inside a thin ink line ----------------

const FIELD = inks({
  ink: "#3b3a32",
  sky: "#dfe4d8",
  sun: "#e2bf78",
  cloud: "#f0ede1",
  far: "#a8b4aa",
  sea: "#82a09c",
  wave: "#5f7f7b",
  glint: "#ecebdf",
  rock: "#c9aa86",
  rockShade: "#a88b6c",
  grass: "#90a36e",
  trunk: "#6c5943",
  frond: "#7a9160",
  wall: "#f1ece0",
  wallShade: "#d3cab8",
  glass: "#77878b",
  lit: "#e0b464",
  door: "#7a6650",
  speck: "#cfd5c8",
  cave: "#5d5347",
  pool: "#9fcac1",
  sand: "#e6d8b8",
  lunette: "#b3c4c2",
});

function fieldNotes(view) {
  const P = FIELD,
    pic = picture(view.width, view.height),
    { horizon } = SCENE;
  for (let y = 0; y < view.height; y++)
    for (let x = 0; x < view.width; x++) {
      const sx = view.sx(x),
        sy = view.sy(y),
        label = view.at(x, y);
      let c;
      switch (label) {
        case "o":
          c = P.sun;
          break;
        case "-":
          c = P.cloud;
          break;
        case "v":
        case "_":
        case "p":
          c = P.ink;
          break;
        case "=":
          c = P.far;
          break;
        case "~":
          // Short drawn wave marks, a few to a row.
          c = (sy - horizon) % 3 === 1 && (sx + sy * 5) % 11 < 2 ? P.wave : P.sea;
          break;
        case "^":
        case "*":
          c = P.glint;
          break;
        case "#":
          c = P.rock;
          break;
        case "%":
          c = P.rockShade;
          break;
        case ":":
          c = P.rockShade;
          break;
        case "c":
          c = P.cave;
          break;
        case "g":
          c = P.grass;
          break;
        case "|":
          c = P.trunk;
          break;
        case "T":
          c = P.frond;
          break;
        case "W":
          c = P.wall;
          break;
        case "w":
          c = P.wallShade;
          break;
        case "G":
          c = P.glass;
          break;
        case "L":
          c = P.lit;
          break;
        case "d":
          c = P.door;
          break;
        case "A":
          c = P.lunette;
          break;
        case "P":
          c = P.pool;
          break;
        case "s":
          c = P.sand;
          break;
        default:
          c = hash(sx, sy, 5) < 0.035 ? P.speck : P.sky;
      }
      if (outerEdge(view, x, y)) c = P.ink;
      plot(pic, x, y, c);
    }
  return pic;
}

// ---- Graphite noir: greys only, every tone a hatch --------------------------------------------------

const GRAPHITE = inks({ paper: "#efefef", light: "#a9a9a9", mid: "#7b7b7b", dark: "#4b4b4b", ink: "#262626" });

function graphite(view) {
  const P = GRAPHITE,
    pic = picture(view.width, view.height),
    { horizon } = SCENE;
  // Hatching by tone: none, then sparse diagonals, closer ones, cross-hatching, solid.
  function diagonal(level, sx, sy) {
    if (level <= 0) return null;
    if (level === 1) return (sx + sy) % 4 === 0 ? P.light : null;
    if (level === 2) return (sx + sy) % 3 === 0 ? P.mid : null;
    if (level === 3) return (sx + sy) % 2 === 0 ? P.mid : null;
    if (level === 4) return (sx + sy) % 2 === 0 || (sx - sy + 99) % 3 === 0 ? P.dark : null;
    return P.ink;
  }
  // Water is hatched level, as a pencil draws it.
  const level = (sx, sy, deep) => (sy % 2 === 0 ? (deep ? P.dark : P.mid) : deep && (sx + sy) % 3 === 0 ? P.light : null);
  for (let y = 0; y < view.height; y++)
    for (let x = 0; x < view.width; x++) {
      const sx = view.sx(x),
        sy = view.sy(y),
        label = view.at(x, y);
      let c = null;
      switch (label) {
        case "v":
        case "_":
        case "p":
          c = P.ink;
          break;
        case ":":
          c = diagonal(2, sx, sy);
          break;
        case "=":
          c = (sx + sy) % 2 === 0 ? P.light : null;
          break;
        case "~":
          c = level(sx, sy, sy >= horizon + 2);
          break;
        case "#":
          // Rock in sun: its beds, as short level dashes, so the shade and the house carry the drawing.
          c = sy % 3 === 0 && hash(sx >> 1, sy, 7) < 0.4 ? P.light : null;
          break;
        case "%":
          c = diagonal(3, sx, sy);
          break;
        case "c":
          c = diagonal(5, sx, sy);
          break;
        case "g":
          c = (sx - sy + 99) % 2 === 0 ? P.mid : null;
          break;
        case "|":
          c = P.dark;
          break;
        case "T":
          c = diagonal(3, sx, sy);
          break;
        case "w":
          c = diagonal(2, sx, sy);
          break;
        case "G":
          c = (sx + sy) % 2 === 0 ? P.dark : P.mid;
          break;
        case "d":
          c = P.dark;
          break;
        case "A":
          // The lunette's glass is left bare: the arch is the drawing's one white shape in the rock.
          c = null;
          break;
        case "P":
          // The pool: water drawn as a light dotted level line.
          c = sx % 2 === 0 ? P.light : null;
          break;
        case "s":
          // Sand: a light stipple.
          c = hash(sx, sy, 6) < 0.2 ? P.light : null;
          break;
        default:
          // Sky, sun, cloud, glints, foam, a sunny wall and the lit window are bare paper.
          c = null;
      }
      if (outerEdge(view, x, y)) c = label === "-" ? P.light : P.ink;
      plot(pic, x, y, c || P.paper);
    }
  return pic;
}

// ---- Brushwork: warm dabs and strokes that show their direction ----------------------------------

const BRUSH = inks({
  ground: "#e7c6a6",
  sky: ["#d6e4e2", "#afcbd7", "#8fb2c9"],
  glow: ["#fbe7c0", "#f6d39d"],
  sun: ["#fff5d6", "#ffe08e", "#f9bd68"],
  cloud: ["#fbf4e8", "#efe1cf", "#d8cabd"],
  gull: ["#4a4446"],
  far: ["#a9b3b3", "#909ea2", "#7f8b90"],
  sea: ["#6593b0", "#40709a", "#2b557a"],
  glint: ["#f6f0df"],
  foam: ["#f7f0e3", "#e6e3dc"],
  rock: ["#e6ae72", "#c98d57", "#a26f48"],
  rockShade: ["#a7837c", "#836877", "#62526a"],
  seam: ["#a6714b", "#8a5d40"],
  cave: ["#574450", "#41323b", "#2f252c"],
  grass: ["#a2b763", "#7f9b4a", "#5f7a3a"],
  trunk: ["#7b5b3f", "#5d4430"],
  frond: ["#82a552", "#5f8441", "#466832"],
  wall: ["#f8ecdc", "#ecd8c1", "#ddc5a9"],
  wallShade: ["#cab5a6", "#ad9b95", "#93848b"],
  roof: ["#5c4238", "#43322c"],
  glass: ["#6e93a8", "#4d697f", "#3c566b"],
  lit: ["#ffe6a8", "#ffc56c", "#f4a157"],
  door: ["#6c4b38"],
  person: ["#3b3741"],
  pool: ["#a5e0da", "#6fc2c2", "#4b9fab"],
  sand: ["#f3dfbd", "#e4c9a0", "#c9aa82"],
  lunette: ["#cfe0e8", "#a6c4d4", "#87a8bd"],
});
const BRUSH_LABEL = {
  ".": "sky",
  o: "sun",
  "-": "cloud",
  v: "gull",
  "=": "far",
  "~": "sea",
  "^": "glint",
  "*": "foam",
  "#": "rock",
  "%": "rockShade",
  ":": "seam",
  c: "cave",
  g: "grass",
  "|": "trunk",
  T: "frond",
  W: "wall",
  w: "wallShade",
  _: "roof",
  G: "glass",
  L: "lit",
  d: "door",
  p: "person",
  P: "pool",
  s: "sand",
  A: "lunette",
};
// Which way the brush moves on each thing.
const STROKE = {
  sky: [1, 0],
  cloud: [1, 0],
  far: [1, 0],
  sea: [1, 0],
  glint: [1, 0],
  foam: [1, 0],
  rock: [1, 1],
  rockShade: [0, 1],
  seam: [1, 0],
  cave: [0, 1],
  grass: [1, -1],
  trunk: [0, 1],
  frond: [1, 1],
  wall: [1, 0],
  wallShade: [0, 1],
  roof: [1, 0],
  glass: [0, 1],
  pool: [1, 0],
  sand: [1, 0],
  lunette: [0, 1],
};

function brushwork(view) {
  const P = BRUSH,
    pic = picture(view.width, view.height),
    { horizon, skyLine, sun } = SCENE;
  // Light, half-tone or shade for a stroke starting here: the sky darkens upward, the sea downward.
  function mix(name, sx, sy) {
    const mixes = P[name];
    if (mixes.length === 1) return mixes[0];
    const r = hash(sx, sy, 11);
    let light = 0.3,
      shade = 0.25;
    if (name === "sky") {
      const t = sy / skyLine;
      light = 0.12 + 0.55 * t;
      shade = 0.5 * (1 - t);
      const d = sunDistance(sx, sy) - sun.r;
      if (d < 5 && r < 1 - d / 5) return P.glow[hash(sx, sy, 12) < 0.5 ? 0 : 1];
    } else if (name === "sea") {
      const t = (sy - horizon) / (SCENE.height - 1 - horizon);
      light = 0.42 * (1 - t);
      shade = 0.12 + 0.55 * t;
      if (Math.abs(sx - sun.x) < 3 && r < 0.3) return P.glint[0];
    }
    return r < light ? mixes[0] : r > 1 - shade ? mixes[mixes.length - 1] : mixes[1];
  }
  // The block-in: each thing in its half-tone, with the warm ground left showing here and there.
  for (let y = 0; y < view.height; y++)
    for (let x = 0; x < view.width; x++) {
      const name = BRUSH_LABEL[view.at(x, y)],
        mixes = P[name];
      plot(pic, x, y, hash(view.sx(x), view.sy(y), 13) < 0.035 ? P.ground : mixes[Math.min(1, mixes.length - 1)]);
    }
  // Strokes: two to four pixels long, laid along each thing's direction, a little past its edge
  // now and then (a dry edge), each one a single mix.
  for (let y = 0; y < view.height; y++)
    for (let x = (y * 3) % 2; x < view.width; x += 2) {
      const sx = view.sx(x),
        sy = view.sy(y),
        label = view.at(x, y),
        name = BRUSH_LABEL[label];
      if (hash(sx, sy, 14) < 0.15) continue;
      const [dx, dy] = STROKE[name] || [1, 0];
      const length = 2 + Math.floor(hash(sx, sy, 15) * 3),
        colour = mix(name, sx, sy),
        overrun = hash(sx, sy, 16) < 0.3;
      for (let i = 0; i < length; i++) {
        const px = x + dx * i,
          py = y + dy * i;
        if (px < 0 || py < 0 || px >= view.width || py >= view.height) break;
        if (view.at(px, py) !== label) {
          if (overrun && i > 0) plot(pic, px, py, colour);
          break;
        }
        plot(pic, px, py, colour);
      }
    }
  return pic;
}

// ---- Thermal print (to become Afterglow): one heat scale, and heat that spreads ------------------

const HEAT = ["#0e0719", "#2a0c4b", "#4c1580", "#8b1f88", "#c92f62", "#ec5a34", "#f8922a", "#fdc53f", "#ffeb8a", "#fffbe8"].map(rgb);
const HEAT_LABEL = {
  ".": 0.05,
  o: 1,
  "-": 0.1,
  v: 0.7,
  "=": 0.22,
  "~": 0.13,
  "^": 0.2,
  "*": 0.2,
  "#": 0.46,
  "%": 0.3,
  ":": 0.38,
  c: 0.17,
  g: 0.4,
  "|": 0.47,
  T: 0.43,
  W: 0.6,
  w: 0.5,
  _: 0.7,
  G: 0.22,
  L: 0.36,
  d: 0.6,
  p: 0.96,
  // A heated pool and sand in the sun are the warmest things below the house.
  P: 0.58,
  s: 0.6,
  A: 0.16,
};
const BRACKET = rgb("#efe6f6");

function thermal(view) {
  const pic = picture(view.width, view.height),
    { width, height } = view,
    { horizon, skyLine } = SCENE;
  // What each thing is warmed to: the sky colder toward the zenith, the sea colder with depth, glass
  // cold because it mirrors the sky to this camera (only a faint warmth comes through the lit window).
  const temperature = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = view.sx(x),
        sy = view.sy(y),
        label = view.at(x, y);
      let t = HEAT_LABEL[label];
      if (label === ".") t = 0.02 + 0.08 * (sy / skyLine);
      else if (label === "~") t = 0.15 - 0.05 * ((sy - horizon) / (SCENE.height - 1 - horizon));
      else if ("#%".includes(label)) t += (hash(sx, sy, 21) - 0.5) * 0.06;
      temperature[y * width + x] = t;
    }
  // Nothing is warm alone: heat spreads to what is near (a wide blur), and nothing cools below
  // what it was.
  let field = temperature;
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let sum = 0,
          weight = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx,
              ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const w = dx && dy ? 0.5 : 1;
            sum += field[ny * width + nx] * w;
            weight += w;
          }
        next[y * width + x] = sum / weight;
      }
    field = next;
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const t = Math.max(temperature[i], field[i] * 0.94);
      plot(pic, x, y, ramp(HEAT, t, view.sx(x), view.sy(y)));
    }
  // The instrument: viewfinder corners, and its scale down the right side, hot at the top.
  for (const [cx, cy, ax, ay] of [
    [1, 1, 1, 1],
    [width - 2, 1, -1, 1],
    [1, height - 2, 1, -1],
    [width - 2, height - 2, -1, -1],
  ]) {
    for (let i = 0; i < 3; i++) {
      plot(pic, cx + ax * i, cy, BRACKET);
      plot(pic, cx, cy + ay * i, BRACKET);
    }
  }
  for (let y = 5; y <= height - 6; y++) {
    const c = HEAT[Math.round((1 - (y - 5) / (height - 11)) * (HEAT.length - 1))];
    plot(pic, width - 4, y, c);
    plot(pic, width - 3, y, c);
  }
  return pic;
}

// ---- The coming screen print: three flat inks on white paper, a tall thin title ------------------

const PRINT = inks({ paper: "#f7f2e6", blue: "#23507a", coral: "#ee6b51", dark: "#2a2422" });
// Tall thin capitals, three pixels wide and seven tall.
const LETTERS = {
  L: ["X..", "X..", "X..", "X..", "X..", "X..", "XXX"],
  A: [".X.", "X.X", "X.X", "XXX", "X.X", "X.X", "X.X"],
  J: ["..X", "..X", "..X", "..X", "..X", "X.X", ".X."],
  O: [".X.", "X.X", "X.X", "X.X", "X.X", "X.X", ".X."],
};

function screenPrint(view) {
  const P = PRINT,
    { width, height } = view,
    pic = picture(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) plot(pic, x, y, P.paper);
  // A printed window on the right, with a paper margin, and the title on the left.
  const margin = 2,
    title = 21,
    left = margin + title + 2,
    windowWidth = width - left - margin,
    windowHeight = height - 2;
  const scene = sceneView(windowWidth, { top: 1, height: windowHeight });
  const fill = {
    ".": P.paper,
    o: P.coral,
    "-": P.paper,
    v: P.dark,
    "=": P.blue,
    "~": P.blue,
    "^": P.paper,
    "*": P.paper,
    "#": P.coral,
    "%": P.coral,
    ":": P.coral,
    c: P.dark,
    g: P.dark,
    "|": P.dark,
    T: P.dark,
    W: P.paper,
    w: P.paper,
    _: P.dark,
    G: P.blue,
    L: P.coral,
    d: P.dark,
    p: P.dark,
    P: P.blue,
    s: P.paper,
    A: P.paper,
  };
  for (let y = 0; y < windowHeight; y++)
    for (let x = 0; x < windowWidth; x++) {
      const label = scene.at(x, y);
      // One uneven dark line on the outside of shapes; none inside them.
      const line = outerEdge(scene, x, y) && label !== "=" && label !== "-" && hash(scene.sx(x), scene.sy(y), 31) > 0.12;
      plot(pic, left + x, 1 + y, line ? P.dark : fill[label]);
    }
  // The window's printed edge is not quite straight.
  for (let y = 0; y < windowHeight; y++) {
    if (hash(0, y, 32) < 0.25) plot(pic, left, 1 + y, P.paper);
    if (hash(1, y, 32) < 0.25) plot(pic, left + windowWidth - 1, 1 + y, P.paper);
  }
  // "LA" over "JOLLA", in tall thin capitals, and one small spaced line under them.
  const set = (word, x0, y0) =>
    [...word].reduce((x, letter) => {
      LETTERS[letter].forEach((row, dy) => [...row].forEach((cell, dx) => cell === "X" && plot(pic, x + dx, y0 + dy, P.dark)));
      return x + 4;
    }, x0);
  set("LA", margin + 1, 4);
  set("JOLLA", margin + 1, 13);
  for (let x = margin + 1; x < margin + 19; x += 2) plot(pic, x, 22, P.blue);
  return pic;
}

// ---- The list ------------------------------------------------------------------------------------

export const lookPictures = Object.freeze([
  { id: "realistic", draw: photoreal },
  { id: "cosmic", draw: halftone },
  { id: "field-guide", draw: fieldNotes },
  { id: "pencil", draw: graphite },
  { id: "paint", draw: brushwork },
  { id: "thermal", draw: thermal },
  // The coming screen-print look (docs/todo.md, L4). Drawn, but not in the live chooser until it exists.
  { id: "screen-print", name: "Screen print", live: false, draw: screenPrint },
]);

// The chooser's stops: every live look, in the order of window.siteArt.worlds, and, for a proof
// sheet, the looks that are drawn but not built yet.
export function chooserStops(worlds, { coming = false } = {}) {
  const stops = worlds.map((world) => ({ id: world.id, name: world.name }));
  if (coming)
    for (const entry of lookPictures)
      if (entry.live === false && !stops.some((stop) => stop.id === entry.id)) stops.push({ id: entry.id, name: entry.name, coming: true });
  return stops;
}

const drawn = new Map();
// The picture for a look at a width, drawn once. A look without a picture of its own shows Photoreal's.
export function lookPicture(id, width = PICTURE_WIDTH) {
  const key = id + ":" + width;
  if (!drawn.has(key)) {
    const entry = lookPictures.find((each) => each.id === id) || lookPictures[0];
    drawn.set(key, entry.draw(sceneView(Math.min(width, SCENE.width))));
  }
  return drawn.get(key);
}

// The order in which blocks of a picture turn into the next picture: a fixed shuffle of 2 x 2 blocks,
// so dragging back and forth over the same stretch shows the same mosaic. Each pixel gets its
// block's place in the order, from 0 to just under 1.
export function dissolveOrder(width, height, block = 2) {
  const columns = Math.ceil(width / block),
    rows = Math.ceil(height / block),
    count = columns * rows;
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(a, 0, 41) - hash(b, 0, 41));
  const place = new Float32Array(count);
  order.forEach((blockIndex, i) => (place[blockIndex] = i / count));
  const ranks = new Float32Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) ranks[y * width + x] = place[Math.floor(y / block) * columns + Math.floor(x / block)];
  return ranks;
}

// Writes into `out` the picture `amount` of the way from `from` to `to` (0 is all `from`).
export function dissolve(out, from, to, ranks, amount) {
  const a = from.data,
    b = to.data,
    o = out.data ?? out;
  for (let i = 0, p = 0; i < ranks.length; i++, p += 4) {
    const source = ranks[i] < amount ? b : a;
    o[p] = source[p];
    o[p + 1] = source[p + 1];
    o[p + 2] = source[p + 2];
    o[p + 3] = source[p + 3];
  }
  return out;
}

export { read as pixelAt };
