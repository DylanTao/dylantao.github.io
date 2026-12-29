import * as THREE from "../../three.module.min.js";
import { SEA_LEVEL } from "../sea-optics.mjs";

// One adult over the sandy shelf. Measurements, seasonal observations and
// the distinction between the authored route and field data are in docs/sea.
const TAU = 2 * Math.PI;
const LENGTH = 1.39;
const FORE = 0.57;
const clamp = (x) => Math.max(0, Math.min(1, x));

export function leopardSeason(dateKey) {
  // Use the local calendar. The visibility curve is symmetric about October.
  const day = dateKey?.slice(5);
  return !!day && day >= "06-21" && day <= "12-05";
}

// Stations along the spine from the broad snout to the caudal peduncle.
// Distance from nose, centre height, vertical radius, half width (metres).
const sections = [
  [0, -0.022, 0.002, 0.003],
  [0.013, -0.022, 0.013, 0.035],
  [0.05, -0.018, 0.026, 0.061],
  [0.105, -0.012, 0.04, 0.075],
  [0.175, -0.006, 0.054, 0.079],
  [0.274, 0, 0.076, 0.084],
  [0.37, 0.005, 0.085, 0.085],
  [0.48, 0.005, 0.084, 0.077],
  [0.61, 0, 0.073, 0.061],
  [0.74, 0, 0.056, 0.048],
  [0.9, 0.002, 0.038, 0.032],
  [1.03, 0.001, 0.024, 0.019],
  [1.103, 0.012, 0.022, 0.014],
  [1.133, 0.022, 0.013, 0.006],
];
const bronze = new THREE.Color(0x97836d);
const silver = new THREE.Color(0xbdbbb1);
const chalk = new THREE.Color(0xede7d2);
const ink = new THREE.Color(0x302f30);
const fin = new THREE.Color(0x726e63);
const gill = new THREE.Color(0x50483e);
const iris = new THREE.Color(0xc3aa71);
const pupil = new THREE.Color(0x101415);
const glint = new THREE.Color(0xfff6dc);

