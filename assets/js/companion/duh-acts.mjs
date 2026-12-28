// Duh's repertoire as data: timed poses for the body, the eyes and the four limbs, played by one small
// player. Nothing here draws or reads the DOM, and nothing here knows which look the page is in: the
// drawing (duh-portrait.mjs) and the temperament (duh-life.mjs) stay apart, so a later drawing of Duh
// for another look inherits every piece.
//
// The frame: x right, y down, in CSS pixels, with the origin at Duh's resting centre. The ground is at
// y = 30. Standing lifts the body 11 px on its legs (DUH_LIMB.stand). A key is
//   { t, b: [dx, dy, tilt, squash, turn], a: [[x, y, pin], [x, y, pin]], l: [[x, y, pin], [x, y, pin]],
//     k: [knee, knee] | null, e: [gx, gy] | "P" | null, m: mood, show, blink, front, p: prop, ease }
// t is in seconds (or in beats for a loop with `beats`). `tilt` is a lean the eyes partly hold level
// against; `turn` is a whole-body rotation (a spin) that carries the face with it. Arms are [left,
// right], legs [left, right]; pin 1 holds a hand or foot exactly where it is put (planted), pin 0 lets
// it follow a moment late. A key leaves out what does not change: the previous key's value carries on.
// `e: "P"` means "at the pointer", `e: null` leaves the eyes to the page. `ease` shapes the segment that
// arrives at the key: io (default), lin, in, out, or hold (a cut). `front` draws the arms in front of
// the body (folded arms, an instrument). A prop is { k: kind, at: "h0" | "h1" | "body" | "ground", x,
// y, r, s, f }: held in a hand, carried with the body or standing on the ground; s is its scale (0 is
// put away) and f the pancake's place and turn on the pan.
import { DUH_LIMB } from "./duh-limbs.mjs";

const TAU = Math.PI * 2;
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const smooth = (u) => u * u * (3 - 2 * u);
const EASE = {
  io: smooth,
  lin: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  hold: (u) => (u < 1 ? 0 : 1),
};

// Poses that recur. SIT is Duh as it rests on the ground with its limbs tucked away.
const SIT = {
  b: [0, 0, 0, 0, 0],
  a: [
    [-24, 8, 0],
    [24, 8, 0],
  ],
  l: [
    [-12, 29, 1],
    [12, 29, 1],
  ],
  k: null,
  show: 0,
  front: false,
};
const STAND = {
  b: [0, -11, 0, 0, 0],
  a: [
    [-30, 4, 0],
    [30, 4, 0],
  ],
  l: [
    [-10, 30, 1],
    [10, 30, 1],
  ],
  k: null,
  show: 1,
};
// Graphite noir's rest: arms folded in front, a small lean, the eyes low and away.
const FOLDED = {
  b: [0, 0, 0.07, 0, 0],
  a: [
    // Each arm down its own side, the hands resting low in front. Crossed or clasped higher, the arms
    // run across the face (an X, or bars).
    [-11, 21, 0],
    [12, 20, 0],
  ],
  l: [
    [-10, 22, 0],
    [10, 22, 0],
  ],
  k: null,
  show: 1,
  front: true,
};
const LOW = [-0.35, 0.32];

// Rest poses, one per temperament (duh-life.mjs picks one by name).
export const DUH_RESTS = Object.freeze({
  tucked: { ...SIT, e: null, m: "content" },
  folded: { ...FOLDED, e: LOW, m: "wistful" },
});

// A full turn of the whole pose: limb points rotate with the body about its centre.
function turned(pose, turn, [bx, by]) {
  const at = ([x, y, pin]) => {
    const [rx, ry] = rot([x, y], turn);
    return [bx + rx, by + ry, pin];
  };
  return { a: pose.a.map(at), l: pose.l.map(at) };
}

