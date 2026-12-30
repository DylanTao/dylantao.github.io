// Candidate for the shipped lizard shirt only. Bind vertices and hands stay put.
export function easeCuff(actor) {
  let shirt;
  actor.traverse((m) => {
    if (m.isSkinnedMesh && m.material.name === "Sirui shirt") shirt = m;
  });
  if (!shirt || shirt.geometry.attributes.position.count !== 14172) return 0;
  const { skinWeight: w, skinIndex: index, position: p } = shirt.geometry.attributes;
  const smooth = (a, b, t) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const bones = shirt.skeleton.bones;
  let changed = 0;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      z = Math.abs(p.getZ(i));
    if (x >= 0.293 || y >= 1.144 || z >= 0.072) continue;
    const side = p.getX(i) > 0 ? "R" : "L";
    const near = bones[index.getX(i)].name === "Arm" + side ? 0 : 1;
    if (bones[index.getComponent(i, near)].name !== "Arm" + side || bones[index.getComponent(i, 1 - near)].name !== "Forearm" + side) continue;
    const b = w.getComponent(i, 1 - near);
    const transfer = 0.11 * smooth(0.02, 0.26, b) * (1 - smooth(0.255, 0.293, x)) * (1 - smooth(1.092, 1.144, y)) * (1 - smooth(0.031, 0.072, z));
    if (!transfer) continue;
    w.setComponent(i, near, w.getComponent(i, near) + transfer);
    w.setComponent(i, 1 - near, b - transfer);
    changed++;
  }
  if (changed) w.needsUpdate = true;
  return changed;
}
