import { CUP, FORM, surfaceDistance, wallRadius } from "./mug-physics.mjs?v=slosh-20261227";
import { exitYaw } from "./ice.mjs?v=lip-20261227";

// The drink travels with the mug. The same colour controls the liquid, the
// stream and the stain. Ice and pearls use a single small instance batch.
// Artistic controls, not measured recipes. Viscosity is relative to the black
// coffee. Scatter describes milk or fruit suspended in a millimetre of liquid.
export const DRINKS = {
  americano: {
    viscosity: 1,
    scatter: 0.025,
    label: "Black coffee",
    deep: "#1c0e06",
    edge: "#4b2712",
    rim: "#c49a6e",
    absorb: [0.55, 0.95, 1.6],
    pool: [0.2, 0.1, 0.045],
  },
  latte: {
    viscosity: 1.65,
    scatter: 0.35,
    label: "Caffè latte",
    deep: "#b77a4e",
    edge: "#dba776",
    rim: "#fff1d5",
    absorb: [0.14, 0.32, 0.56],
    pool: [0.71, 0.46, 0.28],
    foam: true,
  },
  matcha: {
    viscosity: 2.1,
    scatter: 0.38,
    label: "Matcha latte",
    deep: "#9eae82",
    edge: "#c7cfaa",
    rim: "#f6f0d9",
    absorb: [0.156, 0.105, 0.25],
    pool: [0.64, 0.7, 0.505],
    foam: true,
  },
  icedMatcha: {
    viscosity: 1.8,
    scatter: 0.34,
    label: "Iced matcha latte",
    deep: "#9bac81",
    edge: "#c0caa3",
    rim: "#f6f0d9",
    absorb: [0.161, 0.108, 0.257],
    pool: [0.62, 0.68, 0.494],
    cold: true,
  },
  iced: {
    viscosity: 1.12,
    scatter: 0.018,
    label: "Iced Americano",
    deep: "#36180b",
    edge: "#904819",
    rim: "#e1b88a",
    absorb: [0.38, 0.87, 1.43],
    pool: [0.31, 0.14, 0.048],
    cold: true,
  },
  chai: {
    viscosity: 1.85,
    scatter: 0.39,
    label: "Vanilla chai",
    deep: "#c5905c",
    edge: "#e5b980",
    rim: "#fff1cd",
    absorb: [0.1, 0.27, 0.5],
    pool: [0.74, 0.51, 0.32],
    foam: true,
  },
  mango: {
    viscosity: 1.55,
    scatter: 0.19,
    label: "Mango agar boba",
    deep: "#d99946",
    edge: "#ffc651",
    rim: "#ffecc1",
    absorb: [0.089, 0.248, 0.57],
    pool: [0.84, 0.59, 0.265],
    cold: true,
    pearls: true,
  },
  berry: {
    viscosity: 1.95,
    scatter: 0.31,
    label: "Strawberry boba",
    deep: "#ca7a7b",
    edge: "#ff9a9b",
    rim: "#ffe8da",
    absorb: [0.125, 0.36, 0.335],
    pool: [0.805, 0.48, 0.48],
    cold: true,
    pearls: true,
  },
};

// Use the same two panes of light reflected by the glaze. The desk and drink
// are composited separately, so leave the transmitted part unpainted and trace
// only the front surface and the first internal reflection of each piece.
export const CUBE_SIDES = [0.29, 0.27, 0.31, 0.26, 0.28];

// Cubes leave in reverse instance order. The renderer and the free flight
// use the same amount left in the cup, sideways offset, yaw and clearance.
// A rotating cube can put a corner half a body diagonal from its centre.
export const ICE_EXITS = [-1, 0.6, -0.38, 1, 0.1].map((side, order) => {
  const size = CUBE_SIDES[CUBE_SIDES.length - 1 - order];
  return { side, size, offset: side * 0.35, clear: (size * Math.sqrt(3)) / 2, fraction: 0.63 - order * 0.14, yaw: exitYaw(order) };
});

// The sizes are all distinct. Keep the pattern attached to the same piece
// when the mug empties in reverse order and when an earlier piece melts away.
const inclusionSeed = (initialSide) => initialSide * 2.35;

