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
    scatter: 0.46,
    label: "Matcha latte",
    deep: "#739342",
    edge: "#a9c571",
    rim: "#e6efbd",
    absorb: [0.33, 0.19, 0.73],
    pool: [0.43, 0.57, 0.24],
    foam: true,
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
    deep: "#ef981c",
    edge: "#ffc651",
    rim: "#ffecc1",
    absorb: [0.06, 0.27, 0.89],
    pool: [0.91, 0.56, 0.12],
    cold: true,
    pearls: true,
  },
  berry: {
    viscosity: 1.95,
    scatter: 0.31,
    label: "Strawberry boba",
    deep: "#cf5261",
    edge: "#ff9a9b",
    rim: "#ffe8da",
    absorb: [0.09, 0.47, 0.39],
    pool: [0.82, 0.35, 0.41],
    cold: true,
    pearls: true,
  },
};

export function drinkToppings(THREE, body, scene, R, rim) {
  let straw, pearls, cubes;
  const marker = new THREE.Object3D();
  function batch(round) {
    const geometry = round ? new THREE.SphereGeometry(1, 12, 8) : new THREE.IcosahedronGeometry(1, 0);
    const material = new THREE.MeshPhysicalMaterial({
      color: round ? 0xfff7dc : 0xcce7f4,
      roughness: 0.18,
      clearcoat: 0.75,
      opacity: round ? 0.84 : 0.64,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, round ? 11 : 5);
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
  return function place(recipe, level, axis, point, e1, e2, normal) {
    if (recipe.pearls) straw ??= makeStraw();
    if (straw) straw.visible = !!recipe.pearls;
    if (pearls) pearls.visible = false;
    if (cubes) cubes.visible = false;
    if (!recipe.cold || level <= 0.01 || axis.y <= 0.6) return;
    const pieces = recipe.pearls ? (pearls ??= batch(true)) : (cubes ??= batch(false));
    pieces.visible = true;
    // The surface follows the slosh normal. Keep the pieces within the
    // shrinking, low side of the pool as the cup tips.
    const size = R * (recipe.pearls ? 0.085 : 0.21) * Math.min(1, (level - 0.01) * 9, (axis.y - 0.6) * 4);
    const width = (R * Math.min(0.57, level * 2.1) * (axis.y - 0.4)) / 0.6;
    for (let i = 0; i < pieces.count; i++) {
      const angle = i * 2.4 + 0.4,
        radius = width * Math.sqrt((i + 0.45) / pieces.count);
      marker.position
        .copy(point)
        .addScaledVector(e1, radius * Math.cos(angle))
        .addScaledVector(e2, radius * Math.sin(angle))
        .addScaledVector(normal, -size * 0.11);
      marker.rotation.set(0.1 * i, angle, i * 0.78);
      marker.scale.setScalar(size * (1 + 0.11 * Math.sin(i * 5)));
      if (!recipe.pearls) marker.scale.y *= 0.8;
      marker.updateMatrix();
      pieces.setMatrixAt(i, marker.matrix);
    }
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
