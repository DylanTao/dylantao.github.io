import * as T from "../../three.module.min.js";
import { mergeGeometries } from "../../vendor/three-r164/utils/BufferGeometryUtils.js";

const dressed = new WeakSet();
const steel = 0xa9adae,
  graphite = 0x20292e,
  enamel = 0x293e43,
  brass = 0xc28b54,
  rubber = 0x161b1e;
const half = Math.PI / 2;
const v = (...xyz) => new T.Vector3(...xyz);

// The wires were cut for a vault. The present lid is level at 3.70 m.
// Keep the narrow stems and both housings in the existing charcoal batch.
const anchors = [
  // World X, depth, old tip height.
  [7.15, 7.1, 3.36],
  [10.25, 7.1, 3.188],
  [9.75, 5.35, 3.396],
  [10.65, 5.35, 2.958],
];
function hangLights(root) {
  const wire = root.getObjectByName("gym__charcoal");
  const p = wire?.geometry?.attributes.position;
  if (p?.count !== 288 || wire.material?.name !== "charcoal") return false;
  const tops = anchors.map(() => []);
  const point = v();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i).applyMatrix4(wire.matrixWorld);
    for (const [j, [x, z, y]] of anchors.entries()) {
      if (Math.abs(point.y - y) < 0.001 && Math.hypot(point.x - x, point.z - z) < 0.004) tops[j].push(i);
    }
  }
  if (tops.some((ring) => ring.length !== 18)) return false;
  const local = wire.matrixWorld.clone().invert();
  for (const ring of tops)
    for (const i of ring) {
      point.fromBufferAttribute(p, i).applyMatrix4(wire.matrixWorld).setY(3.7).applyMatrix4(local);
      p.setXYZ(i, point.x, point.y, point.z);
    }
  p.needsUpdate = true;
  wire.geometry.computeBoundingBox();
  wire.geometry.computeBoundingSphere();
  return true;
}

function ceilingPlates({ rod }, detail) {
  for (const [x, z] of anchors) {
    rod([x, 3.682, z], [x, 3.7, z], 0.034, graphite);
    if (detail) rod([x, 3.662, z], [x, 3.682, z], 0.011, brass, 8);
  }
}

// Only the stored metric bumpers change. The training log, bar and carried
// plates are a separate pound set. Low pegs face the two ends of the room.
const stacks = [
  // kg, centre height, direction, number of plates, outer face, colour
  [25, 0.29, 1, 2, 5.289, 0xae302c],
  [20, 0.29, -1, 3, 4.832, 0x24539d],
  [15, 0.77, 1, 3, 5.245, 0xe6ae23],
  [10, 0.77, -1, 4, 4.839, 0x268056],
  [2.5, 1.09, 1, 2, 5.131, 0xefece1],
];

// One alpha-tested sheet. Keep numerals and unit marks off the metal hubs.
function transfers() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [i, value] of ["25", "20", "15", "10", "KG", "KG", "2.5"].entries()) {
    ctx.fillStyle = [2, 5, 6].includes(i) ? "#1e2529" : "#fffaf0";
    ctx.font = "bold 134px Arial, sans-serif";
    ctx.fillText(value, 128 + (i % 4) * 256, i < 4 ? 70 : 198, 237);
  }
  // Standby resistance dial, with no invented training data or fake buttons.
  ctx.fillStyle = "#101d23";
  ctx.fillRect(768, 128, 256, 128);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#b7e0dc";
  ctx.beginPath();
  ctx.arc(896, 207, 44, Math.PI * 0.9, Math.PI * 2.1);
  ctx.moveTo(896, 207);
  ctx.lineTo(863, 207);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i < 5 ? "#b7e0dc" : "#e9a060";
    ctx.fillRect(844 + i * 16, 231, 9, 4);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.65 });
  material.name = "Gym markings";
  material.addEventListener("dispose", () => map.dispose());
  return material;
}

