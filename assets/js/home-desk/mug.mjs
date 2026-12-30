// The mug on the homepage desk: a big, round, blue mug with coffee in it, standing on the coffee ring.
// Pick it up and it shows the mouth painted on its base; the coffee sloshes, and pours out over the lip
// when the mug tips further than it can hold (mug-physics.mjs). Sirui, December 6, 2026: his own big
// mug "will have a big mouth at the bottom of the cup so when you click to pick up the cup, you will be
// able to see the bottom ... at different time of the day, there will be different amount of coffee so
// when you pick it up, it will spill to different level".
//
// The mug is Sirui's own as an object (its barrel, its ear of a handle, its glaze, the mouth on its
// base) wearing an original face, a little shark, not a likeness of any character (FACES). Everything
// is drawn here (lathe geometry, canvas textures); nothing is downloaded but Three.js, which the
// caller supplies.
//
// One unit is one CSS pixel. The desk is the plane y = 0, +z toward the visitor, the camera
// orthographic: straight down while the homepage is flat (view 0), from the front at an angle when the
// desk opens (view 1).

import { createIce } from "./ice.mjs?v=pin-20261228";
import { createDeskDuh } from "./duh-orb.mjs";
import { deskRoll } from "./duh-roll.mjs?v=pin-20261228";
import { DRINKS, drinkToppings, milkPattern, fallenIce, ICE_EXITS, PEARL_EXITS, PEARL_SIDES } from "./drinks.mjs?v=pin-20261228";
export { DRINKS };
import {
  CUP,
  FORM,
  coffeeLevel,
  createCoffee,
  follow,
  liquidFrame,
  stepCoffee,
  surfaceCentre,
  surfaceDistance,
  wallRadius,
} from "./mug-physics.mjs?v=slosh-20261227";
import { FILM, createSpill } from "./spill.mjs?v=contact-20261227";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Sirui's own mug (his photos, December 7, 2026): a squat barrel, widest at mid-height, closing in
// toward a thick rolled lip and toward a narrow foot, with a big ear of a handle. The numbers live in
// FORM (mug-physics.mjs), so the coffee is held by the wall that is drawn. Units are the widest outer
// radius, heights from the desk. `inner` is the lip's crown, where coffee leaves (the pour point);
// `belly` the widest inside; `rim` the crown's height; `foot` the outer edge of the ring it stands on;
// `centre` the point it turns about in the hand.
export const SHAPE = Object.freeze({
  inner: FORM.lip.r,
  belly: Math.max(...FORM.inner.map(([, r]) => r)),
  floor: FORM.floor,
  rim: FORM.lip.y + FORM.lip.thick,
  foot: 0.56,
  centre: 0.9,
});

// A smooth curve through measured points [x, f(x)] that never overshoots them (monotone cubic).
function curve(knots) {
  const n = knots.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((knots[i + 1][1] - knots[i][1]) / (knots[i + 1][0] - knots[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  for (let i = 0; i < n - 1; i++) {
    if (!d[i]) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i],
      b = m[i + 1] / d[i],
      s = a * a + b * b;
    if (s > 9) {
      m[i] = (3 * a * d[i]) / Math.sqrt(s);
      m[i + 1] = (3 * b * d[i]) / Math.sqrt(s);
    }
  }
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > knots[i + 1][0]) i++;
    const [x0, y0] = knots[i],
      [x1, y1] = knots[i + 1],
      h = x1 - x0,
      t = clamp((x - x0) / h, 0, 1),
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
  };
}
const outerAt = curve(FORM.outer),
  innerAt = curve(FORM.inner);
// The outside, [radius, height]: the recessed base's edge, the bare foot ring it stands on (OUTLINE[2]
// is where it meets the desk), up the measured barrel, and over the rolled lip to the inside.
export const OUTLINE = (() => {
  const points = [
    [0.49, 0.035],
    [0.505, 0.008],
    [SHAPE.foot, 0],
    [0.585, 0.012],
    [0.602, 0.032],
  ];
  const y0 = FORM.outer[0][0],
    y1 = FORM.outer[FORM.outer.length - 1][0];
  for (let i = 0; i <= 44; i++) {
    const y = y0 + ((y1 - y0) * i) / 44;
    points.push([outerAt(y), y]);
  }
  const { r, y, thick } = FORM.lip;
  for (let i = 0; i <= 12; i++) points.push([r + thick * Math.cos((i / 12) * Math.PI), y + thick * Math.sin((i / 12) * Math.PI)]);
  return points;
})();
// The inside wall, lip to floor.
const INNER = (() => {
  const top = FORM.lip.y,
    heights = new Set(FORM.inner.map(([y]) => y));
  for (let i = 0; i <= 26; i++) heights.add(+(SHAPE.floor + ((top - SHAPE.floor) * i) / 26).toFixed(4));
  return [...heights].sort((a, b) => b - a).map((y) => [innerAt(y), y]);
})();
// The handle's centre line, in the plane of the handle (x out from the body, y up): one big ear that
// leaves the body almost level just under the lip, sweeps out and down in a D, reaches furthest a
// third of the way down, and comes back in low on the belly.
const HANDLE = [
  [0.75, 1.63],
  [0.93, 1.642],
  [1.12, 1.634],
  [1.3, 1.597],
  [1.45, 1.512],
  [1.53, 1.4],
  [1.565, 1.26],
  [1.55, 1.13],
  [1.5, 1.03],
  [1.41, 0.89],
  [1.28, 0.75],
  [1.16, 0.645],
  [1.06, 0.545],
  [0.97, 0.47],
  [0.88, 0.44],
];
// Its section: nearly round and the same all the way round the loop, a tenth of the body's width.
const HANDLE_TUBE = 0.095;
// The shark's dorsal fin, on the back of the mug, rising past the lip and leaning back. `low`: the
// height where its trailing edge leaves the wall; `tip`: [distance behind the axis, height]; `half`:
// its half-width where it meets the lip; `hollow`: how far its trailing edge curves in; `sink`: how
// deep its root goes into the wall (the wall is 0.075 thick).
const FIN = Object.freeze({ show: true, low: 1.5, tip: [1.1, 1.98], half: 0.18, hollow: 0.05, sink: 0.035, cap: 0.78, end: 0.05 });
// Seen from the front and a little above while the homepage is flat, from lower once the desk opens.
const REST_ELEVATION = (64 * Math.PI) / 180;
const OPEN_ELEVATION = (58 * Math.PI) / 180;

// Fit the turning handle as the cup rises without growing the canvas. Its swept sphere is
// 1.8 radii from the cup centre. With the desk projection held fixed, the top of that sphere
// fits when room * sin(angle) >= centre * cos(angle) + extent.
export function mugElevation(deskAngle, radius, lift, headroom, view = 1) {
  const preferred = lerp(REST_ELEVATION, Math.min(OPEN_ELEVATION, deskAngle), view);
  const centre = SHAPE.centre * radius + Math.max(0, lift);
  const room = Math.max(1, headroom - 4) / Math.sin(deskAngle);
  const extent = 1.8 * radius;
  const fit = Math.atan2(centre, room) + Math.asin(Math.min(1, extent / Math.hypot(centre, room)));
  return Math.min(Math.PI / 2, Math.max(preferred, fit));
}

// The mug and its cargo share one clock, even between two display frames.
// A zero-tick frame carries its time forward in tick()'s remainder.
export function stepPour(ticks, moveHand, movePieces) {
  for (let i = 0; i < ticks; i++) {
    moveHand(1 / 120);
    movePieces?.(1 / 120);
  }
}

export const HELD = Object.freeze({ lift: 104, tip: (120 * Math.PI) / 180, shift: 12 });
// Carrying the drink leaves the surface in sight. Only lifting the hand
// above the pickup point turns the mug over. A click still shows its base.
export function carryPose(dy) {
  const rise = clamp(-dy, -18, 120);
  return { lift: clamp(34 + rise * 0.9, 20, HELD.lift), tip: HELD.tip * smooth(14, 78, rise) };
}

// Showing the base is two beats. While there is coffee in it, it tips over to its left, side on
// to the visitor, so the pour and the puddle are in full view beside it (POUR). Once it is empty the
// hand turns it, and the face under it looks at the visitor (SHOW). The angle is how far round from
// "straight back" the mug tips: SHOW is straight back, so the face is upright.
// It pours to its left and a little toward the visitor, so a full cup runs toward the desk's edge.
const TURN = Object.freeze({ pour: (190 * Math.PI) / 180, show: 0 });
// Every colour of the mug, so a later pass can restyle it for each drawn look of the site. A saturated
// mid-blue glaze, a slightly lighter blue inside, a bare cream foot, coffee, and the flat decal inks.
export const INK = Object.freeze({
  glaze: "#3b85c0",
  glazeLip: "#79b4de",
  // The glaze toward the silhouette: what the light there is multiplied by (darker, bluer).
  glazeEdge: "#93acdf",
  // The cream desk's warm light thrown back up under the belly.
  bounce: "#c4b394",
  inside: "#62a4d6",
  insideDeep: "#4688c0",
  bisque: "#e4dac6",
  bisqueShade: "#cbbfa6",
  coffee: "#1c0e06",
  coffeeEdge: "#4b2712",
  meniscus: "#c49a6e",
  tide: "#6e4526",
  window: "#f2f7ff",
  // Evening: the glaze takes less light, and what it reflects is the warm lamp.
  evening: "#b2bdd6",
  windowEvening: "#ffd6a6",
  // The decal: printed under the glaze, flat.
  ink: "#121a26",
  white: "#f8f5ec",
  belly: "#f4f6f1",
  decalDeep: "#235a95",
  decalPale: "#7cbbe6",
  mouth: "#c03a51",
  mouthDeep: "#5e1424",
  tongue: "#f0919c",
  tongueLine: "#c85e6e",
  tooth: "#fbf7ec",
  // The shark: glossy eyes with the desk's light in their lower part, pink cheeks, darker blue gill
  // slits, and the mouth's roof, throat, tongue and lip line.
  eye: "#0f1420",
  eyeDeep: "#2a3d6e",
  glint: "#ffffff",
  brow: "#1f3a66",
  blush: "#f3a2b6",
  gill: "#245f9c",
  palate: "#a12b44",
  throat: "#4c0e20",
  throatEdge: "#7c1c34",
  gum: "#a42c46",
  tongueLight: "#f8b8c0",
  lip: "#6e172b",
});

function canvasTexture(THREE, c, srgb = true) {
  const texture = new THREE.CanvasTexture(c);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A seeded random, so the speckle and the dregs are the same on every visit.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A LatheGeometry gives point i of n the texture row v = i / (n - 1).
const outlineLengths = (points) => points.map((_, i) => i / (points.length - 1));

function speckle(g, w, h, random, count, colours) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colours[Math.floor(random() * colours.length)];
    const r = 0.5 + random() * random() * 1.6;
    g.beginPath();
    g.arc(random() * w, random() * h, r, 0, TAU);
    g.fill();
  }
}

// The decal's drawing helpers. Shapes are drawn in units of the mug's widest radius, x across the
// mug's surface and y down it, wherever `place` has put the pen.
function disc(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
function oval(g, x, y, rx, ry, turn = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, TAU);
  g.fill();
}

// The glaze starts at FOOT, just above the bare ring.
const FOOT = 0.033;
// The face, in units of the widest radius, heights from the desk. EYES: how far round from the front
// each eye sits (radians), the height of its centre, its half-width and half-height down the surface,
// how far its top leans out, and how much of it the upper lid covers (0: none). BROWS: the gap above
// the eye, the tilt (the inner end lower), the half-length and the width. BLUSH: the cheek under and
// outside each eye. GILLS: three upright slits on each side behind the eyes. BELLY: the height where
// the white underside ends, in front, at the sides and at the back.
const EYES = Object.freeze({ angle: 0.59, height: 1.17, rx: 0.14, ry: 0.157, lean: 0.16, lid: 0 });
const BROWS = Object.freeze({ gap: 0.07, tilt: 0.16, length: 0.13, width: 0.048, lift: 0 });
const GILLS = Object.freeze({ angles: [0.94, 1.06, 1.18], height: 1.1, length: 0.22, width: 0.04 });
const BELLY = Object.freeze({ front: 0.92, side: 0.81, back: 0.68 });
// The face the mug wears: `side` paints the outside and `base` the disc inside the foot ring. It is an
// original little shark, built the way a shark is: its face is the front of the mug (big glossy eyes,
// brows, three gill slits on each side, a white underside), a dorsal fin stands on its back (FIN), and
// its mouth is underneath, where a shark's mouth is, so picking the mug up shows the big open mouth
// with its teeth. Sirui, December 7,
// 2026: "if look from front, it should be a cool shark face, and at the bottom is big mouth with
// teeth". (An afternoon version put the whole face underneath; that was a misreading of his "only
// bottom", which meant the mouth.) `place(x, height)` puts the pen at x across the front (0 is the
// middle, + toward the handle) and a height from the desk, one unit a radius across and down the
// surface; `at(x, height)` gives that point on the canvas. A harbour seal pup and Duh were drawn first
// and are in the history (commit d91d0fbfd); Sirui read the seal as a dog.
const FACES = {
  shark: {
    side(g, place, at) {
      // Round the mug by angle (0 faces the visitor), so the white can run round the back.
      const round = (angle, y) => at(angle * outerAt(y), y);
      // The white underside: a band round the foot, its edge a soft curve under the cheeks that rises at the sides like a jaw.
      const belly = (angle) => {
        const mid = (BELLY.front + BELLY.back) / 2;
        return (mid + BELLY.side) / 2 + ((BELLY.front - BELLY.back) / 2) * Math.cos(angle) + ((mid - BELLY.side) / 2) * Math.cos(2 * angle);
      };
      g.setTransform(1, 0, 0, 1, 0, 0);
      // Feather countershading across the curved jaw. The path and brush
      // are baked into the glaze once, independent of the lighting and look.
      for (let layer = 0; layer <= 24; layer++) {
        const t = layer / 24;
        g.fillStyle = INK.belly;
        g.globalAlpha = smooth(0, 0.6, t) / (25 - layer);
        g.beginPath();
        for (let i = 0; i <= 160; i++) {
          const angle = (i / 160 - 0.5) * TAU;
          const [px, py] = round(angle, belly(angle) + 0.29 - 0.48 * t);
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.lineTo(...round(Math.PI, FOOT));
        g.lineTo(...round(-Math.PI, FOOT));
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
      // A broad blunt snout with paired swept nares. Keep these low so
      // they sit above the mouth when the cup rolls back in the hand.
      for (const side of [-1, 1]) {
        place(side * 0.215, 0.78);
        g.scale(side, 1);
        g.fillStyle = INK.gill;
        g.beginPath();
        g.moveTo(-0.072, 0.015);
        g.bezierCurveTo(-0.025, -0.032, 0.067, -0.105, 0.091, -0.034);
        g.bezierCurveTo(0.106, 0.01, 0.075, 0.055, 0.023, 0.04);
        g.quadraticCurveTo(-0.008, 0.012, -0.072, 0.015);
        g.fill();
        g.fillStyle = INK.eye;
        oval(g, 0.048, 0.004, 0.044, 0.031, -0.4);
        g.fillStyle = INK.belly;
        oval(g, -0.015, 0.045, 0.043, 0.022, -0.57);
      }
      // Three upright gill slits on each side behind the eyes, bowed toward the back, the middle one longest.
      g.strokeStyle = INK.gill;
      g.lineCap = "round";
      for (const side of [-1, 1]) {
        GILLS.angles.forEach((angle, i) => {
          place(side * angle * outerAt(GILLS.height), GILLS.height);
          const half = GILLS.length * (i === 1 ? 0.55 : 0.46);
          g.lineWidth = GILLS.width;
          g.beginPath();
          g.moveTo(0, -half);
          g.quadraticCurveTo(side * GILLS.width * 1.8, 0, 0, half);
          g.stroke();
        });
      }
      // Big glossy eyes, leaning out a little at the top, under short brows.
      const { rx, ry } = EYES;
      for (const side of [-1, 1]) {
        place(side * EYES.angle * outerAt(EYES.height), EYES.height);
        g.rotate(side * EYES.lean);
        g.fillStyle = INK.eye;
        oval(g, 0, 0, rx, ry);
        g.save();
        g.beginPath();
        g.ellipse(0, 0, rx, ry, 0, 0, TAU);
        g.clip();
        // The desk's light thrown back into the lower part of the eye.
        g.fillStyle = INK.eyeDeep;
        oval(g, 0, ry * 0.8, rx * 0.86, ry * 0.46);
        // The upper lid, in the glaze's own blue, if the eye is half shut.
        const lid = -ry + 2 * ry * EYES.lid;
        if (EYES.lid) {
          g.fillStyle = INK.glaze;
          g.beginPath();
          g.moveTo(-rx * 1.2, -ry * 1.2);
          g.lineTo(rx * 1.2, -ry * 1.2);
          g.lineTo(rx * 1.2, lid);
          g.quadraticCurveTo(0, lid + ry * 0.12, -rx * 1.2, lid);
          g.closePath();
          g.fill();
        }
        g.restore();
        if (EYES.lid) {
          g.strokeStyle = INK.eye;
          g.lineWidth = 0.032;
          g.beginPath();
          g.moveTo(-rx * 1.04, lid - 0.004);
          g.quadraticCurveTo(0, lid + ry * 0.12, rx * 1.04, lid - 0.004);
          g.stroke();
        }
        // The brow: a short soft stroke, its inner end lower.
        g.save();
        g.translate(0, -ry - BROWS.gap - (side > 0 ? BROWS.lift : 0));
        g.rotate(-side * BROWS.tilt + (side > 0 && BROWS.lift ? BROWS.tilt * 1.6 : 0));
        g.strokeStyle = INK.brow;
        g.lineWidth = BROWS.width;
        g.beginPath();
        g.moveTo(-BROWS.length, 0);
        g.quadraticCurveTo(0, -BROWS.width * 0.7, BROWS.length, 0);
        g.stroke();
        g.restore();
        // Two glints, the same light in both eyes: a big one up to the left, a small one below right.
        g.rotate(-side * EYES.lean);
        const glintY = EYES.lid ? Math.max(-ry * 0.36, lid + ry * 0.3) : -ry * 0.36;
        g.fillStyle = INK.glint;
        oval(g, -rx * 0.3, glintY, rx * 0.36, ry * 0.3, -0.35);
        disc(g, rx * 0.36, ry * 0.3, rx * 0.15);
      }
    },
    base(g, m) {
      const random = seeded(7);
      // The mouth, open as wide as the foot ring.
      g.fillStyle = INK.mouth;
      disc(g, m, m, m);
      // The roof of the mouth: two soft ridges following the upper teeth.
      g.strokeStyle = INK.palate;
      g.lineCap = "round";
      g.lineWidth = m * 0.032;
      for (const r of [0.6, 0.73]) {
        g.beginPath();
        g.arc(m, m * 1.08, m * r, Math.PI * 1.2, Math.PI * 1.8);
        g.stroke();
      }
      // The throat, deeper in its middle.
      g.fillStyle = INK.throatEdge;
      oval(g, m, m * 0.92, m * 0.37, m * 0.23);
      g.fillStyle = INK.throat;
      oval(g, m, m * 0.95, m * 0.29, m * 0.17);
      // The tongue, big and soft, behind the lower teeth, with a light on it and a line down the middle.
      g.fillStyle = INK.tongue;
      g.beginPath();
      g.moveTo(m * 0.28, m * 1.72);
      g.bezierCurveTo(m * 0.32, m * 1.02, m * 1.68, m * 1.02, m * 1.72, m * 1.72);
      g.closePath();
      g.fill();
      g.fillStyle = INK.tongueLight;
      oval(g, m * 0.72, m * 1.3, m * 0.17, m * 0.07, -0.25);
      g.strokeStyle = INK.tongueLine;
      g.lineWidth = m * 0.03;
      g.beginPath();
      g.moveTo(m, m * 1.24);
      g.quadraticCurveTo(m * 1.02, m * 1.4, m, m * 1.56);
      g.stroke();
      // The gums: a darker ring under the lip, which the tongue sits behind.
      g.fillStyle = INK.gum;
      g.beginPath();
      g.arc(m, m, m, 0, TAU);
      g.arc(m, m, m * 0.8, 0, TAU, true);
      g.fill();
      // Chunky rounded teeth, a little uneven like a young shark's: seven along the top, six along the
      // bottom, the middle ones biggest.
      const row = (count, centre, spread, length, width) => {
        for (let i = 0; i < count; i++) {
          const k = i - (count - 1) / 2,
            middle = 1 - Math.abs(k) / ((count - 1) / 2 + 0.6),
            wobble = 1 + (random() - 0.5) * 0.16;
          const degrees = centre + k * spread + (random() - 0.5) * 3;
          tooth(
            g,
            m,
            degrees,
            m * 0.97,
            m * lerp(length[0], length[1], middle) * wobble,
            m * lerp(width[0], width[1], middle) * wobble,
            (random() - 0.5) * 0.12
          );
        }
      };
      g.fillStyle = INK.tooth;
      row(7, -90, 21, [0.16, 0.25], [0.088, 0.118]);
      row(6, 90, 21, [0.13, 0.18], [0.078, 0.098]);
      lips(g, m, INK.lip);
    },
  },
};
// The face the mug wears.
const FACE = "shark";

// A tooth rooted at radius `ring` of the base and pointing in: a little cone with a rounded tip,
// leaning by `lean` radians.
function tooth(g, m, degrees, ring, length, width, lean = 0) {
  const a = (degrees * Math.PI) / 180,
    tip = width * 0.55;
  g.save();
  g.translate(m + Math.cos(a) * ring, m + Math.sin(a) * ring);
  g.rotate(a + Math.PI / 2 + lean);
  g.beginPath();
  g.moveTo(-width, -6);
  g.lineTo(-width, 0);
  g.quadraticCurveTo(-width * 0.55, length * 0.55, -tip * 0.7, length - tip * 0.6);
  g.quadraticCurveTo(0, length + tip * 0.25, tip * 0.7, length - tip * 0.6);
  g.quadraticCurveTo(width * 0.55, length * 0.55, width, 0);
  g.lineTo(width, -6);
  g.closePath();
  g.fill();
  g.restore();
}
// The mouth's edge: a dark line just inside the foot ring.
function lips(g, ring, colour, m = ring) {
  g.strokeStyle = colour;
  g.lineWidth = 7;
  g.beginPath();
  g.arc(m, m, ring - 3.5, 0, TAU);
  g.stroke();
}

function sideTexture(THREE, face = FACE) {
  // Around the mug (u, the visitor faces u = 0.5, the handle u = 0.75) and up its outline (v; the
  // canvas' top is the lip). A flat glaze, paler where it thins over the lip, the bare foot ring, and
  // the face printed under the glaze.
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d"),
    W = c.width,
    H = c.height,
    last = OUTLINE.length - 1,
    roll = OUTLINE.length - 13;
  const rowY = (i) => (1 - i / last) * H;
  g.fillStyle = INK.glaze;
  g.fillRect(0, 0, W, H);
  const lip = g.createLinearGradient(0, rowY(roll - 2), 0, rowY(last));
  lip.addColorStop(0, INK.glaze);
  lip.addColorStop(0.5, INK.glazeLip);
  lip.addColorStop(1, INK.inside);
  g.fillStyle = lip;
  g.fillRect(0, 0, W, rowY(roll - 2));
  g.fillStyle = INK.bisque;
  g.fillRect(0, rowY(4), W, H - rowY(4));
  g.fillStyle = INK.bisqueShade;
  g.fillRect(0, rowY(2.4), W, H - rowY(2.4));
  // Where a height on the outside lies on the canvas, and the pen set there so that one unit is one
  // radius across and one radius down the surface.
  const rowAt = (y) => {
    for (let i = 3; i <= last; i++) {
      const y0 = OUTLINE[i - 1][1],
        y1 = OUTLINE[i][1];
      if (y1 > y0 && y <= y1) return i - 1 + (y - y0) / (y1 - y0);
    }
    return last;
  };
  const at = (x, y) => [W * (0.5 + x / (TAU * outerAt(y))), rowY(rowAt(y))];
  const place = (x, y) => {
    const e = 0.01,
      down = (rowY(rowAt(y - e)) - rowY(rowAt(y + e))) / (2 * e) / Math.hypot(1, (outerAt(y + e) - outerAt(y - e)) / (2 * e));
    const [px, py] = at(x, y);
    g.setTransform(W / (TAU * outerAt(y)), 0, 0, down, px, py);
  };
  FACES[face].side(g, place, at);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return canvasTexture(THREE, c);
}

// The glaze stops above the foot: the clear coat is off on the bare ring (black) and on everywhere else.
function footMask(THREE) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d"),
    row = (1 - 4 / (OUTLINE.length - 1)) * c.height;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 4, row);
  g.fillStyle = "#000";
  g.fillRect(0, row, 4, c.height - row);
  return canvasTexture(THREE, c, false);
}

