import * as THREE from "../three.module.min.js";
import { FLORA_SWAY } from "./plant-motion.mjs";
import { SEA_LEVEL } from "./sea-optics.mjs";

// The fronds have thousands of narrow opaque strips. Above six megapixels the
// full-size HDR targets no longer use MSAA. Draw just those strips at three
// times the density in each direction, keeping the sample at the pixel centre.
const SIDE = 512;
const SCALE = 3;
const SIZE = SIDE * SCALE;
// floraSwayWorld limits sideways travel and lowers the tip along the arc.
const LEAN = 0.35 * FLORA_SWAY.palm.height;
const MARGIN = Math.hypot(LEAN, (LEAN * LEAN) / (2 * FLORA_SWAY.palm.height));
const smoothstep = THREE.MathUtils.smoothstep;

// Tangents from the eye to the bounding sphere in each axial plane. A box
// projected at the centre depth can clip the near tips at oblique angles.
export function crownTile(eye, radius, projection, width, height, result) {
  const z = -eye.z;
  if (z <= radius) return false;
  const den = z * z - radius * radius;
  const m = projection.elements;
  const sx = width * 0.5 * m[0],
    sy = height * 0.5 * m[5];
  const x = width * 0.5 * (1 - m[8]) + (sx * eye.x * z) / den;
  const y = height * 0.5 * (1 - m[9]) + (sy * eye.y * z) / den;
  const rx = (sx * radius * Math.sqrt(den + eye.x * eye.x)) / den;
  const ry = (sy * radius * Math.sqrt(den + eye.y * eye.y)) / den;
  const extent = Math.max(rx, ry);
  if (extent >= SIDE / 2 - 1 || x + rx <= 0 || y + ry <= 0 || x - rx >= width || y - ry >= height) return false;
  // Transition to the original centre sample as the crown grows out of the tile.
  result.set(Math.round(x) - SIDE / 2, Math.round(y) - SIDE / 2, 1 - smoothstep(extent, SIDE / 2 - 20, SIDE / 2 - 1));
  return true;
}

const resolve = `
uniform sampler2D crownColor, crownDepth;
uniform vec3 crownTile;
vec3 resolveCrown(vec3 background, float depth, float heightM, vec4 volume) {
  vec2 offset = gl_FragCoord.xy - crownTile.xy;
  if (crownTile.z == 0.0 || min(offset.x, offset.y) < 0.0 || max(offset.x, offset.y) >= ${SIDE}.) return background;
  ivec2 p = ivec2(offset) * ${SCALE};
  vec3 sum = vec3(0.);
  float cover = 0., nearest = depth;
  for (int j = 0; j < ${SCALE}; j++) for (int i = 0; i < ${SCALE}; i++) {
    ivec2 q = p + ivec2(i,j);
    float z = texelFetch(crownDepth,q,0).r;
    if (z >= depth) continue;
    float weight = crownTile.z / ${SCALE * SCALE}. + ((i == 1 && j == 1) ? 1. - crownTile.z : 0.);
    cover += weight;
    nearest = min(z, nearest);
    sum += texelFetch(crownColor,q,0).rgb * weight;
  }
  if (cover <= 0.) return background;
  // Only the covered samples see the air between the camera and the tree.
  vec3 ray;
  float dist = hazeViewDistance(vUv, nearest, ray);
  vec3 leaf = hazeAir(sum / cover, volume, dot(ray, hazeLight));
  return mix(background, atmoApplyHaze(leaf, ray, heightM, dist, volume.x), cover);
}`;

// The background's fog integral is usable only if the ray cannot cross
// another bank behind the tree. hazeFogDensity adds up to 5 m of noise
// and a 2 m feather. Keep the standard pass for views through the house.
export function clearSightline(eye, bounds, house, weather) {
  const floor = bounds.min.y - (LEAN * LEAN) / (2 * FLORA_SWAY.palm.height);
  if (weather?.marine > 0 && (eye.y >= floor || floor <= SEA_LEVEL + weather.marineTop + 7)) return false;
  if (eye.y > house.max[1] || eye.z > house.max[2]) return true;
  const front = house.min[2];
  if (eye.z >= front) return false;
  const t = (front - eye.z) / (bounds.max.z + LEAN - eye.z);
  return eye.y + t * (floor - eye.y) > house.max[1];
}

