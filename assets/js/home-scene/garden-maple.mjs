import * as THREE from "../three.module.min.js";
import { BED, OLD_BED, PLANTER } from "./raked-gravel.mjs?v=tea-set-20261211";

// The tea garden's potted maple (W19 in docs/todo.md). In the November 21 painting the garden was
// built from, light from outside throws a potted tree's shadow across the nook's wall; the house file
// has no tree there. This is that tree: a small Japanese maple in a glazed planter, standing in the
// raked gravel toward the north end of the west window, in the window's light. It casts the scene's
// own sun shadow wherever the sun reaches it, but on December afternoons the library and the study
// south-west of the court keep the sun out (captured December 11 at 3:30 and 4:00 pm, before and
// after), so the painting's shadow on the wall is still open in W19.
//
// Web metres. The planter stands on the gravel at PLANTER (raked-gravel.mjs, which rakes rings
// around it); the canopy is kept inside CANOPY: off the window wall (z 3.43) and the north wall
// (x -5.464), short of the futon (z 4.35), and under the soffit (y 1.34).
export const CANOPY = Object.freeze({ minX: -6.5, maxX: -5.53, minZ: 3.53, maxZ: 4.35, maxY: 1.2 });
const POT = { height: 0.32, sink: 0.01 };
// The planter's profile as [radius, height] from the foot up: a tapered, slightly bellied pot with a
// rolled rim as wide as PLANTER.radius, and the inside down to the moss.
const POT_PROFILE = [
  [0, 0],
  [0.127, 0],
  [0.134, 0.0075],
  [0.15, 0.094],
  [0.163, 0.207],
  [0.168, 0.282],
  [PLANTER.radius, 0.306],
  [0.17, 0.32],
  [0.159, 0.32],
  [0.156, 0.291],
  [0.152, 0.273],
];
const MOSS = { radius: 0.153, height: 0.282 };

// A small seeded generator, so every visit grows the same tree.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function along(points, f) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const target = f * lengths.at(-1);
  let i = 1;
  while (i < points.length - 1 && lengths[i] < target) i++;
  const t = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]);
  return points[i - 1].clone().lerp(points[i], t);
}

// The tree in the planter's frame (origin at the foot of the pot, y up): a short trunk out of the
// moss, three leaders that arch outward, each with alternate side branches, and pads of leaves at the
// ends of the branches, as a Japanese maple carries its leaves in layers. Then fitted into CANOPY.
export function mapleSkeleton(seed = 1121) {
  const random = seeded(seed);
  const between = (a, b) => a + (b - a) * random();
  const V = THREE.Vector3;
  const soil = POT.height - 0.03;
  const branches = [];
  const pads = [];
  const trunkTop = new V(0.012, soil + 0.27, 0.02);
  branches.push({ points: [new V(0, soil - 0.03, 0), new V(0.008, soil + 0.14, 0.006), trunkTop], radii: [0.034, 0.025] });
  // The leaders spread toward the open sides (the room, and along the strip), not into the window wall.
  for (const [k, heading] of [0.35, 1.65, 2.85].entries()) {
    const azimuth = heading + between(-0.2, 0.2);
    const length = between(1.2, 1.4);
    const points = [trunkTop.clone()];
    let p = trunkTop.clone();
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const lean = THREE.MathUtils.lerp(0.28, 0.72, i / steps) + between(-0.05, 0.05);
      const az = azimuth + 0.12 * Math.sin(i * 1.7 + k);
      p = p.clone().addScaledVector(new V(Math.sin(lean) * Math.cos(az), Math.cos(lean), Math.sin(lean) * Math.sin(az)), length / steps);
      points.push(p);
    }
    branches.push({ points, radii: [0.022, 0.006] });
    for (const [j, f] of [0.34, 0.47, 0.6, 0.73, 0.86].entries()) {
      const at = along(points, f);
      const side = j % 2 ? 1 : -1;
      const az = azimuth + side * between(0.7, 1.4);
      const rise = between(0.05, 0.4);
      const reach = between(0.22, 0.36) * (1.15 - 0.5 * f);
      const out = new V(Math.cos(rise) * Math.cos(az), Math.sin(rise), Math.cos(rise) * Math.sin(az));
      const mid = at
        .clone()
        .addScaledVector(out, reach * 0.55)
        .add(new V(0, 0.015, 0));
      const end = at
        .clone()
        .addScaledVector(out, reach)
        .add(new V(0, 0.04, 0));
      branches.push({ points: [at, mid, end], radii: [0.009, 0.0025] });
      pads.push({ at: end, size: between(0.09, 0.12), leaves: 12 });
      pads.push({ at: mid.clone().add(new V(0, 0.035, 0)), size: between(0.06, 0.08), leaves: 7 });
    }
    pads.push({
      at: points
        .at(-1)
        .clone()
        .add(new V(0, 0.02, 0)),
      size: between(0.1, 0.13),
      leaves: 14,
    });
  }
  fitCanopy(branches, pads);
  return { branches, pads, seed };
}