export function leopardBody(compact) {
  // Work in the same +X forward, Y up coordinates as the other fish.
  const coords = [],
    markings = [],
    colours = [],
    indices = [];
  const tint = new THREE.Color();
  const add = (s, y, z, c, h = 0, kind = -1) => {
    markings.push(h, kind);
    colours.push(c.r, c.g, c.b);
    return coords.push(FORE - s, y, z) / 3 - 1;
  };
  const quad = (a, b, c, d) => indices.push(a, b, c, c, b, d);
  const sides = compact ? 14 : 20;
  let last = -1;
  for (let j = 1; j < sections.length; j++) {
    const from = sections[j - 1],
      to = sections[j];
    const count = Math.ceil((to[0] - from[0]) / (compact ? 0.048 : 0.032));
    for (let k = j === 1 ? 0 : 1; k <= count; k++) {
      const [s, cy, ry, rz] = from.map((n, i) => n + ((to[i] - n) * k) / count);
      const base = coords.length / 3;
      for (let i = 0; i < sides; i++) {
        const a = (i * TAU) / sides,
          h = Math.cos(a),
          w = Math.sin(a);
        tint
          .copy(silver)
          .lerp(bronze, clamp(0.22 + 1.2 * h))
          .lerp(chalk, clamp((-h - 0.2) * 2.15));
        add(s, cy + ry * h, rz * w, tint, h, -2);
        if (last >= 0) {
          const m = (i + 1) % sides;
          quad(last + i, base + i, last + m, base + m);
        }
      }
      if (!base) for (let i = 1; i < sides - 1; i++) indices.push(0, i, i + 1);
      last = base;
    }
  }
  for (let i = 1; i < sides - 1; i++) indices.push(last, last + i + 1, last + i);

  // Loft a rounded leading edge to a fine trailing edge. Each station
  // carries the distance of its front and back, height and lateral offset.
  function foil(rows, side = 0) {
    let previous;
    for (const [front, back, y, w = 0] of rows) {
      const thickness = (back - front) * 0.071;
      const centre = front * 0.66 + back * 0.34;
      const ring = [
        add(front, y, side * w, fin),
        add(centre, y + (side ? thickness : 0), side ? side * w : thickness, tint.copy(fin).lerp(ink, 0.48 + 0.34 * Math.sin(53 * centre + 23 * y))),
        add(back, y, side * w, silver),
        add(centre, y - (side ? thickness : 0), side ? side * w : -thickness, side ? chalk : fin),
      ];
      if (previous)
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          quad(previous[i], ring[i], previous[j], ring[j]);
        }
      previous = ring;
    }
    quad(previous[0], previous[1], previous[3], previous[2]);
  }
  foil([
    [0.369, 0.563, 0.054],
    [0.383, 0.571, 0.079],
    [0.399, 0.536, 0.095],
    [0.427, 0.518, 0.126],
    [0.449, 0.512, 0.148],
    [0.47, 0.513, 0.172],
    [0.486, 0.517, 0.184],
    [0.504, 0.515, 0.188],
  ]);
  foil([
    [0.815, 0.959, 0.024],
    [0.833, 0.966, 0.042],
    [0.846, 0.927, 0.059],
    [0.879, 0.92, 0.086],
    [0.903, 0.931, 0.109],
    [0.922, 0.928, 0.121],
  ]);
  foil([
    [0.886, 0.99, -0.02],
    [0.918, 0.97, -0.048],
    [0.967, 0.974, -0.077],
  ]);
  // Short lower tail and the subterminal notch in the longer upper lobe.
  foil([
    [1.034, 1.16, 0.001],
    [1.079, 1.173, 0.032],
    [1.12, 1.272, 0.074],
    [1.174, 1.288, 0.099],
    [1.218, 1.263, 0.116],
    [1.257, 1.349, 0.132],
    [1.33, 1.381, 0.15],
    [1.382, LENGTH, 0.162],
  ]);
  foil([
    [1.028, 1.159, 0.009],
    [1.067, 1.169, -0.028],
    [1.085, 1.152, -0.053],
    [1.108, 1.137, -0.078],
    [1.134, 1.15, -0.102],
    [1.16, 1.168, -0.106],
  ]);
  for (const side of [-1, 1]) {
    foil(
      [
        [0.25, 0.401, -0.026, 0.04],
        [0.284, 0.429, -0.037, 0.099],
        [0.35, 0.439, -0.052, 0.164],
        [0.427, 0.473, -0.076, 0.222],
        [0.47, 0.478, -0.084, 0.235],
      ],
      side
    );
    foil(
      [
        [0.634, 0.773, -0.032, 0.024],
        [0.673, 0.779, -0.044, 0.066],
        [0.757, 0.798, -0.06, 0.104],
        [0.789, 0.799, -0.064, 0.11],
      ],
      side
    );
    // Five dark crescent gill openings, an iris with a slit and a catchlight.
    for (let i = 0; i < 5; i++) {
      const s = 0.19 + i * 0.016,
        w = 0.08 + 0.0009 * i,
        extent = 0.023 + i * 0.001;
      const rim = coords.length / 3;
      for (let j = -2; j <= 2; j++) {
        const u = j * 0.5,
          z = side * (w + 0.0015 - 0.006 * u * u);
        add(s + 0.007 * (1 - u * u), u * extent - 0.006, z, gill);
        add(s + 0.005 + 0.004 * (1 - u * u), u * extent - 0.006, z, bronze);
        if (j > -2) quad(rim + 2 * j + 2, rim + 2 * j + 3, rim + 2 * j + 4, rim + 2 * j + 5);
      }
    }
    function disc(s, y, w, a, b, c) {
      const p = add(s, y, w * side, c);
      for (let i = 0; i < 12; i++) {
        const shift = a * Math.cos((i * TAU) / 12);
        add(s + shift, y + b * Math.sin((i * TAU) / 12), side * (w + 0.16 * shift), c);
        indices.push(p, p + 1 + i, p + 1 + ((i + 1) % 12));
      }
    }
    disc(0.122, 0.002, 0.075, 0.018, 0.012, ink);
    disc(0.122, 0.002, 0.0756, 0.014, 0.009, iris);
    disc(0.122, 0.002, 0.076, 0.011, 0.005, pupil);
    disc(0.118, 0.005, 0.0765, 0.003, 0.0026, glint);
  }
  return { coords, colours, markings, indices };
}

