import * as THREE from "../three.module.min.js";

// A point is hidden only if it is behind the stone and inside all three
// planes through the eye and the face edges. A linear function on a box
// attains its maximum at a corner. Test that corner for each plane so even
// a sliver protruding past an edge keeps the whole mesh in the picture.
const MARGIN = 0.08;
const walls = new Set(["core_arrival_hall__golden_coastal_sandstone", "core_arrival_C__La_Jolla_bluff_sandstone"]);
const extraWalls = new Set(["core_retreat_liftaway_roof_1", "core_arrival_B_east_wall", "core_arrival_wall__golden_coastal_sandstone"]);
function inside(plane, lo, hi) {
  const { x, y, z } = plane.normal;
  return x * (x < 0 ? lo.x : hi.x) + y * (y < 0 ? lo.y : hi.y) + z * (z < 0 ? lo.z : hi.z) + plane.constant < -MARGIN;
}

function plain(mesh, material) {
  return (
    mesh.isMesh &&
    !mesh.isSkinnedMesh &&
    !mesh.isInstancedMesh &&
    !mesh.isBatchedMesh &&
    !mesh.morphTargetInfluences &&
    !mesh.customDepthMaterial &&
    mesh.onBeforeRender === THREE.Mesh.prototype.onBeforeRender &&
    mesh.onAfterRender === THREE.Mesh.prototype.onAfterRender &&
    material?.isMeshStandardMaterial &&
    material.depthTest &&
    material.depthWrite &&
    material.colorWrite &&
    material.depthFunc === THREE.LessEqualDepth &&
    !material.wireframe &&
    !material.transparent &&
    material.opacity === 1 &&
    !material.transmission &&
    !material.alphaTest &&
    !material.alphaHash &&
    !material.displacementMap &&
    !material.polygonOffset &&
    !material.stencilWrite &&
    !material.clippingPlanes?.length
  );
}