// Squeezes the tree, side by side, into CANOPY around the planter: each half of each horizontal axis
// is scaled toward the trunk only as much as it needs, so the wall sides are pruned and the open sides
// keep their spread. A pad's leaves reach its `size` past its centre, and a leaf LEAF_REACH past that.
const LEAF_REACH = 0.05;
function fitCanopy(branches, pads) {
  const allowed = {
    "-x": PLANTER.x - CANOPY.minX,
    "+x": CANOPY.maxX - PLANTER.x,
    "-z": PLANTER.z - CANOPY.minZ,
    "+z": CANOPY.maxZ - PLANTER.z,
  };
  const scale = { "-x": 1, "+x": 1, "-z": 1, "+z": 1 };
  for (const pad of pads)
    for (const [axis, value] of [
      ["x", pad.at.x],
      ["z", pad.at.z],
    ]) {
      const side = `${value < 0 ? "-" : "+"}${axis}`;
      if (Math.abs(value) > 1e-6) scale[side] = Math.min(scale[side], Math.max(0.05, (allowed[side] - pad.size - LEAF_REACH) / Math.abs(value)));
    }
  const squeeze = (p) => {
    p.x *= p.x < 0 ? scale["-x"] : scale["+x"];
    p.z *= p.z < 0 ? scale["-z"] : scale["+z"];
  };
  for (const branch of branches) branch.points.forEach(squeeze);
  for (const pad of pads) squeeze(pad.at);
}

// A palmate leaf of seven lobes, deeply cut, lying in its own xz plane with its tip along +z: a fan
// from the stalk through the lobe tips and the cuts between them. Unit length; scaled per leaf.
const LOBES = [
  [-120, 0.5],
  [-80, 0.8],
  [-40, 0.95],
  [0, 1],
  [40, 0.95],
  [80, 0.8],
  [120, 0.5],
];
const LEAF_RING = (() => {
  const ring = [];
  const point = (degrees, radius) => {
    const a = THREE.MathUtils.degToRad(degrees);
    return [Math.sin(a) * radius, 0, Math.cos(a) * radius];
  };
  for (const [i, [angle, length]] of LOBES.entries()) {
    ring.push(point(angle, length));
    if (i < LOBES.length - 1) ring.push(point(angle + 20, 0.36));
  }
  ring.push(point(180, 0.1));
  return ring;
})();

// The leaves of every pad as one geometry per shade, and the branches as one tube geometry.
export function mapleGeometries(skeleton = mapleSkeleton()) {
  const random = seeded(skeleton.seed + 7);
  const between = (a, b) => a + (b - a) * random();
  const shades = [
    { positions: [], normals: [], indices: [] },
    { positions: [], normals: [], indices: [] },
  ];
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const pad of skeleton.pads) {
    for (let l = 0; l < pad.leaves; l++) {
      // Spread through a flattened disc; tilted from level by 20° to 70° in any direction, as leaves
      // hang on their stalks, so the low sun finds their faces and the wall gets their shapes.
      const a = random() * Math.PI * 2,
        r = pad.size * Math.sqrt(random());
      offset.set(Math.cos(a) * r, between(-0.3, 0.3) * pad.size, Math.sin(a) * r).add(pad.at);
      euler.set(between(0.35, 1.2) * (random() < 0.5 ? -1 : 1), random() * Math.PI * 2, between(-0.3, 0.3), "YXZ");
      rotation.setFromEuler(euler);
      const size = between(0.036, LEAF_REACH);
      matrix.compose(offset, rotation, scale.set(size, size, size));
      n.set(0, 1, 0).applyQuaternion(rotation);
      const shade = shades[random() < 0.6 ? 0 : 1];
      const base = shade.positions.length / 3;
      shade.positions.push(offset.x, offset.y, offset.z);
      shade.normals.push(n.x, n.y, n.z);
      for (const corner of LEAF_RING) {
        v.fromArray(corner).applyMatrix4(matrix);
        shade.positions.push(v.x, v.y, v.z);
        shade.normals.push(n.x, n.y, n.z);
      }
      for (let i = 0; i < LEAF_RING.length; i++) shade.indices.push(base, base + 1 + i, base + 1 + ((i + 1) % LEAF_RING.length));
    }
  }
  const build = ({ positions, normals, indices }) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return geometry;
  };
  return { leaves: build(shades[0]), leavesShaded: build(shades[1]), bark: barkGeometry(skeleton.branches) };
}