// Static finishes share a single vertex-colour draw. The plate tree, bike
// and rower are authored in room metres, with Y up and the sea towards −Z.
function kit(transport = false) {
  const components = [],
    decals = [];
  function add(g, color, at) {
    // Retain the outer rim of the fan, which sets the rower’s front extent.
    if (transport && g.type === "TorusGeometry" && g.parameters.radius < 0.218) return;
    const c = new T.Color(color),
      values = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
    g.setAttribute("color", new T.BufferAttribute(values, 3));
    g.deleteAttribute("uv");
    g.translate(...at);
    components.push(g);
  }
  function rod(a, b, r, color, n = 12) {
    if (transport && r < 0.01) return;
    const dir = v(...b).sub(v(...a)),
      axis = dir.length();
    const g = new T.CylinderGeometry(r, r, axis, transport ? (r > 0.15 ? 16 : 8) : n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.normalize()));
    add(
      g,
      color,
      v(...a)
        .lerp(v(...b), 0.5)
        .toArray()
    );
  }
  function pod(at, dims, color, pitch = 0) {
    const g = new T.SphereGeometry(1, transport ? 8 : 16, transport ? 4 : 8);
    add(g.scale(...dims).rotateX(pitch), color, at);
  }
  function box(at, dims, color, pitch = 0) {
    add(new T.BoxGeometry(...dims).rotateX(pitch), color, at);
  }
  function mark(slot, at, width, turn = 0, pitch = 0) {
    if (transport) return;
    const g = new T.PlaneGeometry(width, width / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, ((slot % 4) + 0.014 + uv.getX(i) * 0.972) / 4, ((slot < 4 ? 1 : 0) + 0.018 + uv.getY(i) * 0.964) / 2);
    decals.push(
      g
        .rotateY(turn)
        .rotateX(pitch)
        .translate(...at)
    );
  }
  function mount(root, geometries, material, name) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
  function finish(root, ink, hung) {
    const stock = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.57, metalness: 0.12 });
    stock.name = "Gym mouldings";
    mount(root, components, stock, "Equipment finish").staticLightProxy = () => equipmentProxy(hung);
    mount(root, decals, ink, "Plate weights and standby keys");
  }
  return { add, rod, pod, box, mark, finish, components };
}

// The indirect field sees the volume of each stack, not the grooves between
// discs. The grille wires and lettering are finer than its sample spacing.
// Build this CPU-only proxy on collection, never when displaying a cached room.
function equipmentProxy(hung) {
  const parts = kit(true);
  if (hung) ceilingPlates(parts, false);
  for (const [kg, y, sign, , end, color] of stacks) {
    parts.rod([6.95, y, 5.05 + sign * 0.035], [6.95, y, end], kg === 2.5 ? 0.083 : 0.225, color);
  }
  cycle(parts);
  rower(parts);
  // A vertex-colour material has a white multiplier. Use the actual finishes
  // for transport so the black drive casing doesn't bounce white light.
  const geometry = mergeGeometries(parts.components, true);
  const material = parts.components.map((g) => ({
    color: new T.Color().fromBufferAttribute(g.attributes.color, 0),
    metalness: 0.12,
    opacity: 1,
  }));
  return { geometry, material };
}