// The fin, lofted from level slices from where its trailing edge leaves the wall up to its tip. Each
// slice is an ellipse across the fin, from its front (inside the wall below the lip, then the round
// leading edge) to its back (the hollowed trailing edge); front and back meet at the tip, which leans
// back, and the slices thin toward it.
function finGeometry(THREE, R) {
  const { low, half, hollow, sink } = FIN,
    [tx, ty] = FIN.tip,
    lipY = FORM.lip.y - 0.02,
    lipX = FORM.lip.r + FORM.lip.thick + 0.005,
    top = FORM.outer[FORM.outer.length - 1][0],
    wall = (y) => (y < top ? outerAt(y) : FORM.lip.r + FORM.lip.thick) - sink,
    K = 48,
    J = 28,
    positions = [],
    index = [];
  for (let k = 0; k <= K; k++) {
    const u = k / K,
      y = lerp(low, ty, u),
      s = clamp((y - lipY) / (ty - lipY), 0, 1),
      front = y < lipY ? wall(y) : lerp(lipX, tx, s ** 1.7),
      back = Math.max(front, lerp(wall(low), tx, u) - hollow * Math.sin(Math.PI * u)),
      round = Math.sqrt(Math.max(0, 1 - smooth(FIN.cap, 1, u) ** 2)),
      w = (half * (1 - u) ** 1.05 + FIN.end) * round,
      c = (front + back) / 2,
      a = ((back - front) / 2) * Math.max(round, 0.35);
    for (let j = 0; j <= J; j++) {
      const phi = (j / J) * TAU;
      positions.push(Math.sin(phi) * w * R, y * R, -(c + a * Math.cos(phi)) * R);
    }
  }
  for (let k = 0; k < K; k++)
    for (let j = 0; j < J; j++) {
      const p = k * (J + 1) + j,
        q = p + J + 1;
      index.push(p, p + 1, q, p + 1, q + 1, q);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((positions.length / 3) * 2).fill(0.5), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function handleTexture(THREE) {
  // The handle is the same glaze as the body.
  const c = document.createElement("canvas");
  c.width = c.height = 4;
  const g = c.getContext("2d");
  g.fillStyle = INK.glaze;
  g.fillRect(0, 0, 4, 4);
  return canvasTexture(THREE, c);
}

function insideTexture(THREE) {
  // Inside, lip to floor: a slightly lighter blue than the outside. The tide lines are painted when
  // the level changes (paintTide).
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const texture = canvasTexture(THREE, c);
  texture.userData.canvas = c;
  return texture;
}

// The inside runs lip first, so v = 0 is the lip and v = 1 the floor; the canvas is drawn upside down
// (its bottom row is v = 0).
const INNER_ROWS = outlineLengths(INNER);
function innerRow(height) {
  // INNER runs lip to floor, heights decreasing.
  for (let i = 1; i < INNER.length; i++) {
    const [, y0] = INNER[i - 1],
      [, y1] = INNER[i];
    if (height >= y1) return INNER_ROWS[i - 1] + ((INNER_ROWS[i] - INNER_ROWS[i - 1]) * (y0 - height)) / (y0 - y1 || 1);
  }
  return 1;
}

function paintInside(texture, { level, tide }) {
  const c = texture.userData.canvas,
    g = c.getContext("2d"),
    H = c.height;
  const y = (v) => (1 - v) * H;
  const wall = g.createLinearGradient(0, H, 0, 0);
  wall.addColorStop(0, INK.glazeLip);
  wall.addColorStop(0.06, INK.inside);
  wall.addColorStop(0.6, INK.inside);
  wall.addColorStop(1, INK.insideDeep);
  g.fillStyle = wall;
  g.fillRect(0, 0, c.width, H);
  // The lip's soft shadow on the wall just under it.
  const shade = g.createLinearGradient(0, y(0.05), 0, y(0.3));
  shade.addColorStop(0, "rgba(16, 48, 92, 0.3)");
  shade.addColorStop(1, "rgba(16, 48, 92, 0)");
  g.fillStyle = shade;
  g.fillRect(0, y(0.3), c.width, y(0.05) - y(0.3));
  // Where the coffee stood earlier today and has since been drunk down: a faint brown wash, darkest at
  // the old surface, the tide line.
  const height = (fill) => SHAPE.floor + surfaceCentre(fill, 0) / FORM.metres;
  if (tide > level + 0.03) {
    const top = y(innerRow(height(tide))),
      bottom = y(innerRow(height(level)));
    const wash = g.createLinearGradient(0, top, 0, bottom);
    wash.addColorStop(0, "rgba(110, 69, 38, 0.36)");
    wash.addColorStop(0.12, "rgba(110, 69, 38, 0.18)");
    wash.addColorStop(1, "rgba(110, 69, 38, 0.1)");
    g.fillStyle = wash;
    g.fillRect(0, Math.min(top, bottom), c.width, Math.abs(bottom - top));
    g.fillStyle = INK.tide;
    g.globalAlpha = 0.8;
    g.fillRect(0, top - 1.5, c.width, 3);
    g.globalAlpha = 1;
  }
  texture.needsUpdate = true;
}

function floorTexture(THREE) {
  // The floor inside, and once the mug is empty the dregs, a dark puddle with a ring at its edge.
  const size = 256,
    c = document.createElement("canvas");
  c.width = c.height = size;
  const texture = canvasTexture(THREE, c);
  texture.userData.canvas = c;
  paintFloor(texture, 0);
  return texture;
}

function paintFloor(texture, dregs) {
  const c = texture.userData.canvas,
    g = c.getContext("2d"),
    size = c.width,
    m = size / 2;
  g.fillStyle = INK.insideDeep;
  g.fillRect(0, 0, size, size);
  if (dregs > 0) {
    const random = seeded(0xd4e65);
    // A ring where the last of it dried against the wall, and a dark, glossy little pool off centre.
    g.strokeStyle = `rgba(92, 52, 22, ${0.45 * dregs})`;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(m, m, m * 0.86, 0, TAU);
    g.stroke();
    g.globalAlpha = dregs;
    // The canvas' top is the back of the mug, the part of the floor that shows over the front wall.
    g.fillStyle = "rgba(122, 76, 38, 0.35)";
    g.beginPath();
    g.ellipse(m + 10, m - 24, m * 0.66, m * 0.5, 0.3, 0, TAU);
    g.fill();
    g.fillStyle = "#4e260d";
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU,
        r = m * (0.34 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * random());
      const x = m + 14 + Math.cos(a) * r * 1.25,
        y = m - 34 + Math.sin(a) * r * 0.85;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.fill();
    g.strokeStyle = "rgba(60, 30, 12, 0.85)";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "rgba(255, 240, 220, 0.5)";
    g.beginPath();
    g.ellipse(m - 6, m - 52, 16, 5, -0.2, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }
  texture.needsUpdate = true;
}

function coffeeTexture(THREE) {
  // The coffee's own faint mottling, near white: its colour (dark in the middle, warmer and thinner
  // toward the wall, a pale meniscus where it climbs the glaze) is laid on where it meets the wall
  // (insideWall), since the wall's radius changes with the level.
  const size = 128,
    c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"),
    random = seeded(0xcafe);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, size, size);
  g.filter = "blur(6px)";
  for (let i = 0; i < 18; i++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "0, 0, 0" : "255, 214, 170"}, 0.06)`;
    g.beginPath();
    g.ellipse(random() * size, random() * size, 8 + random() * 16, 5 + random() * 10, random() * 3, 0, TAU);
    g.fill();
  }
  g.filter = "none";
  return canvasTexture(THREE, c);
}

function bubbleTexture(THREE, drink) {
  // A few fine bubbles gathered against one side of the wall, as a fresh pour leaves them: the back
  // left (the canvas' top is the back), which shows past the lip.
  const size = 256,
    c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"),
    m = size / 2,
    random = seeded(0xb0bb1e);
  // Fruit and milk leave thin, broken wisps just inside the rim. Make
  // these once in the existing foam layer, so they ride the same wave.
  if (drink.pearls) {
    const berry = drink === DRINKS.berry;
    g.save();
    g.lineCap = "round";
    for (let i = 0; i < 32; i++) {
      const a = random() * TAU,
        radius = m * (0.58 + 0.38 * random());
      g.beginPath();
      g.arc(m, m, radius, a, a + 0.1 + 0.7 * random());
      g.strokeStyle = i % 3 ? "rgba(255,240,199,.20)" : berry ? "rgba(156,45,42,.15)" : "rgba(196,85,12,.16)";
      g.lineWidth = 1 + random() * 8;
      g.stroke();
    }
    for (let i = 0; i < 95; i++) {
      const a = random() * TAU,
        radius = m * Math.sqrt(random()) * 0.96;
      g.beginPath();
      g.ellipse(m + Math.cos(a) * radius, m + Math.sin(a) * radius, 1 + random() * 2, 0.5 + random(), a, 0, TAU);
      g.fillStyle = berry ? "rgba(143,35,30,.32)" : "rgba(255,224,112,.55)";
      g.fill();
    }
    g.restore();
  }
  // A faint tan film where they gather.
  const film = g.createRadialGradient(
    m + Math.cos(-2.2) * m * 0.86,
    m + Math.sin(-2.2) * m * 0.86,
    0,
    m + Math.cos(-2.2) * m * 0.86,
    m + Math.sin(-2.2) * m * 0.86,
    m * 0.42
  );
  film.addColorStop(0, "rgba(176, 120, 70, 0.32)");
  film.addColorStop(1, "rgba(176, 120, 70, 0)");
  g.fillStyle = film;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < (drink.pearls ? 78 : 26); i++) {
    const a = (i < 42 ? -2.2 : 0.6) + (random() - 0.5) * 1.1 * (1 + random()),
      r = m * (0.9 - Math.pow(random(), 1.8) * 0.2),
      x = m + Math.cos(a) * r,
      y = m + Math.sin(a) * r,
      s = 1.2 + random() * random() * 3.4;
    g.fillStyle = "rgba(120, 78, 44, 0.35)";
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(240, 214, 178, 0.55)";
    g.lineWidth = 0.9;
    g.stroke();
    g.fillStyle = "rgba(255, 248, 232, 0.85)";
    g.beginPath();
    g.arc(x - s * 0.35, y - s * 0.4, Math.max(0.5, s * 0.25), 0, TAU);
    g.fill();
  }
  return canvasTexture(THREE, c);
}

function steamTexture(THREE) {
  // One wisp: a soft, slightly bent column, fading at both ends.
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d");
  for (let y = 0; y < c.height; y++) {
    const t = y / c.height,
      x = 32 + Math.sin(t * 5.2 + 0.6) * 9 * t,
      w = 5 + 9 * t,
      a = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.5;
    const row = g.createLinearGradient(x - w, 0, x + w, 0);
    row.addColorStop(0, "rgba(255, 255, 255, 0)");
    row.addColorStop(0.5, `rgba(255, 255, 255, ${a})`);
    row.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = row;
    g.fillRect(x - w, c.height - 1 - y, w * 2, 1);
  }
  return canvasTexture(THREE, c);
}

function baseTexture(THREE, face = FACE) {
  // Underneath, inside the bare foot ring: the face's mouth, wide open, painted flat under the glaze.
  // The canvas' top is the side the face is on.
  const size = 512,
    c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  FACES[face].base(g, size / 2);
  return canvasTexture(THREE, c);
}

// The window on the left (or lamp on the right) reflected in the glaze. Use the same
// light as the desk shadow and the rim, so the highlight travels when the cup turns.
//
// Over it lies a handmade coat (S2, December 7: one roughness number is what plastic looks like). The
// glaze pools deeper and darker where it ran thick (a band above the foot with drips at its top, the
// joins of the handle and the fin, round the eyes) and thins paler and a little rougher over the lip; its
// surface undulates with the runs and carries a fine peel, which breaks the highlights up; and the room's
// light is occluded inside the handle's loop, low on the belly near the desk and in the crease under the
// lip. Everything is worked out from the surface's place on the mug (GLAZE_COMMON), so it costs no maps.
const GLAZE_COMMON = `// The handmade coat (glazeCoat): a seeded value noise, how thick the glaze lies, and how much of the
// room reaches it. p is in radii in the body's frame: y up from the desk, +z toward the visitor, +x
// toward the handle.
float glazeHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float glazeNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(glazeHash(i), glazeHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(glazeHash(i + vec3(0.0, 1.0, 0.0)), glazeHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(glazeHash(i + vec3(0.0, 0.0, 1.0)), glazeHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(glazeHash(i + vec3(0.0, 1.0, 1.0)), glazeHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}
// 0 thin, 0.5 as meant, 1 pooled.
float glazeThickness(vec3 p) {
  float y = p.y;
  // Runs down the wall: noise drawn out downward, a broad one and a finer one.
  float t = 0.5 + 0.3 * (glazeNoise(p * vec3(4.0, 1.4, 4.0)) - 0.5) + 0.16 * (glazeNoise(p * vec3(11.0, 3.5, 11.0) + 3.1) - 0.5);
  // Thicker low on the wall, as it ran in the kiln, and pooled in a band above the foot whose top
  // comes down in drips.
  t += 0.14 * (1.0 - smoothstep(0.15, 1.5, y));
  float drip = 0.07 + 0.09 * glazeNoise(vec3(p.x * 9.0, 0.0, p.z * 9.0));
  t += 0.42 * (1.0 - smoothstep(drip, drip + 0.07, y - GLAZE_FOOT));
  // Thin over the rolled lip and toward the fin's tip.
  t -= 0.5 * smoothstep(1.66, 1.79, y);
  // Pooled in the joins: the handle's top and bottom, and the fin's root on the back.
  vec3 a = p - vec3(0.77, 1.62, 0.0), b = p - vec3(0.89, 0.45, 0.0);
  t += 0.42 * exp(-dot(a, a) / 0.018) + 0.42 * exp(-dot(b, b) / 0.018);
  float wallR = mix(0.9, 0.75, smoothstep(1.44, 1.7, y));
  t += 0.32 * exp(-p.x * p.x / 0.012) * smoothstep(1.42, 1.56, y) * step(p.z, -0.4) * exp(-pow(abs(length(p.xz) - wallR), 2.0) / 0.006);
  // Round the eyes, gathered against their edge.
  float r = length(p.xz), across = atan(p.x, p.z);
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? -1.0 : 1.0;
    vec2 q = vec2((across - side * GLAZE_EYE.x) * r, GLAZE_EYE.y - y);
    float c = cos(side * GLAZE_EYE_LEAN), sn = sin(side * GLAZE_EYE_LEAN);
    q = vec2(c * q.x + sn * q.y, -sn * q.x + c * q.y) / GLAZE_EYE.zw;
    t += 0.1 * exp(-pow(abs((length(q) - 1.12) / 0.12), 2.0));
  }
  return clamp(t, 0.0, 1.0);
}
// 1 over the painted eyes and just round them, where the coat lies smooth so the face reads as drawn.
float glazeOnEyes(vec3 p) {
  float r = length(p.xz), across = atan(p.x, p.z), on = 0.0;
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? -1.0 : 1.0;
    vec2 q = vec2((across - side * GLAZE_EYE.x) * r, GLAZE_EYE.y - p.y);
    float c = cos(side * GLAZE_EYE_LEAN), sn = sin(side * GLAZE_EYE_LEAN);
    q = vec2(c * q.x + sn * q.y, -sn * q.x + c * q.y) / GLAZE_EYE.zw;
    on = max(on, 1.0 - smoothstep(1.05, 1.5, length(q)));
  }
  return on;
}
// How much of the room reaches the coat (n: the surface's normal in the body's frame).
float glazeOcclusion(vec3 p, vec3 n) {
  float ao = 1.0;
  // Low on the belly, more where it faces down toward the desk.
  float low = 1.0 - smoothstep(0.0, 0.5, p.y);
  ao *= 1.0 - 0.45 * low * (1.0 - smoothstep(-0.5, 0.3, n.y)) - 0.2 * (1.0 - smoothstep(0.0, 0.15, p.y));
  // Inside the handle's loop: the wall behind it and the handle's inner face.
  vec3 d = p - vec3(1.12, 1.04, 0.0);
  float loop = exp(-(d.x * d.x / 0.16 + d.y * d.y / 0.3 + p.z * p.z / 0.03));
  ao *= 1.0 - 0.45 * loop * smoothstep(-0.2, 0.6, dot(n, normalize(-d)));
  // The crease where the rolled lip meets the shoulder.
  ao *= 1.0 - 0.22 * exp(-pow(abs((p.y - 1.725) / 0.022), 2.0)) * smoothstep(0.0, 0.5, length(n.xz));
  return clamp(ao, 0.0, 1.0);
}
// The coat's surface as a bump (h in pixels), from the screen-space change of h.
vec3 glazeBump(vec3 surfPos, vec3 surfNormal, float h, float facing) {
  vec3 sigmaX = dFdx(surfPos), sigmaY = dFdy(surfPos);
  vec3 r1 = cross(sigmaY, surfNormal), r2 = cross(surfNormal, sigmaX);
  float det = dot(sigmaX, r1) * facing;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * surfNormal - grad);
}`;
const glazeDefines = () =>
  `#define GLAZE_FOOT ${FOOT.toFixed(3)}\n#define GLAZE_EYE vec4(${EYES.angle}, ${EYES.height}, ${EYES.rx}, ${EYES.ry})\n#define GLAZE_EYE_LEAN ${EYES.lean.toFixed(3)}\n`;
function glazeWindow(material, strength, look) {
  material.userData.window = { value: strength };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windowStrength = material.userData.window;
    shader.uniforms.windowTint = look.window;
    shader.uniforms.edgeTint = look.edge;
    shader.uniforms.bounce = look.bounce;
    shader.uniforms.keyWorld = look.direction;
    shader.uniforms.glazeR = look.radius;
    shader.vertexShader =
      "varying vec3 vLocalNormal, vLocalPos;\n" +
      shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvLocalNormal = objectNormal;\nvLocalPos = position;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float windowStrength, glazeR;\nuniform vec3 keyWorld;\nuniform vec3 windowTint, edgeTint, bounce;\nvarying vec3 vLocalNormal, vLocalPos;\n" +
          glazeDefines() +
          GLAZE_COMMON
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 coatP = vLocalPos / glazeR;
        float coatT = glazeThickness(coatP);
        float glazed = step(GLAZE_FOOT, coatP.y);
        float coatThick = smoothstep(0.5, 1.0, coatT) * glazed, coatThin = (1.0 - smoothstep(0.05, 0.5, coatT)) * glazed;
        // Pooled: deeper, the blue more so than the white; thin: paler, the body's cream showing.
        float coatBlue = clamp((diffuseColor.b - diffuseColor.r) * 3.0, 0.0, 1.0);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.82, 0.93), coatThick * mix(0.35, 1.0, coatBlue));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.6 + vec3(0.3, 0.29, 0.26), 0.45 * coatThin);
        float coatRough = mix(1.0, 0.75, coatThick) * mix(1.0, 1.3, coatThin);
        // The surface: the runs' undulation and a fine peel, in pixels.
        float coatH = glazed * (1.0 - glazeOnEyes(coatP)) * ((coatT - 0.5) * 2.0 + 0.12 * (glazeNoise(coatP * 14.0) - 0.5));
        float coatAO = glazeOcclusion(coatP, normalize(vLocalNormal));`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * coatRough, 0.0, 1.0);"
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nvec3 coatFlat = normal;\nnormal = glazeBump(-vViewPosition, normal, coatH, faceDirection);"
      )
      .replace(
        "#include <clearcoat_normal_fragment_maps>",
        "#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = glazeBump(-vViewPosition, clearcoatNormal, 0.5 * coatH, faceDirection);\n#endif"
      )
      .replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoatRoughness = clamp(material.clearcoatRoughness * coatRough, 0.0525, 1.0);\n#endif"
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= coatAO;
        reflectedLight.indirectSpecular *= mix(1.0, coatAO, 0.8);
        reflectedLight.directDiffuse *= mix(1.0, coatAO, 0.6);
        reflectedLight.directSpecular *= mix(1.0, coatAO, 0.6);
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= mix(1.0, coatAO, 0.8);
        clearcoatSpecularDirect *= mix(1.0, coatAO, 0.6);
        #endif`
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 wn = normalize(mix(coatFlat, normal, 0.55));
          vec3 worldN = inverseTransformDirection(wn, viewMatrix);
          outgoingLight += diffuseColor.rgb * bounce * (1.0 - smoothstep(-0.75, 0.2, worldN.y));
          outgoingLight *= mix(edgeTint, vec3(1.0), smoothstep(0.0, 0.34, wn.z));
          // The prefiltered room supplies the surroundings. Resolve the broad source over it,
          // spreading the reflection further along the height of the window than its width.
          vec3 ray = inverseTransformDirection(reflect(vec3(0.0, 0.0, -1.0), wn), viewMatrix);
          vec3 delta = ray - keyWorld;
          delta.y *= 0.55;
          float lobe = exp(-dot(delta, delta) * 7.5 / coatRough);
          outgoingLight += windowTint * lobe * windowStrength * 0.32 * coatAO * glazed;
          // Roll off just the bright end as the white belly swings through the key.
          vec3 peak = max(outgoingLight - 0.78, vec3(0.0));
          outgoingLight = min(outgoingLight, 0.78) + peak / (1.0 + 4.55 * peak);
        }
        #include <opaque_fragment>`
      );
  };
}

