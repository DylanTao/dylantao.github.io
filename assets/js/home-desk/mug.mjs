// The mug on the homepage desk: a big, round, blue mug with coffee in it, standing on the coffee ring.
// Pick it up and it shows the mouth painted on its base; the coffee sloshes, and pours out over the lip
// when the mug tips further than it can hold (mug-physics.mjs). Sirui, December 6, 2026: his own big
// mug "will have a big mouth at the bottom of the cup so when you click to pick up the cup, you will be
// able to see the bottom ... at different time of the day, there will be different amount of coffee so
// when you pick it up, it will spill to different level".
//
// The mug is an original design for this site, not a likeness of any character: two eyes on its side,
// a toothy mouth underneath. Everything is drawn here (lathe geometry, canvas textures); nothing is
// downloaded but Three.js, which the caller supplies.
//
// One unit is one CSS pixel. The desk is the plane y = 0, +z toward the visitor, the camera
// orthographic: straight down while the homepage is flat (view 0), from the front at an angle when the
// desk opens (view 1).

import { CUP, coffeeLevel, createCoffee, follow, stepCoffee, surfaceCentre } from "./mug-physics.mjs";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Proportions in units of the mug's widest radius.
export const SHAPE = Object.freeze({
  inner: 0.8,
  floor: 0.12,
  rim: 1.46,
  foot: 0.74,
  centre: 0.74,
  handle: { x: 0.9, y: 0.78, radius: 0.43, tube: 0.105 },
});
const OPEN_ELEVATION = (56 * Math.PI) / 180;
export const HELD = Object.freeze({ lift: 104, tip: (120 * Math.PI) / 180, shift: 12 });
// Picking the mug up is two beats. While there is coffee in it, it tips over to its left, side on
// to the visitor, so the pour and the puddle are in full view beside it (POUR). Once it is empty the
// hand turns it, and the mouth on its base faces the visitor (SHOW). The angle is how far round from
// "straight back" the mug tips.
const TURN = Object.freeze({ pour: (76 * Math.PI) / 180, show: (20 * Math.PI) / 180 });
const INK = { body: "#2f82c6", bodyDeep: "#22689f", inside: "#3b8fd0", coffee: "#3a2313", crema: "#8a5a34" };