// ---- Street dance: a step or two of toprock, a freeze, a windmill, the head spin, a ta-da.
function streetDance() {
  const keys = [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    { t: 0.4, ...STAND, m: "happy", e: [0, 0], ease: "out" },
    // Toprock: a step out each way with the arms swinging across.
    {
      t: 0.75,
      b: [-4, -12, -0.08, 0, 0],
      a: [
        [-36, -8, 0],
        [12, -2, 0],
      ],
      l: [
        [-17, 30, 1],
        [8, 25, 0],
      ],
      e: [-0.4, 0],
    },
    {
      t: 1.1,
      b: [0, -10, 0, 0.04, 0],
      a: [
        [-28, 6, 0],
        [28, 6, 0],
      ],
      l: [
        [-10, 30, 1],
        [10, 30, 1],
      ],
      e: [0, 0],
    },
    {
      t: 1.45,
      b: [4, -12, 0.08, 0, 0],
      a: [
        [-12, -2, 0],
        [36, -8, 0],
      ],
      l: [
        [-8, 25, 0],
        [17, 30, 1],
      ],
      e: [0.4, 0],
    },
    {
      t: 1.8,
      b: [0, -10, 0, 0.04, 0],
      a: [
        [-28, 6, 0],
        [28, 6, 0],
      ],
      l: [
        [-10, 30, 1],
        [10, 30, 1],
      ],
      e: [0, 0],
    },
    // Anticipation: a deep crouch, eyes down to the floor it is about to use.
    {
      t: 2.15,
      b: [0, -4, 0, 0.14, 0],
      a: [
        [-20, 16, 0],
        [20, 16, 0],
      ],
      l: [
        [-14, 30, 1],
        [14, 30, 1],
      ],
      e: [0, 0.5],
      m: "curious",
    },
    // Down into the freeze: on its side over one planted hand, legs up and bent.
    {
      t: 2.45,
      b: [-4, -2, 0, 0.1, -1.2],
      a: [
        [-27, 30, 1],
        [22, -42, 0],
      ],
      l: [
        [28, -6, 0],
        [30, -24, 0],
      ],
      e: [0.2, -0.2],
      m: "happy",
      ease: "out",
    },
    { t: 2.65, b: [-4, -2, 0, 0, -1.2] },
    { t: 3.35, b: [-4, -3, 0, -0.02, -1.2], e: [0.1, -0.1], m: "giggle" },
  ];
  // The windmill: one and a third turns over the shoulders, legs in a wide V, arms flung out.
  const spread = {
    a: [
      [-40, 0, 0],
      [40, 0, 0],
    ],
    l: [
      [-27, 30, 0],
      [27, 30, 0],
    ],
  };
  const start = 3.6,
    length = 1.5,
    from = -1.2,
    to = -3 * Math.PI;
  for (let i = 0; i <= 12; i++) {
    const u = i / 12,
      turn = from + (to - from) * u,
      body = [Math.sin(u * TAU) * 3, 1 - Math.sin(u * Math.PI) * 4];
    keys.push({
      t: start + length * u,
      b: [body[0], body[1], 0, 0, turn],
      ...turned(spread, turn, body),
      e: [Math.sin(turn) * 0.6, 0],
      m: "happy",
      ease: "lin",
    });
  }
  // The head spin: upside down on its head, hands planted, the V of the legs going round. Three
  // turns slowing down; the face swings across as it turns.
  const spinStart = start + length,
    spinLength = 2.1;
  for (let i = 1; i <= 36; i++) {
    const u = i / 36,
      phase = 6 * Math.PI * (1 - (1 - u) * (1 - u)),
      c = Math.cos(phase);
    keys.push({
      t: spinStart + spinLength * u,
      b: [Math.sin(phase) * 1.5, 2, 0, 0, to],
      a: [
        [30, 30, 1],
        [-30, 30, 1],
      ],
      l: [
        // The V stays open (a pair of legs that meet reads as a stalk) and swings as it turns.
        [12 + 7 * c, -36 + 2 * Math.sin(phase), 0],
        [-12 + 7 * c, -36 - 2 * Math.sin(phase), 0],
      ],
      e: [Math.sin(phase) * 0.9, 0.1],
      ease: "lin",
    });
  }
  // Over and down onto its feet, a squash on landing, then ta-da.
  const down = spinStart + spinLength,
    up = to - Math.PI;
  keys.push(
    {
      t: down + 0.25,
      b: [6, -10, 0, -0.04, to - Math.PI / 2],
      a: [
        [0, -40, 0],
        [8, 30, 0],
      ],
      l: [
        [-32, -28, 0],
        [-33, -8, 0],
      ],
      e: [0, 0],
      m: "alert",
      ease: "out",
    },
    {
      t: down + 0.5,
      b: [8, -6, 0, 0.14, up],
      a: [
        [-20, 8, 0],
        [36, 8, 0],
      ],
      l: [
        [-2, 30, 1],
        [18, 30, 1],
      ],
      e: [0, 0.2],
      ease: "in",
    },
    {
      t: down + 0.8,
      b: [8, -11, 0, 0, up],
      a: [
        [-30, -36, 0],
        [46, -36, 0],
      ],
      l: [
        [-2, 30, 1],
        [18, 30, 1],
      ],
      e: [0, 0],
      m: "giggle",
      ease: "out",
    },
    { t: down + 1.6, b: [8, -12, 0, -0.02, up] },
    {
      t: down + 2.15,
      b: [0, -11, 0, 0, up],
      a: [
        [-30, 4, 0],
        [30, 4, 0],
      ],
      l: [
        [-10, 30, 1],
        [10, 30, 1],
      ],
      m: "happy",
    },
    { t: down + 2.6, ...SIT, b: [0, 0, 0, 0, up], m: "content" }
  );
  return { name: "street-dance", label: "Street dance", keys };
}

// A heel out, a toe tucked close, then the other side. The weight stays on the
// supporting foot until both feet are back on the floor. The return is double time.
function heelToe() {
  const keys = [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    { t: 0.4, ...STAND, e: [0, 0.35], m: "happy" },
  ];
  let start = 0.4;
  for (const beat of [0.45, 0.27]) {
    for (const side of [-1, 1]) {
      // Write one phrase toward the right. Reflect the planted leg and the arms together.
      const step = (at, x, y, lean, toe, arms, eyeY) => {
        const pair = ([l, r]) =>
          side > 0
            ? [l, r]
            : [
                [-r[0], r[1], r[2]],
                [-l[0], l[1], l[2]],
              ];
        keys.push({
          t: start + at * beat,
          b: [side * x, y, side * lean, y > -7 ? 0.08 : 0, 0],
          a: pair(arms),
          l: pair([[-10, 30, 1], toe]),
          e: [side * 0.64, eyeY],
        });
      };
      step(
        0.55,
        -6,
        -8,
        -0.14,
        [16, 16, 0],
        [
          [-30, -28, 0],
          [30, 2, 0],
        ],
        0.4
      );
      step(
        1,
        -2,
        -5,
        -0.1,
        [25, 30, 1],
        [
          [-50, -19, 0],
          [32, -34, 0],
        ],
        0.58
      );
      step(
        1.65,
        -6,
        -9,
        -0.18,
        [18, 17, 0],
        [
          [-43, -4, 0],
          [39, -9, 0],
        ],
        0.15
      );
      step(
        2.25,
        -5,
        -6,
        0.1,
        [3, 30, 1],
        [
          [-29, -39, 0],
          [35, 1, 0],
        ],
        0.55
      );
      step(
        3,
        -4,
        -9,
        0.08,
        [22, 13, 0],
        [
          [-46, -25, 0],
          [44, -20, 0],
        ],
        -0.2
      );
      start += 4 * beat;
      keys.push({ t: start, ...STAND, e: [0, 0] });
    }
  }
  keys.push({ t: start + 0.36, ...SIT, e: [0, 0], m: "content" });
  return { name: "heel-toe", label: "Heel and toe", keys };
}

// Watch a wave travel from one wrist through the shoulders to the other.
// Both feet stay put. On the return the eyes turn before the hand moves.
function bodyWave() {
  const keys = [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    { t: 0.48, ...STAND, e: [-0.8, 0] },
  ];
  for (const side of [-1, 1]) {
    const start = side < 0 ? 0.48 : 3.08;
    const wave = (t, x, y, lean, from, to, gaze) => {
      const hand = ([dx, dy]) => [side * dx, dy, 0];
      keys.push({
        t: start + t,
        b: [side * x, y, side * lean, y > -6 ? 0.1 : 0, 0],
        a: (side < 0 ? [from, to] : [to, from]).map(hand),
        e: [side * gaze[0], gaze[1]],
      });
    };
    wave(0.32, 2, -7, 0.13, [46, -7], [-36, 4], [0.86, -0.4]);
    wave(0.7, 4, -8, -0.13, [42, -48], [-44, -8], [0.65, -0.8]);
    wave(1.06, 0, -9, -0.19, [54, -21], [-48, -12], [0, -0.4]);
    wave(1.37, 0, -4, 0, [49, -5], [-49, -5], [-0.5, -0.05]);
    wave(1.73, -2, -8, 0.18, [44, -10], [-55, -24], [-0.84, -0.45]);
    wave(2.06, -4, -8, 0.13, [35, 3], [-42, -48], [-0.68, -0.85]);
    wave(2.35, -2, -7, -0.1, [36, 4], [-48, -14], [-0.83, -0.1]);
    keys.push({ t: start + 2.6, ...STAND, e: [side < 0 ? 0.8 : 0, 0] });
  }
  keys.push({ t: 6.1, ...SIT, e: [0, 0], m: "happy" });
  return { name: "body-wave", label: "Body wave", keys };
}