// A closed, tilted circuit over sand between the swim entry and the
// first kelp. Slow the phase on the long reaches to even out speed.
export function moveLeopard(track, seconds, eye, bedAt, excluded) {
  const q = (seconds * TAU) / 40;
  const a = q - 0.17 * Math.sin(2 * q),
    s = Math.sin(a),
    c = Math.cos(a);
  let x = 1.2 + 4.7 * s,
    z = -33.55 + 2.05 * c - 0.38 * s;
  let vx = 4.7 * c,
    vz = -2.05 * s - 0.38 * c;
  const speed = Math.hypot(vx, vz);
  const dx = eye ? x - eye.x : Infinity,
    dz = eye ? z - eye.z : 0;
  const reach = 3,
    offset = 1.42,
    clearance = 1.28;
  const range = dx * dx + dz * dz;
  if (range < reach * reach) {
    if (!track.passing || Math.hypot(dx - track.dx, dz - track.dz) > 0.5) {
      // Hold one passing side while a swimmer crosses the lane, including
      // in a paused sea where only the camera moves.
      const moving = Number.isFinite(track.dx) && Math.hypot(dx - track.dx, dz - track.dz) > 1e-5;
      const ux = moving ? dx - track.dx : vx,
        uz = moving ? dz - track.dz : vz;
      const sign = (dz * ux - dx * uz < 0 ? -1 : 1) / Math.hypot(ux, uz);
      track.nx = -uz * sign;
      track.nz = ux * sign;
      track.passing = true;
    }
    const u = 1 - range / (reach * reach),
      bend = offset * u * u;
    // Only lean part way into the temporary detour.
    const tangent = (-4 * offset * 0.38 * u * (dx * vx + dz * vz)) / (reach * reach);
    x += track.nx * bend;
    z += track.nz * bend;
    vx += track.nx * tangent;
    vz += track.nz * tangent;
  } else track.passing = false;
  // Limit the amount by which steering can change per metre of
  // relative travel, even when the wave clock stands still.
  const travel =
    eye && Number.isFinite(track.dx)
      ? Math.max(Math.hypot(dx - track.dx, dz - track.dz), Math.hypot(eye.x - track.eyeX, eye.z - track.eyeZ))
      : Infinity;
  if (eye && travel < 0.5) {
    const stride = Math.hypot(x - track.px, z - track.pz);
    const limit = 1.55 * travel;
    if (stride > limit) {
      x = track.px + ((x - track.px) * limit) / stride;
      z = track.pz + ((z - track.pz) * limit) / stride;
    }
  }

  // Leave space for the notched tail even on the tighter end turns.
  if (eye) {
    const radius = Math.hypot(x - eye.x, z - eye.z);
    if (radius < clearance) {
      if (radius < 1e-6) {
        x = eye.x + clearance;
        z = eye.z;
      } else {
        x = eye.x + ((x - eye.x) * clearance) / radius;
        z = eye.z + ((z - eye.z) * clearance) / radius;
      }
    }
  }
  track.eyeX = eye?.x;
  track.eyeZ = eye?.z;
  track.px = x;
  track.pz = z;
  track.dx = dx;
  track.dz = dz;
  const bed = bedAt(x, z);
  if (!bed || excluded(x, z) || bed.rock > 0.32 || !(bed.height < SEA_LEVEL - 0.99 && bed.height > SEA_LEVEL - 2.3)) return false;
  const y = bed.height + 0.37 + 0.025 * Math.sin(4 * q);
  // Keep the peduncle inside the arc on the two tighter turns.
  const turn = (-4.7 * 2.05) / speed ** 3;
  const yaw = Math.atan2(-vz, vx);
  // Average the slope along the trunk. A single grid cell would pitch
  // the nose over every ripple in the sand.
  const fore = 0.45 / Math.hypot(vx, vz);
  const ahead = bedAt(x + fore * vx, z + fore * vz);
  const behind = bedAt(x - fore * vx, z - fore * vz);
  if (!Number.isFinite(ahead?.height) || !Number.isFinite(behind?.height)) return false;
  const grade = (ahead.height - behind.height) / 0.9;
  const rise = (0.1 * Math.cos(4 * q)) / (speed * (1 - 0.34 * Math.cos(2 * q)));
  const pitch = Math.atan(Math.max(-0.22, Math.min(0.22, grade + rise)));
  track.rotation.set(turn * 0.19, yaw, pitch, "YZX");
  track.pose.value.makeRotationFromEuler(track.rotation).setPosition(x, y, z);
  track.turn.value = turn;
  return true;
}

