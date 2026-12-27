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
      varying float seed, wet, level, fall;
      void main(){
        basis=mat3(modelMatrix)*mat3(instanceMatrix);
        float side=length(basis[0]);
        basis/=side;
        fall=belowLip;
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
      varying float seed, wet, level, fall;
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
        gl_FragColor=vec4(colour,alpha);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, CUBE_SIDES.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return mesh;
}

export function fallenIce(THREE, scene) {
  const mesh = frozenBatch(THREE, scene);
  const shade = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 point;
        varying float strength;
        attribute float contact;
        void main(){
          point=uv-.5;
          strength=contact;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 point;
        varying float strength;
        void main(){
          vec2 p=abs(point)-.155;
          float d=length(max(p,0.))+min(max(p.x,p.y),0.);
          float contact=1.-smoothstep(.038,.175,d);
          float edge=1.-smoothstep(.0,.073,abs(d-.07));
          gl_FragColor=vec4(.105,.07,.045,strength*(contact*.23+edge*.14));
        }`,
    }),
    CUBE_SIDES.length
  );
  shade.geometry.setAttribute("contact", new THREE.InstancedBufferAttribute(new Float32Array(CUBE_SIDES.length), 1));
  shade.frustumCulled = false;
  scene.add(shade);
  const marker = new THREE.Object3D();
  return (pieces, recipe, spill) => {
    mesh.count = pieces.length;
    mesh.material.uniforms.liquid.value.fromArray(recipe?.pool ?? DRINKS.iced.pool);
    shade.count = 0;
    pieces.forEach((p, i) => {
      marker.position.set(p.x, p.y, p.z);
      marker.rotation.set(p.rx, p.ry, p.rz);
      marker.scale.setScalar(p.size);
      marker.updateMatrix();
      mesh.setMatrixAt(i, marker.matrix);
      const film = p.grounded && !p.falling ? (spill?.at(p.x, p.z) ?? 0) : 0;
      const drop = p.falling ? Math.max(0, 0.5 - p.y / p.size) : 0;
      // A thin remnant on the lower face drains as the cube falls. The
      // waterline is local to the moving piece after it leaves the desk.
      const wet = p.falling ? (p.wetting || 0) * Math.exp(-0.2 * drop) : Math.min(1, film / 0.8);
      mesh.geometry.attributes.belowLip.setX(i, p.falling ? Math.min(1, 0.68 + 0.27 * drop) : 0);
      mesh.geometry.attributes.ice.setXYZW(i, inclusionSeed(p.initial), wet, 1 - p.size / p.initial, p.falling ? 0.38 : (p.y - film) / p.size);
      if (!p.falling && p.y < p.size * 1.6) {
        marker.position.set(p.x + p.size * 0.07, 0.2, p.z + p.size * 0.04);
        marker.rotation.set(-Math.PI / 2, 0, p.ry);
        marker.scale.set(p.size * 2, p.size * 2, 1);
        marker.updateMatrix();
        shade.geometry.attributes.contact.setX(shade.count, Math.min(1, 1.6 - p.y / p.size));
        shade.setMatrixAt(shade.count++, marker.matrix);
      }
    });
    mesh.geometry.attributes.belowLip.needsUpdate = true;
    mesh.geometry.attributes.ice.needsUpdate = shade.geometry.attributes.contact.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true;
  };
}

export function drinkToppings(THREE, body, scene, R, rim) {
  let straw, pearls, cubes;
  const marker = new THREE.Object3D();
  function batch() {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshPhysicalMaterial({
        color: 0xfff7dc,
        roughness: 0.18,
        clearcoat: 0.75,
        opacity: 0.84,
        transparent: true,
        depthWrite: false,
      }),
      11
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  function makeStraw() {
    // An open tube with a rolled rim, resting against the back of the cup.
    const profile = [
      [0.079, 0],
      [0.079, 2.23],
      [0.073, 2.24],
      [0.056, 2.23],
      [0.056, 0.04],
    ].map(([x, y]) => new THREE.Vector2(x * R, y * R));
    const tube = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 18),
      new THREE.MeshStandardMaterial({ color: 0x548e86, roughness: 0.35, side: THREE.DoubleSide })
    );
    tube.rotation.z = 0.255;
    tube.position.set(-0.11 * R, (rim - 1.5) * R, -0.26 * R);
    body.add(tube);
    return tube;
  }
  return function place(recipe, level, axis, point, e1, e2, normal, released = 0) {
    if (recipe.pearls) straw ??= makeStraw();
    if (straw) straw.visible = !!recipe.pearls;
    if (pearls) pearls.visible = false;
    if (cubes) cubes.visible = false;
    if (!recipe.cold || level <= 0.01 || axis.y <= 0.6) return;
    const pieces = recipe.pearls ? (pearls ??= batch()) : (cubes ??= frozenBatch(THREE, scene));
    if (!recipe.pearls) {
      pieces.count = CUBE_SIDES.length - released;
      pieces.material.uniforms.liquid.value.fromArray(recipe.pool);
      pieces.material.uniforms.surface.value.copy(normal);
    }
    pieces.visible = pieces.count > 0;
    // The surface follows the slosh normal. Keep the pieces within the
    // shrinking, low side of the pool as the cup tips.
    const size = R * (recipe.pearls ? 0.085 : 0.21) * Math.min(1, (level - 0.01) * 9, (axis.y - 0.6) * 4);
    const sink = size * 0.11;
    const width = (R * Math.min(0.57, level * 2.1) * (axis.y - 0.4)) / 0.6;
    for (let i = 0; i < pieces.count; i++) {
      const angle = i * 2.4 + 0.4,
        radius = width * Math.sqrt((i + 0.45) / pieces.count);
      marker.position
        .copy(point)
        .addScaledVector(e1, radius * Math.cos(angle))
        .addScaledVector(e2, radius * Math.sin(angle))
        .addScaledVector(normal, -sink);
      marker.rotation.set(0.1 * i, angle, i * 0.78);
      marker.scale.setScalar(size * (1 + 0.11 * Math.sin(i * 5)));
      if (!recipe.pearls) {
        marker.scale.setScalar(CUBE_SIDES[i] * R * Math.min(1, (axis.y - 0.6) * 4));
        pieces.geometry.attributes.ice.setXYZW(i, inclusionSeed(CUBE_SIDES[i] * R), 1, 0, -sink / marker.scale.x);
        marker.rotation.x = 0.2 + 0.09 * i;
      }
      marker.updateMatrix();
      pieces.setMatrixAt(i, marker.matrix);
    }
    if (!recipe.pearls) pieces.geometry.attributes.ice.needsUpdate = true;
    pieces.instanceMatrix.needsUpdate = true;
  };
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