// ---- Ballet: first position, a plié, a rise, one pirouette, an arabesque held for a beat, a bow.
function ballet() {
  const first = {
    l: [
      [-5, 30, 1],
      [5, 30, 1],
    ],
    k: null,
  };
  return {
    name: "ballet",
    label: "Ballet",
    keys: [
      { t: 0, ...SIT, e: [0, 0], m: "content" },
      {
        t: 0.6,
        ...STAND,
        ...first,
        a: [
          [-12, 12, 0],
          [12, 12, 0],
        ],
        e: [0, 0.1],
        m: "content",
      },
      // Plié: the knees open over the toes, the arms open to the side.
      {
        t: 1.7,
        b: [0, -5, 0, 0.06, 0],
        k: [
          [-17, 19],
          [17, 19],
        ],
        a: [
          [-40, -8, 0],
          [40, -8, 0],
        ],
        e: [0, 0.25],
      },
      // Rise onto the toes, arms closing overhead.
      {
        t: 2.6,
        b: [0, -13, 0, -0.04, 0],
        l: [
          [-7, 29, 1],
          [7, 29, 1],
        ],
        k: null,
        a: [
          [-7, -50, 0],
          [7, -50, 0],
        ],
        e: [0, -0.35],
        m: "happy",
      },
      // Preparation in fourth: a small plié, one arm in front.
      {
        t: 3.15,
        b: [0, -8, 0, 0.05, 0],
        l: [
          [-12, 30, 1],
          [8, 30, 1],
        ],
        a: [
          [-36, -6, 0],
          [12, 2, 0],
        ],
        e: [0.2, 0],
      },
      // One pirouette on the right foot, the left in passé. The face goes round and away and back.
      {
        t: 3.4,
        b: [0, -12, 0, -0.02, 0],
        l: [
          [4, 16, 0],
          [6, 30, 1],
        ],
        a: [
          [-9, 0, 0],
          [9, 0, 0],
        ],
        e: [-1, 0],
        ease: "out",
      },
      {
        t: 3.6,
        a: [
          [3, 0, 0],
          [-3, 0, 0],
        ],
        e: [0, 0],
        blink: true,
        ease: "lin",
      },
      {
        t: 3.8,
        a: [
          [-9, 0, 0],
          [9, 0, 0],
        ],
        e: [1, 0],
        blink: false,
        ease: "lin",
      },
      { t: 4.0, e: [0, 0], ease: "lin" },
      // Land in fourth, arms open.
      {
        t: 4.35,
        b: [0, -9, 0, 0.05, 0],
        l: [
          [-14, 30, 1],
          [8, 30, 1],
        ],
        a: [
          [-38, -10, 0],
          [38, -10, 0],
        ],
        m: "happy",
      },
      // Arabesque: lean forward over the standing leg, the other leg long behind, one arm reaching on.
      {
        t: 5.05,
        b: [2, -10, 0.3, 0, 0],
        l: [
          [-36, -4, 0],
          [8, 30, 1],
        ],
        a: [
          [-44, -14, 0],
          [52, -34, 0],
        ],
        e: [0.8, -0.3],
        m: "content",
      },
      { t: 5.6, b: [2, -10.5, 0.3, -0.01, 0], ease: "out" },
      { t: 6.4, b: [2, -10, 0.31, 0, 0] },
      // Close, then a small bow.
      {
        t: 7.0,
        b: [0, -10, 0.05, 0, 0],
        ...first,
        a: [
          [-14, 12, 0],
          [14, 12, 0],
        ],
        e: [0, 0],
      },
      {
        t: 7.5,
        b: [0, -9, 0.24, 0.03, 0],
        a: [
          [-24, 10, 0],
          [24, 10, 0],
        ],
        e: [0, 0.35],
        m: "giggle",
      },
      {
        t: 8.0,
        ...STAND,
        ...first,
        a: [
          [-14, 12, 0],
          [14, 12, 0],
        ],
        m: "happy",
      },
      { t: 8.5, ...SIT, m: "content" },
    ],
  };
}

// ---- A workout: four jumping jacks, mountain climbers, then out of breath, hands on knees.
function workout() {
  const keys = [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    { t: 0.4, ...STAND, e: [0, 0], m: "curious" },
    {
      t: 0.6,
      b: [0, -6, 0, 0.1, 0],
      a: [
        [-24, 12, 0],
        [24, 12, 0],
      ],
    },
  ];
  for (let i = 0; i < 4; i++) {
    const t = 0.6 + i * 0.8;
    keys.push(
      {
        t: t + 0.2,
        b: [0, -20, 0, -0.06, 0],
        a: [
          [-12, -54, 0],
          [12, -54, 0],
        ],
        l: [
          [-18, 21, 0],
          [18, 21, 0],
        ],
        ease: "out",
      },
      {
        t: t + 0.4,
        b: [0, -9, 0, 0.08, 0],
        a: [
          [-14, -50, 0],
          [14, -50, 0],
        ],
        l: [
          [-20, 30, 1],
          [20, 30, 1],
        ],
        ease: "in",
      },
      {
        t: t + 0.6,
        b: [0, -18, 0, -0.05, 0],
        a: [
          [-36, -14, 0],
          [36, -14, 0],
        ],
        l: [
          [-8, 23, 0],
          [8, 23, 0],
        ],
        ease: "out",
      },
      {
        t: t + 0.8,
        b: [0, -10, 0, 0.06, 0],
        a: [
          [-28, 8, 0],
          [28, 8, 0],
        ],
        l: [
          [-9, 30, 1],
          [9, 30, 1],
        ],
        ease: "in",
      }
    );
  }
  // Mountain climbers: lean onto a planted hand, knees driving in turn.
  keys.push({
    t: 4.15,
    b: [6, -5, 0.5, 0, 0],
    a: [
      [18, 12, 0],
      [44, 30, 1],
    ],
    l: [
      [-24, 26, 1],
      [8, 22, 0],
    ],
    e: [0.3, 0.4],
    m: "puffed",
  });
  for (let i = 0; i < 6; i++) {
    const t = 4.4 + i * 0.4,
      even = i % 2 === 0;
    keys.push(
      {
        t: t + 0.2,
        b: [6, even ? -6 : -5, 0.5, even ? 0.03 : 0, 0],
        l: even
          ? [
              [2, 20, 0],
              [-8, 30, 1],
            ]
          : [
              [-24, 26, 1],
              [8, 22, 0],
            ],
        ease: "lin",
      },
      { t: t + 0.4, b: [6, -5, 0.5, 0, 0], ease: "lin" }
    );
  }
  // Up, hands on knees, puffing; the breaths slow down.
  keys.push(
    {
      t: 7.3,
      b: [0, -8, 0.18, 0.04, 0],
      a: [
        [-12, 17, 0],
        [12, 19, 0],
      ],
      l: [
        [-12, 30, 1],
        [12, 30, 1],
      ],
      e: [0, 0.45],
      m: "puffed",
    },
    { t: 7.55, b: [0, -8, 0.18, -0.03, 0], ease: "lin" },
    { t: 7.8, b: [0, -8, 0.18, 0.07, 0], ease: "lin" },
    { t: 8.1, b: [0, -8, 0.18, -0.02, 0] },
    { t: 8.45, b: [0, -8, 0.18, 0.06, 0] },
    { t: 8.9, b: [0, -8.5, 0.16, -0.01, 0] },
    { t: 9.45, b: [0, -9, 0.12, 0.04, 0], e: [0, 0.2] },
    { t: 9.95, ...STAND, e: [0, 0], m: "happy" },
    { t: 10.45, ...SIT, m: "content" }
  );
  return { name: "workout", label: "A workout", keys };
}