export function createPalmCrown(scene, mesh, house) {
  const start = new THREE.Vector3();
  const settings = { crownColor: { value: null }, crownDepth: { value: null }, crownTile: { value: start } };
  const subscene = new THREE.Scene(),
    view = new THREE.PerspectiveCamera(),
    clip = new THREE.Matrix4(),
    sphere = new THREE.Sphere();
  subscene.matrixWorldAutoUpdate = false;
  // glTF encloses the corners of the accessor bounds (4.96 m). Measure the
  // actual tips once (3.73 m) without changing the culling or shadow bounds.
  const positions = new THREE.BufferGeometry().setAttribute("position", mesh.geometry.attributes.position);
  positions.computeBoundingSphere();
  const shape = positions.boundingSphere;
  positions.computeBoundingBox();
  const bounds = new THREE.Box3();
  let target = null,
    disabled = false,
    hidden = null,
    draws = 0;

  function restore() {
    if (hidden) hidden.colorWrite = hidden.depthWrite = true;
    hidden = null;
  }
  function release() {
    restore();
    start.z = 0;
    target?.dispose();
    target = settings.crownColor.value = settings.crownDepth.value = null;
  }
  function begin(camera, width, height, weather) {
    start.z = 0;
    if (disabled || !camera.isPerspectiveCamera || !mesh.layers.test(camera.layers)) return;
    for (let node = mesh; node; node = node.parent) if (!node.visible) return;
    const material = mesh.material;
    if (!material?.visible || !material.colorWrite || !material.depthWrite || material.transparent) return;
    bounds.copy(positions.boundingBox).applyMatrix4(mesh.matrixWorld);
    if (!clearSightline(camera.position, bounds, house, weather)) return;
    sphere.copy(shape).applyMatrix4(mesh.matrixWorld);
    sphere.radius += MARGIN;
    sphere.center.applyMatrix4(camera.matrixWorldInverse);
    if (!crownTile(sphere.center, sphere.radius, camera.projectionMatrix, width, height, start)) return;
    // Return to the regular haze pass before the land dissolves into the dome.
    start.z *= 1 - smoothstep(sphere.center.length() + sphere.radius, 0.5 * camera.far, 0.6 * camera.far);
    if (start.z === 0) return;
    // Integer offsets preserve the phase of the centre sample under camera motion.
    view.copy(camera, false);
    view.matrixWorldAutoUpdate = false;
    clip.set(width / SIDE, 0, 0, (width - 2 * start.x) / SIDE - 1, 0, height / SIDE, 0, (height - 2 * start.y) / SIDE - 1, 0, 0, 1, 0, 0, 0, 0, 1);
    view.projectionMatrix.premultiply(clip);
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    // Leave the mesh in its ordinary shadow pass. The scene depth underneath
    // the leaves is needed to resolve the trunk and nearer branches correctly.
    hidden = material;
    hidden.colorWrite = hidden.depthWrite = false;
  }

  function draw(renderer) {
    if (!hidden) {
      start.z = 0;
      return false;
    }
    restore();
    if (!target) {
      target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(SIZE, SIZE) });
      settings.crownColor.value = target.texture;
      settings.crownDepth.value = target.depthTexture;
    }
    // Borrow the prepared world transforms, lights and shadow maps. Adding
    // these objects with Scene.add would detach them from the main scene.
    const previous = renderer.getRenderTarget(),
      priorClear = renderer.autoClear,
      shadow = renderer.shadowMap;
    const update = shadow.autoUpdate,
      refresh = shadow.needsUpdate;
    try {
      shadow.autoUpdate = shadow.needsUpdate = false;
      scene.traverseVisible((object) => {
        if (object.isLight) subscene.children.push(object);
      });
      subscene.children.push(mesh);
      subscene.environment = scene.environment;
      subscene.environmentIntensity = scene.environmentIntensity;
      subscene.environmentRotation.copy(scene.environmentRotation);
      subscene.fog = scene.fog;
      renderer.setRenderTarget(target);
      renderer.autoClear = true;
      renderer.render(subscene, view);
      draws++;
      return true;
    } finally {
      subscene.children.length = 0;
      renderer.autoClear = priorClear;
      shadow.autoUpdate = update;
      shadow.needsUpdate = refresh;
      renderer.setRenderTarget(previous);
    }
  }
  function renderOrRecover(renderer, buffer, camera) {
    try {
      return draw(renderer);
    } catch (error) {
      // A failed optional target must not leave a bare trunk. Redraw the
      // ordinary beauty pass once and retire this target for this visit.
      disabled = true;
      release();
      if (renderer.getContext().isContextLost()) throw error;
      renderer.setRenderTarget(buffer);
      renderer.clear();
      renderer.render(scene, camera);
      return false;
    }
  }
  return {
    begin,
    draw: renderOrRecover,
    restore,
    release,
    settings,
    resolve,
    get bytes() {
      return target ? SIZE * SIZE * 12 : 0;
    },
    evidence: () => ({ draws, coverage: start.z, size: target ? SIZE : 0, disabled }),
  };
}