// Tapered tubes along the branches, their rings carried along each branch without twisting.
function barkGeometry(branches, segments = 7) {
  const positions = [];
  const normals = [];
  const indices = [];
  const tangent = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  for (const { points, radii } of branches) {
    const total = points.reduce((sum, p, i) => sum + (i ? p.distanceTo(points[i - 1]) : 0), 0);
    let walked = 0;
    const base = positions.length / 3;
    for (let i = 0; i < points.length; i++) {
      if (i) walked += points[i].distanceTo(points[i - 1]);
      tangent.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      if (i === 0) {
        normal.set(1, 0, 0);
        if (Math.abs(tangent.x) > 0.9) normal.set(0, 0, 1);
        normal.sub(binormal.copy(tangent).multiplyScalar(normal.dot(tangent))).normalize();
      } else {
        turn.setFromUnitVectors(previous, tangent);
        normal.applyQuaternion(turn).normalize();
      }
      previous.copy(tangent);
      binormal.crossVectors(tangent, normal);
      const radius = THREE.MathUtils.lerp(radii[0], radii[1], walked / total);
      for (let s = 0; s <= segments; s++) {
        const a = (s / segments) * Math.PI * 2;
        const cx = Math.cos(a),
          cy = Math.sin(a);
        const nx = normal.x * cx + binormal.x * cy,
          ny = normal.y * cx + binormal.y * cy,
          nz = normal.z * cx + binormal.z * cy;
        positions.push(points[i].x + nx * radius, points[i].y + ny * radius, points[i].z + nz * radius);
        normals.push(nx, ny, nz);
        if (i && s) {
          const row = segments + 1;
          const a0 = base + (i - 1) * row + s - 1,
            b0 = base + i * row + s - 1;
          indices.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Plants the maple in the kitchen room's garden. `material(color, extra)` is the scene's shared
// factory (controller.mjs); like the rest of the garden, everything joins the "exterior"
// installation group, so the lantern lights it at night. Returns null without the garden's bed.
export function createGardenMaple({ room, material: makeMaterial }) {
  if (!room.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(OLD_BED))) return null;
  const material = (color, extra = {}) => makeMaterial(color, { ...extra, userData: { ...extra.userData, installationGroup: "exterior" } });
  // A dark iron glaze on the planter, grey-brown bark, two greens of leaf (the heat look reads
  // "maple" and "leaf" as a plant, the planter as ceramic: deferred/thermal-world.mjs).
  const glaze = material(0x37322e, { name: "iron glaze planter ceramic", roughness: 0.42 });
  const moss = material(0x55602f, { name: "planter moss", roughness: 1 });
  const bark = material(0x5f5248, { name: "maple bark", roughness: 0.86 });
  const leaf = material(0x6f8f37, { name: "maple leaf", roughness: 0.62, side: THREE.DoubleSide });
  const leafShaded = material(0x4f6f2a, { name: "maple leaf shaded", roughness: 0.66, side: THREE.DoubleSide });
  const geometries = {
    pot: new THREE.LatheGeometry(
      POT_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)),
      40
    ),
    moss: new THREE.CircleGeometry(MOSS.radius, 32).rotateX(-Math.PI / 2).translate(0, MOSS.height, 0),
    ...mapleGeometries(),
  };
  const group = new THREE.Group();
  group.name = "tea-garden-maple";
  group.position.set(PLANTER.x, BED.top - POT.sink, PLANTER.z);
  // Out of the baked static light, as the tea set is (static-triangle-index.mjs skips dynamic objects).
  group.userData.dynamic = true;
  for (const [name, mat] of [
    ["pot", glaze],
    ["moss", moss],
    ["bark", bark],
    ["leaves", leaf],
    ["leavesShaded", leafShaded],
  ]) {
    const object = new THREE.Mesh(geometries[name], mat);
    object.name = `tea-garden-maple-${name}`;
    object.castShadow = object.receiveShadow = true;
    Object.assign(object.userData, { dynamic: true, fixedMaterial: true, walk: "through" });
    group.add(object);
  }
  room.add(group);
  return {
    group,
    dispose() {
      room.remove(group);
      for (const geometry of Object.values(geometries)) geometry.dispose();
      for (const mat of [glaze, moss, bark, leaf, leafShaded]) mat.dispose();
    },
  };
}