// ---- Climbing: an edge it could already sit on, climbed hand over hand up the side of its box.
// H is the height from Duh's ground to the edge, W the distance to the box's side. Built for the edge
// found on the page; the studio's rock uses the default.
export function climbAct(H = 120, W = 34) {
  const wall = W - 5; // the mittens wrap the side of the box
  const tilt = 0.32,
    bx = W - 22;
  const keys = [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    // It looks up the face first, then steps in.
    {
      t: 0.5,
      ...STAND,
      a: [
        [-28, 4, 0],
        [24, -18, 0],
      ],
      e: [0.6, -0.9],
      m: "curious",
    },
    {
      t: 0.95,
      b: [bx * 0.6, -11, 0.12, 0, 0],
      a: [
        [-20, -10, 0],
        [wall, -38, 0],
      ],
      l: [
        [bx * 0.6 - 10, 30, 1],
        [bx * 0.6 + 10, 30, 1],
      ],
      e: [0.4, -0.9],
    },
  ];
  // The edge in this frame: H above the ground, and the ground is 30 below the body's centre.
  const ledge = 30 - H;
  // Body height above its start while climbing; it finishes hanging just below the edge.
  const rise = Math.max(22, H - 75);
  const cycles = Math.max(2, Math.round(rise / 22)),
    step = rise / cycles;
  let t = 1.3,
    y = -11;
  keys.push({
    t,
    b: [bx, y, tilt, 0.04, 0],
    a: [
      [wall, y - 30, 1],
      [wall, y - 24, 1],
    ],
    l: [
      [bx + 6, y + 26, 0],
      [wall + 2, y + 30, 1],
    ],
    e: [0.3, -0.8],
    m: "curious",
  });
  for (let i = 0; i < cycles; i++) {
    const left = i % 2 === 0,
      ny = y - step;
    const holds = (pin) =>
      left
        ? [
            [wall, y - 40, pin],
            [wall, y - 24, 1],
          ]
        : [
            [wall, y - 30, 1],
            [wall, y - 42, pin],
          ];
    // Reach: one hand goes up the face (free), the other holds.
    keys.push({ t: t + 0.35, b: [bx, y + 1, tilt, 0.05, 0], a: holds(0), e: [0.3, -1] });
    // Grip, then pull: the body rises and the feet walk up the face.
    keys.push({ t: t + 0.5, a: holds(1), ease: "out" });
    keys.push({
      t: t + 1.05,
      b: [bx, ny, tilt, -0.03, 0],
      a: holds(1),
      l: [
        [bx + 6, ny + 26, 0],
        [wall + 2, ny + 30, 1],
      ],
      e: [0.3, -0.6],
    });
    t += 1.05;
    y = ny;
    // The lower hand comes up beside the other.
    const high = left ? y - 40 + step : y - 42 + step;
    keys.push({
      t: t + 0.25,
      a: [
        [wall, high - 6, 1],
        [wall, high, 1],
      ],
    });
    t += 0.25;
  }
  // Over the top: hands onto the top face, a heave, a knee up, then seated on the edge.
  keys.push(
    {
      t: t + 0.4,
      b: [bx + 2, ledge + 34, tilt, 0.06, 0],
      a: [
        [wall + 6, ledge, 1],
        [wall + 18, ledge, 1],
      ],
      l: [
        [bx + 4, ledge + 58, 0],
        [wall + 2, ledge + 62, 1],
      ],
      e: [0.6, -0.4],
    },
    {
      t: t + 0.95,
      b: [W - 2, ledge - 8, 0.55, -0.05, 0],
      a: [
        [wall + 8, ledge, 1],
        [wall + 26, ledge, 1],
      ],
      l: [
        [W - 8, ledge + 14, 0],
        [W + 10, ledge, 1],
      ],
      e: [0.5, 0],
      m: "alert",
      ease: "out",
    },
    {
      t: t + 1.5,
      b: [W + 20, ledge - 21, 0, 0.12, 0],
      a: [
        [W - 8, ledge + 0.5, 1],
        [W + 48, ledge + 0.5, 1],
      ],
      l: [
        [W + 12, ledge + 16, 0],
        [W + 30, ledge + 16, 0],
      ],
      k: [
        [W + 10, ledge + 4],
        [W + 30, ledge + 4],
      ],
      e: [0, 0],
      m: "happy",
      ease: "in",
    },
    { t: t + 2.3, b: [W + 20, ledge - 21, 0, 0, 0], m: "giggle" },
    { t: t + 2.8, m: "happy" }
  );
  // Where it ends, relative to its start, for the page to hand over to a seated hold.
  return { name: "climb", label: "Climbing", keys, ends: { x: W + 20, y: ledge - 21, sit: { x: W + 20, y: ledge } } };
}