function frozenBatch(THREE, scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8);
  const { position, normal } = geometry.attributes;
  const v = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    c.copy(v).clampScalar(-0.35, 0.35);
    v.sub(c).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    c.addScaledVector(v, 0.15);
    position.setXYZ(i, c.x, c.y, c.z);
  }
  geometry.setAttribute("ice", new THREE.InstancedBufferAttribute(new Float32Array(CUBE_SIDES.length * 4), 4));
  geometry.setAttribute("belowLip", new THREE.InstancedBufferAttribute(new Float32Array(CUBE_SIDES.length), 1));
  const room = scene.environment;
  const { width, height } = room.image;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { room: { value: room }, liquid: { value: new THREE.Vector3() }, surface: { value: new THREE.Vector3(0, 1, 0) } },
    defines: {
      ENVMAP_TYPE_CUBE_UV: 1,
      CUBEUV_TEXEL_WIDTH: 1 / width,
      CUBEUV_TEXEL_HEIGHT: 1 / height,
      CUBEUV_MAX_MIP: Math.log2(height / 4).toFixed(1),
    },
    vertexShader: `
      attribute float belowLip;
      attribute vec4 ice; // seed, wetness, melt fraction and height above liquid (in cube sides)
      uniform vec3 surface;
      varying vec3 N, P;
      varying mat3 basis;
      varying float seed, wet, level, fall, visibility;
      void main(){
        basis=mat3(modelMatrix)*mat3(instanceMatrix);
        float side=length(basis[0]);
        basis/=side;
        fall=belowLip;
        visibility=1.-smoothstep(113.,170.,-instanceMatrix[3].y);
        seed=ice.x;
        wet=ice.y;
        // A shallow melt hollow on each face and small uneven shoulders.
        vec3 warp=sin(position.yzx*8.+position.zxy*4.+seed);
        vec3 dimple=1.-smoothstep(vec3(.02),vec3(.18),position.yzx*position.yzx+position.zxy*position.zxy);
        vec3 softened=normalize(position)*.5;
        P=mix(position,softened,ice.z*.76)+normal*(warp*.021-dimple*.036);
        N=mix(normal,normalize(position),ice.z*.76);
        level=dot(basis*P,surface)+ice.w;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(P,1.);
      }`,
    fragmentShader: `
      #include <cube_uv_reflection_fragment>
      uniform sampler2D room;
      uniform vec3 liquid;
      varying vec3 N, P;
      varying mat3 basis;
      varying float seed, wet, level, fall, visibility;
      void main(){
        vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)*basis;
        vec3 ripple=sin(P.yzx*13.+P.zxy*6.+seed);
        vec3 n=normalize(N+.12*ripple+.037*sin(P.zxy*27.+P.xyz*17.)-.15*P);
        // The true rounded shell is only a few pixels across. Intersect its
        // bounding box and smooth the exit normal inside the last tenth.
        vec3 ray=refract(-eye,n,1./1.31);
        vec3 hit=(.5-sign(ray)*P)/max(abs(ray),vec3(.0001));
        float path=max(0.,min(hit.x,min(hit.y,hit.z)));
        vec3 back=P+ray*path;
        vec3 exitN=normalize(back-clamp(back,vec3(-.38),vec3(.38))+.012*ripple);
        // Critical angle for ice to air, softened across a pixel at this scale.
        float tir=1.-smoothstep(.52,.74,dot(exitN,ray));
        vec3 reflected=textureCubeUV(room,basis*reflect(-eye,n),.095).rgb;
        vec3 internal=textureCubeUV(room,basis*reflect(ray,exitN),.14).rgb;
        float fresnel=.018+.982*pow(1.-clamp(dot(n,eye),0.,1.),5.);
        // Frost and a split trapped inside the clear shell. Sample halfway
        // along the bent ray so the inclusions move behind the near face.
        vec3 core=P+ray*(path*.48);
        vec3 grain=sin(core.yzx*38.+core.zxy*23.+seed);
        // Fade the smallest pockets before they sparkle at phone resolution.
        float detail=1.-smoothstep(.035,.12,length(fwidth(core)));
        float bubbles=smoothstep(.65,.99,grain.x*grain.z)*detail;
        float air=1.-smoothstep(.015,.34,length(core+.034*grain));
        float crack=abs(dot(core,vec3(.8,.6,-.4))+.05*ripple.x+.15*sin(seed));
        float split=1.-smoothstep(0.,max(.018,fwidth(crack)),crack);
        float frost=path*(air*(.34+.085*grain.y)+.17*split+.21*bubbles);
        vec3 light=sqrt(reflected*fresnel)+tir*(.55*sqrt(internal)-.31);
        float shine=max(light.r,max(light.g,light.b));
        float alpha=clamp(.16+.31*tir+.22*fresnel+frost+.66*shine,.13,.96);
        vec3 base=mix(vec3(.49,.62,.71),liquid,wet*.43);
        vec3 colour=(base+.06*path+.95*frost)*(1.-.74*fresnel)+light;
        // A sliver of drink clings to the exposed face at the waterline.
        float film=wet*(1.-smoothstep(.005,.105,level));
        colour=mix(colour,liquid*.78,.58*film);
        alpha=mix(alpha,.8,film);
        // Once the cube loses the white slip underneath, the edge of the
        // desk and the floor replace it in the transmitted light. Keep
        // bright inclusions while the angled facets turn into shade.
        float shade=fall*(1.-clamp(.95*frost+shine,0.,1.));
        colour*=1.-shade*(.21+.37*tir+.15*abs(n.x));
        alpha+=shade*(1.-alpha)*.48;
        gl_FragColor=vec4(colour,alpha*visibility);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, CUBE_SIDES.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return mesh;
}

// Diameters in mug radii, released in reverse order. A pearl keeps the same
// diameter from its first appearance in the tea to the last bounce.
const pearls = [
  [-0.04, 0.04, 0.163],
  [0.11, 0.095, 0.145],
  [0.255, 0.018, 0.159],
  [-0.305, -0.13, 0.146],
  [-0.17, -0.212, 0.159],
  [-0.35, -0.293, 0.164],
  [0.378, -0.235, 0.143],
  [0.265, -0.36, 0.16],
  [0.025, -0.433, 0.15],
  [0.416, 0.238, 0.153],
  [0.289, 0.349, 0.14],
  [-0.032, 0.386, 0.152],
];
export const PEARL_SIDES = pearls.map((p) => p[2]);
export const PEARL_EXITS = PEARL_SIDES.slice()
  .reverse()
  .map((size, order) => {
    const phase = (order + 1) * 2.39996,
      side = Math.sin(phase);
    return { size, side, offset: side * 0.24, clear: size / 2, fraction: 0.79 - order * 0.065, speed: 0.83 + 0.34 * Math.cos(phase) };
  });

// A wet skin, a translucent centre and a little crescent of transmitted
// light. The cut at the liquid surface is made by the drink's own depth.
function pearlBatch(THREE, scene) {
  const geometry = new THREE.SphereGeometry(0.5, 18, 12);
  geometry.setAttribute("pearl", new THREE.InstancedBufferAttribute(new Float32Array(pearls.length * 3), 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { liquid: { value: new THREE.Vector3() }, tapioca: { value: 0 } },
    vertexShader: `
      attribute vec3 pearl;
      varying vec3 shell, bead;
      void main(){
        bead=pearl;
        shell=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 shell, bead;
      uniform vec3 liquid;
      uniform float tapioca;
      void main(){
        vec3 n=normalize(shell);
        float edge=1.-max(0.,n.z);
        float key=dot(n,vec3(-.46,.72,.52));
        float caustic=smoothstep(.22,.8,-key)*(1.-smoothstep(.56,.96,edge));
        float wet=bead.x;
        vec3 agar=mix(liquid,vec3(1.,.96,.82),.36+.39*n.z);
        agar*=.75+.23*key+.1*caustic;
        vec3 tea=vec3(.132,.071,.072)+vec3(.088,.049,.032)*key+vec3(.16,.062,.024)*caustic;
        vec3 base=mix(agar,tea,tapioca);
        // The soft band at the water line takes its tint from the fruit.
        float rim=pow(edge,2.);
        base=mix(base,liquid*.70,wet*(.08+.43*rim));
        float pane=1.-smoothstep(.115,.29,length((n.xy-vec2(-.31,.45))*vec2(.78,1.48)));
        pane+=.47*(1.-smoothstep(.045,.17,length(n.xy-vec2(.01,.5))));
        float shine=pane*.92+.34*rim+.51*caustic;
        vec3 rgb=mix(base,vec3(1.,.97,.90),clamp(shine,0.,1.));
        float alpha=mix(.62+.26*n.z,.98,tapioca);
        gl_FragColor=vec4(rgb*(1.-.36*bead.y),max(alpha,pane)*bead.z);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, pearls.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return mesh;
}

function tintPearls(mesh, recipe) {
  mesh.material.uniforms.liquid.value.fromArray(recipe.pool);
  mesh.material.uniforms.tapioca.value = recipe === DRINKS.berry ? 1 : 0;
}

export function fallenIce(THREE, scene) {
  let ice, boba;
  const marker = new THREE.Object3D();
  const axis = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  let shade;
  function shadows() {
    const batch = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { lip: { value: new THREE.Vector3() } },
        vertexShader: `
          uniform vec3 lip;
          varying vec3 inset;
          varying vec2 point;
          varying float strength;
          attribute float contact;
          void main(){
            point=uv-.5;
            strength=contact;
            vec4 desk=instanceMatrix*vec4(position,1.);
            inset=vec3(desk.x-lip.x,lip.y-desk.x,lip.z-desk.z);
            gl_Position=projectionMatrix*modelViewMatrix*desk;
          }`,
        fragmentShader: `
          varying vec3 inset;
          varying vec2 point;
          varying float strength;
          void main(){
            vec2 p=abs(point)-.155;
            float d=strength<0.?length(point)-.143:length(max(p,0.))+min(max(p.x,p.y),0.);
            float contact=1.-smoothstep(.038,.175,d);
            float edge=1.-smoothstep(.0,.073,abs(d-.07));
            float onDesk=smoothstep(-.5,.5,min(min(inset.x,inset.y),inset.z));
            gl_FragColor=vec4(.105,.07,.045,onDesk*abs(strength)*(contact*.23+edge*.14));
          }`,
      }),
      pearls.length
    );
    batch.geometry.setAttribute("contact", new THREE.InstancedBufferAttribute(new Float32Array(pearls.length), 1));
    batch.count = 0;
    batch.visible = false;
    batch.frustumCulled = false;
    scene.add(batch);
    return batch;
  }
  const draw = (pieces, recipe, spill) => {
    if (ice) ice.count = 0;
    if (boba) boba.count = 0;
    if (shade) {
      shade.count = 0;
      shade.visible = false;
    }
    if (!pieces.length) return;
    const round = !!recipe.pearls;
    const mesh = round ? (boba ??= pearlBatch(THREE, scene)) : (ice ??= frozenBatch(THREE, scene));
    draw.shadow();
    const bounds = spill?.bounds;
    shade.material.uniforms.lip.value.set(bounds?.left ?? -1e6, bounds?.right ?? 1e6, bounds?.front ?? 1e6);
    mesh.count = pieces.length;
    if (round) tintPearls(mesh, recipe);
    else mesh.material.uniforms.liquid.value.fromArray(recipe.pool);
    pieces.forEach((p, i) => {
      marker.position.set(p.x, p.y, p.z);
      marker.rotation.set(p.rx, p.ry, p.rz);
      // Turn about the desk edge in world space, regardless of the face
      // that happened to point forward when the cube left the mug.
      if (p.edge) marker.quaternion.premultiply(turn.setFromAxisAngle(axis.set(p.edge.nz, 0, -p.edge.nx), p.edge.angle));
      marker.scale.setScalar(p.size);
      marker.updateMatrix();
      mesh.setMatrixAt(i, marker.matrix);
      const film = p.grounded && !p.falling ? (spill?.at(p.x, p.z) ?? 0) : 0;
      const drop = p.falling ? Math.max(0, 0.5 - p.y / p.size) : 0;
      const shadeBelow = THREE.MathUtils.smoothstep(drop, 0, 1);
      // Carry the same wet sheen over a dry strip, through a bounce
      // and off the lip. Only the surrounding film has a waterline.
      const wet = Math.max(Math.min(1, film / 0.8), (p.wetting || 0) * Math.exp(-0.2 * drop));
      if (round) mesh.geometry.attributes.pearl.setXYZ(i, wet, shadeBelow, 1 - THREE.MathUtils.smoothstep(-p.y, 113, 170));
      else {
        mesh.geometry.attributes.belowLip.setX(i, shadeBelow);
        mesh.geometry.attributes.ice.setXYZW(
          i,
          inclusionSeed(p.initial),
          wet,
          1 - p.size / p.initial,
          p.grounded && !p.falling ? (p.y - film) / p.size : 0.5
        );
      }
      const contact = p.edge?.supported ? 1 - THREE.MathUtils.smoothstep(p.edge.angle, 0, 0.7) : p.falling ? 0 : 1;
      if (contact && p.y < p.size * 1.6) {
        marker.position.set(p.x + p.size * 0.07, 0.2, p.z + p.size * 0.04);
        marker.rotation.set(-Math.PI / 2, 0, p.ry);
        marker.scale.set(p.size * 2, p.size * 2, 1);
        marker.updateMatrix();
        shade.geometry.attributes.contact.setX(shade.count, contact * (round ? -1 : 1) * Math.min(1, 1.6 - p.y / p.size));
        shade.setMatrixAt(shade.count++, marker.matrix);
      }
    });
    if (round) mesh.geometry.attributes.pearl.needsUpdate = true;
    else mesh.geometry.attributes.belowLip.needsUpdate = mesh.geometry.attributes.ice.needsUpdate = true;
    shade.visible = shade.count > 0;
    shade.geometry.attributes.contact.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true;
  };
  draw.shadow = () => (shade ??= shadows());
  return draw;
}