// Inside the mug: the walls and floor see less of the room the deeper they are, and the key reaches only
// what sees it over the lip (the rim's shadow, from the key's direction in the body's frame, look.key).
const GLAZE_RIM = `
float rimExposure(vec3 p, vec3 key, float blur) {
  if (key.y <= 0.0) return 0.0;
  vec2 over = p.xz + key.xz * (${SHAPE.rim.toFixed(3)} - p.y) / key.y;
  return 1.0 - smoothstep(${SHAPE.inner.toFixed(3)} - blur, ${SHAPE.inner.toFixed(3)} + blur, length(over));
}
float rimLight(vec3 p, vec3 key) {
  return rimExposure(p, key, 0.12);
}`;
function glazeInside(material, look) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.glazeR = look.radius;
    shader.uniforms.keyLocal = look.key;
    shader.vertexShader =
      "varying vec3 vLocalPos;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocalPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float glazeR;\nuniform vec3 keyLocal;\nvarying vec3 vLocalPos;\n" + GLAZE_RIM)
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        vec3 insideP = vLocalPos / glazeR;
        float insideLit = rimLight(insideP, keyLocal);
        float insideDeep = mix(0.3, 0.85, smoothstep(${SHAPE.floor.toFixed(3)}, ${(SHAPE.rim - 0.05).toFixed(3)}, insideP.y));
        reflectedLight.directDiffuse *= insideLit;
        reflectedLight.directSpecular *= insideLit;
        reflectedLight.indirectDiffuse *= insideDeep;
        reflectedLight.indirectSpecular *= insideDeep;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect *= insideLit;
        clearcoatSpecularIndirect *= insideDeep;
        #endif`
      );
  };
}

// The coffee and what floats on it are drawn as discs as wide as the belly and kept inside the wall
// here, where the wall's radius at each height is known (WALL samples from the floor to the lip's
// crown, in pixels). With `tint`, the coffee's colour is laid on too: dark in the middle, warmer
// where it is shallow toward the wall, and a pale meniscus where it climbs the glaze.
const WALL = 32;
function insideWall(material, wall, tint, look) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wall, tint || {});
    if (look) Object.assign(shader.uniforms, { glazeR: look.radius, keyLocal: look.key });
    shader.vertexShader =
      `uniform mat4 bodyInverse;
      uniform vec3 wave;
      varying vec3 vBody;
      ` +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          // First antisymmetric mode: the slosh rises on one side and falls
          // on the other. Work in desk pixels, even on the smaller foam disc.
          vec2 span = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
          vec2 q = position.xy * span;
          float edge = max(0., 1. - dot(q,q)*wave.z);
          float rise = dot(q,wave.xy);
          transformed.z += rise*edge*edge;
          #ifndef FLAT_SHADED
            #ifdef STANDARD
              vec2 grad = wave.xy*edge*edge - 4.*rise*edge*wave.z*q;
              vNormal = normalize(normalMatrix*vec3(-grad*span,1.));
            #endif
          #endif`
        )
        .replace("#include <project_vertex>", "#include <project_vertex>\nvBody = (bodyInverse * modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader =
      `uniform float wall[${WALL}];\nuniform vec2 wallSpan;\nvarying vec3 vBody;\n` +
      (tint ? "uniform mat4 bodyInverse;\nuniform vec3 coffeeDeep, coffeeEdge, meniscus;\nuniform float meniscusWidth;\n" : "") +
      (look ? "uniform float glazeR;\nuniform vec3 keyLocal;\n" + GLAZE_RIM + "\n" : "") +
      (look
        ? shader.fragmentShader
            .replace(
              "#include <normal_fragment_maps>",
              `#include <normal_fragment_maps>
              // The meniscus turns up the wall. Its normal leans inward in the liquid plane.
              vec3 radial = mat3(viewMatrix) * (vec3(vBody.x, 0.0, vBody.z) * mat3(bodyInverse));
              vec3 away = radial - normal * dot(radial, normal);
              float curl = 1.0 - smoothstep(0.0, meniscusWidth * 1.8, wallGap);
              normal = normalize(normal - 0.42 * curl * away / max(length(away), 0.001));

              // Trace the refracted view toward the floor or the local cylinder of the cup.
              // Short paths pick up warm light from the clay. The body of the drink absorbs it.
              vec3 incident = vec3(0.0, 0.0, -1.0);
              vec3 through = mat3(bodyInverse) * inverseTransformDirection(refract(incident, normal, 1.0 / 1.34), viewMatrix);
              float slope = max(dot(through.xz, through.xz), 0.0001);
              float along = dot(vBody.xz, through.xz);
              float span = max(0.0, wallR * wallR - dot(vBody.xz, vBody.xz));
              float sidePath = (sqrt(along * along + slope * span) - along) / slope;
              float path = min(sidePath, max(0.0, vBody.y - wallSpan.x) / max(-through.y, 0.001));
              float amber = max(exp(-2.9 * path / glazeR), 0.78 * exp(-4.8 * wallGap / glazeR));
              diffuseColor.rgb *= mix(coffeeDeep, coffeeEdge, amber);
              diffuseColor.rgb = mix(diffuseColor.rgb, meniscus, curl * curl * 0.46);`
            )
            .replace(
              "#include <aomap_fragment>",
              `#include <aomap_fragment>
              vec3 reflected = mat3(bodyInverse) * inverseTransformDirection(reflect(incident, normal), viewMatrix);
              float depth = clamp((wallSpan.x + wallSpan.y - vBody.y) / glazeR, 0.0, 1.6);
              float sky = rimExposure(vBody / glazeR, reflected, 0.19 + depth * 0.36);
              float coffeeLit = rimLight(vBody / glazeR, keyLocal);
              reflectedLight.directDiffuse *= coffeeLit;
              reflectedLight.directSpecular *= coffeeLit;
              reflectedLight.indirectDiffuse *= mix(0.64, 0.95, sky);
              reflectedLight.indirectSpecular *= mix(0.38, 0.84, sky);
              // Warm reflection off the wet inside of the cup where the rim hides the room.
              reflectedLight.indirectDiffuse += coffeeEdge * (1.0 - sky) * 0.32;`
            )
        : shader.fragmentShader
      ).replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
          float wallT = clamp((vBody.y - wallSpan.x) / wallSpan.y, 0.0, 1.0) * ${WALL - 1}.0;
          int wallI = int(floor(wallT));
          float wallR = mix(wall[wallI], wall[min(wallI + 1, ${WALL - 1})], fract(wallT));
          float wallGap = wallR - length(vBody.xz);
          if (wallGap < 0.0) discard;`
      );
  };
}

// The pencil marks live on the clay and the coffee. Two differently tilted families
// of strokes run over the curved surface. At grazing angles the fine marks merge
// into tone instead of swimming across the outline. A negative sign means chalk.
function pencilFinish(material, pencil, position) {
  const shade = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "|desk-pencil|" + position;
  material.onBeforeCompile = (shader, renderer) => {
    shade.call(material, shader, renderer);
    shader.uniforms.deskPencil = pencil;
    if (position === "vClay") {
      shader.vertexShader =
        "varying vec3 vClay;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvClay = position;");
      shader.fragmentShader = "varying vec3 vClay;\n" + shader.fragmentShader;
    }
    shader.fragmentShader =
      `
      uniform float deskPencil;
      float pencilLine(float phase, float width) {
        float spread = max(0.025, 0.5 * fwidth(phase));
        float line = 1.0 - smoothstep(width - spread, width + spread, abs(fract(phase) - 0.5));
        return mix(line, 2.0 * width, smoothstep(0.18, 0.48, spread));
      }
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        if (deskPencil != 0.0) {
          vec3 paperP = ${position};
          float grain = sin(dot(paperP, vec3(0.97, 1.31, 0.71))) * sin(dot(paperP, vec3(1.14, -0.65, 1.53)));
          float tone = sqrt(clamp(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0));
          bool chalk = deskPencil < 0.0;
          float pressure = chalk ? smoothstep(0.04, 0.5, tone) : 1.0 - smoothstep(0.05, 0.94, tone);
          float wander = 0.065 * sin(paperP.x * 0.36 + paperP.z * 0.13) + grain * 0.055;
          float strokes = pencilLine(dot(paperP, vec3(0.174, -0.19, 0.116)) + wander, 0.045 + pressure * 0.145);
          float crossInk = pencilLine(dot(paperP, vec3(0.133, 0.21, -0.13)) - wander, 0.085);
          float hatching = max(strokes, crossInk * smoothstep(0.52, 0.88, pressure));
          float border = 1.0 - smoothstep(0.12, 0.34 + grain * 0.035, abs(normal.z));
          float graphite = smoothstep(0.05, 0.81, tone) + 0.028 * grain;
          // Let the small, bright eye glints show through the chalk.
          float value = chalk ? tone * 0.93 + 0.025 : mix(tone, graphite, 0.51);
          hatching *= 1.0 - smoothstep(0.48, 0.93, tone);
          value = mix(value, chalk ? 0.91 : 0.09, max(border * 0.88, 0.64 * pressure * hatching));
          outgoingLight = vec3(value * value);
        }
        #include <opaque_fragment>`
      );
  };
}

function softDisc(THREE, stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  return canvasTexture(THREE, c);
}