// ---- Cooking: a small pan, a toss, a catch, a look of pride. The pan hangs from the right hand.
function cooking() {
  const pan = (r, s = 1, f = [0, 0, 0]) => ({ k: "pan", at: "h1", r, s, f });
  const hands = (rx, ry, lx = -30, ly = 4) => [
    [lx, ly, 0],
    [rx, ry, 0],
  ];
  return {
    name: "cooking",
    label: "Cooking",
    keys: [
      { t: 0, ...SIT, e: [0, 0], m: "content", p: pan(0.1, 0) },
      { t: 0.55, ...STAND, a: hands(24, 0), e: [0.55, 0.45], m: "curious", p: pan(0.1, 1) },
      // A little shake: it sizzles.
      { t: 0.8, a: hands(28, 1), p: pan(0.16, 1, [1, 0, 0]), ease: "lin" },
      { t: 1.0, a: hands(23, 0), p: pan(0.04, 1, [-1, 0, 0]), ease: "lin" },
      { t: 1.2, a: hands(28, 1), p: pan(0.16, 1, [1, 0, 0]), ease: "lin" },
      { t: 1.4, a: hands(23, 0), p: pan(0.04, 1, [-1, 0, 0]), ease: "lin" },
      { t: 1.65, a: hands(25, 0), p: pan(0.1, 1, [0, 0, 0]) },
      // Anticipation: the pan dips, the knees bend.
      { t: 2.05, b: [0, -8, 0, 0.08, 0], a: hands(22, 9, -30, 6), p: pan(0.32, 1), e: [0.5, 0.6] },
      // The toss: the pan flicks up, the pancake leaves it turning over.
      { t: 2.25, b: [0, -12, 0, -0.04, 0], a: hands(27, -7, -30, 2), p: pan(-0.28, 1, [0, -12, 0.6]), e: [0.45, -0.3], m: "alert", ease: "out" },
      { t: 2.55, p: pan(-0.05, 1, [2, -40, 2.4]), e: [0.4, -0.85], ease: "out" },
      { t: 2.85, b: [0, -11, 0, 0, 0], a: hands(25, 0), p: pan(0.08, 1, [3, -52, 4.4]), e: [0.4, -1], ease: "lin" },
      { t: 3.15, p: pan(0.08, 1, [2, -36, 5.8]), e: [0.45, -0.55], ease: "in" },
      { t: 3.38, p: pan(0.08, 1, [0, -2, TAU]), e: [0.5, 0.3], ease: "in" },
      // The catch: the pan gives under it and comes back.
      { t: 3.5, b: [0, -9, 0, 0.07, 0], a: hands(24, 8, -30, 6), p: pan(0.2, 1, [0, 0, TAU]), m: "happy", ease: "out" },
      { t: 3.85, b: [0, -11, 0, 0, 0], a: hands(24, 1), p: pan(0.08, 1, [0, 0, TAU]) },
      // Pride: to the viewer, a hand on its hip, chest out.
      { t: 4.4, b: [0, -11, -0.06, -0.02, 0], a: hands(25, 0, -24, 6), e: [0, 0], m: "giggle" },
      { t: 5.3, b: [0, -11, -0.04, 0, 0] },
      { t: 5.75, b: [0, -11, 0, 0, 0], e: [0.5, 0.4], m: "happy", blink: true },
      { t: 6.0, blink: false },
      { t: 6.6, a: hands(26, 6), p: pan(0.1, 0, [0, 0, TAU]), e: [0, 0] },
      { t: 7.2, ...SIT, m: "content", p: pan(0.1, 0, [0, 0, TAU]) },
    ],
  };
}

// ---- A longer look at nothing (Graphite noir): eyes drift up and away, hold, a sigh, back.
function muse() {
  return {
    name: "muse",
    label: "A long look",
    keys: [
      { t: 0, ...FOLDED, e: LOW, m: "wistful" },
      { t: 1.6, b: [0, -1, 0.03, 0, 0], e: [0.7, -0.55] },
      { t: 3.4, b: [0, -1, 0.03, -0.01, 0], e: [0.74, -0.58] },
      { t: 3.6, blink: true, ease: "lin" },
      { t: 3.85, blink: false, ease: "lin" },
      { t: 4.8, b: [0, -2, 0.02, -0.05, 0], e: [0.65, -0.5] },
      { t: 5.6, b: [0, 0, 0.06, 0.06, 0], e: [0.35, -0.1] },
      { t: 6.8, ...FOLDED, e: LOW },
    ],
  };
}

// ---- Small answers. A gesture to a pointer that rests nearby, and the two answers to a pat.
const GESTURES = {
  wave: [
    { t: 0, ...SIT, e: "P", m: "content" },
    {
      t: 0.25,
      show: 1,
      a: [
        [-24, 8, 0],
        [30, -40, 0],
      ],
      m: "happy",
    },
    {
      t: 0.45,
      a: [
        [-24, 8, 0],
        [41, -33, 0],
      ],
    },
    {
      t: 0.65,
      a: [
        [-24, 8, 0],
        [29, -42, 0],
      ],
    },
    {
      t: 0.85,
      a: [
        [-24, 8, 0],
        [41, -33, 0],
      ],
    },
    {
      t: 1.05,
      a: [
        [-24, 8, 0],
        [30, -40, 0],
      ],
    },
    {
      t: 1.4,
      a: [
        [-24, 8, 0],
        [24, 8, 0],
      ],
      show: 1,
    },
    { t: 1.7, ...SIT, e: "P", m: "happy" },
  ],
  lean: [
    { t: 0, ...SIT, e: "P", m: "content" },
    { t: 0.5, b: [4, 0, 0.17, -0.02, 0], m: "curious" },
    { t: 1.1, b: [4, 0, 0.18, 0, 0] },
    { t: 1.6, ...SIT, e: "P", m: "content" },
  ],
  // Two small steps away from the pointer, eyes on it the whole time: room given, politely.
  "step-aside": [
    { t: 0, ...SIT, e: "P", m: "content" },
    { t: 0.3, ...STAND, e: "P", m: "curious" },
    {
      t: 0.48,
      b: [-5, -11, -0.04, 0, 0],
      l: [
        [-15, 25, 0],
        [10, 30, 1],
      ],
      a: [
        [-34, 0, 0],
        [28, 6, 0],
      ],
    },
    {
      t: 0.65,
      b: [-9, -11, 0, 0, 0],
      l: [
        [-20, 30, 1],
        [10, 30, 1],
      ],
    },
    {
      t: 0.83,
      b: [-14, -11, -0.04, 0, 0],
      l: [
        [-20, 30, 1],
        [-6, 25, 0],
      ],
      a: [
        [-30, 4, 0],
        [22, 2, 0],
      ],
    },
    {
      t: 1.0,
      b: [-18, -11, 0, 0.03, 0],
      l: [
        [-26, 30, 1],
        [-10, 30, 1],
      ],
      a: [
        [-48, 4, 0],
        [12, 4, 0],
      ],
    },
    {
      t: 1.4,
      ...SIT,
      b: [-18, 0, 0, 0, 0],
      a: [
        [-42, 8, 0],
        [6, 8, 0],
      ],
      l: [
        [-30, 29, 1],
        [-6, 29, 1],
      ],
      e: "P",
      m: "content",
    },
  ],
  // Graphite noir's answer to a pointer: a slide of the eyes, a slow blink, back to its thoughts.
  glance: [
    { t: 0, ...FOLDED, e: LOW, m: "wistful" },
    { t: 0.5, e: "P" },
    { t: 0.85, blink: true, ease: "lin" },
    { t: 1.15, blink: false, ease: "lin" },
    { t: 1.5, e: "P" },
    { t: 2.1, e: LOW },
  ],
  // A pat on the head: it squashes under the hand, hops a little, and is pleased.
  "pat-bounce": [
    { t: 0, ...SIT, e: [0, -0.2], m: "content" },
    { t: 0.12, b: [0, 1, 0, 0.22, 0], e: [0, -0.5], m: "happy", ease: "out" },
    { t: 0.32, b: [0, -9, 0, -0.07, 0], m: "giggle", ease: "out" },
    { t: 0.52, b: [0, 0, 0, 0.09, 0], ease: "in" },
    { t: 0.75, b: [0, 0, 0, -0.02, 0] },
    { t: 1.15, b: [0, 0, 0, 0, 0], m: "happy" },
  ],
  // Graphite noir's pat: a small give, a glance up at the hand, a slow blink, a quiet smile.
  "pat-glance": [
    { t: 0, ...FOLDED, e: LOW, m: "wistful" },
    { t: 0.14, b: [0, 1, 0.07, 0.11, 0], e: [0, -0.3], ease: "out" },
    { t: 0.55, b: [0, 0, 0.04, 0, 0], e: [0.15, -0.95], m: "content" },
    { t: 0.85, blink: true, m: "happy", ease: "lin" },
    { t: 1.2, blink: false, ease: "lin" },
    { t: 1.9, ...FOLDED, e: LOW, m: "wistful" },
  ],
  // A stretch before it moves about again after a long quiet (the aside's roam).
  stretch: [
    { t: 0, ...SIT, e: [0, 0], m: "content" },
    {
      t: 0.5,
      b: [0, -5, 0, -0.12, 0],
      show: 1,
      a: [
        [-10, -52, 0],
        [10, -52, 0],
      ],
      l: [
        [-12, 29, 1],
        [12, 29, 1],
      ],
      m: "sleepy",
    },
    { t: 1.3, b: [0, -6, 0, -0.14, 0] },
    {
      t: 1.8,
      b: [0, 0, 0, 0.05, 0],
      a: [
        [-30, 6, 0],
        [30, 6, 0],
      ],
      m: "content",
    },
    { t: 2.2, ...SIT },
  ],
};

