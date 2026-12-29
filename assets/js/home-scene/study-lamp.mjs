import * as THREE from "../three.module.min.js";
import { mergeGeometries } from "../vendor/three-r164/utils/BufferGeometryUtils.js";

// The original office merged the shade, book covers, rug and ceramics into
// one linen mesh. Replace only the six measured rings from build_lamp.
// An unfamiliar export keeps its own intact shade.
function separateShade(model, light) {
  const linen = model.getObjectByName("study__linen");
  const geometry = linen?.geometry;
  if (linen?.material?.name !== "linen" || !geometry?.index || geometry.groups.length) return;
  linen.updateWorldMatrix(true, false);
  const profile = [
    [0, 74],
    [75, 66],
    [125, -52],
    [130, -50],
    [80, 68],
    [0, 70],
  ];
  const p = geometry.attributes.position,
    v = new THREE.Vector3(),
    found = new Set();
  const selected = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(linen.matrixWorld).sub(light.position);
    const r = Math.hypot(v.x, v.z);
    const row = profile.findIndex(([radius, height]) => Math.abs(radius - r * 1000) < 0.8 && Math.abs(height - v.y * 1000) < 0.8);
    if (row < 0) continue;
    selected[i] = 1;
    found.add(row);
  }
  if (found.size !== profile.length) return;
  const index = geometry.index.array,
    keep = [];
  for (let i = 0; i < index.length; i += 3) {
    const hits = selected[index[i]] + selected[index[i + 1]] + selected[index[i + 2]];
    if (!hits) keep.push(index[i], index[i + 1], index[i + 2]);
    else if (hits !== 3) return;
  }
  // The shipped GLB has 380 triangles in the shade including its two
  // closed end fans. Check before static-triangle-index compacts the batch.
  if (index.length - keep.length !== 380 * 3) return;
  geometry.setIndex(keep);
  return true;
}

// Radius and height in mm from the practical. The last two values control
// transmission and reflected colour independently. Taped edges pass less
// light, and the collar is dark brass. The bulb hangs from the original arm.
function turn(rows, segments) {
  const part = new THREE.LatheGeometry(
    rows.map(([r, y]) => new THREE.Vector2(r * 0.001, y * 0.001)),
    segments
  );
  const { uv } = part.attributes;
  const tint = new THREE.Float32BufferAttribute(uv.count * 3, 3),
    c = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const [, , transmission, colour] = rows[i % rows.length];
    c.setHex(colour);
    tint.setXYZ(i, c.r, c.g, c.b);
    uv.setXY(i, 0.25 + 0.5 * transmission, 0.5);
  }
  part.setAttribute("color", tint);
  return part;
}

export function bindStudyLamp(model, light) {
  if (!model || !light || !separateShade(model, light)) return;
  const cloth = 0xdac4a4,
    hem = 0xb48c5d,
    liner = 0x211911,
    brass = 0x735239;
  const shade = turn(
    [
      [125, -52, 0.1, hem],
      [129, -52, 0.07, hem],
      [130, -50, 0.08, hem],
      [129, -47, 0.17, hem],
      [128, -46, 0.29, cloth],
      [120, -27, 0.46, cloth],
      [110, -3, 0.72, cloth],
      [102, 16, 0.83, cloth],
      [94, 35, 0.69, cloth],
      [82, 63, 0.4, cloth],
      [81, 64, 0.15, hem],
      [80, 68, 0.12, hem],
      [75, 68, 0.08, hem],
      [75, 65, 0.09, liner],
      [125, -48, 0.1, liner],
      [125, -52, 0.1, hem],
    ],
    32
  );
  const socket = turn(
    [
      [1, -27, 1, liner],
      [18, -20, 1, liner],
      [26, -6, 1, liner],
      [26, 7, 1, liner],
      [16, 25, 1, liner],
      [17, 27, 0, brass],
      [17, 62, 0, brass],
      [20, 64, 0, brass],
      [20, 75, 0, brass],
      [18, 78, 0, brass],
      [1, 78, 0, brass],
    ],
    16
  );
  // Three thin stays carry the rim from the threaded socket ring.
  const stays = [0, 1, 2].map((i) => {
    const a = (Math.PI * 2 * i) / 3 + 0.43;
    const wire = new THREE.CylinderGeometry(0.0016, 0.0016, 0.06, 6, 1, true);
    wire.rotateZ(Math.PI / 2);
    wire.translate(0.048, 0.066, 0);
    wire.rotateY(a);
    const uv = wire.attributes.uv;
    const tint = new THREE.Float32BufferAttribute(uv.count * 3, 3);
    const c = new THREE.Color(brass);
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, 0.25, 0.5);
      tint.setXYZ(j, c.r, c.g, c.b);
    }
    wire.setAttribute("color", tint);
    return wire;
  });
  const meshGeometry = mergeGeometries([shade, socket, ...stays]);
  stays.forEach((g) => g.dispose());
  shade.dispose();
  socket.dispose();
  // The emissive map is an eight-byte ramp. Sampling between the two
  // texel centres uses the stock shader to interpolate through the cloth.
  const weight = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1);
  weight.magFilter = weight.minFilter = THREE.LinearFilter;
  weight.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    name: "study linen lampshade",
    vertexColors: true,
    roughness: 0.96,
    emissive: light.color,
    emissiveMap: weight,
  });
  const mesh = new THREE.Mesh(meshGeometry, material);
  mesh.name = "Study task lamp";
  mesh.userData.fixedMaterial = true;
  mesh.position.copy(model.worldToLocal(light.position.clone()));
  model.add(mesh);
  const update = () => {
    material.emissiveIntensity = 0.82 * light.intensity;
  };
  update();
  return {
    update,
    dispose() {
      mesh.removeFromParent();
      meshGeometry.dispose();
      material.dispose();
      weight.dispose();
    },
  };
}