const strawAngle = 0.26;
const pearlDepth = (i) => 0.14 + 0.14 * Math.sin(3.6 * i);

// Free motion in the same two tangent directions used to draw the liquid.
// All lengths here are fractions of the mug radius. A rounded cube is a
// 0.7-wide box with 0.15 of ice on each face (see frozenBatch above).
function floatingPieces() {
  let drink,
    lastLevel,
    depth,
    pieces = [],
    moving = false;
  const corner = 0.35 * Math.sqrt(3) + 0.15;
  const straw = { x: 0, z: 0.26, radius: 0.103, vx: 0, vz: 0, inverse: 0 };

  function start(recipe) {
    drink = recipe;
    lastLevel = undefined;
    pieces = (recipe.pearls ? PEARL_SIDES : CUBE_SIDES).map((side, i) => {
      const angle = 2.4 * i + 0.4;
      const distance = 0.57 * Math.sqrt((i + 0.45) / CUBE_SIDES.length);
      const [x, z] = recipe.pearls ? pearls[i] : [distance * Math.cos(angle), distance * Math.sin(angle)];
      return { x, z, vx: 0, vz: 0, yaw: angle, radius: side * (recipe.pearls ? 0.5 : corner), inverse: 1 / side ** 3 };
    });
  }

  // Exchange only the speed into a neighbour. The straw has zero inverse mass.
  function separate(p, q) {
    const dx = p.x - q.x,
      dz = p.z - q.z,
      gap = p.radius + q.radius;
    const squared = dx * dx + dz * dz;
    if (squared >= gap * gap) return 0;
    const d = Math.sqrt(squared),
      x = d ? dx / d : 1,
      z = d ? dz / d : 0;
    const part = p.inverse / (p.inverse + q.inverse);
    const overlap = gap - d;
    const closing = Math.min(0, (p.vx - q.vx) * x + (p.vz - q.vz) * z);
    p.x += x * overlap * part;
    p.z += z * overlap * part;
    q.x -= x * overlap * (1 - part);
    q.z -= z * overlap * (1 - part);
    p.vx -= x * closing * part;
    p.vz -= z * closing * part;
    q.vx += x * closing * (1 - part);
    q.vz += z * closing * (1 - part);
    return overlap;
  }

  function confine(n, level) {
    if (level !== lastLevel) {
      // Volume and height differ in the curved cup. Use its upright
      // waterline for the wall and the leaning straw in the tangent plane.
      depth = surfaceDistance(level, 0);
      lastLevel = level;
    }
    // The widest part is below the rim. Keep the floating layer inside
    // the narrow shoulder at high fill and the actual footprint at low fill.
    const wall = Math.min(0.8, wallRadius(depth) / FORM.metres);
    if (drink.pearls) {
      // The tube leans. Each pearl meets it at its own submerged height.
      for (let i = 0; i < n; i++) {
        const p = pieces[i];
        const y = Math.max(p.radius, depth / FORM.metres - 2 * p.radius * pearlDepth(i));
        p.strawX = -0.11 - Math.tan(strawAngle) * Math.max(0, y + FORM.floor - 0.3);
      }
    }
    for (let pass = 0; pass < 12; pass++) {
      let worst = 0;
      for (let i = 0; i < n; i++) {
        const p = pieces[i];
        for (let j = 0; j < i; j++) worst = Math.max(worst, separate(p, pieces[j]));
        if (drink.pearls) {
          straw.x = p.strawX;
          straw.radius = (0.098 + p.radius) / Math.cos(strawAngle) - p.radius;
          worst = Math.max(worst, separate(p, straw));
        }
        const limit = wall - p.radius;
        if (p.x * p.x + p.z * p.z <= limit * limit) continue;
        const d = Math.hypot(p.x, p.z),
          x = p.x / d,
          z = p.z / d;
        worst = Math.max(worst, d - limit);
        p.x = x * limit;
        p.z = z * limit;
        const outgoing = Math.max(0, p.vx * x + p.vz * z);
        p.vx -= x * outgoing;
        p.vz -= z * outgoing;
      }
      if (worst < 0.0001) break;
    }
  }

  function step(recipe, coffee, released, dt) {
    if (recipe !== drink) start(recipe);
    const n = pieces.length - released;
    const [rx, rz] = coffee.rate;
    if (!moving && lastLevel === coffee.volume && Math.abs(rx) + Math.abs(rz) < 0.001) return;
    moving = false;
    if (n <= 0 || coffee.volume <= 0.004) return;
    for (let i = 0; i < n; i++) {
      const p = pieces[i];
      // Follow the rising side of the wave with a short viscous lag.
      // The tangent frame's second axis points towards negative world Z.
      // Flow slows towards the wall. Without that shear a cluster of
      // small pearls just translates like a single solid plate.
      const carry = 0.36 * (1 - 1.35 * (p.x * p.x + p.z * p.z));
      const drag = -Math.expm1((-dt * recipe.viscosity * 1.65) / p.radius);
      p.vx += (rx * carry - p.vx) * drag;
      p.vz += (-rz * carry - p.vz) * drag;
      p.yaw += (p.x * p.vz - p.z * p.vx) * 2 * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.vx * p.vx + p.vz * p.vz > 0.0001) moving = true;
    }
    confine(n, coffee.volume);
  }

  return {
    step,
    get moving() {
      return moving;
    },
    reset() {
      drink = null;
      pieces = [];
      moving = false;
    },
    settle() {
      moving = false;
      for (const p of pieces) p.vx = p.vz = 0;
    },
    read(recipe, level, released) {
      if (recipe !== drink) start(recipe);
      if (lastLevel !== level) confine(pieces.length - released, level);
      return pieces;
    },
  };
}