// ---- Music. A beat of surprise, a loop played on the piece's pulse, then a bow as it is put away.
// "hold" in a prop stands for the instrument chosen for the piece (duh-life.mjs DUH_PIECES).
// Low across the belly: any higher and the instrument covers the eyes.
const HOLD = { k: "hold", at: "body", x: -3, y: 15, r: -0.42 };
const MUSIC = {
  "music-in": {
    keys: [
      { t: 0, ...SIT, e: [0, 0], m: "content", p: { ...HOLD, s: 0 } },
      {
        t: 0.18,
        b: [0, -15, 0, -0.06, 0],
        show: 1,
        a: [
          [-38, -22, 0],
          [38, -22, 0],
        ],
        l: [
          [-10, 24, 0],
          [10, 24, 0],
        ],
        e: [0, -0.3],
        m: "alert",
        ease: "out",
      },
      {
        t: 0.42,
        b: [0, -9, 0, 0.08, 0],
        l: [
          [-10, 30, 1],
          [10, 30, 1],
        ],
        ease: "in",
      },
      { t: 0.75, ...STAND, e: [0, 0], m: "happy", p: { ...HOLD, s: 1 } },
    ],
  },
  "music-out": {
    keys: [
      { t: 0, ...STAND, e: [0, 0], m: "happy", p: { ...HOLD, s: 1 } },
      { t: 0.45, p: { ...HOLD, s: 0 } },
      {
        t: 0.95,
        b: [0, -9, 0.26, 0.03, 0],
        a: [
          [-24, 10, 0],
          [24, 10, 0],
        ],
        e: [0, 0.35],
        m: "giggle",
      },
      { t: 1.4, ...STAND, m: "happy" },
      { t: 1.8, ...SIT, m: "content" },
    ],
  },
};
// The loops, one per thing it can do with the music. Times in beats; the loop runs at the piece's
// tempo. The body dips on each beat.
const LOOPS = {
  // A small guitar (or mandolin, or banjo) across the body: fretting hand on the neck, strumming down
  // on the beat.
  strum: {
    beats: 2,
    keys: [
      {
        t: 0,
        b: [0, -9, 0, 0.04, 0],
        a: [
          [-28, 0, 0],
          [8, 17, 0],
        ],
        l: [
          [-10, 30, 1],
          [10, 30, 1],
        ],
        e: [-0.25, 0.35],
        m: "happy",
        show: 1,
        front: true,
        p: { ...HOLD, s: 1 },
      },
      {
        t: 0.5,
        b: [0, -12, 0.03, -0.02, 0],
        a: [
          [-28, -1, 0],
          [6, 5, 0],
        ],
        e: [-0.2, 0.3],
      },
      {
        t: 1,
        b: [0, -9, 0, 0.04, 0],
        a: [
          [-28, 0, 0],
          [8, 17, 0],
        ],
        m: "giggle",
      },
      {
        t: 1.5,
        b: [0, -12, -0.03, -0.02, 0],
        a: [
          [-28, -1, 0],
          [6, 5, 0],
        ],
        m: "happy",
      },
      {
        t: 2,
        b: [0, -9, 0, 0.04, 0],
        a: [
          [-28, 0, 0],
          [8, 17, 0],
        ],
      },
    ],
  },
  // A DJ's deck on the floor in front: one hand works the platter, the other holds the headphones
  // to its ear; a nod on every beat.
  deck: {
    beats: 2,
    keys: [
      {
        t: 0,
        b: [0, -9, 0.07, 0.04, 0],
        a: [
          [-27, -14, 0],
          [15, 19, 0],
        ],
        l: [
          [-12, 30, 1],
          [12, 30, 1],
        ],
        e: [0.2, 0.55],
        m: "happy",
        show: 1,
        front: true,
        p: { k: "deck", at: "ground", x: 4, y: 26, r: 0, s: 1 },
      },
      {
        t: 0.5,
        b: [0, -11, -0.02, -0.02, 0],
        a: [
          [-27, -15, 0],
          [24, 19, 0],
        ],
        e: [0.15, 0.4],
      },
      {
        t: 1,
        b: [0, -9, 0.07, 0.04, 0],
        a: [
          [-27, -14, 0],
          [15, 19, 0],
        ],
        m: "giggle",
      },
      {
        t: 1.5,
        b: [0, -11, -0.02, -0.02, 0],
        a: [
          [-27, -15, 0],
          [22, 18, 0],
        ],
        m: "happy",
      },
      {
        t: 2,
        b: [0, -9, 0.07, 0.04, 0],
        a: [
          [-27, -14, 0],
          [15, 19, 0],
        ],
      },
    ],
  },
  // Both seated pieces are in three. Come back to the same shoulder on the downbeat.
  sway: {
    beats: 3,
    keys: [
      {
        t: 0,
        b: [-3, 0, -0.12, 0.02, 0],
        a: [
          [-34, 12, 0],
          [30, 14, 0],
        ],
        l: [
          [-12, 29, 1],
          [12, 29, 1],
        ],
        e: [-0.2, 0],
        m: "dreamy",
        show: 1,
        front: false,
        p: null,
      },
      {
        t: 0.75,
        b: [0, -1, 0, 0, 0],
        a: [
          [-32, 10, 0],
          [32, 10, 0],
        ],
      },
      {
        t: 1.5,
        b: [3, 0, 0.12, 0.02, 0],
        a: [
          [-30, 14, 0],
          [34, 12, 0],
        ],
        e: [0.2, 0],
      },
      {
        t: 2.25,
        b: [0, -1, 0, 0, 0],
        a: [
          [-32, 10, 0],
          [32, 10, 0],
        ],
      },
      {
        t: 3,
        b: [-3, 0, -0.12, 0.02, 0],
        a: [
          [-34, 12, 0],
          [30, 14, 0],
        ],
        e: [-0.2, 0],
      },
    ],
  },
};