// The wave runs from head to tail with a longer sweep aft. Keep the
// projected shadow on the same curve as the spine.
export const leopardGLSL = `
  uniform mat4 leopardPose;
  uniform float leopardTurn;
  vec4 leopardSpine(float x) {
    float u=clamp((${FORE}-x)/${LENGTH},0.,1.);
    float beat=6.2831853*1.12*diveTime-8.16*u;
    float amp=.006+.132*u*u*u;
    float shift=amp*sin(beat);
    float tangent=(8.16*amp*cos(beat)-.396*u*u*sin(beat))/${LENGTH};
    // Wrap the bend around the circle, rather than stretching the tip
    // sideways on a turn. The chord shortens as the tail beats.
    x+=.036*u*u*u*u*u;
    float a=leopardTurn*x;
    vec2 forward=vec2(cos(a),sin(a));
    vec2 across=vec2(-forward.y,forward.x);
    vec2 centre=vec2(forward.y,1.-forward.x)/leopardTurn;
    return vec4(centre+shift*across,normalize(forward*(1.-shift*leopardTurn)+tangent*across));
  }
`;

// Work in the undistorted skin coordinates. Sampling these bands at the
// vertex rings alone made the dark spots into rectangles on small screens.
export const leopardSkinGLSL = `
  varying vec4 animal;
  uniform bool leopardPrint;
  float leopardSaddles(vec4 skin) {
    float s=skin.x, h=skin.y, w=skin.z;
    float band=(s-.174)*7.7+.05*sin(15.*s+4.*h)+.73*w+.018*sin(h*18.+s*52.);
    float i=floor(band+.5);
    float arc=band-i;
    vec2 q=vec2(arc*(3.6+.46*sin(13.*i)),(1.-h)*1.19);
    float ring=dot(q,q);
    float mark=(1.-smoothstep(.69,1.07,ring))*(.65+.35*smoothstep(.01,.27,ring));
    float spotH=h-.035-.16*cos(21.*s+5.*w);
    vec2 spot=vec2((fract(band)-.5)*6.6,spotH*4.7);
    float fleck=1.-smoothstep(.48,1.12,dot(spot,spot));
    vec2 small=vec2((fract(1.83*band+.2)-.5)*10.,(h+.22+.075*cos(39.*s))*8.);
    float speck=1.-smoothstep(.3,1.2,dot(small,small));
    // Keep the mouth flush with the underside of the snout.
    float mouth=abs(s-.069-16.*w*w);
    vec2 nostril=vec2((s-.039)*88.,(abs(w)-.036)*156.);
    float snout=max(1.-smoothstep(.001,.005,mouth),1.-smoothstep(.38,1.15,dot(nostril,nostril)));
    float flank=max(mark*smoothstep(.08,.22,s),max(fleck,.64*speck)*smoothstep(.23,.32,s));
    return max(.91*flank,snout*(1.-smoothstep(-.55,-.32,h))*(1.-smoothstep(.12,.16,s)));
  }
`;
