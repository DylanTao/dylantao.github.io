import * as THREE from "../three.module.min.js";

// The tea set on the sunken tea garden's low table (W19 in docs/todo.md). Sirui, December 11, on the
// November 21 painting the garden was built from: "how the paper lamp is illuminating the interior
// with like the teapot". The house file's set is three tapered cylinders in celadon
// (bin/coastal_garden_refuge.py, the `kitchen_garden__celadon glaze` object, nothing else in it);
// this one is turned like the real thing: a side-handled kyusu with its spout, lid and knob, two
// yunomi with tea standing in them, on a round walnut tray.
//
// Web metres. The table is the script's (-6.72, -4.64) after bin/coastal_sunken_tea.py lowered the
// bay 0.84 m and moved the platform 0.43 m inland: centre x -6.72, z 5.07, top -0.686 (the old set's
// lowest point), 0.31 m in radius.
export const TABLE = Object.freeze({ x: -6.72, z: 5.07, top: -0.686, radius: 0.31 });
export const OLD_SET = "kitchen_garden__celadon glaze";

// Profiles as [radius, height] from the foot up, turned about the vertical axis.
const POT = [
  [0, 0],
  [0.031, 0],
  [0.034, 0.004],
  [0.037, 0.006],
  [0.047, 0.014],
  [0.055, 0.027],
  [0.058, 0.04],
  [0.055, 0.052],
  [0.047, 0.061],
  [0.039, 0.066],
  [0.036, 0.068],
];
// The lid sits in the pot's mouth: a low dome and a knob.
const LID = [
  [0.0365, 0.0675],
  [0.036, 0.07],
  [0.03, 0.075],
  [0.017, 0.078],
  [0.0085, 0.0785],
  [0.0075, 0.082],
  [0.0085, 0.086],
  [0.006, 0.0885],
  [0, 0.089],
];
// A yunomi: a foot ring, a straight wall flaring a little, a rounded lip, and the inside.
const CUP = [
  [0, 0.003],
  [0.019, 0.003],
  [0.021, 0],
  [0.024, 0],
  [0.025, 0.004],
  [0.029, 0.009],
  [0.031, 0.03],
  [0.033, 0.05],
  [0.032, 0.052],
  [0.0305, 0.051],
  [0.0288, 0.031],
  [0.0262, 0.012],
  [0.021, 0.009],
  [0, 0.008],
];
const TEA_LEVEL = 0.036; // tea stands about two thirds up the cup
// A shallow turned tray with a raised rim.
const TRAY = [
  [0, 0],
  [0.158, 0],
  [0.165, 0.003],
  [0.167, 0.013],
  [0.162, 0.014],
  [0.158, 0.009],
  [0.15, 0.007],
  [0, 0.007],
];
const TRAY_TOP = 0.007;

const turned = (profile, segments) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments
  );