export function drinkToppings(THREE, body, scene, R, rim) {
  let straw, boba, cubes;
  const down = new THREE.Vector3(),
    across = new THREE.Vector3(),
    outlet = new THREE.Vector3();
  const ease = THREE.MathUtils.smoothstep;
  const upright = new THREE.Quaternion(),
    vertical = new THREE.Vector3(0, 1, 0);
  const marker = new THREE.Object3D();
  // Same radial mode as the tea and foam. Keep each piece on its own
  // patch of the moving surface, including across a change of direction.
  function floatAt(x, z, sink, point, e1, e2, normal, wave) {
    const edge = wave ? Math.max(0, 1 - (x * x + z * z) * wave.z) : 0;
    const height = edge ? (wave.x * x + wave.y * z) * edge * edge : 0;
    marker.position
      .copy(point)
      .addScaledVector(e1, x)
      .addScaledVector(e2, z)
      .addScaledVector(normal, height - sink);
  }
  // Once the last sip is shallower than a piece, rest it on the bottom.
  function ground(axis, pour, radius) {
    if (!pour || axis.y < 0.8) return 0;
    const aboveFloor = (CUP.depth / FORM.metres) * R + marker.position.dot(axis) - pour.lip.dot(axis);
    const lift = Math.max(0, radius - aboveFloor);
    marker.position.addScaledVector(axis, lift);
    return lift;
  }
  // Approach along the cup axis, then roll over the low edge. A partial
  // pour can stop anywhere along this path and the pieces roll back.
  function crossRim(path, level, axis, tilt, pour) {
    const gap = Math.max(0, level / pour.serving - path.fraction);
    const forward = 1 - ease(gap, 0.065, 0.3);
    const exit = 1 - ease(gap, 0, 0.18);
    const follow = Math.max(tilt, forward * (1 - ease(axis.y, 0.77, 0.93)));
    const depth = R * (path.clear * forward - Math.min(0.85, gap * 1.62) * (1 - forward));
    outlet
      .copy(pour.lip)
      .addScaledVector(axis, depth)
      .addScaledVector(down, R * pour.inner * exit)
      .addScaledVector(across, R * path.offset);
    marker.position.lerp(outlet, follow);
    if (path.yaw !== undefined) marker.quaternion.slerp(upright.setFromAxisAngle(vertical, path.yaw), follow * forward);
    return exit * follow;
  }
  function makeStraw() {
    // An open, wide paper straw. The darker inside and narrow rolled lip
    // keep its opening legible from the overhead view.
    const profile = [
      [0.098, 0],
      [0.098, 2.3],
      [0.099, 2.316],
      [0.093, 2.325],
      [0.083, 2.322],
      [0.078, 2.31],
      [0.078, 2.25],
      [0.078, 0.04],
    ].map(([x, y]) => new THREE.Vector2(x * R, y * R));
    const shell = new THREE.LatheGeometry(profile, 24);
    const shades = [0xe2b787, 0xffe1b7, 0xffefdc, 0xfff9ec, 0xe9cbaa, 0xa3775e, 0x603d30, 0x311f1c].map((c) => new THREE.Color(c));
    const colours = [];
    for (let i = 0; i < shell.attributes.position.count; i++) colours.push(...shades[i % profile.length].toArray());
    shell.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    const tube = new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.51, side: THREE.DoubleSide }));
    tube.rotation.z = strawAngle;
    tube.position.set(-0.11 * R, (rim - 1.5) * R, -0.26 * R);
    body.add(tube);
    return tube;
  }
  const surface = floatingPieces();
  function place(recipe, level, axis, point, e1, e2, normal, released = 0, wave, pour) {
    // A poured cup keeps its straw. The washed cup at night has none.
    const hasStraw = !!recipe.pearls && (level > 0 || released > 0);
    if (hasStraw) straw ??= makeStraw();
    if (straw) straw.visible = hasStraw;
    if (boba) boba.visible = false;
    if (cubes) cubes.visible = false;
    if (!recipe.cold || level <= 0.004) return;
    // A tilted drink carries solids through the opening one piece at a time.
    // Keep the other pieces at full size, with the cup hiding their backs.
    const tilt = pour ? 1 - ease(axis.y, 0.24, 0.93) : 0;
    if (tilt) {
      down.fromArray(pour.frame.rim);
      across.crossVectors(axis, down);
    }
    const group = surface.read(recipe, level, released);
    if (recipe.pearls) {
      boba ??= pearlBatch(THREE, scene);
      tintPearls(boba, recipe);
      boba.count = Math.max(0, pearls.length - released);
      boba.visible = boba.count > 0;

      for (let i = 0; i < boba.count; i++) {
        const { x, z } = group[i],
          diameter = PEARL_SIDES[i];
        const depth = pearlDepth(i);
        floatAt(x * R, z * R, diameter * R * depth, point, e1, e2, normal, wave);
        ground(axis, pour, (diameter * R) / 2);
        if (tilt) crossRim(PEARL_EXITS[pearls.length - 1 - i], level, axis, tilt, pour);
        marker.scale.setScalar(diameter * R);
        marker.updateMatrix();
        boba.setMatrixAt(i, marker.matrix);
        boba.geometry.attributes.pearl.setXYZ(i, 0.9, 0, 1);
      }
      boba.geometry.attributes.pearl.needsUpdate = boba.instanceMatrix.needsUpdate = true;
      return;
    }
    cubes ??= frozenBatch(THREE, scene);
    cubes.count = CUBE_SIDES.length - released;
    cubes.material.uniforms.liquid.value.fromArray(recipe.pool);
    cubes.material.uniforms.surface.value.copy(normal);
    cubes.visible = cubes.count > 0;
    if (!cubes.visible) return;
    const sink = 0.0231 * R;

    for (let i = 0; i < cubes.count; i++) {
      const { x, z, yaw } = group[i];
      const size = CUBE_SIDES[i] * R;
      floatAt(x * R, z * R, sink, point, e1, e2, normal, wave);
      marker.rotation.set(0.2 + 0.09 * i, yaw, i * 0.78);
      // Project the rounded box on the cup axis. Its lowest corner, not
      // the full diagonal, touches the floor when only a sip remains.
      const local = outlet.copy(axis).applyQuaternion(upright.copy(marker.quaternion).invert());
      const extent = 0.15 + 0.35 * (Math.abs(local.x) + Math.abs(local.y) + Math.abs(local.z));
      const rise = ground(axis, pour, extent * size) * normal.dot(axis);
      const air = tilt ? crossRim(ICE_EXITS[CUBE_SIDES.length - 1 - i], level, axis, tilt, pour) : 0;
      marker.scale.setScalar(size);
      cubes.geometry.attributes.ice.setXYZW(i, inclusionSeed(size), 1 - air, 0, air * 0.42 + (rise - sink) / size);
      marker.updateMatrix();
      cubes.setMatrixAt(i, marker.matrix);
    }
    cubes.geometry.attributes.ice.needsUpdate = cubes.instanceMatrix.needsUpdate = true;
  }
  place.surface = surface;
  return place;
}