function weights({ rod, add, mark }) {
  const x = 6.95;
  // The short upper peg keeps change plates clear of the 450 mm discs.
  rod([x, 1.09, 5.05], [x, 1.09, 5.156], 0.017, graphite);
  for (const [i, [kg, y, sign, count, end, color]] of stacks.entries()) {
    const small = kg === 2.5;
    const r = small ? 0.083 : 0.225;
    const inner = 5.05 + sign * 0.035;
    const depth = Math.abs(end - inner) / count;
    const turn = sign === 1 ? 0 : Math.PI;
    const place = (offset) => [x, y, end + sign * offset];
    // Shadow inside the narrow gaps. No light should show through a stack.
    rod(place(-depth * count + 0.006), place(-0.006), r * 0.94, graphite, 32);
    // Recess the face inside a rounded tyre. Each disc leaves a narrow
    // shadow gap at its neighbour. The chrome sleeve stays on the peg.
    for (let j = 0; j < count; j++) {
      const a = depth - 0.003;
      const path = [
        [r - 0.006, -a],
        [r, -a + 0.005],
        [r, -0.006],
        [r - 0.005, 0],
      ];
      // Neighbouring rubber rings hide all but the outer lip of internal discs.
      if (!j) path.push([r * 0.89, 0], [r * 0.86, -0.003], [0.027, -0.003]);
      if (j === count - 1) path.unshift([0.027, -a]);
      const g = new T.LatheGeometry(
        path.map((p) => new T.Vector2(...p)),
        small ? 24 : 40
      );
      add(g.rotateX(sign * half), color, place(-j * depth));
    }
    const face = small ? 0.027 : 0.052;
    rod(place(-0.004), place(0.001), face, graphite, 32);
    rod(place(0.001), place(0.003), face * 0.83, steel, 32);
    rod(place(0.003), place(0.007), small ? 0.018 : 0.032, rubber, 24);
    const label = (slot, shift, size) => mark(slot, [x, y + shift, end - sign * 0.001], size, turn);
    label(small ? 6 : i, r * 0.55, small ? 0.08 : 0.203);
    label(kg === 15 || small ? 5 : 4, -r * 0.54, small ? 0.057 : 0.12);
  }
}

function consoleFace({ box, mark }, x, y, z, width, pitch) {
  const at = (d) => [x, y - d * Math.sin(pitch), z + d * Math.cos(pitch)];
  box(at(0), [width, width * 0.59, 0.027], graphite, pitch);
  mark(7, at(0.014), width * 0.92, 0, pitch);
}

function cycle(parts) {
  const { rod, box, pod, add } = parts;
  const x = 8.57;
  // A slim central head unit leaves the elevated hand grips unobstructed.
  rod([x, 1.014, 3.91], [x, 1.171, 3.774], 0.019, graphite);
  consoleFace(parts, x, 1.19, 3.78, 0.276, -0.37);
  rod([x, 0.937, 3.93], [x, 0.966, 3.92], 0.041, graphite);
  rod([x, 0.706, 4.369], [x, 0.728, 4.382], 0.046, graphite);
  for (const side of [-1, 1]) {
    rod([x + side * 0.034, 0.706, 4.373], [x + side * 0.066, 0.706, 4.373], 0.011, steel);
    rod([x + side * 0.066, 0.706, 4.373], [x + side * 0.08, 0.706, 4.373], 0.02, brass);
    // The drive casing sits inside the pedals. Keep the axle and discs free.
    add(new T.TorusGeometry(0.201, 0.004, 4, 40).rotateY(half), brass, [x + side * 0.039, 0.374, 3.9]);
  }
  rod([x - 0.038, 0.374, 3.9], [x + 0.038, 0.374, 3.9], 0.212, enamel, 48);
  pod([x, 0.344, 4.088], [0.061, 0.114, 0.247], graphite, 0.16);
  rod([x - 0.072, 0.318, 4.2], [x + 0.072, 0.318, 4.2], 0.096, graphite, 36);
  rod([x - 0.076, 0.318, 4.2], [x + 0.076, 0.318, 4.2], 0.064, brass, 32);
  // Seat rails, a rounded padded saddle and a thumb-adjustable resistance dial.
  pod([x, 0.866, 4.466], [0.112, 0.04, 0.118], rubber);
  box([x, 0.818, 4.415], [0.062, 0.024, 0.136], graphite);
  rod([x, 0.733, 4.052], [x, 0.824, 4.042], 0.014, graphite);
  rod([x, 0.796, 4.045], [x, 0.817, 4.043], 0.033, brass, 20);
  rod([x, 0.817, 4.043], [x, 0.829, 4.041], 0.031, rubber, 20);
}