export function createEntranceCull(renderer, scene) {
  const eligible = new WeakSet();
  const stones = new WeakSet(),
    extra = new WeakSet();
  const faces = new WeakMap();
  const box = new THREE.Box3(),
    eye = new THREE.Vector3(),
    forward = new THREE.Vector3();
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    triangle = new THREE.Triangle(a, b, c);
  const cones = [];
  let count = 0,
    view = null;
  const stats = { frames: 0, hidden: 0, examined: 0, faces: 0, extended: false };
  function register(mesh) {
    if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.isBatchedMesh || mesh.userData.outline) return;
    for (let node = mesh; node; node = node.parent) {
      const d = node.userData;
      if (d.dynamic || d.activityProp || d.bedding || d.walkPresence || d.facadeDoor || d.estateDoor || d.libraryLadder || d.cliffLiftPart) return;
    }
    if (walls.has(mesh.name)) stones.add(mesh);
    else if (extraWalls.has(mesh.name)) extra.add(mesh);
    else eligible.add(mesh);
  }

  // The loaded index can change as a model finishes preparing. Rebuild
  // the large world-space triangles only when their source changes.
  function triangles(object, g) {
    const pos = g.attributes.position,
      index = g.index,
      matrix = object.matrixWorld;
    const version = pos.isInterleavedBufferAttribute ? pos.data.version : pos.version;
    const last = faces.get(object);
    if (
      last &&
      last.pos === pos &&
      last.index === index &&
      last.version === version &&
      last.indexVersion === index.version &&
      last.matrix.equals(matrix)
    )
      return last.large;
    const large = [];
    for (let i = 0; i + 2 < index.count; i += 3) {
      a.fromBufferAttribute(pos, index.getX(i)).applyMatrix4(matrix);
      b.fromBufferAttribute(pos, index.getX(i + 1)).applyMatrix4(matrix);
      c.fromBufferAttribute(pos, index.getX(i + 2)).applyMatrix4(matrix);
      if (triangle.getArea() >= 1.7) large.push(triangle.clone());
    }
    faces.set(object, { pos, index, version, indexVersion: index.version, matrix: matrix.clone(), large });
    return large;
  }

  function addFaces({ object, geometry: g, material: m, group }, near) {
    if (
      group ||
      !plain(object, m) ||
      m.side === THREE.BackSide ||
      g.drawRange.start !== 0 ||
      !g.index ||
      g.drawRange.count < g.index.count ||
      object.matrixWorld.determinant() <= 0
    )
      return;
    // Read the geometry actually submitted. Importing another index order
    // or cutting out a doorway cannot leave an invisible wall behind.
    const start = eye.dot(forward) + near + MARGIN;
    for (const { a, b, c } of triangles(object, g)) {
      if (a.dot(forward) < start || b.dot(forward) < start || c.dot(forward) < start) continue;
      const planes = (cones[count] ??= Array.from({ length: 4 }, () => new THREE.Plane()));
      planes[0].setFromCoplanarPoints(a, b, c);
      if (!(planes[0].distanceToPoint(eye) > MARGIN)) continue;
      planes[1].setFromCoplanarPoints(eye, a, b);
      planes[2].setFromCoplanarPoints(eye, b, c);
      planes[3].setFromCoplanarPoints(eye, c, a);
      count++;
    }
  }

  function hidden({ object, material, geometry }) {
    if (!eligible.has(object) || !geometry.boundingBox || !plain(object, material)) return false;
    const pos = geometry.attributes.position,
      buffer = pos.isInterleavedBufferAttribute ? pos.data : pos;
    if (buffer.version !== 0 || buffer.usage !== THREE.StaticDrawUsage) return false;
    box.copy(geometry.boundingBox).applyMatrix4(object.matrixWorld);
    if (box.isEmpty()) return false;
    const lo = box.min,
      hi = box.max;
    for (let i = 0; i < count; i++) {
      const f = cones[i];
      if (inside(f[0], lo, hi) && inside(f[1], lo, hi) && inside(f[2], lo, hi) && inside(f[3], lo, hi)) return true;
    }
    return false;
  }

  function compact(camera) {
    const opaque = renderer.renderLists?.get(scene, 0)?.opaque;
    if (!Array.isArray(opaque) || scene.overrideMaterial || renderer.clippingPlanes?.length) return;
    count = 0;
    eye.setFromMatrixPosition(camera.matrixWorld);
    forward.setFromMatrixColumn(camera.matrixWorld, 2).negate();
    for (const item of opaque) if (stones.has(item.object) || (stats.extended && extra.has(item.object))) addFaces(item, camera.near);
    stats.faces = count;
    stats.examined = opaque.length;
    stats.hidden = 0;
    stats.frames++;
    if (!count) return;
    let write = 0;
    for (let i = 0; i < opaque.length; i++) if (!hidden(opaque[i])) opaque[write++] = opaque[i];
    stats.hidden = opaque.length - write;
    opaque.length = write;
  }

  // Three r164 builds its render list, draws shadows, then consumes the
  // same opaque list for transmission and colour. Only compact that list:
  // mirrors, contact cameras, shadow casters and picking keep every mesh.
  const shadows = renderer.shadowMap,
    previous = shadows.render;
  function render(lights, world, camera) {
    const result = previous.call(this, lights, world, camera);
    if (view && view === camera && world === scene) compact(camera);
    return result;
  }
  shadows.render = render;
  return {
    register,
    begin(camera, extended = false) {
      stats.hidden = stats.examined = stats.faces = 0;
      view =
        camera?.isPerspectiveCamera && !camera.isArrayCamera && camera.position.z >= 24 && camera.position.y >= 6 && Math.abs(camera.position.x) < 5
          ? camera
          : null;
      stats.extended = Boolean(view && extended);
    },
    end() {
      view = null;
    },
    evidence: () => ({ ...stats }),
    dispose() {
      if (shadows.render === render) shadows.render = previous;
    },
  };
}