export function milkPattern(map, chai) {
  const c = map.image,
    g = c.getContext("2d");
  g.save();
  g.translate(c.width / 2, c.height / 2);
  g.scale(c.width / 2, c.height / 2);
  g.rotate(-0.45);
  g.fillStyle = "#fff2d8";
  if (chai) {
    g.beginPath();
    g.arc(0, 0, 0.86, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ac612a";
    for (let i = 0; i < 78; i++) {
      g.beginPath();
      g.arc(0.64 * Math.sin(i * 7.1) * Math.sin(i), 0.48 * Math.cos(i * 5.3), 0.008 + 0.009 * (i % 3), 0, Math.PI * 2);
      g.fill();
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const y = 0.46 - 0.147 * i,
        w = 0.48 - 0.055 * i;
      for (const sign of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(sign * w * 0.82, y, sign * w * 1.18, y - 0.26, sign * w, y - 0.35);
        g.quadraticCurveTo(sign * w * 0.85, y - 0.21, 0, y - 0.085);
        g.fill();
      }
    }
    g.beginPath();
    g.moveTo(0, 0.71);
    g.bezierCurveTo(-0.026, 0.35, -0.04, -0.12, -0.055, -0.41);
    g.bezierCurveTo(-0.46, -0.74, 0, -0.89, 0, -0.67);
    g.bezierCurveTo(0, -0.89, 0.46, -0.74, 0.055, -0.41);
    g.fill();
  }
  g.restore();
  map.needsUpdate = true;
}