function rower(parts) {
  const { rod, add, box } = parts;
  const x = 10.04;
  // The monitor folds towards the viewer. Its foot is on the drum housing,
  // forward of the moving tether and handle.
  rod([x, 0.654, 3.014], [x, 0.886, 3.147], 0.018, enamel);
  rod([x - 0.038, 0.873, 3.143], [x + 0.038, 0.873, 3.143], 0.022, brass);
  consoleFace(parts, x, 0.904, 3.164, 0.218, -0.31);
  for (const side of [-1, 1]) {
    // A stationary safety grille outside the rotating fan blades.
    const u = x + side * 0.115;
    for (const r of [0.102, 0.165, 0.218]) add(new T.TorusGeometry(r, 0.004, 4, 32).rotateY(half), r === 0.218 ? brass : graphite, [u, 0.411, 3.03]);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 8,
        dy = 0.221 * Math.sin(a),
        dz = 0.221 * Math.cos(a);
      rod([u, 0.411 - dy, 3.03 - dz], [u, 0.411 + dy, 3.03 + dz], 0.0025, graphite, 5);
    }
    rod([u - side * 0.005, 0.411, 3.03], [u + side * 0.008, 0.411, 3.03], 0.06, graphite, 28);
    rod([u + side * 0.008, 0.411, 3.03], [u + side * 0.011, 0.411, 3.03], 0.034, brass, 24);
    // Stainless runners stop short of the front and back caps. The carriage
    // travels on the original centreline and the foot anchors stay clear.
    box([x + side * 0.159, 0.197, 3.851], [0.03, 0.006, 1.91], steel);
    box([x + side * 0.159, 0.148, 4.813], [0.049, 0.105, 0.035], graphite);
    box([x + side * 0.15, 0.264, 3.385], [0.119, 0.016, 0.055], rubber, -0.55);
  }
}

export function dressGymEquipment(root) {
  if (dressed.has(root)) return false;
  const bike = root.getObjectByName("gym_cardio_bike"),
    erg = root.getObjectByName("gym_cardio_rower");
  if (!bike || !erg || bike.position.distanceTo(v(8.57, 0.018, 4.18)) > 0.001 || erg.position.distanceTo(v(10.04, 0.018, 3.79)) > 0.001) return false;
  const bumpers = [];
  root.traverse((o) => {
    if (o.isMesh && /^(red|blue|green|yellow|white) bumper rubber$/.test(o.material.name)) bumpers.push(o);
  });
  if (new Set(bumpers.map((m) => m.material.name)).size !== 5 || bumpers.length !== 5) return false;
  root.updateMatrixWorld(true);
  const tree = new T.Box3();
  for (const mesh of bumpers) tree.expandByObject(mesh);
  if (tree.min.distanceTo(v(6.725, 0.065, 4.835)) > 0.003 || tree.max.distanceTo(v(7.175, 0.995, 5.285)) > 0.003) return false;
  const ink = transfers();
  if (!ink) return false;
  const parts = kit();
  const hung = hangLights(root);
  if (hung) ceilingPlates(parts, true);
  weights(parts);
  cycle(parts);
  rower(parts);
  parts.finish(root, ink, hung);
  // Leave the source materials alone where they are shared by the speed bag,
  // boxing wraps or punching bag. The bike and rower share the new finishes.
  const finishes = new Map();
  for (const id of ["bike", "rower", "rower_seat", "bike_flywheel"]) {
    root.getObjectByName("gym_cardio_" + id)?.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      const color = {
        "cardio sea green enamel": 0x283f44,
        "cardio saddle leather": 0x302b27,
        "cardio satin pewter": 0x8d9393,
        "cardio cork rubber": 0x42433e,
      }[m.name];
      if (!color) return;
      if (!finishes.has(m)) {
        const clone = m.clone();
        clone.color.setHex(color);
        clone.roughness = 0.53;
        finishes.set(m, clone);
      }
      o.material = finishes.get(m);
    });
  }
  for (const old of bumpers) {
    old.removeFromParent();
    old.geometry.dispose();
    old.material.dispose();
  }
  dressed.add(root);
  return true;
}
