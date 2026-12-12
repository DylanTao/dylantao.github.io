import * as THREE from "../three.module.min.js";

// W19. Keep the standing andon's joinery and its scheduled light. In the delivered
// kitchen the four posts, three stretchers and the tea table's foot share one mesh.
const SEGMENTS = 32;
const RADIUS = 0.174;
const HALF_HEIGHT = 0.16;
const BAYS = 14;
const arc = Math.acos(0.29);
const SHOE = 0.173;

// A row is a ring in the turned profile. Welding the seam keeps the light continuous.
function turned(strips) {
  const positions = [];
  const indices = [];
  const uv = [];
  for (const strip of strips) {
    let previous = null;
    for (const [radius, y] of strip) {
      const row = positions.length / 3;
      for (let i = 0; i < SEGMENTS; i++) {
        const angle = (i * Math.PI * 2) / SEGMENTS;
        positions.push(radius * Math.sin(angle), y, radius * Math.cos(angle));
        uv.push(0.5 + (radius * Math.sin(angle)) / (2 * RADIUS), 0.5 + y / (2 * HALF_HEIGHT));
        if (previous !== null) {
          const next = (i + 1) % SEGMENTS;
          indices.push(previous + i, previous + next, row + i, previous + next, row + next, row + i);
        }
      }
      previous = row;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function lanternGeometries() {
  const paper = [];
  const rings = [];
  // The paper bows out between the bamboo hoops. Space them along the curve so
  // the folds draw closer together where the shade turns into its two collars.
  for (let i = 0; i <= 2 * BAYS; i++) {
    const angle = (i / BAYS - 1) * arc;
    const radius = RADIUS * Math.cos(angle);
    const y = HALF_HEIGHT * Math.sin(angle);
    paper.push([radius + (i % 2 ? 0.0016 : 0), y]);
    if (i % 2 === 0 && i && i < 2 * BAYS) {
      const slope = (RADIUS / HALF_HEIGHT) * Math.tan(angle);
      rings.push([
        [radius + 0.0017 + 0.0013 * slope, y - 0.0013],
        [radius + 0.0017 - 0.0013 * slope, y + 0.0013],
      ]);
    }
  }
  const rim = HALF_HEIGHT * Math.sin(arc) - 0.001;
  // The lower collar seats on the original shoe, 173 mm below the lamp.
  rings.push(
    [
      [0.064, -SHOE],
      [0.059, -rim],
      [0.05, -rim],
    ],
    [
      [0.059, rim],
      [0.057, rim + 0.012],
      [0.037, rim + 0.012],
      [0.037, rim - 0.007],
    ]
  );
  const shade = turned([paper]);
  // The house paper uses the exported vertex-colour program. Without this
  // attribute the unlit paper is black even in daylight (see realism.mjs).
  shade.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(shade.attributes.position.count * 4).fill(255), 4, true));
  return { shade, bamboo: turned(rings) };
}

// Denser paper at the gathered ends, flecks in the pulp. The grain stays on
// the shade when the eye moves and costs one small texture, built only once.
function washi() {
  const size = 128;
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 129;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = (2 * Math.floor(i / size)) / (size - 1) - 1;
    const light = (1 - 0.71 * v ** 2) * (0.94 + 0.12 * (seed / 4294967296));
    pixels[4 * i] = 255 * light;
    pixels[4 * i + 1] = 246 * light ** 1.2;
    pixels[4 * i + 2] = 218 * light ** 1.4;
    pixels[4 * i + 3] = 255;
  }
  const texture = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function lowStand(source, center) {
  const stand = source.clone();
  const vertices = stand.attributes.position;
  const indices = stand.index.array;
  const top = center.y - SHOE;
  const kept = [];
  // Discard just the upper stretcher. Shorten the long posts at the shoe and
  // leave every triangle of the table intact, regardless of Draco's vertex order.
  const above = (i) => Math.abs(vertices.getX(i) - center.x) < 0.14 && Math.abs(vertices.getZ(i) - center.z) < 0.14 && vertices.getY(i) > top + 0.001;
  const lid = (i) => above(i) && vertices.getY(i) < center.y + 0.2;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (!(lid(a) && lid(b) && lid(c))) kept.push(a, b, c);
  }
  for (let i = 0; i < vertices.count; i++) if (above(i)) vertices.setY(i, top);
  stand.setIndex(kept);
  stand.computeBoundingBox();
  stand.computeBoundingSphere();
  return stand;
}

export function createTeaLantern({ room, material }) {
  const find = (name) => room.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(`kitchen_garden__${name}`));
  const old = find("garden lantern paper");
  const frame = find("honey ash");
  if (!old?.material?.emissive || !frame?.geometry?.index || !frame.parent) return null;
  old.updateWorldMatrix(true, false);
  frame.updateWorldMatrix(true, false);
  old.geometry.computeBoundingBox();
  const toFrame = frame.matrixWorld.clone().invert().multiply(old.matrixWorld);
  const box = old.geometry.boundingBox.clone().applyMatrix4(toFrame);
  const center = box.getCenter(new THREE.Vector3());
  const visible = [old.visible, frame.visible];
  const stand = lowStand(frame.geometry, center);
  const { shade, bamboo } = lanternGeometries();
  // Reuse the registered paper material. Its emission follows the same dusk,
  // late-night and daytime levels as the real installation point.
  const paper = old.material;
  const emission = paper.emissive.clone();
  const oldMap = paper.emissiveMap;
  const texture = washi();
  paper.emissiveMap = texture;
  paper.emissive.multiplyScalar(2.25);
  paper.needsUpdate = true;
  const cane = material(0x884c23, { name: "split cane wood", roughness: 0.67, userData: { installationGroup: "exterior" } });
  const group = new THREE.Group();
  group.applyMatrix4(frame.matrix);
  group.name = "tea-garden-lantern";
  group.userData.dynamic = true;
  for (const [name, geometry, surface] of [
    ["ash-stand", stand, frame.material],
    ["lantern-paper", shade, paper],
    ["cane-hoops", bamboo, cane],
  ]) {
    const mesh = new THREE.Mesh(geometry, surface);
    if (geometry !== stand) mesh.position.copy(center);
    mesh.name = `tea-garden-${name}`;
    mesh.castShadow = mesh.receiveShadow = true;
    Object.assign(mesh.userData, { dynamic: true, fixedMaterial: true, walk: "through" });
    group.add(mesh);
  }
  // Like the tea set, keep the original geometry for static transport and
  // render only the fitted pieces. The guest can still walk through the bay.
  old.visible = frame.visible = false;
  frame.parent.add(group);
  return {
    group,
    dispose() {
      group.removeFromParent();
      [old.visible, frame.visible] = visible;
      paper.emissive.copy(emission);
      paper.emissiveMap = oldMap;
      paper.needsUpdate = true;
      texture.dispose();
      stand.dispose();
      shade.dispose();
      bamboo.dispose();
      cane.dispose();
    },
  };
}