// Fill each key from the one before, so every key is complete and sampling is a plain blend.
function complete(keys) {
  let previous = { ...SIT, e: null, m: "content", blink: false, front: false, p: null, k: null };
  return keys.map((key) => {
    const full = { ...previous, ...key, ease: key.ease || "io" };
    previous = full;
    return full;
  });
}
function make({ name, label, keys, ends = null, beats = 0 }, kind) {
  const full = complete(keys);
  return Object.freeze({ name, label: label || name, kind, keys: full, duration: full.at(-1).t, beats, ends });
}
// A climb measured on the page is built on demand; it plays like any other piece.
export const makeDuhClimb = (H, W) => make(climbAct(H, W), "activity");

// A contact on the other side of the glass. Stay rooted at the reading position.
// Look before reaching. The paw gives a little on each contact (1.44 and 2.04).
const reachGlass = (x, y) => [
  [-24, 8, 0],
  [x, y, 0],
];
export const GLASS_HELLO = make(
  {
    name: "glass-hello",
    keys: [
      { t: 0, ...SIT, e: [0, 0] },
      { t: 0.27, e: [0.4, -0.1] },
      { t: 0.44, b: [0, 0, -0.18, -0.1, 0], e: [1, -0.42], m: "alert", ease: "out" },
      { t: 0.67, b: [0, 0, -0.09, 0.05, 0] },
      { t: 1.05, b: [0, 0, 0.16, 0, 0], e: [1, -0.3], m: "curious" },
      { t: 1.28, show: 1, a: reachGlass(31, -2) },
      { t: 1.44, a: reachGlass(43, -17), b: [0, 0, 0.2, 0.04, 0], ease: "out" },
      { t: 1.59 },
      { t: 1.86, a: reachGlass(33, -6), b: [0, 0, 0.06, 0, 0], m: "happy" },
      { t: 2.04, a: reachGlass(43, -17), b: [0, 0, 0.19, 0.04, 0], ease: "out" },
      { t: 2.2 },
      { t: 2.48, a: reachGlass(30, 1), b: [0, 0, 0.09, 0, 0], e: [0.9, -0.12] },
      { t: 2.7, ...SIT, blink: true },
      { t: 2.94, ...SIT, e: [0, 0], blink: false, m: "content" },
    ],
  },
  "gesture"
);

export const DUH_ACTS = Object.freeze({
  "street-dance": make(streetDance(), "activity"),
  "heel-toe": make(heelToe(), "activity"),
  "body-wave": make(bodyWave(), "activity"),
  ballet: make(ballet(), "activity"),
  workout: make(workout(), "activity"),
  climb: make(climbAct(), "activity"),
  cooking: make(cooking(), "activity"),
  muse: make(muse(), "activity"),
  ...Object.fromEntries(Object.entries(GESTURES).map(([name, keys]) => [name, make({ name, keys }, "gesture")])),
  ...Object.fromEntries(Object.entries(MUSIC).map(([name, act]) => [name, make({ name, ...act }, "music")])),
  ...Object.fromEntries(Object.entries(LOOPS).map(([name, act]) => [`music-${name}`, make({ name: `music-${name}`, ...act }, "loop")])),
});
export const DUH_ACTIVITIES = Object.freeze(["street-dance", "heel-toe", "body-wave", "ballet", "workout", "climb", "cooking", "muse"]);
// The loop each instrument is played with.
export const DUH_HOLD_LOOP = Object.freeze({
  guitar: "music-strum",
  mandolin: "music-strum",
  banjo: "music-strum",
  deck: "music-deck",
  sway: "music-sway",
});

const lerp = (a, b, u) => a + (b - a) * u;
const blendPoint = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), a[2] && b[2] ? 1 : 0];