// The room the glaze and the coffee reflect: a warm, dim room, a tall window to the upper left and a
// little behind, a paler wall in front, and the desk below. Built once, prefiltered for roughness.
// The defines three.js gives its own materials to read a blurred room picture (PMREM's packed
// mip chain), for a shader of our own that reads the same picture.
function roomEnvironment(THREE, renderer) {
  const room = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: 0x6b6258, side: THREE.BackSide }));
  room.add(box);
  const panel = (w, h, colour, position, look) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide }));
    mesh.position.set(...position);
    mesh.lookAt(...look);
    room.add(mesh);
  };
  // The window: tall, bright, to the left, a little behind and above.
  panel(2.4, 4.4, new THREE.Color(5.2, 5.0, 4.6), [-4.9, 1.6, -1.2], [0, 0, 0]);
  // A softer second pane in front of it, and a pale wall facing the mug.
  panel(1.6, 3.6, new THREE.Color(2.4, 2.35, 2.2), [-4.9, 1.3, 1.6], [0, 0, 0]);
  panel(7, 3, new THREE.Color(1.15, 1.1, 1.02), [0, 1.5, 4.9], [0, 0, 0]);
  // The desk below: warm.
  panel(10, 10, new THREE.Color(0.95, 0.78, 0.58), [0, -4.9, 0], [0, 0, 0]);
  // The ceiling: dim and cool.
  panel(10, 10, new THREE.Color(0.9, 0.92, 0.96), [0, 4.9, 0], [0, 0, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  room.traverse((o) => {
    o.geometry?.dispose?.();
    o.material?.dispose?.();
  });
  return target;
}

// A mug left empty on the desk is found filled again after this long (somebody always pours another).
const REFILL_AFTER = 45;
// The level the last cup was poured to, which leaves a tide line inside as it is drunk down (none once
// the mug has been washed up for the night).
function pouredTo(minute) {
  const m = (((Number(minute) || 0) % 1440) + 1440) % 1440;
  if (m >= 1320 || m < 450) return 0;
  return m >= 845 ? coffeeLevel(845) : coffeeLevel(450);
}
// How fresh the cup is: 1 just after it was poured, 0 once `minutes` have passed (pours at 7:30 and 14:05).
function freshness(minute, minutes) {
  const m = (((Number(minute) || 0) % 1440) + 1440) % 1440;
  let since = Infinity;
  for (const poured of [450, 845]) if (m >= poured) since = Math.min(since, m - poured);
  return since === Infinity ? 0 : 1 - smooth(minutes * 0.3, minutes, since);
}

// onSound(kind, strength, material): "land" on "ceramic" as the mug leaves and meets the desk, "pour"
// while coffee is landing (strength follows how much), "drip" for single drops.
export function createDeskMug({
  THREE,
  canvas,
  radius = 58,
  minute = 600,
  recipe = "americano",
  still = false,
  fade = false,
  onChange = () => {},
  onSound = () => {},
}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;
  // Asking after every shader whether it compiled makes the browser finish compiling it there and then;
  // on a slow machine that stalled the first frames of the spill for half a second.
  renderer.debug.checkShaderErrors = false;
  // Two views of one desk: the desk itself (the spill on it) is seen as the page shows it, straight down
  // while the homepage is flat; the mug, a standing thing, is always seen a little from the front.
  const scene = new THREE.Scene(),
    deskScene = new THREE.Scene(),
    // The beads hanging from the desk's lip and falling from it belong to the spill and are drawn with
    // it, but seen as the mug is.
    fallScene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000),
    deskCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  let environment = roomEnvironment(THREE, renderer);
  scene.environment = environment.texture;
  // Sky from above, warm desk bounce from below, and the key: by day from the window the glaze and the
  // spill reflect (to the left, a little behind and above: roomEnvironment, and windowDir in the spill's
  // shader), by evening from the lamp the spill's sheen shows (lampDir).
  scene.add(new THREE.HemisphereLight(0xf4f1ea, 0xc69a6c, 0.9));
  const KEY = { noon: new THREE.Vector3(-4.9, 1.6, -1.2).normalize(), evening: new THREE.Vector3(0.45, 0.8, -0.4).normalize() };
  const key = new THREE.DirectionalLight(0xfff1dc, 1.7);
  key.position.copy(KEY.noon).multiplyScalar(400);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.2);
  fill.position.set(300, 160, 200);
  scene.add(fill);

  // The small cup holds less on the same desk. Scale all transfers and
  // accounting by volume together, so the smaller footprint costs no liquid.
  const R = radius,
    mugVolume = FILM.mug * (R / 54) ** 3,
    pxPerMetre = (SHAPE.inner * R) / CUP.radius;

  // The mug, built around its own centre so it turns in the hand.
  const mug = new THREE.Group(),
    body = new THREE.Group();
  body.position.y = -SHAPE.centre * R;
  mug.add(body);
  scene.add(mug);
  // The glaze's windows and its silhouette's tint, shared by its glazed parts and changed at evening.
  const look = {
    window: { value: new THREE.Color(INK.window) },
    edge: { value: new THREE.Color(INK.glazeEdge) },
    bounce: { value: new THREE.Color(INK.bounce) },
    direction: { value: KEY.noon.clone() },
    // The mug's radius in pixels, and the key's direction in the body's frame (set as the mug moves).
    radius: { value: R },
    key: { value: new THREE.Vector3(0, 1, 0) },
  };
  // Glaze: a glossy coat over a flat-printed body; its highlights broad and soft, never a white dot.
  // Each glazed part holds the room itself, so how much of it each reflects can differ (and drop at evening).
  const ceramic = (options, windowStrength = 0) => {
    const material = new THREE.MeshPhysicalMaterial({
      roughness: 0.4,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.24,
      envMap: environment.texture,
      envMapIntensity: 1,
      ...options,
    });
    material.userData.env = material.envMapIntensity;
    if (windowStrength) glazeWindow(material, windowStrength, look);
    return material;
  };
  const lathe = (points, ...rest) =>
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r * R, y * R)),
      ...rest
    );
  // The front of the texture (u = 0.5) faces the visitor (+z).
  const outside = new THREE.Mesh(lathe(OUTLINE, 96, Math.PI), ceramic({ map: sideTexture(THREE), clearcoatMap: footMask(THREE) }, 0.75));
  body.add(outside);
  const insideMap = insideTexture(THREE);
  const inside = new THREE.Mesh(
    lathe(INNER, 96, Math.PI),
    ceramic({ map: insideMap, side: THREE.DoubleSide, roughness: 0.38, clearcoatRoughness: 0.2, envMapIntensity: 0.55 })
  );
  glazeInside(inside.material, look);
  body.add(inside);
  const floorMap = floorTexture(THREE);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(INNER[INNER.length - 1][0] * R, 64),
    ceramic({ map: floorMap, roughness: 0.4, envMapIntensity: 0.5 })
  );
  glazeInside(floor.material, look);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = SHAPE.floor * R + 0.05;
  body.add(floor);
  // The base, recessed inside the bare foot ring, glazed over its painted mouth.
  const base = new THREE.Mesh(new THREE.CircleGeometry(OUTLINE[0][0] * R, 96), ceramic({ map: baseTexture(THREE), envMapIntensity: 0.6 }));
  base.rotation.x = Math.PI / 2;
  base.position.y = OUTLINE[0][1] * R;
  body.add(base);
  // The handle: one big ear of constant, nearly round section, with a short fillet where it is
  // pressed into the body at both ends.
  const handleCurve = new THREE.CatmullRomCurve3(HANDLE.map(([x, y]) => new THREE.Vector3(x * R, y * R, 0)));
  const handleGeometry = new THREE.TubeGeometry(handleCurve, 72, HANDLE_TUBE * R, 20);
  const handleRings = [];
  {
    const position = handleGeometry.attributes.position,
      centre = new THREE.Vector3(),
      v = new THREE.Vector3();
    for (let i = 0; i <= 72; i++) {
      const t = i / 72,
        swell = 1 + 0.4 * Math.exp(-((t / 0.035) ** 2)) + 0.4 * Math.exp(-(((1 - t) / 0.035) ** 2));
      handleCurve.getPointAt(t, centre);
      handleRings.push({ x: centre.x, y: centre.y, radius: HANDLE_TUBE * R * swell * 1.08 });
      for (let j = 0; j <= 20; j++) {
        const k = i * 21 + j;
        v.fromBufferAttribute(position, k).sub(centre).multiplyScalar(swell).add(centre);
        position.setXYZ(k, v.x, v.y, v.z);
      }
    }
    handleGeometry.computeVertexNormals();
  }
  handleGeometry.scale(1, 1, 1.08);
  const glazed = ceramic({ map: handleTexture(THREE) }, 0.75);
  const handle = new THREE.Mesh(handleGeometry, glazed);
  body.add(handle);
  // The fin, glazed like the handle.
  if (FIN.show) body.add(new THREE.Mesh(finGeometry(THREE, R), glazed));

  // The coffee: a level plane cut by the inside wall, clipped at the rim and the floor.
  const rimPlane = new THREE.Plane(),
    floorPlane = new THREE.Plane();
  const wall = {
    bodyInverse: { value: new THREE.Matrix4() },
    wave: { value: new THREE.Vector3() },
    wall: { value: Array.from({ length: WALL }, (_, i) => wallRadius((i / (WALL - 1)) * CUP.depth) * pxPerMetre) },
    wallSpan: { value: new THREE.Vector2(SHAPE.floor * R, (SHAPE.rim - SHAPE.floor) * R) },
  };
  const coffeeMaterial = new THREE.MeshPhysicalMaterial({
    map: coffeeTexture(THREE),
    roughness: 0.17,
    ior: 1.34,
    envMap: environment.texture,
    envMapIntensity: 1,
    clippingPlanes: [rimPlane, floorPlane],
    side: THREE.DoubleSide,
  });
  let drink = DRINKS[recipe];
  const absorption = { value: new THREE.Vector3(...drink.absorb) };
  const pool = { value: new THREE.Vector3(...drink.pool) };
  const tones = {
    coffeeDeep: { value: new THREE.Color(drink.deep) },
    coffeeEdge: { value: new THREE.Color(drink.edge) },
    meniscus: { value: new THREE.Color(drink.rim) },
    meniscusWidth: { value: 0.04 * R },
  };
  const lip = new THREE.Vector3(),
    lipSide = new THREE.Vector3(),
    floorPoint = new THREE.Vector3();
  const toppings = drinkToppings(THREE, body, scene, R, SHAPE.rim);
  insideWall(coffeeMaterial, wall, tones, look);
  // Intermediate rings give the wave curvature between the centre and lip.
  // Draw both films with the same mesh and bend in their shared shader.
  const liquidDisk = new THREE.RingGeometry(0, 1, 64, 8);
  const surface = new THREE.Mesh(liquidDisk, coffeeMaterial);
  surface.matrixAutoUpdate = false;
  scene.add(surface);
  // During a pour the free surface ends at a chord across the opening.
  // Looking into a tipped cup, we also see the liquid below that chord.
  // Close just the submerged segment at the lip, in the stream's colour.
  const cut = { value: new THREE.Vector4() };
  const mouth = new THREE.Mesh(
    new THREE.CircleGeometry(SHAPE.inner * R, 64),
    new THREE.ShaderMaterial({
      uniforms: { cut, pool, radius: { value: R }, night: { value: 0 } },
      vertexShader: `
        varying vec2 disk;
        varying float head;
        uniform vec4 cut;
        uniform float radius;
        void main() {
          disk=uv*2.-1.;
          head=-dot(cut,modelMatrix*vec4(position,1.))/radius;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 disk;
        varying float head;
        uniform float night;
        uniform vec3 pool;
        void main(){
          if(head<0.)discard;
          float rim=smoothstep(.82,1.,length(disk));
          float crest=1.-smoothstep(0.,.06,head);
          vec3 dye=pool*mix(.98,.81,smoothstep(0.,.62,head));
          float glint=(.12+.1*disk.y)*rim+.10*crest;
          gl_FragColor=vec4(mix(dye,vec3(1.,.92,.8),glint)*mix(1.,.62,night),1.);
        }`,
    })
  );
  mouth.rotation.x = -Math.PI / 2;
  mouth.position.y = (SHAPE.rim - 0.015) * R;
  body.add(mouth);
  // What floats on it is drawn to the wall's radius at the coffee's height.
  const onWall = new THREE.Vector3();
  function toWall() {
    this.matrixWorld.copy(this.matrix);
    onWall.setFromMatrixPosition(this.matrix).applyMatrix4(wall.bodyInverse.value);
    const k = wallRadius((onWall.y / R - SHAPE.floor) * FORM.metres) / FORM.metres / (SHAPE.belly * 0.985),
      e = this.matrixWorld.elements;
    for (const i of [0, 1, 2, 4, 5, 6]) e[i] *= k;
  }
  // A fresh pour leaves a few bubbles at the wall; they are gone within the hour.
  const cremaMaterial = new THREE.MeshBasicMaterial({
    map: bubbleTexture(THREE, drink),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    clippingPlanes: [rimPlane, floorPlane],
    side: THREE.DoubleSide,
  });
  if (drink.foam) milkPattern(cremaMaterial.map, recipe === "chai");
  insideWall(cremaMaterial, wall);
  const crema = new THREE.Mesh(liquidDisk, cremaMaterial);
  crema.matrixAutoUpdate = false;
  crema.onBeforeRender = toWall;
  scene.add(crema);
  // At evening (the site's dark palette) the mug takes less light and reflects the warm lamp: lower
  // in key, never glowing against the dark desk.
  const sky = scene.children.find((o) => o.isHemisphereLight);
  const pencil = { value: 0 };
  for (const part of [outside, inside, floor, base, handle]) pencilFinish(part.material, pencil, "vClay");
  pencilFinish(coffeeMaterial, pencil, "vBody");
  let lookDark = -1;
  function lightCup(dark) {
    // Update before computing either shadow, including a theme change on an otherwise still frame.
    wall.bodyInverse.value.copy(body.matrixWorld).invert();
    look.direction.value.copy(dark ? KEY.evening : KEY.noon);
    look.key.value.copy(look.direction.value).transformDirection(wall.bodyInverse.value);
    if (dark === lookDark) return;
    lookDark = dark;
    key.position.copy(look.direction.value).multiplyScalar(400);
    const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color(INK.evening), dark);
    for (const material of [outside.material, inside.material, floor.material, base.material, glazed]) {
      material.color.copy(tint);
      material.envMapIntensity = material.userData.env * lerp(1, 0.3, dark);
    }
    coffeeMaterial.envMapIntensity = lerp(0.7, 0.3, dark);
    look.window.value.set(dark ? INK.windowEvening : INK.window).multiplyScalar(dark ? 0.4 : 1);
    look.bounce.value.set(INK.bounce).multiplyScalar(dark ? 0.45 : 1);
    sky.intensity = lerp(0.9, 0.75, dark);
    key.intensity = lerp(1.7, 1.1, dark);
    key.color.set(dark ? 0xffd2a6 : 0xfff1dc);
    fill.intensity = lerp(0.2, 0.18, dark);
  }
  const themeWatch = new MutationObserver(() => {
    if (disposed) return themeWatch.disconnect();
    updateSpillLook();
    request();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme-mode", "data-art-style"] });
  // Steam over a hot cup: three faint wisps that rise and fade.
  const steamMap = steamTexture(THREE);
  const steam = [0, 1, 2].map((i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamMap, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff }));
    sprite.userData.phase = i / 3;
    sprite.userData.side = (i - 1) * 0.28;
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });

  // What falls: a stream of drops from the lip, and beads that run off the desk's edge.
  const DROPS = 120,
    drops = [];
  // Coffee in the air: brown where the light crosses a lot of it, amber at the thin edge where it
  // crosses little, and one small sharp glint of the window. Colours are written as they appear.
  const coffeeDrop = (fades) =>
    new THREE.ShaderMaterial({
      defines: fades ? { PENDANT: 1 } : {},
      transparent: fades,
      depthWrite: !fades,
      uniforms: { night: { value: 0 }, pool },
      vertexShader: `
        attribute float fade;
        #ifdef PENDANT
        attribute vec3 neck; // height to the lip, radius at the waist and reach back onto the desk
        #endif
        varying float vFade;
        #ifdef PENDANT
        varying float vStem;
        #endif
        varying vec3 vN;
        void main() {
          vec4 p = vec4(position, 1.0);
          vec3 nn = normal;
          #ifdef PENDANT
          vStem = step(.01, neck.x) * smoothstep(.61,.78,uv.y);
          // Stretch the upper shoulder of a hanging drop back to the wet
          // edge. The same surface pinches in the middle and flares where
          // it meets the film, without a seam between two separate spheres.
          if (neck.x > 0. && uv.y > .625) {
            float t = (uv.y - .625) / .375;
            float waist = smoothstep(.0,.55,t);
            float flare = smoothstep(.54,.9,t);
            vec2 outwards = position.xz / max(.0001, length(position.xz));
            float r = mix(length(position.xz), neck.y, waist) + .39 * flare;
            p.xz = outwards * r;
            p.y = mix(position.y, neck.x, smoothstep(.02,1.,t));
            p.z -= neck.z * smoothstep(.45,1.,t);
            nn = vec3(outwards.x, .67 * (1. - waist) - .56 * flare, outwards.y);
            if (t >= 1.) nn = vec3(0.,1.,0.);
          }
          #endif
          #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          mat3 m = mat3(instanceMatrix);
          nn = normalize(m * (nn / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
          #endif
          vN = normalize(normalMatrix * nn);
          vFade = fade;
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }`,
      fragmentShader: `
        uniform float night;
        uniform vec3 pool;
        varying float vFade;
        #ifdef PENDANT
        varying float vStem;
        #endif
        varying vec3 vN;
        void main() {
          vec3 n = normalize(vN);
          // The centreline can double back for a frame as a drop separates.
          if (n.z < 0.) n = -n;
          float through = n.z;
          vec3 edge = mix(pool, vec3(1.,.93,.76),.18);
          vec3 colour = mix(edge, pool * .88, smoothstep(.06,.91,through));
          float glint = pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.66) + vec3(0.0, 0.0, 1.0))), 0.0), 70.0);
          float sky = 0.1 * smoothstep(0.3, 1.0, n.y) * (1.0 - through);
          colour = colour * mix(1.0, 0.62, night);
          colour = mix(colour,vec3(1.,.95,.88),glint * .69 + sky);
          #ifdef PENDANT
          // Thin liquid transmits the page around a curved shoulder.
          float opacity = mix(.29 + .67 * smoothstep(.08,.66,through), .85, vStem);
          colour += vec3(.13,.068,.014) * (1.-through);
          // The thin neck is seldom face-on. Its continuous strip of
          // transmitted colour keeps the shoulder attached to the edge.
          colour = mix(colour, pool * mix(.98,.62,night), .63 * vStem);
          float windowLight = pow(max(0., dot(n, normalize(vec3(-.46,-.08,.88)))), 19.);
          colour = mix(colour, vec3(1.,.94,.85), .53 * windowLight);
          gl_FragColor = vec4(colour, vFade * opacity);
          #else
          gl_FragColor = vec4(colour, vFade);
          #endif
        }`,
    });
  const dropMaterial = coffeeDrop(false);
  const dropGeometry = new THREE.SphereGeometry(1, 12, 10);
  dropGeometry.setAttribute("fade", new THREE.InstancedBufferAttribute(new Float32Array(DROPS).fill(1), 1));
  const dropMesh = new THREE.InstancedMesh(dropGeometry, dropMaterial, DROPS);
  dropMesh.frustumCulled = false;
  dropMesh.count = 0;
  scene.add(dropMesh);
  // Beads and drops are drawn at this multiple of their radius in desk pixels: the mug's scene is
  // drawn smaller than the desk's, and a bead some 6 px across on the page needs it.
  const BEAD_DRAWN = 2.3;
  const beadCentre = (r, ripe) => 1.8 + r * (1.12 + 1.11 * ripe);
  const FALLS = 48,
    falls = [];
  // Drops leaving the desk, and the beads hanging from its lip: their own material, so each can fade.
  const fallMaterial = coffeeDrop(true);
  const fallGeometry = new THREE.SphereGeometry(1, 16, 16);
  const neck = new THREE.InstancedBufferAttribute(new Float32Array(FALLS * 3), 3);
  fallGeometry.setAttribute("neck", neck);
  const fallFade = new THREE.InstancedBufferAttribute(new Float32Array(FALLS).fill(1), 1);
  fallGeometry.setAttribute("fade", fallFade);
  const fallMesh = new THREE.InstancedMesh(fallGeometry, fallMaterial, FALLS);
  fallMesh.frustumCulled = false;
  fallMesh.count = 0;
  fallScene.add(fallMesh);
  // The pour itself: one smooth glossy ribbon through the stream's drops, thinner as it falls and
  // speeds up, breaking into separate drops near its foot and at its end.
  // A free end rounds off as the next drop pulls away. Reserve three
  // latitude rings for each cap, including a pole, in the same draw.
  const TUBE_SIDES = 10,
    CAP = 3,
    RINGS = DROPS + 2 * CAP;
  const section = Array.from({ length: TUBE_SIDES }, (_, i) => {
    const angle = (i * TAU) / TUBE_SIDES;
    return { u: Math.cos(angle), v: Math.sin(angle) };
  });
  const capProfile = Array.from({ length: CAP }, (_, i) => {
    const angle = ((i + 1) * Math.PI) / (2 * CAP);
    return { radius: Math.cos(angle), rise: Math.sin(angle) };
  });
  const tubePositions = new Float32Array(RINGS * TUBE_SIDES * 3),
    tubeNormals = new Float32Array(RINGS * TUBE_SIDES * 3),
    tubeIndex = new Uint16Array((RINGS - 1) * TUBE_SIDES * 6);
  for (let i = 0, o = 0; i < RINGS - 1; i++)
    for (let a = 0; a < TUBE_SIDES; a++) {
      const b = (a + 1) % TUBE_SIDES,
        p = i * TUBE_SIDES,
        q = p + TUBE_SIDES;
      tubeIndex.set([p + a, p + b, q + a, p + b, q + b, q + a], o);
      o += 6;
    }
  const tubeGeometry = new THREE.BufferGeometry();
  tubeGeometry.setAttribute("position", new THREE.BufferAttribute(tubePositions, 3).setUsage(THREE.DynamicDrawUsage));
  tubeGeometry.setAttribute("normal", new THREE.BufferAttribute(tubeNormals, 3).setUsage(THREE.DynamicDrawUsage));
  tubeGeometry.setAttribute("fade", new THREE.BufferAttribute(new Float32Array(RINGS * TUBE_SIDES).fill(1), 1));
  tubeGeometry.setIndex(new THREE.BufferAttribute(tubeIndex, 1));
  tubeGeometry.setDrawRange(0, 0);
  const tubeMesh = new THREE.Mesh(tubeGeometry, dropMaterial);
  tubeMesh.frustumCulled = false;
  scene.add(tubeMesh);
  const along = new THREE.Vector3(),
    side = new THREE.Vector3(),
    across = new THREE.Vector3();
  // Draws the longest unbroken run of the stream's drops (each within reach of the next) as the
  // ribbon, and returns which drops it took.
  const inRibbon = new Set();
  const path = new Float32Array(DROPS * 3);
  function drawStream() {
    inRibbon.clear();
    // The stream's drops in order of height (two leave the lip each step at slightly different speeds,
    // so their order in the list zigzags), and the longest run of them each within reach of the next.
    const stream = drops.filter((d) => !d.bead).sort((a, b) => a.y - b.y);
    let best = [0, 0];
    for (let i = 0, start = 0; i <= stream.length; i++) {
      const d = stream[i],
        e = stream[i - 1];
      if (!(d && e && Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z) < 14)) {
        if (i - start > best[1] - best[0]) best = [start, i];
        start = i;
      }
    }
    let [from, to] = best;
    if (to - from < 4) {
      tubeGeometry.setDrawRange(0, 0);
      return inRibbon;
    }
    // From its top down: drops further down fall faster and the stream thins (the flow is the same, so
    // its section shrinks); at its foot, where it has thinned most, two or three drops have broken away.
    const top = stream[to - 1],
      topSpeed = Math.max(40, Math.hypot(top.vx, top.vy, top.vz)),
      thickness = (d) => d.size * 0.95 * clamp((topSpeed / Math.max(40, Math.hypot(d.vx, d.vy, d.vz))) ** 0.33, 0.35, 1);
    for (let n = 0; n < 3 && to - from > 4 && thickness(stream[from]) < 0.6 * thickness(top); n++) from++;
    const count = to - from;
    // Its path, smoothed through its neighbours four times over (the lip end held where it is), so
    // drops that left a moving lip at slightly different points never kink it.
    for (let n = 0; n < count; n++) {
      const d = stream[from + n];
      inRibbon.add(d);
      path[n * 3] = d.x;
      path[n * 3 + 1] = d.y;
      path[n * 3 + 2] = d.z;
    }
    for (let pass = 0; pass < 4; pass++)
      for (let c = 0; c < 3; c++) {
        let previous = path[c];
        for (let n = 0; n < count - 1; n++) {
          const o = n * 3 + c,
            here = path[o],
            next = path[o + 3];
          path[o] = n === 0 ? (2 * here + next) / 3 : (previous + 2 * here + next) / 4;
          previous = here;
        }
      }
    // A young stream is short and its surface tension holds it nearly straight: drawn toward the
    // chord from its foot to the lip, less so as it lengthens into its arc.
    const straighten = 0.75 * clamp(1 - (count - 4) / 18, 0, 1);
    if (straighten > 0)
      for (let n = 1; n < count - 1; n++) {
        const t = n / (count - 1);
        for (let c = 0; c < 3; c++) {
          const o = n * 3 + c;
          path[o] += (path[c] + (path[(count - 1) * 3 + c] - path[c]) * t - path[o]) * straighten;
        }
      }
    const P = (n, c) => path[clamp(n, 0, count - 1) * 3 + c];
    for (let n = 0; n < count; n++) {
      const b = stream[from + n];
      const x = P(n, 0),
        y = P(n, 1),
        z = P(n, 2);
      along.set(P(n + 1, 0) - P(n - 1, 0), P(n + 1, 1) - P(n - 1, 1), P(n + 1, 2) - P(n - 1, 2));
      if (along.lengthSq() < 1e-6) along.set(0, -1, 0);
      along.normalize();
      side.set(0, 0, 1);
      if (Math.abs(along.z) > 0.9) side.set(1, 0, 0);
      side.cross(along).normalize();
      across.crossVectors(along, side);
      // Its width smoothed along it too, so it narrows evenly rather than in rings.
      const r =
        (thickness(stream[from + clamp(n - 2, 0, count - 1)]) +
          thickness(stream[from + clamp(n - 1, 0, count - 1)]) +
          thickness(b) +
          thickness(stream[from + clamp(n + 1, 0, count - 1)]) +
          thickness(stream[from + clamp(n + 2, 0, count - 1)])) /
        5;
      const end = n === 0 ? -1 : n === count - 1 ? 1 : 0;
      for (let s = 0; s < TUBE_SIDES; s++) {
        const { u, v } = section[s],
          nx = u * side.x + v * across.x,
          ny = u * side.y + v * across.y,
          nz = u * side.z + v * across.z,
          o = ((CAP + n) * TUBE_SIDES + s) * 3;
        tubePositions[o] = x + nx * r;
        tubePositions[o + 1] = y + ny * r;
        tubePositions[o + 2] = z + nz * r;
        tubeNormals[o] = nx;
        tubeNormals[o + 1] = ny;
        tubeNormals[o + 2] = nz;
        if (!end) continue;
        for (let k = 0; k < CAP; k++) {
          const { radius, rise } = capProfile[k];
          const j = o + end * (k + 1) * TUBE_SIDES * 3;
          tubeNormals[j] = nx * radius + end * rise * along.x;
          tubeNormals[j + 1] = ny * radius + end * rise * along.y;
          tubeNormals[j + 2] = nz * radius + end * rise * along.z;
          tubePositions[j] = x + tubeNormals[j] * r;
          tubePositions[j + 1] = y + tubeNormals[j + 1] * r;
          tubePositions[j + 2] = z + tubeNormals[j + 2] * r;
        }
      }
    }
    tubeGeometry.attributes.position.needsUpdate = true;
    tubeGeometry.attributes.normal.needsUpdate = true;
    tubeGeometry.setDrawRange(0, (count + CAP * 2 - 1) * TUBE_SIDES * 6);
    return inRibbon;
  }

  // The spill (spill.mjs) is drawn as one quad lying on the desk: the film's thickness colours what is
  // under it the way coffee absorbs light (thin amber, thick near black), its surface mirrors the room
  // faintly, and on paper the stain darkens the sheet without gloss.
  const SLIPS = 4;
  // It is drawn on two canvases of its own just under this one, and only when it changes, so the mug
  // can move over a still spill, and a spill spread or dry under a still mug, without the other being
  // drawn again. The first the page multiplies by (mix-blend-mode): on it the coffee filters what is
  // really there (the slip's words, the desk) instead of a guess at it. On the second, laid over it as
  // usual, are the deep coffee that hides what is under it and the light its surface mirrors. Without a
  // place to put them (no parent yet), both are drawn here over a measured desk colour instead.
  // A spill has no detail finer than its edge, a soft pixel, so its canvases are drawn at one pixel per
  // CSS pixel even on a dense screen.
  const SPILL_PIXEL_RATIO = 1;
  const layer = (name, blend) => {
    if (!canvas.parentNode) return null;
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.dataset[name] = "";
    canvas.parentNode.insertBefore(c, canvas);
    const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
    r.debug.checkShaderErrors = false;
    r.setClearColor(0x000000, 0);
    r.autoClear = false;
    return { canvas: c, renderer: r, blend };
  };
  const layers = [layer("homeDeskSpill", "multiply"), layer("homeDeskSheen", "normal")].filter(Boolean);
  const spillRenderer = layers[0]?.renderer ?? null,
    sheenRenderer = layers[1]?.renderer ?? null;
  let placeWatch = null;
  if (layers.length) {
    const copyPlace = () => {
      for (const { canvas: c, blend } of layers) {
        c.className = canvas.className;
        c.style.cssText = canvas.style.cssText;
        c.style.mixBlendMode = blend;
        c.style.pointerEvents = "none";
      }
    };
    copyPlace();
    placeWatch = new MutationObserver(copyPlace);
    placeWatch.observe(canvas, { attributes: true, attributeFilter: ["style", "class"] });
  }
  const spillScene = new THREE.Scene(),
    sheenScene = new THREE.Scene();
  const spillMaterial = new THREE.ShaderMaterial({
    defines: sheenRenderer ? { SPLIT: 1 } : {},
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      absorption,
      pool,
      scatter: { value: drink.scatter },
      waterMap: { value: null },
      melting: { value: false },
      impact: { value: new THREE.Vector4() },
      printLook: { value: 0 },

      field: { value: null },
      size: { value: new THREE.Vector2(1, 1) },
      rect: { value: new THREE.Vector4(0, 0, 1, 1) },
      ground: { value: new THREE.Vector3(0.94, 0.91, 0.86) },
      paperTone: { value: new THREE.Vector3(0.96, 0.96, 0.95) },
      slips: { value: Array.from({ length: SLIPS }, () => new THREE.Vector4(0, 0, 0, 0)) },
      turns: { value: new Array(SLIPS).fill(0) },
      slipCount: { value: 0 },
      eye: { value: new THREE.Vector3(0, 1, 0) },
      dark: { value: 0 },
      lows: { value: new THREE.Vector3(1e5, 1e5, 1e5) },
      strength: { value: 1 },
      // Toward the window the glaze mirrors (to the left, low and a little behind) and, by night,
      // toward the lamp (up and to the right, behind the desk).
      windowDir: { value: KEY.noon },
      lampDir: { value: KEY.evening },
    },
    vertexShader: `
      varying vec2 vDesk;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vDesk = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    // Colours are written as they should appear (sRGB); nothing converts them afterwards.
    fragmentShader: `
      uniform sampler2D field, waterMap;
      uniform bool melting;
      uniform vec2 size;
      uniform vec4 rect;
      uniform vec3 lows;
      uniform vec3 ground, paperTone, eye, absorption, pool;
      uniform vec4 slips[${SLIPS}];
      uniform float turns[${SLIPS}];
      uniform int slipCount;
      uniform float dark, strength, scatter;
      uniform vec4 impact;
      uniform int printLook;

      uniform vec3 windowDir, lampDir;
      varying vec2 vDesk;
      // The grid, smoothed with a cubic B-spline (four filtered taps), so cells never show as squares.
      // Stored as bytes: thickness x40, stain x80, ring x120, damp x400.
      vec4 F(vec2 d) {
        vec2 g = (d - rect.xy) / rect.zw * size - 0.5;
        vec2 b = floor(g), f = g - b;
        vec2 f2 = f * f, f3 = f2 * f;
        vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
        vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
        vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
        vec2 w3 = f3 / 6.0;
        vec2 s0 = w0 + w1, s1 = w2 + w3;
        vec2 t = 1.0 / size;
        vec2 p0 = (b - 0.5 + w1 / s0) * t, p1 = (b + 1.5 + w3 / s1) * t;
        vec4 v = s0.y * (s0.x * texture2D(field, vec2(p0.x, p0.y)) + s1.x * texture2D(field, vec2(p1.x, p0.y)))
          + s1.y * (s0.x * texture2D(field, vec2(p0.x, p1.y)) + s1.x * texture2D(field, vec2(p1.x, p1.y)));
        return v * vec4(255.0 / 40.0, 255.0 / 80.0, 255.0 / 120.0, 255.0 / 400.0);
      }
      float paperAt(vec2 d, float soft) {
        float paper = 0.0;
        for (int i = 0; i < ${SLIPS}; i++) {
          if (i >= slipCount) break;
          vec2 p = d - slips[i].xy;
          float c = cos(-turns[i]), s = sin(-turns[i]);
          p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          vec2 q = abs(p) - slips[i].zw + 10.0;
          float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 10.0;
          paper = max(paper, 1.0 - smoothstep(-soft, soft, sd));
        }
        return paper;
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = p - i;
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
      }
      vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      // The room as coffee mirrors it, in linear light (paper in daylight is about 0.9): below the
      // horizon the desk; above it the wall and the ceiling, dimmer than the paper and lighter toward
      // the window; the window itself only a soft glow, never a pane. By night the room is dark but for
      // a warm lamp.
      vec3 roomLight(vec3 d) {
        float w = max(dot(d, windowDir), 0.0);
        vec3 above = vec3(1.0, 0.96, 0.9) * (0.09 + 1.7 * (1.0 - smoothstep(-0.4, 0.2, d.x + 0.5 * d.z)));
        vec3 E = mix(toLinear(ground) * 0.8, above, smoothstep(-0.05, 0.05, d.y));
        E += vec3(1.0, 0.97, 0.92) * (10.0 * pow(w, 8.0) + 0.4 * pow(w, 3.0));
        float l = max(dot(d, lampDir), 0.0);
        vec3 night = E * vec3(0.1, 0.1, 0.12) + vec3(1.0, 0.7, 0.42) * (1.6 * pow(l, 32.0) + 0.22 * pow(l, 5.0));
        return mix(E, night, smoothstep(0.3, 0.6, dark));
      }
      void main() {
        vec2 cell = rect.zw / size;
        float onPaper = paperAt(vDesk, 1.2);
        // A slight, broad warp of the lookup, so a hold that ran along the grid never shows as a ruled line.
        vec2 P = vDesk + vec2(noise(vDesk * 0.045) - 0.5, noise(vDesk * 0.045 + 31.0) - 0.5) * 6.0;
        // A narrower stencil yields the local normal on either side of
        // the raised paper edge. Broad smoothing here erases the seam.
        float h = F(P).r;
        float xp = F(P + vec2(3.4, 0.0)).r, xm = F(P - vec2(3.4, 0.0)).r;
        float zp = F(P + vec2(0.0, 3.4)).r, zm = F(P - vec2(0.0, 3.4)).r;
        float hs = (2.0 * h + xp + xm + zp + zm) / 6.0;
        vec2 grad = vec2(xp - xm, zp - zm) / 6.8;
        float slope = length(grad);
        // Distance in pixels to the contact line, read from the smoothed height and slope: positive inside.
        float level = 0.2;
        float dist = (hs - level) / max(slope, 0.03);
        // On varnish the edge is crisp, a meniscus about a pixel wide; on paper it feathers over a few
        // pixels, raggedly along the fibres.
        dist += onPaper * (noise(vDesk * vec2(0.3, 0.1)) - 0.5) * 1.6;
        float feather = mix(0.7, 1.5, onPaper);
        float cover = smoothstep(-0.5 * feather, 0.5 * feather, dist) * step(0.02, max(h, hs));
        // Against the lip the liquid stops in a wandering line a few pixels short of it, except at the
        // low points where it runs over.
        vec3 dl = (vec3(vDesk.x) - lows) / 7.0;
        float runsOver = max(exp(-dl.x * dl.x), max(exp(-dl.y * dl.y), exp(-dl.z * dl.z)));
        float stopAt = 2.0 + 8.0 * noise(vec2(vDesk.x * 0.07, 3.1)) + 3.0 * noise(vec2(vDesk.x * 0.31, 7.7));
        float lipDistance = rect.y + rect.w - vDesk.y;
        float lip = mix(smoothstep(stopAt - .6, stopAt + .6, lipDistance), 1.,
                        runsOver * (.28 + .72 * smoothstep(.03, .84, runsOver + .07 * lipDistance)));
        cover *= lip;
        // Local thickness, rather than the deepest neighbour. A narrow meniscus
        // approaches zero at the contact line without flattening the middle.
        float plateau = mix(h, hs, .46);
        float d = plateau * cover * smoothstep(-.32, 1.45, dist);
        // Two trips through the film. The multiply canvas filters the real
        // page in display space, hence the effective display-space extinction.
        float dilution = melting ? texture2D(waterMap,(P-rect.xy)/rect.zw).r : 0.;
        vec3 T = exp(-absorption * .46 * d * (1.-dilution));
        // What soaked into the paper and dried on the desk, read through a fibrous warp a cell or two
        // wide. On paper the colour runs behind a pale damp front and gathers in a darker line at its
        // edge; damp paper is darker and greyer, and what is printed on it stays readable.
        float paperM = paperAt(vDesk, 0.6);
        vec2 warp = vec2(noise(vDesk * vec2(0.05, 0.14)) - 0.5, noise(vDesk * vec2(0.14, 0.05) + 17.0) - 0.5) * cell * 1.7;
        vec4 dried = F(vDesk + warp);
        float tint = 1.0 - 0.92 * dark;
        // The fibres remain visible through a layer of clear meltwater.
        float hiding = cover * (1.0 - dilution);
        float pigmentEdge = smoothstep(0.02, 0.1, dried.g) * (1.0 - smoothstep(0.16, 0.55, dried.g));
        vec3 Ts = exp(-0.58 * absorption * ((.98 * dried.g / (.65 + dried.g)) + 0.20 * pigmentEdge) * paperM * tint * (1.0 - 0.85 * hiding) * (1.0 - 0.6 * (1. - dilution) * smoothstep(-6.0, 0.0, dist)));
        // A dried contact line holds very little liquid. On a card much
        // of its pigment already lives in the fibre stain (Ts).
        float residue = min(1.2, dried.b) * mix(.55, .22, paperM);
        vec3 Tr = exp(-absorption * residue * tint);
        float damp = smoothstep(0.008, 0.06, dried.a) * paperM;
        vec3 Td = mix(vec3(1.0), vec3(0.75, 0.74, 0.72), damp * tint * (1.0 - 0.85 * hiding));
        // In a drawn world the wet body and the fibres carry the same ink.
        // Screen coordinates would make this swim when the reader tilts the desk.
        if (printLook > 0) {
          #ifdef MULTIPLY
          gl_FragColor = vec4(0.);
          return;
          #endif
          // Ink describes the light and surface. The liquid keeps the same
          // pigment in every print, with a thin wash over the paper and a
          // smaller cool reflection on the varnish.
          float depth = 1. - exp(-.47*d);
          float edge = (1. - smoothstep(.05,1.,abs(dist))) * smoothstep(.01,.08,slope);
          float stain = max(paperM * (.21*damp + .44*smoothstep(.015,.62,dried.g)),.35*smoothstep(.025,.65,dried.b));
          float wet = cover * smoothstep(.06,.4,d);
          float gleam = smoothstep(.09,.28,-dot(grad,vec2(-.88,-.46))) * wet;
          float tooth = noise(vDesk*vec2(.38,.8));
          vec3 milk = vec3(.985,.949,.837);
          vec3 pigment = mix(pool * .87, milk, .27*(1.-depth) + .08*dark);
          vec3 paint = pigment;
          float ink = max(stain,wet*(.35+.55*depth));
          if (printLook == 1) {
            vec2 dots = fract(mat2(.86,.5,-.5,.86)*vDesk*.32) - .5;
            float screen = 1.-smoothstep(.03+.1*depth,.12+.1*depth,length(dots));
            vec3 plate = mix(vec3(.05,.75,.88),vec3(.94,.28,.44),step(.0,grad.x+grad.y));
            paint = mix(mix(pigment,plate,edge*.58),vec3(.08,.09,.17),screen*.29*depth);
            paint = mix(paint,milk,step(.38,gleam)*.82);
            ink = max(ink,edge*.86);
          } else if (printLook == 2) {
            vec3 violet = mix(vec3(.404,.275,.506),vec3(.83,.76,.95),dark);
            float nib = (1.-smoothstep(.1,.75,abs(dist-1.3-.85*tooth)))*wet;
            paint = mix(pigment,violet,max(.81*edge,.4*nib));
            ink = max(ink*(.78+.21*tooth),edge*.84);
          } else if (printLook == 3) {
            float stroke = smoothstep(.45,1.,sin(dot(vDesk,vec2(1.1,1.85))+.8*tooth));
            float ghost = (1.-smoothstep(.12,1.1,abs(dist-2.6+tooth)))*wet;
            paint = vec3(mix(.08,.95,dark));
            ink = max(max(edge*.78,ghost*.4),ink*(.19+.34*stroke+.31*(1.-luma(pool))))*(1.-.73*gleam);
          } else if (printLook == 4) {
            float dab = noise(vec2(vDesk.x*.08,(vDesk.y+.38*vDesk.x)*.33));
            float value = depth + .35*(dab-.5) - .34*gleam;
            paint = mix(mix(pool,milk,.32),pigment,step(.37,value));
            paint = mix(paint,mix(pool,vec3(.2,.18,.26),.24),step(.76,value));
            ink *= .9+.1*dab;
          } else if (printLook == 5) {
            // Narrow bands along the cooling edge, away from the body.
            float band = depth + .05*stain;
            vec3 heat = mix(vec3(.39,.19,.52),vec3(.94,.42,.28),smoothstep(.04,.33,band));
            paint = mix(pigment,heat,.66*(1.-smoothstep(.10,.34,band)));
            paint = mix(paint,milk,.19*smoothstep(.77,.82,band));
            ink = max(ink,edge*.58);
          } else {
            // Three screen-printed values of the same beverage.
            paint = depth < .37 ? mix(pool,milk,.46) : (depth < .73 ? pool : pool*.86);
            ink = max(step(.26,stain)*.4,step(.15,d)*.84);
          }
          if(printLook!=3) paint = mix(paint,milk, (printLook==6 ? step(.45,gleam) : gleam)*.46);
          gl_FragColor = vec4(paint,1.) * (max(stain*.68,ink * (1.-.84*dilution)) * strength);
          return;
        }
        // Just outside a pool on varnish: its soft shadow away from the window, and a faint dark line
        // where the meniscus bends the light away.
        // The stopped film cannot cast a square shadow past the rim.
        float shade = lip * (1.0 - cover) * smoothstep(0.4, 1.6, F(P - vec2(2.6, -1.8)).r) * 0.12;
        float outer = lip * (1.0 - cover) * (1.0 - smoothstep(0.0, 1.0, -dist)) * step(0.05, slope) * (1.0 - onPaper);
        vec3 Tall = T * Ts * Tr * Td * (1.0 - shade) * (1.0 - 0.16 * outer * (1.0 - dark));
        #ifdef MULTIPLY
        // Drawn on its own canvas that the page multiplies by: the thin coffee filters whatever is under
        // it (the slip's words, the desk's grain). Premultiplied, transparent where nothing is filtered.
        vec3 Tm = mix(vec3(1.0), Tall, strength);
        float tm = min(Tm.r, min(Tm.g, Tm.b));
        gl_FragColor = vec4(Tm - tm, 1.0 - tm);
        return;
        #endif
        // Milk and fruit scatter more light than filtered coffee. Keep a
        // continuous optical path down to the typography and the card seam.
        vec3 body = pool * mix(1., .68, dark);
        float haze = 1. - exp(-scatter * d * (1.-dilution));
        // What the page shows under this canvas (the desk or a slip, seen through the coffee's filter
        // where that has a canvas of its own), and the colour this one is to make of it.
        vec3 page = mix(ground, paperTone, paperM);
        vec3 filtered = page * mix(vec3(1.0), Tall, strength);
        #ifdef SPLIT
        vec3 under = filtered;
        #else
        vec3 under = page;
        #endif
        // Milk folds into thin feathered bands along the contact line.
        float cream = noise(P*.092 + 2.5*noise(P*.039))-.5;
        body = mix(body,vec3(1.,.96,.86), scatter*(.22 + .38*cream + .18*exp(-.28*d)));
        vec3 colour = mix(filtered, body, haze);
        // The surface: flat on top, curving down over the last few pixels to the wedge at the edge, so
        // the curve lies where the coffee under it is already dark. Its normal is the film's own slope
        // inside and that curve at the edge.
        vec2 outward = -grad / max(slope, 1e-4);
        float bend = .53 * (1.0 - smoothstep(1.4, 4.7, dist)) * step(0.02, slope) * smoothstep(0.3, 1.2, plateau);
        vec2 tilt = -.5 * grad + outward * bend;
        // Sub-grid capillary ripples affect the reflected light alone.
        // Anchor them to the falling stream, never an idle stain or a bead.
        if (impact.w > .001) {
          vec2 offset = vDesk - impact.xy;
          float radius = length(offset);
          float wave = sin(radius*.71 - impact.z);
          tilt += offset / max(1.,radius) * (.31*wave*impact.w*exp(-radius*.072));
        }
        vec3 n = normalize(vec3(tilt.x, 1.0, tilt.y));
        vec3 V = normalize(eye);
        // It mirrors the room by Fresnel: a fiftieth where it lies flat under the eye, a soft sheen over
        // the coffee's own colour, and much more where the curve turns away from the eye, so a thin
        // bright line runs inside the far edge while the near edge, turned toward the eye, stays dark.
        float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
        vec3 r = reflect(-V, n);
        // The room is near: followed out from where each ray leaves the coffee, it is lighter toward the
        // window on that side of a pool, a broad soft gradient rather than an even film of light.
        vec3 seen = normalize(r * 300.0 + vec3(vDesk.x - 20.0, 0.0, vDesk.y - 60.0));
        vec3 mirrored = fresnel * roomLight(seen);
        // Glossy wherever liquid stands over a body of it; thin liquid soaking into paper is matte.
        float wet = cover * smoothstep(0.12, 0.55, plateau) * (1.0 - onPaper * (1.0 - smoothstep(0.16, .65, plateau)));
        // The high window casts a long broken reflection. Its position is
        // projected by the actual slope of the film and view direction.
        float pane = dot(seen,vec3(.75,.09,.61));
        float paneMask = 1. - smoothstep(.018,.085,abs(pane+.275));
        paneMask *= smoothstep(-.85,-.42,seen.z) * (1.-smoothstep(-.34,-.092,seen.z));
        float sash = 1. - .77*(1.-smoothstep(.003,.012,abs(dot(seen,vec3(-.61,0.,.75))+.315)));
        mirrored += vec3(.88,.94,1.) * (.108 * paneMask * sash * (1.-dark));
        // A thin, bright glancing reflection on the raised meniscus. It
        // breaks up naturally at the paper fibres and follows the wet front.
        float glint = smoothstep(.09,.21,slope) * (1. - smoothstep(.05,1.51,abs(dist-2.05)));
        vec2 key = mix(vec2(-.9,-.44), vec2(.73,-.68), dark);
        float catchLight = pow(max(dot(outward,key),.0), 3.);
        mirrored += mix(vec3(.82,.94,1.),vec3(1.,.72,.42),dark) * glint * (.046 + 1.37*catchLight);
        // A translucent film can brighten a dark surface as well as tint it.
        vec3 lit = toLinear(colour);
        mirrored *= wet * (.94 - .48 * haze) / (1. + 1.5*luma(mirrored));
        colour = toSRGB(lit + (1. - lit) * mirrored);
        // On the dark desk a dried coffee ring is a pale matte line, a little lighter than the desk.
        float tide = dark * (1.0 - cover) * (0.26 * smoothstep(0.04, 0.5, dried.b) + 0.14 * smoothstep(0.05, 0.6, dried.g + 0.6 * pigmentEdge) * paperM * (1.0 - damp));
        colour = mix(colour, min(vec3(.92), pool * .6 + .42), tide);
        // Laid over what is under it (premultiplied): the least cover that turns that into this colour,
        // so fine detail on the desk remains visible under the reflected light.
        vec3 lighter = max(colour - under, 0.0) / max(1.0 - under, 1e-3);
        vec3 darker = max(under - colour, 0.0) / max(under, 1e-3);
        float alpha = clamp(max(max(lighter.r, max(lighter.g, lighter.b)), max(darker.r, max(darker.g, darker.b))), 0.0, 1.0);
        alpha = max(alpha, haze);
        gl_FragColor = vec4(colour - (1.0 - alpha) * under, alpha) * strength;
      }`,
  });
  // Switch ink treatments when the visitor changes appearance, never in a flow
  // step. A new look reprints an existing stain without re-pouring the cup.
  function updateSpillLook() {
    const u = spillMaterial.uniforms;
    const root = document.documentElement;
    const look = window.siteArt?.publicId?.(root.dataset.artStyle) || root.dataset.artStyle;
    u.printLook.value = 1 + ["cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"].indexOf(look);
    spillShown[0] = NaN;
  }
  // A pour's randomness comes from the hour and the look, so the same morning spills the same way.
  let rand = seeded(1);
  // Where the poured coffee came down, on average (x, z, its velocity), for evidence().
  const landedAt = [0, 0, 0, 0, 0];
  const pourSeed = () => (Math.floor(currentMinute / 60) * 7919 + (spillMaterial.uniforms.dark.value > 0.5 ? 104729 : 0) + 0x5eed) >>> 0;
  const spillTint = new THREE.ShaderMaterial({
    defines: { MULTIPLY: 1 },
    uniforms: spillMaterial.uniforms,
    vertexShader: spillMaterial.vertexShader,
    fragmentShader: spillMaterial.fragmentShader,
    depthWrite: false,
    depthTest: false,
  });
  let waterMap = null;
  function forgetWater() {
    waterMap?.dispose();
    waterMap = spillMaterial.uniforms.waterMap.value = null;
    spillMaterial.uniforms.melting.value = false;
  }
  let spillMesh = null,
    tintMesh = null,
    spillTexture = null,
    spillData = null,
    spill = null,
    spillDirty = false,
    desk = null;
  // The desk the spill lies on: the drawn picture's own bounds, cut by the desk's edges where they
  // fall inside it, gridded more coarsely on a small canvas so a phone keeps its frame rate.
  function ensureSpill() {
    if (spill) return spill;
    const sin = Math.sin(openElevation);
    const canvasLeft = -origin[0] * width,
      canvasRight = (1 - origin[0]) * width,
      canvasBack = -(origin[1] * height) / sin,
      canvasFront = ((1 - origin[1]) * height) / sin;
    const left = Math.max(canvasLeft, desk?.left ?? -Infinity),
      right = Math.min(canvasRight, desk?.right ?? Infinity),
      front = Math.min(canvasFront, desk?.front ?? canvasFront * 0.7),
      back = canvasBack;
    // A coarser grid on a small canvas, and coarser still where the frames before the pour were
    // already slow (a weak CPU), so the film never costs a visitor their frame rate.
    const slow = cost.step + cost.draw > 6;
    const cells = slow ? 6000 : width * height < 140000 ? 11000 : 19000;
    const cell = clamp(Math.sqrt(((right - left) * (front - back)) / cells), 2.6, 5);
    spill = createSpill({
      left,
      right,
      back,
      front,
      cell,
      viscosity: drink.viscosity,
      expectMelt: drink.cold && !drink.pearls,
      seed: pourSeed(),
      maxDrops: cells < 15000 ? 8 : 14,
      slips: desk?.slips,
      walls: desk?.walls,
      edges: { front: desk?.front != null && desk.front < canvasFront, left: desk?.left > canvasLeft, right: desk?.right < canvasRight },
    });
    written = coverage = null;
    spillData = new Uint8Array(spill.nx * spill.nz * 4);
    spillTexture = new THREE.DataTexture(spillData, spill.nx, spill.nz, THREE.RGBAFormat, THREE.UnsignedByteType);
    spillTexture.minFilter = spillTexture.magFilter = THREE.LinearFilter;
    if (waterMap) waterMap.needsUpdate = true;
    spillTexture.needsUpdate = true;
    const u = spillMaterial.uniforms;
    u.field.value = spillTexture;
    u.size.value.set(spill.nx, spill.nz);
    u.rect.value.set(left, back, right - left, front - back);
    const lows = spill.lows;
    u.lows.value.set(lows[0] ?? 1e5, lows[1] ?? 1e5, lows[2] ?? 1e5);
    spillMesh = new THREE.Mesh(new THREE.PlaneGeometry(right - left, front - back), spillMaterial);
    spillMesh.rotation.x = -Math.PI / 2;
    spillMesh.position.set((left + right) / 2, 0.3, (back + front) / 2);
    spillMesh.renderOrder = -2;
    (sheenRenderer ? sheenScene : deskScene).add(spillMesh);
    tintMesh = new THREE.Mesh(spillMesh.geometry, spillTint);
    tintMesh.rotation.copy(spillMesh.rotation);
    tintMesh.position.copy(spillMesh.position);
    spillMesh.visible = tintMesh.visible = false;
    spillScene.add(tintMesh);
    return spill;
  }
  let blurA = null,
    blurB = null,
    // The part of the texture written last time, so a part that has since emptied is cleared once.
    written = null,
    coverage = null;

  // Crop both draws to the footprint the drink has reached. Keep every previous extent
  // for pigment and the drying ring, even after the flow solver lets a row go. The halo
  // includes the three blurs, the cubic sampler, and the largest offset in the shader.
  function coverFilm(box, nx, nz) {
    const rect = spillMaterial.uniforms.rect.value;
    const margin = 6 + Math.ceil(10 / Math.min(rect.z / nx, rect.w / nz));
    if (still || box.i1 < 0) {
      // Settle can run an entire pour between frames. No history to crop by in that case.
      coverage = [0, nx, 0, nz];
    } else {
      coverage ||= [nx, 0, nz, 0];
      coverage[0] = Math.max(0, Math.min(coverage[0], box.i0 - margin));
      coverage[1] = Math.min(nx, Math.max(coverage[1], box.i1 + 1 + margin));
      coverage[2] = Math.max(0, Math.min(coverage[2], box.j0 - margin));
      coverage[3] = Math.min(nz, Math.max(coverage[3], box.j1 + 1 + margin));
    }
    const [x0, x1, z0, z1] = coverage;
    spillMesh.scale.set((x1 - x0) / nx, (z1 - z0) / nz, 1);
    spillMesh.position.set(rect.x + (rect.z * (x0 + x1)) / (2 * nx), 0.3, rect.y + (rect.w * (z0 + z1)) / (2 * nz));
    tintMesh.scale.copy(spillMesh.scale);
    tintMesh.position.copy(spillMesh.position);
  }

  // A small blur over rows j0..j1 and columns i0..i1 (the rest of `out` is left as it was).
  function blurred(source, nx, i0, i1, j0, j1, out) {
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * nx + i;
        out[k] =
          source[k] * 0.4 +
          (source[i > 0 ? k - 1 : k] + source[i < nx - 1 ? k + 1 : k] + source[j > 0 ? k - nx : k] + source[j < spill.nz - 1 ? k + nx : k]) * 0.15;
      }
    return out;
  }
  // The film's thickness (smoothed a little, for a rounded edge), the stain, the ring and the damp, as
  // a texture. Only the box of cells that hold anything (and what it held last time) is visited.
  function prepareBlur() {
    const cells = spill.nx * spill.nz;
    if (blurA?.length === cells) return;
    blurA = new Float32Array(cells);
    blurB = new Float32Array(cells);
  }
  function prepareWater() {
    if (spill.water && !waterMap) {
      waterMap = new THREE.DataTexture(new Uint8Array(spill.nx * spill.nz), spill.nx, spill.nz, THREE.RedFormat);
      waterMap.magFilter = waterMap.minFilter = THREE.LinearFilter;
      spillMaterial.uniforms.waterMap.value = waterMap;
      spillMaterial.uniforms.melting.value = true;
      waterMap.needsUpdate = true;
    }
  }
  function uploadSpill() {
    if (!spill || !spillDirty) return;
    spillMesh.visible = tintMesh.visible = true;
    spillDirty = false;
    prepareWater();
    const { nx, nz, stain, ring, damp } = spill,
      fade = spill.deskFade;
    prepareBlur(); // A still or a very short fall can skip the airborne frames.
    const box = spill.box,
      m = 4;
    let i0 = box.i1 < 0 ? nx : Math.max(0, box.i0 - m),
      i1 = box.i1 < 0 ? -1 : Math.min(nx - 1, box.i1 + m),
      j0 = box.i1 < 0 ? nz : Math.max(0, box.j0 - m),
      j1 = box.i1 < 0 ? -1 : Math.min(nz - 1, box.j1 + m);
    coverFilm(box, nx, nz);
    const now = [i0, i1, j0, j1];
    // A new texture starts clear. The first moving drop needs only its footprint and blur halo.
    // Still mode may already have dried to a paper stain, which the active box no longer holds.
    if (still || (!written && i1 < 0)) [i0, i1, j0, j1] = [0, nx - 1, 0, nz - 1];
    else if (written) {
      i0 = Math.min(i0, written[0]);
      i1 = Math.max(i1, written[1]);
      j0 = Math.min(j0, written[2]);
      j1 = Math.max(j1, written[3]);
    }
    written = now;
    if (i1 < i0) return;
    // Two passes of a small blur round the film off at the scale of a couple of cells (the first pass
    // reaches a cell further, so the second reads only what it wrote).
    const e0 = Math.max(0, i0 - 1),
      e1 = Math.min(nx - 1, i1 + 1),
      f0 = Math.max(0, j0 - 1),
      f1 = Math.min(nz - 1, j1 + 1);
    blurred(spill.h, nx, e0, e1, f0, f1, blurA);
    const h = blurred(blurA, nx, e0, e1, f0, f1, blurB);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * nx + i,
          l = i > 0 ? k - 1 : k,
          r = i < nx - 1 ? k + 1 : k,
          u = j > 0 ? k - nx : k,
          d = j < nz - 1 ? k + nx : k;
        const o = k * 4;
        if (waterMap) waterMap.image.data[k] = Math.round(255 * clamp(spill.water[k] / Math.max(0.01, spill.h[k]), 0, 1));
        spillData[o] = Math.min(255, (h[k] * 0.5 + (h[l] + h[r] + h[u] + h[d]) * 0.125) * 40 + 0.5);
        spillData[o + 1] = Math.min(255, stain[k] * 80);
        // The ring and the damp are softened too: they are left cell by cell and would show the grid.
        spillData[o + 2] = Math.min(255, (ring[k] * 0.4 + (ring[l] + ring[r] + ring[u] + ring[d]) * 0.15) * 120 * (spill.paper[k] ? 1 : fade));
        spillData[o + 3] = Math.min(255, (damp[k] * 0.4 + (damp[l] + damp[r] + damp[u] + damp[d]) * 0.15) * 400);
      }
    if (waterMap) waterMap.needsUpdate = true;
    spillTexture.needsUpdate = true;
  }
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({
      map: softDisc(THREE, [
        [0, "rgba(40, 28, 20, 0.5)"],
        [0.55, "rgba(40, 28, 20, 0.3)"],
        [1, "rgba(40, 28, 20, 0)"],
      ]),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  scene.add(shadow);
  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({
      map: softDisc(THREE, [
        [0, "rgba(30, 20, 14, 0.75)"],
        [0.72, "rgba(30, 20, 14, 0.6)"],
        [0.86, "rgba(30, 20, 14, 0.22)"],
        [1, "rgba(30, 20, 14, 0)"],
      ]),
      transparent: true,
      depthWrite: false,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.renderOrder = -1;
  scene.add(contact);

  // State.
  const coffee = createCoffee(coffeeLevel(minute));
  // The spill ledger spans refills. Release thresholds belong to this serving only.
  let serving = coffee.volume;
  const pose = {
    x: { value: 0, velocity: 0 },
    z: { value: 0, velocity: 0 },
    lift: { value: 0, velocity: 0 },
    tip: { value: 0, velocity: 0 },
    roll: { value: 0, velocity: 0 },
    turn: { value: TURN.pour, velocity: 0 },
    view: { value: 0, velocity: 0 },
  };
  const target = { x: 0, z: 0, lift: 0, tip: 0, view: 0 };
  const cost = { step: 0, draw: 0, worst: 0 };
  let openElevation = OPEN_ELEVATION,
    tide = pouredTo(minute),
    steamUntil = 0,
    held = false,
    hover = false,
    peekUntil = 0,
    landRate = 0,
    airborne = false,
    dripHeard = 0,
    dryTimer = 0,
    fadeStart = 0,
    fadeFrame = 0,
    currentMinute = minute,
    emptySince = -1,
    filling = false,
    refillTimer = 0,
    frame = 0,
    stepped = false,
    remainder = 0,
    last = 0,
    clock = 0,
    disposed = false,
    width = 1,
    height = 1,
    origin = [0.5, 0.62];
  const dummy = new THREE.Object3D(),
    heading = new THREE.Vector3(),
    tipAxis = new THREE.Vector3(Math.cos(TURN.pour), 0, -Math.sin(TURN.pour)),
    rollAxis = new THREE.Vector3(0, 0, 1),
    tipTurn = new THREE.Quaternion(),
    rollTurn = new THREE.Quaternion(),
    axis = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    normal = new THREE.Vector3(),
    e1 = new THREE.Vector3(),
    e2 = new THREE.Vector3(),
    diskScale = new THREE.Vector3(),
    point = new THREE.Vector3(),
    matrix = new THREE.Matrix4();

  // The desk around the mug, in desk pixels from where the mug stands: the paper slips ({x, z, w, d,
  // angle}), the desk's own edges (front, left, right), the turntable's front ({left, right, front}),
  // and the colours of the desk and the paper under the canvas (sRGB, 0..1).
  // The desk as last given: the page measures it again whenever the mug goes up or comes down, and a
  // matching measurements let the spill keep its prepared cells.
  let deskGiven = "";
  function discardSpill() {
    spillMesh.parent?.remove(spillMesh);
    spillScene.remove(tintMesh);
    spillMesh.geometry.dispose();
    forgetWater();
    spillTexture.dispose();
    spillMesh = tintMesh = spillTexture = spill = spillData = null;
    warmLayer = -1;
    spillDirty = false;
    filmStale = true;
  }
  function setDesk(next) {
    const given = JSON.stringify(next);
    // The art and hour events both remeasure the desk. A stationary
    // shell still needs fresh ink when the paper geometry is unchanged.
    const root = document.documentElement.dataset;
    const reink = duhState && (duhState.look !== (root.artStyle || "realistic") || duhState.hour !== root.themeMode);
    if (reink) showDuh(duhState);
    if (given === deskGiven) {
      if (reink) request();
      return;
    }
    const laidOut = Boolean(desk) && JSON.stringify([desk.slips, desk.walls]) === JSON.stringify([next.slips, next.walls]);
    deskGiven = given;
    desk = next;
    deskVersion++;
    // The open desk as the page actually tips it (its depth on screen per pixel of desk), so the spill
    // lies on the slips where they are drawn.
    if (next.foreshorten) openElevation = Math.asin(clamp(next.foreshorten, Math.sin(0.8), Math.sin(1.25)));
    const u = spillMaterial.uniforms;
    if (next.ground) u.ground.value.set(...next.ground);
    if (next.paper) u.paperTone.value.set(...next.paper);
    u.dark.value = next.ground ? clamp(1 - (next.ground[0] + next.ground[1] + next.ground[2]) / 1.5, 0, 1) : 0;
    const slips = (next.slips || []).slice(0, SLIPS);
    u.slipCount.value = slips.length;
    slips.forEach((slip, i) => {
      u.slips.value[i].set(slip.x + slip.w / 2, slip.z + slip.d / 2, slip.w / 2, slip.d / 2);
      u.turns.value[i] = slip.angle || 0;
    });
    if (spill && spill.empty) {
      // Nothing spilled yet: lay the grid out afresh for this desk.
      discardSpill();
      if (ice.remaining) ensureSpill();
    } else if (spill && !laidOut) {
      spill.setDesk(next);
      spillDirty = filmStale = true;
    }
    request();
  }

  function resize(w, h, at = origin) {
    width = Math.max(1, w);
    height = Math.max(1, h);
    origin = at;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    for (const r of [spillRenderer, sheenRenderer]) {
      r?.setPixelRatio(Math.min(window.devicePixelRatio || 1, SPILL_PIXEL_RATIO));
      r?.setSize(width, height, false);
    }
    // A canvas resized is cleared, so all of them are drawn again.
    mugShown[0] = spillShown[0] = NaN;
    request();
  }

  // How far to the side the lifted mug is held: a little to its right, unless that would carry it,
  // its handle or its face past what the visitor can see of the canvas (on a phone the mug rests near
  // the screen's right edge), in which case it is held toward the middle instead.
  function heldShift(dx = 0) {
    let low = -origin[0] * width,
      high = (1 - origin[0]) * width;
    const box = canvas.getBoundingClientRect?.();
    if (box?.width) {
      const scale = width / box.width,
        // The homepage clips the desk inside its own column. Leave the outer
        // margin for keyboard focus even when the viewport is wider.
        page = canvas.closest?.(".home-page")?.getBoundingClientRect(),
        seen = Math.min(box.right, window.innerWidth || box.right, page?.right ?? Infinity);
      low = Math.max(low, (Math.max(box.left, 0, page?.left ?? 0) - box.left) * scale - origin[0] * width);
      high = Math.min(high, (seen - box.left) * scale - origin[0] * width);
    }
    const left = low + R * 1.08 + 8,
      right = high - R * 1.62 - 8;
    if (right < left) return (left + right) / 2;
    const start = clamp(HELD.shift, left, right);
    return clamp(clamp(start + dx, -90, 70), left, right);
  }

  // The desk point under the mug's resting place stays at `origin` in the canvas, in both views.
  function aim(cam, elevation, deskAngle = elevation) {
    const cx = (0.5 - origin[0]) * width,
      cy = (origin[1] - 0.5) * height;
    cam.left = -width / 2 + cx;
    cam.right = width / 2 + cx;
    // Keep the depth of a desk pixel the same in both projections, including the point a drop lands.
    const scale = Math.sin(elevation) / Math.sin(deskAngle);
    cam.top = (height / 2 + cy) * scale;
    cam.bottom = (-height / 2 + cy) * scale;
    cam.position.set(0, Math.sin(elevation) * 900, Math.cos(elevation) * 900);
    cam.up.set(0, Math.cos(elevation) + 1e-4, -Math.sin(elevation));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  function placeCamera() {
    // The CSS perspective can make the paper almost flat. Look a little lower at the standing
    // cup to keep its face in sight, while registering the shadow and drops on the measured desk.
    const deskAngle = lerp(REST_ELEVATION, openElevation, pose.view.value);
    aim(camera, mugElevation(deskAngle, R, pose.lift.value, origin[1] * height, pose.view.value), deskAngle);
    aim(deskCamera, lerp(Math.PI / 2, openElevation, pose.view.value));
  }

  // Touch and keyboard focus follow the ceramic, without including the steam, shadow
  // or stream. The orthographic camera projects each horizontal ring of the barrel
  // to an ellipse. Its extent on either screen axis is r times the length of the
  // corresponding x/z pair in the view matrix.
  const viewBody = new THREE.Matrix4();
  function screenBounds() {
    const m = viewBody.multiplyMatrices(camera.matrixWorldInverse, body.matrixWorld).elements;
    const rx = Math.hypot(m[0], m[8]),
      ry = Math.hypot(m[1], m[9]);
    let left = Infinity,
      right = -Infinity,
      low = Infinity,
      high = -Infinity;
    function include(x, y, w, h) {
      left = Math.min(left, x - w);
      right = Math.max(right, x + w);
      low = Math.min(low, y - h);
      high = Math.max(high, y + h);
    }
    for (const [r, y] of OUTLINE) include(m[4] * y, m[5] * y, rx * r, ry * r);
    for (const [x, y] of HANDLE) include(m[0] * x + m[4] * y, m[1] * x + m[5] * y, HANDLE_TUBE, HANDLE_TUBE);
    if (FIN.show) {
      const [z, y] = FIN.tip;
      include(m[4] * y - m[8] * z, m[5] * y - m[9] * z, FIN.end, FIN.end);
    }
    const sy = height / (camera.top - camera.bottom);
    return { left: m[12] + left * R, top: -(m[13] + high * R) * sy, width: (right - left) * R, height: (high - low) * R * sy };
  }

  // Coffee arriving on the desk at (x, z), travelling (vx, vz); volume is a share of a full mug. Off
  // the front of the desk it keeps falling.
  let beyond = 0;
  function landOnDesk(x, z, volume, vx = 0, vz = 0, clear = 0) {
    const film = ensureSpill(),
      amount = volume * mugVolume;
    landedAt[0] += x * amount;
    landedAt[1] += z * amount;
    landedAt[2] += amount;
    landedAt[3] += vx * amount;
    landedAt[4] += vz * amount;
    if (film.land(x, z, amount, vx, vz, clear)) {
      spillDirty = filmStale = true;
      return;
    }
    beyond += amount;
    if (z > film.bounds.front) fall(x, -1, z, vx * 0.3, -200, vz * 0.3, amount);
  }

  const DROP_GRAVITY = 4300;
  // A drop of `volume` cubic pixels leaving the desk.
  function advanceFall(f, dt) {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += (f.vy - 0.5 * DROP_GRAVITY * dt) * dt;
    f.vy -= DROP_GRAVITY * dt;
    f.z += f.vz * dt;
    return f.y >= f.y0 - 170;
  }
  function fall(x, y, z, vx, vy, vz, volume, age = 0) {
    if (falls.length >= FALLS) return;
    const f = { x, y, z, vx, vy, vz, age: 0, size: clamp(Math.cbrt((3 * volume) / (4 * Math.PI)) * BEAD_DRAWN, 1, 7.5), y0: y };
    if (advanceFall(f, age)) falls.push(f);
  }

  // The desk's part of a step: beads already falling from its edge fall on, the spill flows, and new
  // beads let go of the lip. On a slow machine a flowing film is stepped every second or third frame
  // with the time it missed, so a frame stays light (its running cost decides). A film that has stopped
  // flowing changes only as it dries, slowly: it is stepped every half second.
  // One batch of cubes belongs to one order. The first slips over the rim
  // before the last of the coffee. Vary the sideways impulse at the lip.
  const ice = createIce();
  let released = 0,
    iceDirty = false,
    drawIce = null,
    meltTime = 0;
  // Melt debt predates the impulse. Spending it at the new velocity would
  // skip up to half a second of travel, including the entire fall off a lip.
  function flushMelt() {
    if (!meltTime) return;
    ice.step(meltTime, spill, depositWater);
    meltTime = 0;
    iceDirty = true;
  }
  function tipIce(dx, dz, push, handX = 0, handZ = 0) {
    if (!drink.cold || axis.y > 0.77) return;
    // Let the stream carry the pieces. Going past horizontal shouldn't dump
    // the entire batch in successive physics ticks while the mug is still full.
    const pearl = !!drink.pearls;
    const path = (pearl ? PEARL_EXITS : ICE_EXITS)[released];
    if (!path || coffee.volume > Math.max(0.004, serving * path.fraction)) return;
    flushMelt();
    const { side, offset, clear } = path;
    const speed = pearl ? push * path.speed + 8 : push;
    const across = side * (pearl ? 46 : 89);
    const ahead = pearl ? speed : push * 0.5 + [9, 162, 88, 111, -26][released];
    if (
      ice.release({
        pearl,
        x: point.x + R * (offset * lipSide.x + clear * axis.x),
        y: point.y + R * (offset * lipSide.y + clear * axis.y),
        z: point.z + R * (offset * lipSide.z + clear * axis.z),
        vx: dx * speed + across * dz + handX,
        vy: pearl ? -14 - released * 3 : -18 - released * 5,
        vz: dz * ahead - across * dx + handZ,
        size: R * path.size,
      })
    ) {
      ensureSpill();
      iceDirty = true;
      released++;
    }
  }
  function depositWater(x, z, amount) {
    if (!spill.land(x, z, amount, 0, 0, 1)) return false;
    spillDirty = filmStale = true;
    return true;
  }
  function driftIce(dt, waitForContact = false) {
    if (!ice.moving && !ice.melting) return;
    meltTime += dt;
    if (waitForContact || (!ice.moving && meltTime < DRY_STEP - 1e-6)) return;
    flushMelt();
  }
  const DRY_STEP = 0.5;
  let spillDue = 0,
    spillCost = 0,
    spillSkip = 0;
  // The same foot and wall as the turned ceramic. Follow the low part
  // of its return even when all the loose pieces have already stopped.
  const foot = {
    x: 0,
    z: 0,
    bottom: 0,
    radius: R,
    radiusAt(h) {
      const y = h / R;
      const [base, width] = FORM.outer[0];
      return R * (y < base ? lerp(SHAPE.foot, width, Math.max(0, y) / base) : outerAt(Math.min(SHAPE.centre, y)));
    },
  };
  function placeFoot() {
    if (!ice.remaining) return;
    const near = axis.y > 0.97 && pose.lift.value < R * 0.5;
    foot.x = pose.x.value;
    foot.z = pose.z.value;
    foot.bottom = pose.lift.value;
    if (ice.setCup(near ? foot : null, spill)) iceDirty = true;
  }
  function slidePieces(dt) {
    placeFoot();
    driftIce(dt);
  }
  function stepDesk(dt, ticks = null) {
    // While pouring, age each piece only from the tick it clears the lip.
    // A visit owns the loose pieces until Duh returns to the page.
    if (ticks !== null) stepPour(ticks, step, visit || !drink.cold ? null : slidePieces);
    if (visit) {
      placeFoot();
      visit.tick(dt);
    } else if (ticks === null) slidePieces(dt);
    // Falling drops and the spill solver still run once per display frame.
    for (let i = falls.length - 1; i >= 0; i--) {
      if (!advanceFall(falls[i], dt)) falls.splice(i, 1);
    }
    if (!spill || spill.mode === "asleep") return;
    spillDue += dt;
    const flowing = spill.mode === "flowing",
      stride = spillCost > 1.6 ? 3 : spillCost > 0.8 ? 2 : 1;
    if (flowing ? ++spillSkip < stride : !visit && spillDue < DRY_STEP - 1e-6) return;
    spillSkip = 0;
    // A drying snapshot can be half a second apart, longer than the
    // entire fall. Start its visible drop with the sound on this wake.
    const snapshot = spillDue >= DRY_STEP - 1e-6;
    const begun = performance.now(),
      fell = spill.step(spillDue);
    spillDue = 0;
    if (flowing) spillCost += (performance.now() - begun - spillCost) * 0.2;
    for (const bead of fell) {
      // A bead lets go from where it hung on the lip's front; a satellite follows a moment behind.
      const r = clamp(Math.cbrt((3 * bead.volume) / (4 * Math.PI)) * BEAD_DRAWN, 1, 7.5);
      const age = snapshot ? 0 : bead.age;
      fall(bead.x, bead.satellite ? -2 - r : -beadCentre(r, 1), bead.z + 1.5, 0, bead.satellite ? -14 : -46, 4, bead.volume, age);
      if (bead.satellite) continue;
      if (clock - dripHeard > 0.11) {
        dripHeard = clock;
        onSound("drip", clamp(0.35 + bead.volume / 400, 0.3, 0.9));
      }
    }
    spillDirty = filmStale = true;
  }

  // Coffee leaves over the lowest point of the rim, in the direction the mug leans, as a stream: one
  // or two drops every step, each drawn stretched along its fall, so a full pour reads as a ribbon and
  // the last of it breaks into drops.
  function atLip(poured) {
    // rim is the world-space downhill radius in the actual tilted rim.
    point.fromArray(poured.rim);
    if (drink.cold) lipSide.crossVectors(axis, point);
    point
      .multiplyScalar(SHAPE.inner * R)
      .addScaledVector(axis, (SHAPE.rim - SHAPE.centre) * R)
      .add(mug.position);
  }
  // A nearly dry cup can empty in a single step. The solids still have
  // to clear the lip, without inventing any more liquid for a stream.
  function tipLastPieces() {
    if (!drink.cold || !coffee.spilled || axis.y > 0.02 || coffee.volume > 0.004) return false;
    const frame = liquidFrame([axis.x, axis.y, axis.z], coffee.lean);
    atLip(frame);
    const before = released;
    tipIce(frame.direction[0], frame.direction[1], 46);
    return released > before;
  }
  function pour(poured, velocity, dt) {
    const [dx, dz] = poured.direction,
      flow = poured.volume / Math.max(dt, 1e-4);
    atLip(poured);
    const count = flow > 0.9 ? 2 : 1,
      size = clamp(1.3 + 2.5 * Math.sqrt(flow), 1.3, 4.4),
      push = 46 + 34 * Math.min(1, flow);
    // A real pour has begun. Lay out the paper while the stream is in
    // flight, so its first wet frame only has to solve and draw the liquid.
    if (!spill) ensureSpill();
    const handX = velocity[0] * 0.4,
      handZ = velocity[1] * 0.4;
    tipIce(dx, dz, push, handX, handZ);
    for (let i = 0; i < count; i++) {
      if (drops.length >= DROPS) {
        drops[drops.length - 1].volume += poured.volume / count;
        continue;
      }
      // A pour is smooth: only a trace of wobble from drop to drop.
      const wobble = 0.985 + rand() * 0.03;
      drops.push({
        x: point.x + (rand() - 0.5) * 0.5,
        y: point.y - i * 2,
        z: point.z + (rand() - 0.5) * 0.5,
        vx: dx * push * wobble + handX,
        vy: -24 - i * 30,
        vz: dz * push * wobble + handZ,
        volume: poured.volume / count,
        size: size * (0.9 + rand() * 0.2),
      });
    }
  }

  function step(dt) {
    clock += dt;
    const now = clock;
    if (peekUntil && now > peekUntil && !held) {
      peekUntil = 0;
      target.lift = 0;
      target.tip = 0;
      target.x = 0;
      target.z = 0;
    }
    const lifted = held || peekUntil > 0;
    const liftTarget = lifted ? target.lift : hover ? 5 : 0;
    const ax = follow(pose.x, target.x, 150, dt),
      az = follow(pose.z, target.z, 150, dt);
    const ay = follow(pose.lift, liftTarget, lifted ? 120 : 190, dt, lifted ? 1 : 0.62);
    follow(pose.tip, lifted ? target.tip : 0, lifted ? 46 : 120, dt, 1);
    follow(pose.roll, clamp(-pose.x.velocity / 900, -0.4, 0.4), 90, dt);
    follow(pose.view, target.view, 60, dt);
    // Ceramic on wood: a light tick as the foot leaves the desk, a fuller knock as it is set down
    // (an empty mug rings a little more than a full one). The few pixels of a hover are neither.
    if (!airborne && lifted && pose.lift.value > 7) {
      airborne = true;
      onSound("land", 0.08, "ceramic");
    } else if (airborne && !lifted && pose.lift.value < liftTarget + 0.8) {
      airborne = false;
      onSound("land", clamp(0.5 - coffee.volume * 0.25, 0, 1), "ceramic");
      // Set down in coffee, the foot leaves a ring.
      if (spill?.stamp(pose.x.value, pose.z.value, OUTLINE[2][0] * R)) spillDirty = filmStale = true;
    }
    // Side on while it pours; round to the visitor when it has nothing left; and, back on the desk,
    // ready to pour again.
    if (lifted) follow(pose.turn, coffee.volume > 0.004 ? TURN.pour : TURN.show, 34, dt);
    else if (pose.tip.value < 0.02) {
      pose.turn.value = TURN.pour;
      pose.turn.velocity = 0;
    }
    tipAxis.set(Math.cos(pose.turn.value), 0, -Math.sin(pose.turn.value));
    // A glance holds until the mouth has been seen: two seconds after the last of the coffee has landed.
    if (peekUntil && (coffee.volume > 0.004 || drops.length)) peekUntil = Math.max(peekUntil, now + 2.1);

    mug.position.set(pose.x.value, pose.lift.value + SHAPE.centre * R, pose.z.value);
    mug.quaternion.copy(rollTurn.setFromAxisAngle(rollAxis, pose.roll.value)).multiply(tipTurn.setFromAxisAngle(tipAxis, -pose.tip.value));
    mug.updateMatrixWorld();
    axis.set(0, 1, 0).applyQuaternion(mug.quaternion);

    // Only a real tilt can bring out a pearl or a cube. Start the shadow
    // program while the mug is turning, before the first piece clears it.
    if (drink.cold && !drawIce && !still && axis.y < 0.94 && renderer.compileAsync) {
      drawIce = fallenIce(THREE, scene);
      // A driver without parallel compilation can still bind on demand.
      renderer.compileAsync(drawIce.shadow(), camera, scene).catch(() => {});
    }
    const result = stepCoffee(coffee, {
      viscosity: drink.viscosity,
      accel: [ax / pxPerMetre, az / pxPerMetre],
      vertical: ay / pxPerMetre,
      axis: [axis.x, axis.y, axis.z],
      dt,
    });
    if (drink.cold) toppings.surface.step(drink, coffee, released, dt);
    if (result.poured) pour(result.poured, [pose.x.velocity, pose.z.velocity], dt);
    else tipLastPieces();

    // Drops fall (a little slower than life, so they read), land, and join the puddle. A hard landing
    // throws a bead or two back up.
    let landed = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy -= DROP_GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y <= 1.5 && d.vy < 0) {
        if (!d.quiet) landed += d.volume;
        if (!d.bead && d.vy < -700 && rand() < 0.16 && drops.length < DROPS) {
          const away = rand() * TAU,
            off = 40 + rand() * 70,
            share = d.volume * 0.12;
          d.volume -= share;
          drops.push({
            x: d.x,
            y: 2,
            z: d.z,
            vx: Math.cos(away) * off,
            vy: 240 + rand() * 260,
            vz: Math.sin(away) * off,
            volume: share,
            size: 1 + rand() * 0.9,
            bead: true,
          });
        }
        if (!d.bead) {
          const point = spillMaterial.uniforms.impact.value;
          point.x = d.x;
          point.y = d.z;
        }
        landOnDesk(d.x, d.z, d.volume, d.vx, d.vz, d.clear);
        drops.splice(i, 1);
      }
    }
    // What is heard is what lands: a stream while it keeps coming, single drops at its ends.
    landRate += (landed / Math.max(dt, 1e-4) - landRate) * Math.min(1, dt * 14);
    if (landed > 0) {
      if (landRate > 0.1) onSound("pour", clamp(landRate / 0.9, 0.06, 1));
      else onSound("drip", clamp(landed * 90, 0.25, 1));
    }
    // An empty mug on the desk is found filled again a while later.
    const due = coffeeLevel(currentMinute);
    if (lifted || drops.length || coffee.volume >= due - 0.01) emptySince = -1;
    else if (emptySince < 0) emptySince = clock;
    if (filling) {
      coffee.volume = Math.min(due, coffee.volume + dt * 0.4);
      serving = coffee.volume;
      tide = coffee.volume;
      if (lifted || coffee.volume >= due) filling = false;
    }
  }

  // What each canvas showed when it was last drawn. Each is drawn again only once something on it has
  // moved by more than a hair (springs creep toward rest long after the eye can tell), so a mug held
  // still over a spreading spill, or a spill drying under a mug at rest, costs only its own canvas.
  const mugNow = new Float64Array(20),
    mugShown = new Float64Array(20).fill(NaN),
    spillNow = new Float64Array(8),
    spillShown = new Float64Array(8).fill(NaN);
  updateSpillLook();
  let deskVersion = 0,
    beadsShown = "",
    fallsShown = false,
    dropsShown = false,
    steamShown = false,
    lastSteam = -1;
  const changedSince = (now, shown) => {
    for (let i = 0; i < now.length; i++) if (!(Math.abs(now[i] - shown[i]) <= 0.03)) return true;
    return false;
  };

  // A sleeping desk may never move again after a GPU reset. Three restores its
  // renderer first, but the room reflected in the glaze was itself a GPU draw.
  // Redraw the current state directly. In reduced motion request() settles the
  // physics again, which could pour a second time.
  const surfaces = new Map([[canvas, renderer], ...layers.map((layer) => [layer.canvas, layer.renderer])]);
  function showDrawing() {
    canvas.dataset.mugLost = "";
  }
  function restoreDesk(event) {
    if (disposed) return;
    // The new GL state starts with an opaque clear on the spill layers.
    const surface = event.currentTarget;
    surfaces.get(surface).setClearColor(0, 0);
    if (surface === canvas) {
      const previous = environment;
      environment = roomEnvironment(THREE, renderer);
      scene.environment = environment.texture;
      scene.traverse(({ material }) => {
        if (material?.envMap === previous.texture) material.envMap = environment.texture;
        const room = material?.uniforms?.room;
        if (room?.value === previous.texture) room.value = environment.texture;
      });
      previous.dispose();
      mugShown.fill(NaN);
    }
    if (surface !== canvas || !sheenRenderer) {
      spillShown.fill(NaN);
      beadsShown = null;
    }
    draw();
    if (surface === canvas) delete canvas.dataset.mugLost;
  }
  canvas.addEventListener("webglcontextlost", showDrawing);
  for (const surface of surfaces.keys()) surface.addEventListener("webglcontextrestored", restoreDesk);

  // Shader compilation alone doesn't bind the geometry or field on either canvas.
  // Use the time in flight for one field and at most one layer per frame.
  // Let the grid allocation have its own frame. Zero width leaves the desk dry.
  let warmLayer = -1;
  function prepareFilm() {
    if (still || !drops.length || !spill?.empty) return;
    const layerDue = sheenRenderer && warmLayer < 2;
    if (layerDue) {
      warmLayer++;
      if (!warmLayer) return;
    }
    spill.prepare(drops[0], DROP_GRAVITY);
    if (!layerDue) return;
    const tint = warmLayer === 1;
    if (tint) prepareBlur();
    else prepareWater();
    const mesh = tint ? tintMesh : spillMesh;
    const width = mesh.scale.x;
    mesh.scale.x = 0;
    mesh.visible = true;
    try {
      if (tint) spillRenderer.render(spillScene, deskCamera);
      else sheenRenderer.render(sheenScene, deskCamera);
    } finally {
      mesh.visible = false;
      mesh.scale.x = width;
    }
  }

  function draw() {
    placeCamera();
    prepareFilm();
    // The mug: where it is and how it leans, its coffee, the view, the canvas, the look.
    const m = mugNow;
    m[0] = pose.x.value;
    m[1] = pose.z.value;
    m[2] = pose.lift.value;
    m[3] = pose.tip.value * R;
    m[4] = pose.roll.value * R;
    m[5] = pose.turn.value * R;
    m[6] = pose.view.value * 300;
    m[7] = openElevation * 300;
    m[8] = coffee.volume * 300;
    m[9] = coffee.lean[0] * R;
    m[10] = coffee.lean[1] * R;
    m[11] = tide * 300;
    m[12] = width;
    m[13] = height;
    m[14] = origin[0] * width;
    m[15] = origin[1] * height;
    m[16] = document.documentElement.dataset.themeMode === "evening" ? 300 : 0;
    m[17] = spillMaterial.uniforms.dark.value * 300;
    m[18] = freshness(currentMinute, 70) * 300;
    m[19] = document.documentElement.dataset.artStyle === "pencil" ? (m[16] ? -1 : 1) : 0;
    const steaming = steamShows();
    // The wisps drift about 13 pixels a second. Sampling just their motion at 20 Hz
    // leaves the spring, slosh, pour, and every pointer or lighting change at display cadence.
    const steamDue = steaming !== steamShown || (steaming && clock - lastSteam >= 1 / 20 - 0.001);
    const mugDue = toppings.surface.moving || duhDirty || iceDirty || steamDue || drops.length > 0 || dropsShown || changedSince(mugNow, mugShown);
    // The beads at the desk's lip and those falling from it. A hanging bead swells slowly, so it is drawn
    // again only once it has grown or moved enough to see; a falling one, every frame.
    const beads = spill ? spill.beads : [];
    let beadKey = "";
    for (const b of beads) beadKey += Math.round(b.x) + "," + Math.round(b.z) + "," + Math.round(b.volume / 4) + "," + Math.round(b.ripe * 20) + ";";
    const fallsDue = falls.length > 0 || fallsShown || beadKey !== beadsShown;
    // The spill: its film, and the view, the canvas, the desk and the fade it is drawn with.
    const strength = fadeStart ? smooth(0, 0.45, (performance.now() - fadeStart) / 1000) : 1;
    const v = spillNow;
    v[0] = pose.view.value * 300;
    v[1] = openElevation * 300;
    v[2] = width;
    v[3] = height;
    v[4] = origin[0] * width;
    v[5] = origin[1] * height;
    v[6] = strength * 300;
    v[7] = deskVersion;
    const spillDue = spill && !spill.empty && (spillDirty || changedSince(spillNow, spillShown));
    if (mugDue) {
      duhDirty = false;
      if (iceDirty) {
        if (ice.remaining) drawIce ??= fallenIce(THREE, scene);
        drawIce?.(ice.pieces, drink, spill);
        iceDirty = false;
      }
      pencil.value = m[19];
      lightCup(m[16] ? 1 : 0);
      // Coffee surface.
      const visible = coffee.volume > 0.004;
      surface.visible = visible;
      mouth.visible = false;
      if (!visible) toppings(drink, 0, axis, point, e1, e2, normal, released);
      crema.visible = false;
      paintCup();
      if (visible) {
        const frame = liquidFrame([axis.x, axis.y, axis.z], coffee.lean);
        normal.fromArray(frame.normal);
        // The shortest rotation from level cannot flip as the wave changes
        // direction. Ice, pearls, artwork and the liquid use the same axes.
        e1.fromArray(frame.tangent);
        e2.crossVectors(normal, e1);
        // Project the barrel's midpoint onto the plane. Its bounding sphere
        // covers the complete cut, even when the axis misses the liquid.
        const half = CUP.depth * pxPerMetre * 0.5;
        const height = surfaceDistance(coffee.volume, frame.tilt) * pxPerMetre;
        const radius = Math.hypot(half, SHAPE.belly * R) * 1.005;
        point
          .copy(mug.position)
          .addScaledVector(axis, (SHAPE.floor - SHAPE.centre) * R + half)
          .addScaledVector(normal, height - half * axis.dot(normal));
        const lipHeight = mouth.position.y - SHAPE.floor * R;
        mouth.visible = height > lipHeight * axis.dot(normal) - SHAPE.inner * R * Math.sin(frame.tilt);
        if (mouth.visible) {
          cut.value.set(normal.x, normal.y, normal.z, -point.dot(normal));
          mouth.material.uniforms.night.value = spillMaterial.uniforms.dark.value;
        }
        matrix.makeBasis(e1, e2, normal);
        matrix.setPosition(point);
        surface.matrix.copy(matrix).scale(diskScale.set(radius, radius, 1));
        // Keep a small, odd wave inside the pool. Pure tilt leaves the
        // surface level. As the cup drains the wave gives way to the pour.
        const bend = 0.42 * smooth(0.035, 0.24, coffee.volume) * (1 - smooth(0.42, 1.05, frame.tilt));
        const [lx, lz] = coffee.lean;
        wall.wave.value.set(bend * (lx * e1.x + lz * e1.z), bend * (lx * e2.x + lz * e2.z), 1 / (0.78 * R) ** 2);
        lip.copy(mug.position).addScaledVector(axis, (SHAPE.rim - SHAPE.centre) * R);
        toppings(drink, coffee.volume, axis, point, e1, e2, normal, released, wall.wave.value, { lip, frame, serving, inner: SHAPE.inner });
        const r = SHAPE.belly * R * 0.985;
        crema.matrix.copy(matrix).scale(diskScale.set(r, r, 1));
        crema.matrix.setPosition(point.addScaledVector(normal, 0.25));
        cremaMaterial.opacity =
          (drink.foam ? 0.94 : drink.pearls ? 0.91 : drink.cold ? 0 : freshness(currentMinute, 70)) * smooth(0.12, 0.3, coffee.volume);
        crema.visible = cremaMaterial.opacity > 0;
        // Keep only what is inside the mug: below the rim, above the floor.
        rimPlane.setFromNormalAndCoplanarPoint(axis, lip.addScaledVector(axis, -0.015 * R)).negate();
        floorPlane.setFromNormalAndCoplanarPoint(axis, floorPoint.copy(mug.position).addScaledVector(axis, (SHAPE.floor - SHAPE.centre) * R));
      }
      // The stream as a ribbon, and every drop not in it on its own, drawn along its fall.
      const night = spillMaterial.uniforms.dark.value;
      dropMaterial.uniforms.night.value = night;
      const ribbon = drawStream();
      let loose = 0;
      drops.forEach((d) => {
        if (ribbon.has(d)) return;
        const speed = Math.hypot(d.vx, d.vy, d.vz);
        dummy.position.set(d.x, d.y, d.z);
        if (speed > 1) dummy.quaternion.setFromUnitVectors(up, heading.set(d.vx / speed, d.vy / speed, d.vz / speed));
        else dummy.quaternion.identity();
        const r = d.size * (d.bead ? 1 : 0.7);
        dummy.scale.set(r, r * (1 + Math.min(0.6, speed * (d.bead ? 0.0006 : 0.0012))), r);
        dummy.updateMatrix();
        dropMesh.setMatrixAt(loose++, dummy.matrix);
      });
      dropMesh.count = loose;
      dropMesh.instanceMatrix.needsUpdate = true;
      // Contact shadow: tight and dark on the desk, wide and faint in the air.
      const lift = pose.lift.value;
      // The soft shadow falls away from the key (by day the window, to the left and a little behind, so
      // to the right and a little forward), further the higher the mug; right under the foot a tight dark
      // contact sits the mug on the desk.
      const away = Math.hypot(key.position.x, key.position.z) || 1,
        reach = 0.21 * R + lift * 0.16;
      shadow.position.set(pose.x.value - (key.position.x / away) * reach, 0.2, pose.z.value - (key.position.z / away) * reach);
      const spread = R * lerp(1.38, 2.3, smooth(0, 120, lift));
      shadow.scale.set(spread, spread * 0.92, 1);
      shadow.material.opacity = lerp(0.62, 0.26, smooth(0, 120, lift));
      contact.position.set(pose.x.value + 0.03 * R, 0.25, pose.z.value);
      contact.scale.setScalar(OUTLINE[2][0] * R * lerp(1.16, 1.6, smooth(0, 30, lift)));
      contact.material.opacity = 1 - smooth(0, 26, lift);
      drawSteam(steaming);
      mugShown.set(mugNow);
      steamShown = steaming;
      lastSteam = clock;
      dropsShown = drops.length > 0;
    }
    if (fallsDue) {
      fallMaterial.uniforms.night.value = spillMaterial.uniforms.dark.value;
      // Beads falling from the desk's edge, drawn along their fall and gone as they drop out of sight.
      let shown = 0;
      falls.forEach((f) => {
        if (shown >= FALLS) return;
        const speed = Math.hypot(f.vx, f.vy, f.vz);
        dummy.position.set(f.x, f.y, f.z);
        if (speed > 1) dummy.quaternion.setFromUnitVectors(up, heading.set(f.vx / speed, f.vy / speed, f.vz / speed));
        else dummy.quaternion.identity();
        // Stretched a little along the fall, and fading over its last third.
        // A neck stretches at release, then surface tension rounds the drop.
        // One damped recoil, preserving ellipsoid volume as it falls.
        const stretch = 1 + 0.62 * Math.exp(-f.age * 17) * Math.cos(f.age * 52);
        const across = f.size / Math.sqrt(stretch);
        dummy.scale.set(across, f.size * stretch, across);
        dummy.updateMatrix();
        fallMesh.setMatrixAt(shown, dummy.matrix);
        neck.setXYZ(shown, 0, 0, 0);
        fallFade.array[shown++] = 1 - smooth(113, 170, f.y0 - f.y);
      });
      // Each hanging bead shares one mesh from the wet lip to its lower tip.
      dummy.quaternion.identity();
      for (const b of beads) {
        if (shown >= FALLS) break;
        const r = clamp(Math.cbrt((3 * b.volume) / (4 * Math.PI)) * BEAD_DRAWN, 1, 7.5),
          centre = beadCentre(r, b.ripe),
          stretch = 0.86 + 0.52 * b.ripe,
          height = r * stretch,
          width = r / Math.sqrt(stretch);
        const waist = Math.min(r, Math.max(1.45, r * (0.53 - 0.29 * smooth(0.45, 1, b.ripe))));
        neck.setXYZ(shown, (centre + 1.2) / height, waist / width, 3.7 / width);
        dummy.position.set(b.x, -centre, b.z + 1.5);
        dummy.scale.set(width, height, width);
        dummy.updateMatrix();
        fallMesh.setMatrixAt(shown, dummy.matrix);
        fallFade.array[shown++] = 1;
      }
      fallMesh.count = shown;
      fallMesh.instanceMatrix.needsUpdate = true;
      neck.needsUpdate = fallFade.needsUpdate = true;
      fallsShown = falls.length > 0;
      beadsShown = beadKey;
    }
    if (spillDue) {
      uploadSpill();
      const strike = spillMaterial.uniforms.impact.value;
      strike.z = (clock * 41) % TAU;
      strike.w = still ? 0 : Math.min(1, landRate / drink.viscosity);
      spillMaterial.uniforms.eye.value.copy(deskCamera.position).normalize();
      spillMaterial.uniforms.strength.value = strength;
      spillShown.set(spillNow);
    }
    if (!sheenRenderer) {
      // Everything on this one canvas.
      if (!mugDue && !fallsDue && !spillDue) return;
      renderer.clear();
      renderer.render(deskScene, deskCamera);
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.render(fallScene, camera);
      return;
    }
    if (mugDue) {
      renderer.clear();
      renderer.render(scene, camera);
    }
    if (spillDue) {
      warmLayer = 2;
      spillRenderer.clear();
      spillRenderer.render(spillScene, deskCamera);
    }
    if (spillDue || fallsDue) {
      sheenRenderer.clear();
      sheenRenderer.render(sheenScene, deskCamera);
      if (fallMesh.count) sheenRenderer.render(fallScene, camera);
    }
  }

  // The inside's tide line and the dregs on the floor follow what the mug has held; repainted only
  // when that changes enough to see.
  let paintedLevel = -1,
    paintedTide = -1,
    paintedDregs = -1;
  function paintCup() {
    tide = Math.max(tide, coffee.volume);
    const level = coffee.volume,
      dregs = level < 0.02 && tide > 0.05 ? 1 : 0;
    if (Math.abs(level - paintedLevel) > 0.015 || Math.abs(tide - paintedTide) > 0.015) {
      paintedLevel = level;
      paintedTide = tide;
      paintInside(insideMap, { level, tide });
    }
    if (dregs !== paintedDregs) {
      paintedDregs = dregs;
      paintFloor(floorMap, dregs);
    }
  }

  // Steam: only over a hot cup standing on the desk, only while something else keeps the canvas
  // drawing (or for a little while after a visitor comes near), never in a still picture.
  function steamShows() {
    const hot = freshness(currentMinute, 100) * smooth(0.15, 0.35, coffee.volume);
    return !drink.cold && hot > 0 && axis.y > 0.97 && pose.lift.value < 8 && !still && clock < steamUntil;
  }
  function drawSteam(show) {
    const hot = freshness(currentMinute, 100) * smooth(0.15, 0.35, coffee.volume);
    const top = mug.position.clone().addScaledVector(axis, (SHAPE.rim - SHAPE.centre) * R);
    for (const wisp of steam) {
      wisp.visible = show;
      if (!show) continue;
      const t = (clock * 0.22 + wisp.userData.phase) % 1;
      wisp.position.set(top.x + wisp.userData.side * R + Math.sin(clock * 0.7 + wisp.userData.phase * 6) * 3, top.y + 10 + t * R * 1.1, top.z - 4);
      wisp.scale.set(R * 0.42, R * 1.15, 1);
      wisp.material.opacity = hot * 0.14 * Math.sin(Math.PI * t) * smooth(0, 1.5, steamUntil - clock);
    }
  }

  // The mug itself: in the hand, springing, sloshing, steaming, pouring or being filled.
  function mugMoving() {
    const springs = Object.values(pose).some((s) => Math.abs(s.velocity) > 0.002);
    const settled =
      Math.abs(pose.lift.value - (held || peekUntil ? target.lift : hover ? 5 : 0)) < 0.05 &&
      Math.abs(pose.tip.value - (held || peekUntil ? target.tip : 0)) < 0.002 &&
      Math.abs(pose.view.value - target.view) < 0.002;
    const sloshing =
      Math.hypot(...coffee.drive) > 0.002 || Math.hypot(coffee.lean[0], coffee.lean[1]) > 0.002 || Math.hypot(coffee.rate[0], coffee.rate[1]) > 0.01;
    return springs || !settled || toppings.surface.moving || sloshing || drops.length > 0 || peekUntil > 0 || held || filling;
  }
  function moving() {
    return Boolean(visit) || ice.moving || mugMoving() || steamShows() || falls.length > 0 || spill?.mode === "flowing";
  }

  function tick(time) {
    frame = 0;
    if (disposed) return;
    const dt = last ? clamp((time - last) / 1000, 0, 0.05) : 1 / 60;
    if (!last) remainder = 0;
    last = time;
    // Advance the hand, the surface and its cargo on the same 120 Hz clock.
    // Carry the fraction of a step across uneven display intervals.
    const t0 = performance.now();
    // A mug at rest beside a spreading spill has nothing to work out; only its clock runs.
    if (mugMoving() || !stepped) {
      stepped = true;
      const elapsed = remainder + dt;
      const ticks = Math.round(elapsed * 120);
      remainder = elapsed - ticks / 120;
      stepDesk(dt, ticks);
    } else {
      clock += dt;
      stepDesk(dt);
    }
    onChange(brief());
    const t1 = performance.now();
    draw();
    // What a frame costs on this machine (CPU side; the GPU's work is not counted), kept as a running
    // average and a recent worst, for evidence().
    const t2 = performance.now();
    cost.step += (t1 - t0 - cost.step) * 0.1;
    cost.draw += (t2 - t1 - cost.draw) * 0.1;
    cost.worst = Math.max(cost.worst * 0.995, t2 - t0);
    // A lift calls onChange, which can measure the desk and request the next
    // frame through setDesk. Keep that one handle so pause can cancel it.
    if (frame || still || disposed) return;
    if (moving()) frame = requestAnimationFrame(tick);
    else {
      last = 0;
      // A spill that has stopped flowing is still drying: a step every half second, no animation frames.
      if ((ice.melting || spill?.mode === "drying") && !dryTimer) dryTimer = setTimeout(dry, DRY_STEP * 1000);
      // Nothing is moving, so nothing is being drawn: a timer brings the next cup.
      if (emptySince >= 0 && !refillTimer) refillTimer = setTimeout(refill, REFILL_AFTER * 1000);
    }
  }

  function dry() {
    dryTimer = 0;
    if (disposed || frame || still || !spill || (!ice.melting && spill.mode === "asleep")) return;
    stepDesk(DRY_STEP);
    draw();
    // A bead let go of the lip falls in animation frames.
    if (moving()) request();
    else if (ice.melting || spill.mode === "drying") dryTimer = setTimeout(dry, DRY_STEP * 1000);
  }

  function refill() {
    refillTimer = 0;
    if (disposed || emptySince < 0 || held || peekUntil > 0) return;
    if (still) {
      coffee.volume = coffeeLevel(currentMinute);
      serving = coffee.volume;
      tide = coffee.volume;
      emptySince = -1;
      draw();
      onChange(brief());
      return;
    }
    filling = true;
    request();
  }

  function request() {
    if (disposed) return;
    if (still) {
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
      settle();
      draw();
      return;
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }

  // Without motion (reduced motion, Pause motion, automation): jump to where things would come to rest.
  function settle() {
    const lifted = held || peekUntil > 0;
    pose.x.value = target.x;
    pose.z.value = target.z;
    pose.lift.value = lifted ? target.lift : 0;
    pose.tip.value = lifted ? target.tip : 0;
    pose.view.value = target.view;
    for (const s of Object.values(pose)) s.velocity = 0;
    pose.roll.value = 0;
    pose.turn.velocity = 0;
    // It pours side on, as it does in motion.
    pose.turn.value = TURN.pour;
    tipAxis.set(Math.cos(pose.turn.value), 0, -Math.sin(pose.turn.value));
    mug.position.set(pose.x.value, pose.lift.value + SHAPE.centre * R, pose.z.value);
    mug.quaternion.setFromAxisAngle(tipAxis, -pose.tip.value);
    mug.updateMatrixWorld();
    axis.set(0, 1, 0).applyQuaternion(mug.quaternion);
    coffee.lean = [0, 0];
    coffee.rate = [0, 0];
    coffee.drive.fill(0);
    toppings.surface.settle();
    let landed = false;
    for (let i = 0; i < 400; i++) {
      const { poured } = stepCoffee(coffee, { viscosity: drink.viscosity, axis: [axis.x, axis.y, axis.z], dt: 1 / 120 });
      if (!poured) {
        if (!tipLastPieces()) break;
        landed = true;
        driftIce(1 / 120);
        continue;
      }
      // Where the stream would land: thrown from the lip as pour() throws it, falling as drops fall.
      const [dx, dz] = poured.direction,
        push = 46 + 34 * Math.min(1, poured.volume * 120);
      atLip(poured);
      tipIce(dx, dz, push);
      const t = (-24 + Math.sqrt(24 * 24 + 2 * DROP_GRAVITY * Math.max(0, point.y))) / DROP_GRAVITY;
      // All of it lands on one spot here, so with only a little of its throw (the whole throw at one
      // spot would hollow the puddle out).
      landOnDesk(point.x + dx * push * t, point.z + dz * push * t, poured.volume, 0.3 * dx * push, 0.3 * dz * push);
      // Feed the liquid over time, as in stepDesk. One large impulse
      // punches a hole through the centre of the pool on the bare desk.
      if (i % 2 && spill) {
        driftIce(1 / 60);
        spill.step(1 / 60);
      }
      landed = true;
    }
    // Pausing mid-shake must not discard the drops already in the air.
    for (const d of drops) landOnDesk(d.x, d.z, d.volume, 0, 0, d.clear);
    drops.length = 0;
    // Let a fresh pour spread, then hold that wet instant. Repainting
    // a paused frame must never advance evaporation or paper diffusion.
    if (landed && spill) {
      spill.relax(2.4);
      if (ice.moving) driftIce(2.4);
      spillDirty = filmStale = true;
    }
    falls.length = 0;
    if (landed && fade) {
      // Reduced motion: the settled spill fades in instead of flowing.
      fadeStart = performance.now();
      if (!fadeFrame) fadeFrame = requestAnimationFrame(fadeIn);
    }
    // Then it is seen as it ends up: empty, its mouth to the visitor.
    if (lifted && coffee.volume <= 0.004) {
      pose.turn.value = TURN.show;
      tipAxis.set(Math.cos(pose.turn.value), 0, -Math.sin(pose.turn.value));
      mug.quaternion.setFromAxisAngle(tipAxis, -pose.tip.value);
      mug.updateMatrixWorld();
      axis.set(0, 1, 0).applyQuaternion(mug.quaternion);
    }
    placeFoot();
    landRate = 0;
    filling = false;
    if (!lifted && coffee.volume < coffeeLevel(currentMinute) - 0.01) {
      emptySince = clock;
      if (!refillTimer) refillTimer = setTimeout(refill, REFILL_AFTER * 1000);
    }
    onChange(brief());
  }

  function fadeIn() {
    fadeFrame = 0;
    if (disposed || !fadeStart) return;
    draw();
    if (performance.now() - fadeStart < 480) fadeFrame = requestAnimationFrame(fadeIn);
    else {
      fadeStart = 0;
      draw();
    }
  }

  // What can be checked from outside: the mug, and the spill (volumes as shares of a full mug, areas in
  // desk pixels squared).
  // The film is measured again only once it has changed (measuring visits every cell).
  let film = null,
    filmStale = true;
  // What the page needs to hear every frame (desk.mjs): the mug alone, nothing that measures the film.
  function brief() {
    return {
      drink: drink.label,
      volume: coffee.volume,
      spilled: coffee.spilled,
      lift: pose.lift.value,
      tip: pose.tip.value,
      view: pose.view.value,
      drops: drops.length,
      held,
      peeking: peekUntil > 0,
    };
  }
  function evidence() {
    const frozen = ice.measure();
    if (filmStale || (spill && !film) || (!spill && film)) {
      film = spill?.measure() ?? null;
      filmStale = false;
    }
    return {
      drink: drink.label,
      ice: frozen,
      pearls: drink.pearls
        ? { inCup: PEARL_SIDES.length - released, ...(frozen.pearls ?? { count: 0, released: 0, fallen: 0, lost: 0, impacts: 0, falling: 0 }) }
        : null,
      lean: [...coffee.lean],
      surfaceTilt: liquidFrame([axis.x, axis.y, axis.z], coffee.lean).tilt,
      meltShare: frozen.melted / mugVolume,
      coatShare: coat.volume / mugVolume,
      inFlight: drops.reduce((amount, d) => amount + d.volume, 0),
      duh: duhState ? { ...duhState } : null,
      volume: coffee.volume,
      spilled: coffee.spilled,
      lift: pose.lift.value,
      tip: pose.tip.value,
      view: pose.view.value,
      drops: drops.length,
      held,
      peeking: peekUntil > 0,
      onDesk: film ? (film.liquid + film.damp) / mugVolume : 0,
      soaked: film ? film.soaked / mugVolume : 0,
      fallen: ((film?.fallen || 0) + beyond) / mugVolume,
      evaporated: (film?.evaporated || 0) / mugVolume,
      dropsFallen: film ? film.drops : 0,
      falling: falls.length,
      wetArea: film ? film.wetArea : 0,
      stainedArea: film ? film.stainedArea : 0,
      spill: film ? film.mode : "none",
      grid: spill ? [spill.nx, spill.nz] : null,
      bounds: spill ? spill.bounds : null,
      walls: spill ? spill.walls : null,
      slips: spill ? spill.slips : null,
      landed: landedAt[2] ? [0, 1, 3, 4].map((n) => Math.round(landedAt[n] / landedAt[2])) : null,
      beads: spill ? spill.beads.length : 0,
      cost: { step: +cost.step.toFixed(2), draw: +cost.draw.toFixed(2), worst: +cost.worst.toFixed(2), spill: +spillCost.toFixed(2) },
    };
  }

  // The spill's and the stream's shaders are compiled in the background soon after the mug appears,
  // on the canvases that draw them, so the first frames of a spill do not wait for them.
  setTimeout(() => {
    if (disposed || !renderer.compileAsync) return;
    const warm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), spillMaterial),
      tint = new THREE.Mesh(warm.geometry, spillTint);
    const done = [renderer.compileAsync(scene, camera)];
    if (sheenRenderer) {
      sheenScene.add(warm);
      spillScene.add(tint);
      done.push(
        sheenRenderer.compileAsync(sheenScene, deskCamera),
        sheenRenderer.compileAsync(fallScene, camera),
        spillRenderer.compileAsync(spillScene, deskCamera)
      );
      sheenScene.remove(warm);
      spillScene.remove(tint);
    } else {
      deskScene.add(warm);
      done.push(renderer.compileAsync(deskScene, deskCamera), renderer.compileAsync(fallScene, camera));
      deskScene.remove(warm);
    }
    Promise.allSettled(done).then(() => warm.geometry.dispose());
  }, 600);
  // Duh uses the mug's camera, depth buffer, spill solver and frame clock.
  // Only a thin layer of free liquid comes away on the shell. Keep the
  // clear-water fraction as it travels, even on an interrupted return.
  let visit = null,
    drawDuh = null,
    duhDirty = false,
    duhState = null;
  const coat = { volume: 0, clear: 0 };
  function rollContact(x, z, radius, vx, vz, impact, hop = 0) {
    if (!still && ice.remaining) flushMelt();
    const reaction = { vx: 0, vz: 0, x: 0, z: 0 };
    const hit = !still && ice.remaining && ice.strike(x, z, radius, vx, vz, reaction, hop);
    if (hit) iceDirty = true;
    if (hop > 0 && hop > (spill?.at(x, z) ?? 0)) return { hit, wet: false, picked: 0, reaction };
    const wet = Boolean(spill && !still && spill.disturb(x, z, radius, vx, vz, impact));
    let picked = 0;
    if (spill && coat.volume < 160) {
      const r = radius * 0.38;
      for (const [a, b] of [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        const drop = spill.liftFilm(x + a, z + b, Math.min(impact || still ? 5 : 1.65, 160 - coat.volume));
        coat.volume += drop.volume;
        coat.clear += drop.clear;
        picked += drop.volume;
      }
    }
    if (picked || wet) spillDirty = filmStale = true;
    return { hit, wet, picked, reaction };
  }
  function flick(x, z, radius, index) {
    if (!coat.volume || drops.length >= DROPS) return;
    const a = index * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const take = coat.volume / (9 - index),
      clear = coat.clear / coat.volume;
    // Share the pour's instanced drops and gravity, including off-edge landings.
    drops.push({
      x: x + dx * radius,
      y: radius * 1.2,
      z: z + dz * radius,
      vx: dx * 136,
      vy: 118 + index * 11,
      vz: dz * 136,
      volume: take / mugVolume,
      size: Math.cbrt(take * 0.24),
      bead: true,
      quiet: true,
      clear,
    });
    coat.volume -= take;
    coat.clear -= take * clear;
  }
  function drain(x, z) {
    ice.endContact();
    if (!coat.volume) return;
    landOnDesk(x, z, coat.volume / mugVolume, 0, 0, coat.clear / coat.volume);
    coat.volume = coat.clear = 0;
  }
  function showDuh(state) {
    if (!state && !duhState) return;
    if (state) {
      drawDuh ??= createDeskDuh(THREE, scene);
      const root = document.documentElement.dataset;
      state.look = root.artStyle || "realistic";
      state.hour = root.themeMode;
      state.dark = root.themeMode === "evening";
      state.tint = drink.deep;
      state.aspect = width / height;
    }
    drawDuh?.(state);
    duhDirty = true;
    duhState = state;
  }
  function receiveDuh(input) {
    if (disposed || held || visit || !desk) return null;
    const plane = Math.sin(lerp(Math.PI / 2, openElevation, pose.view.value));
    const left = Math.max(desk.left ?? -width, -origin[0] * width + 14);
    const right = Math.min(desk.right ?? width, (1 - origin[0]) * width - 14);
    const front = desk.front ?? R * 2;
    const { from, guided } = input;
    if (!guided && (from.x < left || from.x > right || from.y < -R * 0.12 || from.y > front * plane + 6)) return null;
    const target = { ...patch(), outline: OUTLINE, handleRings, left, right, front, rise: (plane * camera.position.z) / camera.position.y };
    if (guided && (target.z * plane + input.cy > innerHeight || target.z * plane + input.cy < 0)) return null;
    // Start lazily, only after a throw actually reaches the desk.
    let heard = input.heardThrow;
    const trip = deskRoll(
      {
        ...input,
        still,
        finish() {
          visit = null;
          input.finish();
        },
      },
      target,
      {
        contact(...args) {
          const result = rollContact(...args);
          // One sound per gesture. A throw already heard on the page and the
          // little beads shaken loose later do not play another accent.
          if (!still && !heard && (result.hit || result.wet)) {
            heard = true;
            onSound(result.hit && !drink.pearls ? "ice" : "drip", 0.2);
          }
          return result;
        },
        advance: driftIce,
        brace(x, z, radius, hop) {
          if (!ice.remaining) return;
          if (ice.moving) flushMelt();
          const reaction = {};
          const hit = ice.strike(x, z, radius, 0, 0, reaction, hop);
          if (!hit && !reaction.x && !reaction.z) return;
          iceDirty = true;
          return reaction;
        },
        pose: showDuh,
        flick,
        drain,
      }
    );
    visit = trip;
    trip.tick(0);
    request();
    return () => {
      if (visit !== trip) return;
      trip.finish();
      request();
    };
  }
  function patch() {
    const plane = Math.sin(lerp(Math.PI / 2, openElevation, pose.view.value));
    let depth = 0,
      x = -R,
      z = R * 0.6;
    if (spill) {
      // Prefer accessible water clear of the mug's foot, player and lip.
      const { left, right, back, front } = spill.bounds;
      for (let u = Math.max(left + 19, -R * 1.25); u < right - 20; u += 5) {
        for (let v = Math.max(back, 8); v < front - 8; v += 4) {
          if (Math.hypot(u, v) < R * 0.85 && !peekUntil && !held) continue;
          const h = spill.at(u, v);
          // Leave enough room in the foreground for Duh to roll beneath
          // the shark's face. A small puddle still takes priority over dry paper.
          const reach = Math.min(front - 15, R * 1.52);
          const score = Math.min(1.4, h) / (1 + Math.abs(v - reach) * 0.014 + Math.abs(u - 4) * 0.006);
          if (score > depth) {
            depth = score;
            x = u;
            z = v;
          }
        }
      }
    }
    return { plane, x, z, tint: drink.deep, radius: R, wet: depth > 0.05 };
  }
  const controller = {
    receiveDuh,
    patch,
    resize,
    setDesk,
    screenBounds,
    // Kept for callers of the earlier puddle; the spill now finds the turntable itself (setDesk walls).
    setClear() {},
    evidence,
    // A tap can be interrupted before the next frame reports its pose.
    get peeking() {
      return peekUntil > 0;
    },
    // 0: the flat homepage, seen from straight above. 1: the desk, seen from the front.
    setView(view, immediate = false) {
      // The desk opening or closing is a moment to look: the steam shows for a while.
      const turned = view > 0.5 !== target.view > 0.5;
      if (turned) steamUntil = clock + 16;
      target.view = clamp(view, 0, 1);
      if (immediate) {
        if (Math.abs(pose.view.value - target.view) < 1e-4 && !pose.view.velocity) return;
        pose.view.value = target.view;
        pose.view.velocity = 0;
        if (turned && !still) request();
        else if (!frame) draw();
        return;
      }
      request();
    },
    // next: no motion at all; crossFade: a spill appears with a short fade (reduced motion) rather than at once.
    setStill(next, crossFade = fade) {
      if (next && !still) visit?.finish();
      still = Boolean(next);
      fade = Boolean(crossFade);
      if (!still || !fade) {
        if (fadeFrame) cancelAnimationFrame(fadeFrame);
        fadeFrame = fadeStart = 0;
      }
      request();
    },
    setDrink(id) {
      if (!Object.hasOwn(DRINKS, id) || held || disposed) return false;
      visit?.finish();
      drink = DRINKS[id];
      // An order made during the reveal must not refill a still inverted mug.
      peekUntil = 0;
      for (const key of ["x", "z", "lift", "tip", "roll", "turn"]) {
        pose[key].value = key === "turn" ? TURN.pour : 0;
        pose[key].velocity = 0;
        if (key in target) target[key] = 0;
      }
      // A new order brings a fresh set of slips. Never recolour a previous spill.
      if (spill) {
        discardSpill();
        spillRenderer?.clear();
        sheenRenderer?.clear();
      }
      if (fadeFrame) cancelAnimationFrame(fadeFrame);
      fadeFrame = fadeStart = 0;
      clearTimeout(dryTimer);
      clearTimeout(refillTimer);
      dryTimer = refillTimer = 0;
      falls.length = drops.length = 0;
      landedAt.fill(0);
      coat.volume = coat.clear = 0;
      released = meltTime = 0;
      ice.reset();
      toppings.surface.reset();
      iceDirty = Boolean(drawIce);
      spillDue = spillSkip = 0;
      airborne = false;
      beyond = landRate = 0;
      emptySince = -1;
      filling = false;
      Object.assign(coffee, createCoffee(0.88));
      serving = coffee.volume;
      tide = coffee.volume;
      steamUntil = clock + 10;
      absorption.value.set(...drink.absorb);
      spillMaterial.uniforms.scatter.value = drink.scatter;
      pool.value.set(...drink.pool);
      tones.coffeeDeep.value.set(drink.deep);
      tones.coffeeEdge.value.set(drink.edge);
      tones.meniscus.value.set(drink.rim);
      cremaMaterial.map.dispose();
      cremaMaterial.map = bubbleTexture(THREE, drink);
      if (drink.foam) milkPattern(cremaMaterial.map, id === "chai");
      mugShown.fill(NaN);
      spillShown.fill(NaN);
      request();
      return true;
    },
    setMinute(next) {
      // A new hour pours a new cup; what was spilled stays on the desk.
      currentMinute = next;
      coffee.volume = coffeeLevel(next);
      serving = coffee.volume;
      tide = Math.max(coffee.volume, pouredTo(next));
      emptySince = -1;
      filling = false;
      request();
    },
    setHover(next) {
      hover = Boolean(next);
      if (hover) steamUntil = clock + 16;
      request();
    },
    grab() {
      rand = seeded(pourSeed());
      held = true;
      peekUntil = 0;
      target.x = heldShift();
      Object.assign(target, carryPose(0));
      request();
    },
    // dx, dy: how far the hand has moved since it took the mug, in CSS pixels (dy down).
    drag(dx, dy) {
      if (!held) return;
      target.x = heldShift(dx);
      Object.assign(target, carryPose(dy));
      request();
    },
    release() {
      held = false;
      target.x = 0;
      target.z = 0;
      target.lift = 0;
      target.tip = 0;
      request();
    },
    // A click or a key: pick it up, show the base, put it back.
    peek(seconds = 2.1) {
      if (held) return;
      rand = seeded(pourSeed());
      target.x = heldShift();
      target.lift = HELD.lift;
      target.tip = HELD.tip;
      // The simulation clock stands still during Pause. A finite deadline lets
      // the mug return by itself once the visitor resumes motion.
      peekUntil = clock + seconds;
      request();
    },
    // Runs the desk forward by `seconds` at once (tests and harness pictures; no animation frame needed).
    advance(seconds) {
      const steps = Math.round(seconds * 120);
      for (let i = 0; i < steps; i += 2) {
        const ticks = Math.min(2, steps - i);
        stepDesk(ticks / 120, ticks);
      }
      onChange(brief());
      draw();
    },
    putDown() {
      peekUntil = 0;
      controller.release();
    },
    dispose() {
      visit?.finish();
      drawDuh?.dispose();
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(fadeFrame);
      clearTimeout(refillTimer);
      clearTimeout(dryTimer);
      forgetWater();
      spillTexture?.dispose();
      spillMesh?.geometry.dispose();
      spillMaterial.dispose();
      spillTint.dispose();
      tubeGeometry.dispose();
      dropGeometry.dispose();
      dropMaterial.dispose();
      fallMaterial.dispose();
      fallGeometry.dispose();
      placeWatch?.disconnect();
      canvas.removeEventListener("webglcontextlost", showDrawing);
      for (const surface of surfaces.keys()) surface.removeEventListener("webglcontextrestored", restoreDesk);
      delete canvas.dataset.mugLost;
      for (const { renderer: r, canvas: c } of layers) {
        r.dispose();
        c.remove();
      }
      environment.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const materials = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const material of materials) {
          material.map?.dispose?.();
          material.dispose?.();
        }
      });
      renderer.dispose();
    },
  };
  steamUntil = 10;
  placeCamera();
  mug.position.set(0, SHAPE.centre * R, 0);
  request();
  return controller;
}