// A tube along +y, wide at its root, narrowing to the tip, open at the tip, swept by `bend` radians
// over its length so a spout curves upward as real ones do.
function spoutGeometry({ length = 0.052, root = 0.0115, tip = 0.0058, bend = 0.5, rings = 8, segments = 12 } = {}) {
  const points = [];
  const step = length / rings;
  let x = 0,
    y = 0,
    angle = 0;
  for (let i = 0; i <= rings; i++) {
    points.push({ x, y, angle, radius: THREE.MathUtils.lerp(root, tip, i / rings) });
    angle = (bend * (i + 1)) / rings;
    x -= Math.sin(angle) * step;
    y += Math.cos(angle) * step;
  }
  const positions = [];
  const indices = [];
  for (const [i, p] of points.entries()) {
    const nx = Math.cos(p.angle),
      ny = Math.sin(p.angle);
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const c = Math.cos(a) * p.radius,
        z = Math.sin(a) * p.radius;
      positions.push(p.x + nx * c, p.y + ny * c, z);
      if (i > 0 && s > 0) {
        const row = segments + 1;
        const a0 = (i - 1) * row + s - 1,
          a1 = a0 + 1,
          b0 = i * row + s - 1,
          b1 = b0 + 1;
        indices.push(a0, b0, a1, a1, b0, b1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The parts of the set in its own frame: the tray's centre on the table top is the origin, +x
// toward the futon, +z inland. Exported so a test can check what stands on what.
export function teaSetParts() {
  const pot = { x: -0.045, z: -0.035, y: TRAY_TOP };
  const cups = [
    { x: 0.075, z: 0.06, y: TRAY_TOP },
    { x: 0.098, z: -0.05, y: TRAY_TOP },
  ];
  return { pot, cups, tray: { x: 0, z: 0, y: 0 } };
}

export function teaSetGeometries() {
  const pot = turned(POT, 28);
  const lid = turned(LID, 28);
  const cup = turned(CUP, 24);
  const tray = turned(TRAY, 40);
  const tea = new THREE.CircleGeometry(0.0284, 24).rotateX(-Math.PI / 2).translate(0, TEA_LEVEL, 0);
  // The spout rises from the belly toward the futon; the hollow handle stands out at a right angle,
  // as a kyusu's does, tilted a little up.
  const spout = spoutGeometry()
    .rotateZ(-Math.PI / 2 + 0.62)
    .translate(0.05, 0.026, 0);
  const handle = new THREE.CylinderGeometry(0.0095, 0.0125, 0.078, 14, 1, false)
    .translate(0, 0.039, 0)
    .rotateX(Math.PI / 2 - 0.2)
    .translate(0, 0.034, -0.05);
  return { pot, lid, cup, tray, tea, spout, handle };
}

// Builds the set on the table and hides the old one. `material(color, extra)` is the scene's
// shared factory (controller.mjs), which binds contact lighting, the static light field and the
// light installations; the set joins the garden's installation group, so the lantern lights it.
export function createTeaSet({ room, material: makeMaterial }) {
  const old = room.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(OLD_SET));
  if (!old) return null;
  const material = (color, extra = {}) => makeMaterial(color, { ...extra, userData: { ...extra.userData, installationGroup: "exterior" } });
  // Unglazed red-brown stoneware for the pot, a pale celadon for the cups (the old set's glaze), green
  // tea, and a dark oiled walnut tray that holds the set together on the honey-ash table. The heat
  // look reads the names (deferred/thermal-world.mjs): the tea, and the pot and cups around it, are
  // hot while the garden is lit for the evening; the tray is wood.
  const clay = material(0x8a4a30, { roughness: 0.62, name: "kyusu stoneware ceramic" });
  const celadon = material(0xb9c7b0, { roughness: 0.28, name: "celadon yunomi ceramic" });
  const tea = material(0xa8a040, { roughness: 0.08, name: "steeped tea" });
  const walnut = material(0x4a3324, { roughness: 0.5, name: "oiled walnut tray" });
  const geometries = teaSetGeometries();
  const parts = teaSetParts();
  const group = new THREE.Group();
  group.name = "tea-garden-tea-set";
  group.position.set(TABLE.x, TABLE.top, TABLE.z);
  // Like the gym's equipment, the set stays out of the baked static light (static-triangle-index.mjs
  // skips dynamic objects), whose triangle budget is nearly spent; the live lights still reach it.
  group.userData.dynamic = true;
  const add = (name, geometry, mat, at, rotation = 0) => {
    const object = new THREE.Mesh(geometry, mat);
    object.name = `tea-garden-${name}`;
    object.position.set(at.x, at.y, at.z);
    object.rotation.y = rotation;
    object.castShadow = object.receiveShadow = true;
    Object.assign(object.userData, { dynamic: true, fixedMaterial: true, walk: "through" });
    group.add(object);
    return object;
  };
  add("tray", geometries.tray, walnut, parts.tray);
  // The spout points toward the futon, a little off the cups so it is seen in profile from the deck.
  for (const piece of ["pot", "lid", "spout", "handle"]) add(piece === "pot" ? "kyusu" : `kyusu-${piece}`, geometries[piece], clay, parts.pot, -0.35);
  for (const [i, cup] of parts.cups.entries()) {
    add(`yunomi-${i + 1}`, geometries.cup, celadon, cup, i * 1.3);
    add(`tea-${i + 1}`, geometries.tea, tea, cup);
  }
  room.add(group);
  old.visible = false;
  return {
    group,
    dispose() {
      room.remove(group);
      old.visible = true;
      for (const geometry of Object.values(geometries)) geometry.dispose();
      for (const mat of [clay, celadon, tea, walnut]) mat.dispose();
    },
  };
}