function sideTexture(THREE) {
  // Around the mug (u), foot to rim (v): the glaze, and two eyes on the side that faces the visitor.
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const g = c.getContext("2d");
  const glaze = g.createLinearGradient(0, 0, 0, c.height);
  glaze.addColorStop(0, "#3a93d8");
  glaze.addColorStop(0.55, INK.body);
  glaze.addColorStop(1, INK.bodyDeep);
  g.fillStyle = glaze;
  g.fillRect(0, 0, c.width, c.height);
  // The front is u = 0.5. Eyes sit a little above the middle; the canvas' top is the rim.
  const eye = (cx) => {
    g.save();
    g.translate(cx, 132);
    g.fillStyle = "#f7fbff";
    g.beginPath();
    g.ellipse(0, 0, 43, 56, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#16263a";
    g.beginPath();
    g.ellipse(-5, -8, 24, 32, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.ellipse(-14, -22, 8, 10, 0, 0, TAU);
    g.fill();
    g.restore();
  };
  eye(512 - 80);
  eye(512 + 80);
  // Two small cheeks.
  g.fillStyle = "rgba(255, 170, 160, 0.5)";
  for (const cx of [512 - 150, 512 + 150]) {
    g.beginPath();
    g.ellipse(cx, 214, 24, 14, 0, 0, TAU);
    g.fill();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function baseTexture(THREE) {
  // Underneath: an unglazed foot ring around a wide-open mouth, teeth all round, a tongue.
  const size = 512,
    c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"),
    m = size / 2;
  g.fillStyle = "#e9dfcb";
  g.beginPath();
  g.arc(m, m, m, 0, TAU);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(m, m, m * 0.9, 0, TAU);
  g.clip();
  g.fillStyle = "#8f2733";
  g.fillRect(0, 0, size, size);
  // The throat.
  g.fillStyle = "#4c1119";
  g.beginPath();
  g.ellipse(m, m - 26, 74, 50, 0, 0, TAU);
  g.fill();
  // The tongue, with a soft fold.
  g.fillStyle = "#f08a7c";
  g.beginPath();
  g.ellipse(m, m + 92, 150, 104, 0, 0, TAU);
  g.fill();
  g.strokeStyle = "rgba(160, 60, 60, 0.55)";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(m, m + 28);
  g.quadraticCurveTo(m + 10, m + 96, m, m + 150);
  g.stroke();
  // Teeth: rounded, a little uneven, pointing in from the lips.
  const tooth = (angle, length, width) => {
    g.save();
    g.translate(m + Math.cos(angle) * m * 0.9, m + Math.sin(angle) * m * 0.9);
    g.rotate(angle + Math.PI / 2);
    g.fillStyle = "#fbf6ea";
    g.beginPath();
    g.moveTo(-width, -6);
    g.quadraticCurveTo(-width, length, 0, length);
    g.quadraticCurveTo(width, length, width, -6);
    g.closePath();
    g.fill();
    g.restore();
  };
  const upper = [-150, -128, -106, -84, -62, -40, -18, 4].map((d) => ((d - 13) * Math.PI) / 180);
  upper.forEach((a, i) => tooth(a, [44, 58, 50, 62, 60, 48, 56, 42][i], 24));
  const lower = [30, 54, 78, 102, 126, 150].map((d) => (d * Math.PI) / 180);
  lower.forEach((a, i) => tooth(a, [40, 50, 46, 48, 52, 38][i], 23));
  g.restore();
  // The lip line.
  g.strokeStyle = "#6d1b25";
  g.lineWidth = 7;
  g.beginPath();
  g.arc(m, m, m * 0.9, 0, TAU);
  g.stroke();
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function softDisc(THREE, stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A full mug covers this much desk when it is all poured out (CSS pixels squared), and one blob of the
// puddle holds no more than BLOB_AREA before the coffee runs on beside it.
const SPILL_AREA = 11500;
const BLOB_AREA = 760;
// A mug left empty on the desk is found filled again after this long (somebody always pours another).
const REFILL_AFTER = 45;

// onSound(kind, strength, material): "land" on "ceramic" as the mug leaves and meets the desk, "pour"
// while coffee is landing (strength follows how much), "drip" for single drops.
export function createDeskMug({ THREE, canvas, radius = 58, minute = 600, still = false, onChange = () => {}, onSound = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7b0, 1.55));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.1);
  key.position.set(-260, 420, 300);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.5);
  fill.position.set(300, 200, -120);
  scene.add(fill);

  const R = radius,
    pxPerMetre = (SHAPE.inner * R) / CUP.radius;

  // The mug, built around its own centre so it turns in the hand.
  const mug = new THREE.Group(),
    body = new THREE.Group();
  body.position.y = -SHAPE.centre * R;
  mug.add(body);
  scene.add(mug);
  const ceramic = (options) => new THREE.MeshPhysicalMaterial({ roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, ...options });
  const outline = [
    [SHAPE.foot, 0],
    [0.8, 0.04],
    [0.93, 0.24],
    [0.99, 0.5],
    [1, 0.7],
    [0.975, 0.98],
    [0.925, 1.24],
    [0.885, 1.4],
    [0.88, SHAPE.rim - 0.02],
    [0.86, SHAPE.rim],
  ].map(([r, y]) => new THREE.Vector2(r * R, y * R));
  const outside = new THREE.Mesh(new THREE.LatheGeometry(outline, 72, Math.PI), ceramic({ map: sideTexture(THREE) }));
  // LatheGeometry runs v from the first point to the last; the texture's top row is the rim.
  body.add(outside);
  const inside = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.86, SHAPE.rim],
        [0.825, SHAPE.rim - 0.01],
        [SHAPE.inner, SHAPE.rim - 0.06],
        [SHAPE.inner, SHAPE.floor + 0.04],
        [SHAPE.inner - 0.05, SHAPE.floor],
        [0, SHAPE.floor],
      ].map(([r, y]) => new THREE.Vector2(r * R, y * R)),
      72
    ),
    ceramic({ color: INK.inside, side: THREE.DoubleSide })
  );
  body.add(inside);
  const base = new THREE.Mesh(
    new THREE.CircleGeometry(SHAPE.foot * R, 64),
    new THREE.MeshStandardMaterial({ map: baseTexture(THREE), roughness: 0.55 })
  );
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.2;
  body.add(base);
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(SHAPE.handle.radius * R, SHAPE.handle.tube * R, 14, 40, Math.PI * 1.16),
    ceramic({ color: INK.body })
  );
  handle.position.set(SHAPE.handle.x * R, SHAPE.handle.y * R, 0);
  handle.rotation.z = -Math.PI * 0.58;
  body.add(handle);

  // The coffee: an ellipse where a level plane cuts the cylinder, clipped at the rim and the floor.
  const rimPlane = new THREE.Plane(),
    floorPlane = new THREE.Plane();
  const coffeeMaterial = new THREE.MeshPhysicalMaterial({
    color: INK.coffee,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    clippingPlanes: [rimPlane, floorPlane],
    side: THREE.DoubleSide,
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 56), coffeeMaterial);
  surface.matrixAutoUpdate = false;
  scene.add(surface);
  const cremaMaterial = new THREE.MeshBasicMaterial({
    color: INK.crema,
    transparent: true,
    opacity: 0.55,
    clippingPlanes: [rimPlane, floorPlane],
    side: THREE.DoubleSide,
  });
  const crema = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 56), cremaMaterial);
  crema.matrixAutoUpdate = false;
  scene.add(crema);

  // What falls: a stream of drops, then a puddle on the desk that dries to a stain.
  const DROPS = 120,
    drops = [];
  const dropMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: "#4a2c17", roughness: 0.08, clearcoat: 1 }),
    DROPS
  );
  dropMesh.frustumCulled = false;
  dropMesh.count = 0;
  scene.add(dropMesh);

  // The spill is drawn as one liquid, not as separate discs. Every blob adds a soft bump to a height
  // field seen from straight above (a small off-screen picture of the desk around the mug); the desk
  // then shows that field cut at one level. Neighbouring bumps run together under a single edge, the
  // way wet things do, and the slope of the field at that edge is the liquid's rounded rim.
  const BLOBS = 56,
    blobs = [];
  const FIELD = { size: 256, reach: 200, level: 0.34 },
    // A bump (1 - t^2)^2 crosses the level at this share of its radius.
    BUMP_EDGE = Math.sqrt(1 - Math.sqrt(FIELD.level));
  const floats =
    renderer.capabilities.isWebGL2 && (renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float"));
  const fieldTarget = new THREE.WebGLRenderTarget(FIELD.size, FIELD.size, {
    depthBuffer: false,
    type: floats ? THREE.HalfFloatType : THREE.UnsignedByteType,
  });
  const fieldScene = new THREE.Scene(),
    fieldCamera = new THREE.OrthographicCamera(-FIELD.reach, FIELD.reach, FIELD.reach, -FIELD.reach, 0, 10);
  fieldCamera.position.z = 5;
  const bump = (() => {
    const size = 64,
      data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const t2 = ((x + 0.5) / size - 0.5) ** 2 * 4 + ((y + 0.5) / size - 0.5) ** 2 * 4,
          v = t2 < 1 ? Math.round(255 * (1 - t2) ** 2) : 0,
          i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
    const texture = new THREE.DataTexture(data, size, size);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  })();
  const bumps = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: bump, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false }),
    BLOBS
  );
  bumps.frustumCulled = false;
  bumps.count = 0;
  fieldScene.add(bumps);
  const puddleMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      field: { value: fieldTarget.texture },
      texel: { value: 1 / FIELD.size },
      level: { value: FIELD.level },
      dry: { value: 0 },
      light: { value: new THREE.Vector3(-260, 420, 300).normalize() },
      eye: { value: new THREE.Vector3(0, 1, 0) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // Colours are written as they should appear (sRGB); nothing converts them afterwards.
    fragmentShader: `
      uniform sampler2D field;
      uniform float texel, level, dry;
      uniform vec3 light, eye;
      varying vec2 vUv;
      void main() {
        float f = texture2D(field, vUv).r;
        float soft = fwidth(f) * 0.9 + 0.003;
        float inside = smoothstep(level - soft, level + soft, f);
        if (inside < 0.004) discard;
        // Steep at its edge (the rim a liquid stands up in), level in the middle. In the picture +v is away from the visitor.
        float gx = texture2D(field, vUv + vec2(texel, 0.0)).r - texture2D(field, vUv - vec2(texel, 0.0)).r;
        float gv = texture2D(field, vUv + vec2(0.0, texel)).r - texture2D(field, vUv - vec2(0.0, texel)).r;
        float rim = 1.0 - smoothstep(level, level + 0.13, f);
        vec3 n = normalize(vec3(-gx * rim * 15.0, 1.0, gv * rim * 15.0));
        float glint = pow(max(dot(n, normalize(light + eye)), 0.0), 80.0);
        // Dark all through, a shade lighter in the thin band at its edge, and the window caught on the rim.
        float body = smoothstep(level, level + 0.09, f);
        // The liquid is a touch thicker in the middle of each lobe, enough to catch a soft light on the side toward the window.
        float sheen = pow(max(dot(normalize(vec3(-gx * 4.0, 1.0, gv * 4.0)), normalize(light + eye)), 0.0), 22.0) * body;
        vec3 wet = mix(vec3(0.43, 0.26, 0.12), vec3(0.2, 0.115, 0.055), body) + vec3(1.0, 0.94, 0.84) * (glint * 0.8 + sheen * 0.22) + 0.02;
        // Dried, coffee leaves a pale wash and a darker ring where its edge stood.
        float ring = 1.0 - smoothstep(level + 0.02, level + 0.12, f);
        vec3 colour = mix(wet, vec3(0.5, 0.33, 0.17), dry);
        float alpha = mix(mix(0.74, 0.93, body), 0.09 + 0.3 * ring, dry) * inside;
        gl_FragColor = vec4(colour, alpha);
      }`,
  });
  const puddle = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.reach * 2, FIELD.reach * 2), puddleMaterial);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.3;
  puddle.renderOrder = -2;
  puddle.visible = false;
  scene.add(puddle);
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

  // State.
  const coffee = createCoffee(coffeeLevel(minute));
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
  let held = false,
    hover = false,
    peekUntil = 0,
    puddleAge = 0,
    landRate = 0,
    airborne = false,
    clearBehind = FIELD.reach * 0.6,
    fieldDirty = true,
    currentMinute = minute,
    emptySince = -1,
    filling = false,
    refillTimer = 0,
    frame = 0,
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
    point = new THREE.Vector3(),
    matrix = new THREE.Matrix4();

  // How far behind the mug the desk is clear, given as the distance up the screen from the mug's
  // foot to whatever stands there (the turntable). A puddle spreads up to it and no further.
  function setClear(pixels) {
    const blob = Math.sqrt(BLOB_AREA / Math.PI);
    clearBehind = clamp(pixels / Math.sin(OPEN_ELEVATION) - blob, blob, FIELD.reach * 0.6);
  }

  function resize(w, h, at = origin) {
    width = Math.max(1, w);
    height = Math.max(1, h);
    origin = at;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    request();
  }

  function placeCamera() {
    const elevation = lerp(Math.PI / 2, OPEN_ELEVATION, pose.view.value);
    // The desk point under the mug's resting place stays at `origin` in the canvas.
    const cx = (0.5 - origin[0]) * width,
      cy = (origin[1] - 0.5) * height;
    camera.left = -width / 2 + cx;
    camera.right = width / 2 + cx;
    camera.top = height / 2 + cy;
    camera.bottom = -height / 2 + cy;
    camera.position.set(0, Math.sin(elevation) * 900, Math.cos(elevation) * 900);
    camera.up.set(0, Math.cos(elevation) + 1e-4, -Math.sin(elevation));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  // Coffee arriving on the desk at (x, z), travelling (vx, vz). It joins the blob it lands in; a full
  // blob passes it on to a new one beside it, mostly downstream, so a long pour spreads into a lobed
  // puddle instead of one growing disc. `settled` skips the spreading (stillness shows the result).
  function addToPuddle(x, z, volume, vx = 0, vz = 0, settled = false) {
    let area = (volume * SPILL_AREA) / 0.9;
    const total = blobs.reduce((sum, b) => sum + b.area, 0);
    area = Math.min(area, Math.max(0, SPILL_AREA * 1.8 - total));
    puddleAge = 0;
    fieldDirty = true;
    if (area <= 0) return;
    const speed = Math.hypot(vx, vz),
      edge = (blob) => Math.hypot(blob.x - x, blob.z - z) - Math.max(15, Math.sqrt(blob.area / Math.PI));
    for (let guard = 0; guard < 8 && area > 0; guard++) {
      // The nearest blob with room that the coffee lands on or beside, and the nearest full one.
      let open = null,
        full = null,
        openAt = 5,
        fullAt = 5;
      for (const blob of blobs) {
        const d = edge(blob);
        if (blob.area < BLOB_AREA) {
          if (d < openAt) [open, openAt] = [blob, d];
        } else if (d < fullAt) [full, fullAt] = [blob, d];
      }
      if (open) {
        const take = Math.min(area, BLOB_AREA - open.area);
        open.area += take;
        if (settled) open.shown = open.area;
        area -= take;
        continue;
      }
      if (full && guard < 7) {
        // It runs on beside the full blob, downstream more often than not, and is looked at again there.
        const along = Math.atan2(vz, vx) + (Math.random() - 0.5) * (speed > 20 ? 2.6 : TAU),
          reach = Math.sqrt(full.area / Math.PI) * (1.05 + Math.random() * 0.45);
        // ... and stays on the part of the desk that is drawn and clear.
        x = clamp(full.x + Math.cos(along) * reach, -FIELD.reach * 0.78, FIELD.reach * 0.5);
        z = clamp(full.z + Math.sin(along) * reach, -clearBehind, FIELD.reach * 0.42);
        continue;
      }
      if (blobs.length >= BLOBS) {
        // No room for another: a neighbour simply grows.
        const grown = full || blobs.reduce((a, b) => (edge(b) < edge(a) ? b : a));
        grown.area += area;
        if (settled) grown.shown = grown.area;
        break;
      }
      const take = Math.min(area, BLOB_AREA * (0.55 + Math.random() * 0.45));
      blobs.push({ x, z, area: take, shown: settled ? take : take * 0.2, spin: Math.random() * TAU, squash: 0.84 + Math.random() * 0.28 });
      area -= take;
    }
  }

  // Coffee leaves over the lowest point of the rim, in the direction the mug leans, as a stream: one
  // or two drops every step, each drawn stretched along its fall, so a full pour reads as a ribbon and
  // the last of it breaks into drops.
  function pour(poured, velocity, dt) {
    const [dx, dz] = poured.direction,
      flow = poured.volume / Math.max(dt, 1e-4);
    point
      .set(dx * SHAPE.inner * R, (SHAPE.rim - SHAPE.centre) * R, dz * SHAPE.inner * R)
      .applyQuaternion(mug.quaternion)
      .add(mug.position);
    const count = flow > 0.9 ? 2 : 1,
      size = clamp(1.3 + 2.5 * Math.sqrt(flow), 1.3, 4.4),
      push = 46 + 34 * Math.min(1, flow);
    for (let i = 0; i < count; i++) {
      if (drops.length >= DROPS) {
        drops[drops.length - 1].volume += poured.volume / count;
        continue;
      }
      const wobble = 0.94 + Math.random() * 0.12;
      drops.push({
        x: point.x + (Math.random() - 0.5) * 2.4,
        y: point.y - i * 2,
        z: point.z + (Math.random() - 0.5) * 2.4,
        vx: dx * push * wobble + velocity[0] * 0.4,
        vy: -24 - i * 30,
        vz: dz * push * wobble + velocity[1] * 0.4,
        volume: poured.volume / count,
        size: size * (0.9 + Math.random() * 0.2),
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
    follow(pose.lift, liftTarget, lifted ? 120 : 190, dt, lifted ? 1 : 0.62);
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

    const result = stepCoffee(coffee, { accel: [ax / pxPerMetre, az / pxPerMetre], axis: [axis.x, axis.y, axis.z], dt });
    if (result.poured) pour(result.poured, [pose.x.velocity, pose.z.velocity], dt);

    // Drops fall (a little slower than life, so they read), land, and join the puddle. A hard landing
    // throws a bead or two back up.
    let landed = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy -= 4300 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y <= 1.5 && d.vy < 0) {
        landed += d.volume;
        if (!d.bead && d.vy < -700 && Math.random() < 0.16 && drops.length < DROPS) {
          const away = Math.random() * TAU,
            off = 40 + Math.random() * 70,
            share = d.volume * 0.12;
          d.volume -= share;
          drops.push({
            x: d.x,
            y: 2,
            z: d.z,
            vx: Math.cos(away) * off,
            vy: 240 + Math.random() * 260,
            vz: Math.sin(away) * off,
            volume: share,
            size: 1 + Math.random() * 0.9,
            bead: true,
          });
        }
        addToPuddle(d.x, d.z, d.volume, d.vx, d.vz);
        drops.splice(i, 1);
      }
    }
    // What is heard is what lands: a stream while it keeps coming, single drops at its ends.
    landRate += (landed / Math.max(dt, 1e-4) - landRate) * Math.min(1, dt * 14);
    if (landed > 0) {
      if (landRate > 0.1) onSound("pour", clamp(landRate / 0.9, 0.06, 1));
      else onSound("drip", clamp(landed * 90, 0.25, 1));
    }
    // The puddle spreads to its size, then starts to dry.
    for (const b of blobs) {
      if (b.shown === b.area) continue;
      b.shown += (b.area - b.shown) * Math.min(1, dt * 7.5);
      if (Math.abs(b.area - b.shown) < 0.5) b.shown = b.area;
      fieldDirty = true;
    }
    if (blobs.length) puddleAge += dt;

    // An empty mug on the desk is found filled again a while later.
    const due = coffeeLevel(currentMinute);
    if (lifted || drops.length || coffee.volume >= due - 0.01) emptySince = -1;
    else if (emptySince < 0) emptySince = clock;
    if (filling) {
      coffee.volume = Math.min(due, coffee.volume + dt * 0.4);
      if (lifted || coffee.volume >= due) filling = false;
    }
    onChange(evidence());
  }

  function draw() {
    placeCamera();
    // Coffee surface.
    const visible = coffee.volume > 0.004 && axis.y > 0.03;
    surface.visible = crema.visible = visible;
    if (visible) {
      const slopeX = axis.x / axis.y + coffee.lean[0],
        slopeZ = axis.z / axis.y + coffee.lean[1];
      // A level surface in the world, leaning with the slosh.
      normal.set(-coffee.lean[0], 1, -coffee.lean[1]).normalize();
      const tilt = Math.atan(Math.hypot(slopeX, slopeZ));
      const centre = surfaceCentre(coffee.volume, tilt) * pxPerMetre;
      const along = clamp(centre, -0.2 * R, (SHAPE.rim - SHAPE.floor) * R * 1.2);
      point
        .copy(axis)
        .multiplyScalar((SHAPE.floor - SHAPE.centre) * R + along)
        .add(mug.position);
      e1.copy(axis).addScaledVector(normal, -axis.dot(normal));
      if (e1.lengthSq() < 1e-8) e1.set(1, 0, 0).addScaledVector(normal, -normal.x);
      e1.normalize();
      e2.crossVectors(normal, e1).normalize();
      const cos = Math.max(0.12, Math.abs(axis.dot(normal))),
        r = SHAPE.inner * R * 0.985;
      matrix.makeBasis(e1.clone().multiplyScalar(r / cos), e2.clone().multiplyScalar(r), normal);
      matrix.setPosition(point);
      surface.matrix.copy(matrix);
      crema.matrix.copy(matrix);
      crema.matrix.setPosition(point.clone().addScaledVector(normal, 0.25));
      // Keep only what is inside the mug: below the rim, above the floor.
      rimPlane.setFromNormalAndCoplanarPoint(
        axis.clone().negate(),
        axis
          .clone()
          .multiplyScalar((SHAPE.rim - SHAPE.centre - 0.015) * R)
          .add(mug.position)
      );
      floorPlane.setFromNormalAndCoplanarPoint(
        axis,
        axis
          .clone()
          .multiplyScalar((SHAPE.floor - SHAPE.centre) * R)
          .add(mug.position)
      );
    }
    // Drops.
    dropMesh.count = drops.length;
    drops.forEach((d, i) => {
      // Each drop is drawn along its fall, longer the faster it goes, so the stream is one ribbon.
      const speed = Math.hypot(d.vx, d.vy, d.vz);
      dummy.position.set(d.x, d.y, d.z);
      if (speed > 1) dummy.quaternion.setFromUnitVectors(up, heading.set(d.vx / speed, d.vy / speed, d.vz / speed));
      else dummy.quaternion.identity();
      dummy.scale.set(d.size, d.size + speed * (d.bead ? 0.002 : 0.0065), d.size);
      dummy.updateMatrix();
      dropMesh.setMatrixAt(i, dummy.matrix);
    });
    dropMesh.instanceMatrix.needsUpdate = true;
    // Puddle: wet for a while, then it dries to a pale stain with a ring, which stays.
    puddle.visible = blobs.length > 0;
    if (puddle.visible) {
      if (fieldDirty) {
        fieldDirty = false;
        bumps.count = blobs.length;
        blobs.forEach((b, i) => {
          const reach = Math.sqrt(b.shown / Math.PI) / BUMP_EDGE;
          // The field is the desk seen from above: its up is away from the visitor (-z).
          dummy.position.set(b.x, -b.z, 0);
          dummy.quaternion.setFromAxisAngle(rollAxis, b.spin);
          dummy.scale.set(reach * b.squash, reach / b.squash, 1);
          dummy.updateMatrix();
          bumps.setMatrixAt(i, dummy.matrix);
        });
        bumps.instanceMatrix.needsUpdate = true;
        renderer.setRenderTarget(fieldTarget);
        renderer.clear();
        renderer.render(fieldScene, fieldCamera);
        renderer.setRenderTarget(null);
      }
      puddleMaterial.uniforms.dry.value = smooth(6, 16, puddleAge);
      puddleMaterial.uniforms.eye.value.copy(camera.position).normalize();
    }
    // Contact shadow: tight and dark on the desk, wide and faint in the air.
    const lift = pose.lift.value;
    shadow.position.set(pose.x.value + lift * 0.1, 0.2, pose.z.value + lift * 0.14);
    const spread = SHAPE.foot * R * lerp(1.3, 2.2, smooth(0, 120, lift));
    shadow.scale.set(spread, spread, 1);
    shadow.material.opacity = lerp(0.85, 0.3, smooth(0, 120, lift));
    renderer.render(scene, camera);
  }

  function moving() {
    const springs = Object.values(pose).some((s) => Math.abs(s.velocity) > 0.002);
    const settled =
      Math.abs(pose.lift.value - (held || peekUntil ? target.lift : hover ? 5 : 0)) < 0.05 &&
      Math.abs(pose.tip.value - (held || peekUntil ? target.tip : 0)) < 0.002 &&
      Math.abs(pose.view.value - target.view) < 0.002;
    const sloshing = Math.hypot(coffee.lean[0], coffee.lean[1]) > 0.002 || Math.hypot(coffee.rate[0], coffee.rate[1]) > 0.01;
    return springs || !settled || sloshing || drops.length > 0 || peekUntil > 0 || held || filling || (blobs.length > 0 && puddleAge < 16.5);
  }

  function tick(time) {
    frame = 0;
    if (disposed) return;
    const dt = last ? clamp((time - last) / 1000, 0, 0.05) : 1 / 60;
    last = time;
    // Two half steps keep the three-hertz slosh stable at 60 frames a second.
    step(dt / 2);
    step(dt / 2);
    draw();
    if (moving()) frame = requestAnimationFrame(tick);
    else {
      last = 0;
      // Nothing is moving, so nothing is being drawn: a timer brings the next cup.
      if (emptySince >= 0 && !refillTimer) refillTimer = setTimeout(refill, REFILL_AFTER * 1000);
    }
  }

  function refill() {
    refillTimer = 0;
    if (disposed || emptySince < 0 || held || peekUntil > 0) return;
    if (still) {
      coffee.volume = coffeeLevel(currentMinute);
      emptySince = -1;
      draw();
      onChange(evidence());
      return;
    }
    filling = true;
    request();
  }

  function request() {
    if (disposed) return;
    if (still) {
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
    for (let i = 0; i < 400; i++) {
      const { poured } = stepCoffee(coffee, { axis: [axis.x, axis.y, axis.z], dt: 1 / 120 });
      if (!poured) break;
      point.set(poured.direction[0] * SHAPE.inner * R, 0, poured.direction[1] * SHAPE.inner * R).add(mug.position);
      addToPuddle(
        point.x + poured.direction[0] * 30,
        point.z + poured.direction[1] * 30 - 20,
        poured.volume,
        poured.direction[0] * 60,
        poured.direction[1] * 60,
        true
      );
    }
    drops.length = 0;
    // Then it is seen as it ends up: empty, its mouth to the visitor.
    if (lifted && coffee.volume <= 0.004) {
      pose.turn.value = TURN.show;
      tipAxis.set(Math.cos(pose.turn.value), 0, -Math.sin(pose.turn.value));
      mug.quaternion.setFromAxisAngle(tipAxis, -pose.tip.value);
      mug.updateMatrixWorld();
      axis.set(0, 1, 0).applyQuaternion(mug.quaternion);
    }
    for (const b of blobs) b.shown = b.area;
    fieldDirty = true;
    landRate = 0;
    filling = false;
    // Stillness shows a spill as it is a little later: wet and spread while the mug is in the hand,
    // dried to its stain once the mug is back on the desk.
    puddleAge = blobs.length ? (lifted ? 0 : 20) : 0;
    if (!lifted && coffee.volume < coffeeLevel(currentMinute) - 0.01) {
      emptySince = clock;
      if (!refillTimer) refillTimer = setTimeout(refill, REFILL_AFTER * 1000);
    }
    onChange(evidence());
  }

  function evidence() {
    return {
      volume: coffee.volume,
      spilled: coffee.spilled,
      lift: pose.lift.value,
      tip: pose.tip.value,
      view: pose.view.value,
      drops: drops.length,
      blobs: blobs.length,
      held,
      peeking: peekUntil > 0,
    };
  }

  const controller = {
    resize,
    setClear,
    evidence,
    // 0: the flat homepage, seen from straight above. 1: the desk, seen from the front.
    setView(view, immediate = false) {
      target.view = clamp(view, 0, 1);
      if (immediate) {
        if (Math.abs(pose.view.value - target.view) < 1e-4 && !pose.view.velocity) return;
        pose.view.value = target.view;
        pose.view.velocity = 0;
        if (!frame) draw();
        return;
      }
      request();
    },
    setStill(next) {
      still = Boolean(next);
      request();
    },
    setMinute(next) {
      // A new hour pours a new cup; what was spilled stays on the desk.
      currentMinute = next;
      coffee.volume = coffeeLevel(next);
      emptySince = -1;
      filling = false;
      request();
    },
    setHover(next) {
      hover = Boolean(next);
      request();
    },
    grab() {
      held = true;
      peekUntil = 0;
      target.x = HELD.shift;
      target.lift = HELD.lift;
      target.tip = HELD.tip;
      request();
    },
    // dx, dy: how far the hand has moved since it took the mug, in CSS pixels (dy down).
    drag(dx, dy) {
      if (!held) return;
      target.x = clamp(HELD.shift + dx, -90, 70);
      target.lift = clamp(HELD.lift - dy * 0.9, 26, 150);
      // Low in the hand it is carried upright; raised, it turns its base to the visitor.
      target.tip = lerp(0.22, HELD.tip, smooth(48, 98, target.lift));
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
      target.x = HELD.shift;
      target.lift = HELD.lift;
      target.tip = HELD.tip;
      peekUntil = clock + seconds;
      if (still) peekUntil = clock + 1e9;
      request();
    },
    putDown() {
      peekUntil = 0;
      controller.release();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(refillTimer);
      fieldTarget.dispose();
      bump.dispose();
      bumps.geometry.dispose();
      bumps.material.dispose();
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
  placeCamera();
  mug.position.set(0, SHAPE.centre * R, 0);
  request();
  return controller;
}