// The pose at time t (seconds, or beats for a loop), mirrored when flip is -1. `pointer` is the eye
// target that "P" stands for; `hold` is the instrument a "hold" prop becomes.
export function sampleDuhAct(act, t, { flip = 1, pointer = null, hold = null } = {}) {
  const keys = act.keys;
  t = Math.max(0, Math.min(act.duration, t));
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
  const a = keys[i],
    b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.t - a.t;
  const raw = span > 0 ? Math.max(0, Math.min(1, (t - a.t) / span)) : 1;
  const u = (EASE[b.ease] || EASE.io)(raw);
  const near = raw < 0.5 ? a : b;
  // The pointer is already where it is on screen; an authored look is mirrored with the pose.
  const eye = (e) => (e === "P" ? pointer : e && flip < 0 ? [-e[0], e[1]] : e);
  const ea = eye(a.e),
    eb = eye(b.e);
  const gaze = ea && eb ? [lerp(ea[0], eb[0], u), lerp(ea[1], eb[1], u)] : eb || ea || null;
  const body = a.b.map((v, j) => lerp(v, b.b[j], u));
  let arms = a.a.map((p, j) => blendPoint(p, b.a[j], u)),
    legs = a.l.map((p, j) => blendPoint(p, b.l[j], u));
  let knees = a.k && b.k ? a.k.map((p, j) => [lerp(p[0], b.k[j][0], u), lerp(p[1], b.k[j][1], u)]) : near.k;
  let prop = null;
  const pa = a.p,
    pb = b.p;
  if (pa || pb) {
    const from = pa || { ...pb, s: 0 },
      to = pb || { ...pa, s: 0 };
    const num = (key, d = 0) => lerp(from[key] ?? d, to[key] ?? d, u);
    const f = from.f && to.f ? from.f.map((v, j) => lerp(v, to.f[j], u)) : to.f || from.f || null;
    prop = { k: (u < 0.5 ? from : to).k, at: to.at || from.at, x: num("x"), y: num("y"), r: num("r"), s: num("s", 1), f };
    if (prop.k === "hold") prop.k = hold && hold !== "sway" ? hold : null;
    if (!prop.k || prop.s < 0.01) prop = null;
  }
  // Mirror: x and every angle change sign, and left and right swap so each limb keeps its own side.
  if (flip < 0) {
    const m = ([x, y, pin]) => [-x, y, pin];
    arms = [m(arms[1]), m(arms[0])];
    legs = [m(legs[1]), m(legs[0])];
    if (knees)
      knees = [
        [-knees[1][0], knees[1][1]],
        [-knees[0][0], knees[0][1]],
      ];
    body[0] = -body[0];
    body[2] = -body[2];
    body[4] = -body[4];
    if (prop)
      prop = {
        ...prop,
        x: -prop.x,
        r: -prop.r,
        at: prop.at === "h1" ? "h0" : prop.at === "h0" ? "h1" : prop.at,
        f: prop.f && [-prop.f[0], prop.f[1], prop.f[2]],
        flip: true,
      };
  }
  return {
    name: act.name,
    t,
    body,
    arms,
    legs,
    knees: knees || null,
    gaze,
    mood: near.m,
    show: lerp(a.show ?? 1, b.show ?? 1, u),
    blink: Boolean(near.blink),
    front: Boolean(near.front),
    prop,
  };
}

// A short crossfade from the pose Duh had to the first poses of the next piece, so nothing cuts: a
// loop starting after its entrance, a rest pose giving way to a piece, a piece stopped halfway.
export function blendDuhPoses(from, to, u) {
  if (!from || u >= 1) return to;
  const mix = (a, b) => a + (b - a) * u;
  const point = (a, b) => [mix(a[0], b[0]), mix(a[1], b[1]), b[2]];
  // A turn is blended the short way round.
  const turn = from.body[4] + Math.atan2(Math.sin(to.body[4] - from.body[4]), Math.cos(to.body[4] - from.body[4])) * u;
  return {
    ...to,
    body: [...to.body.slice(0, 4).map((v, i) => mix(from.body[i], v)), turn],
    arms: to.arms.map((p, i) => point(from.arms[i], p)),
    legs: to.legs.map((p, i) => point(from.legs[i], p)),
    gaze: from.gaze && to.gaze ? [mix(from.gaze[0], to.gaze[0]), mix(from.gaze[1], to.gaze[1])] : to.gaze,
    show: mix(from.show, to.show),
  };
}

// The space a piece needs around its resting centre, for the clearance check before it starts.
export function duhActBounds(act, flip = 1) {
  let left = -30,
    right = 30,
    top = -30,
    bottom = 32;
  const add = (x, y, pad = 4) => {
    left = Math.min(left, x * flip - pad);
    right = Math.max(right, x * flip + pad);
    top = Math.min(top, y - pad);
    bottom = Math.max(bottom, y + pad);
  };
  for (const key of act.keys) {
    if (key.show > 0.05) for (const [x, y] of [...key.a, ...key.l]) add(x, y);
    add(key.b[0] - 28, key.b[1] - 28, 0);
    add(key.b[0] + 28, key.b[1] + 28, 0);
    if (key.p?.f) add(key.p.f[0] + 30, key.p.f[1] - 8, 8);
    if (key.p?.k === "deck") {
      add((key.p.x ?? 0) - 32, (key.p.y ?? 0) + 8);
      add((key.p.x ?? 0) + 32, (key.p.y ?? 0) - 14);
    }
  }
  return { left, right, top, bottom };
}

// Where each limb's root is for a pose, and how far the hand or foot is from it: for the tests, which
// hold every planted hand and foot to the limb's length.
export function duhLimbReach(pose) {
  const [dx, dy, tilt, , turn] = pose.body;
  const a = tilt + turn;
  const root = ([x, y]) => {
    const [rx, ry] = rot([x, y], a);
    return [dx + rx, dy + ry];
  };
  const [sx, sy] = DUH_LIMB.shoulder,
    [hx, hy] = DUH_LIMB.hip;
  const roots = [root([-sx, sy]), root([sx, sy]), root([-hx, hy]), root([hx, hy])];
  return [...pose.arms, ...pose.legs].map((end, i) => ({
    kind: i < 2 ? "arm" : "leg",
    pinned: Boolean(end[2]),
    length: Math.hypot(end[0] - roots[i][0], end[1] - roots[i][1]),
    max: i < 2 ? DUH_LIMB.arm : DUH_LIMB.leg,
  }));
}

// One small player. play() starts a piece by name (or a built act, such as a climb measured on the
// page); step(dt) advances it at its tempo and returns the pose, or null when nothing plays. A loop
// runs until stop(); anything else ends by itself, and its last pose comes back once with done: true.
export function createDuhPlayer() {
  let act = null,
    time = 0,
    options = {};
  return {
    play(nameOrAct, opts = {}) {
      act = typeof nameOrAct === "string" ? DUH_ACTS[nameOrAct] : nameOrAct;
      if (!act) return false;
      time = 0;
      options = { tempo: 1, bpm: 96, flip: 1, ...opts };
      return true;
    },
    stop() {
      act = null;
    },
    step(dt, { still = false, pointer = null } = {}) {
      if (!act) return null;
      const loop = act.beats > 0;
      if (!still) time += Math.max(0, dt) * (loop ? options.bpm / 60 : options.tempo);
      const sampleOptions = { flip: options.flip, pointer, hold: options.hold };
      if (loop) return { ...sampleDuhAct(act, time % act.duration, sampleOptions), loop: true, beat: time };
      if (time >= act.duration) {
        const last = { ...sampleDuhAct(act, act.duration, sampleOptions), done: true };
        act = null;
        return last;
      }
      return sampleDuhAct(act, time, sampleOptions);
    },
    get playing() {
      return act?.name || null;
    },
    get act() {
      return act;
    },
    get time() {
      return time;
    },
    get options() {
      return options;
    },
  };
}
