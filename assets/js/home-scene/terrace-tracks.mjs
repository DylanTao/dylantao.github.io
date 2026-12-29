// The two fixed bays that can actually take a parked panel are the south
// kitchen pane and the centre pane. The stone pier has no pocket. Leave
// enough of each moving stile exposed to reach its pull from the terrace.
const travel = { kitchen: -1.7, lounge: -1.75 };

export function fitTerraceTracks(shell) {
  const doors = {};
  let frame;
  shell.traverse((o) => {
    if (o.userData.facadeDoor) doors[o.userData.facadeDoor] = o;
    if (o.isMesh && o.name.startsWith("core_facade__dark_bronze")) frame = o.geometry;
  });
  const { kitchen, lounge } = doors;
  if (!frame || kitchen?.userData.slideX !== -2.55 || lounge?.userData.slideX !== 2) return false;

  // The bronze batch contains the sill, the head and six vertical members.
  // The vertical profiles are 120 and 140 mm deep about local Z -4.48.
  // Each of their bevels falls within the same band. The head (160 mm)
  // and sill (210 mm) lie outside it. Fail closed if the source changes.
  const { position, normal } = frame.attributes;
  const vertical = [];
  for (let i = 0; i < position.count; i++) {
    const depth = Math.abs(position.getZ(i) + 4.48);
    if (depth > 0.055 && depth < 0.073) vertical.push(i);
  }
  if (position.count !== 612 || vertical.length !== 528) return false;
  // Centre the uprights on the outer glass at -4.52. Leave at least
  // 20 mm between the bronze and the moving rail on the inner track.
  const scale = 0.4;
  for (const i of vertical) {
    position.setZ(i, -4.52 + (position.getZ(i) + 4.48) * scale);
    if (normal) {
      const x = normal.getX(i),
        y = normal.getY(i),
        z = normal.getZ(i) / scale;
      const length = Math.hypot(x, y, z) || 1;
      normal.setXYZ(i, x / length, y / length, z / length);
    }
  }
  position.needsUpdate = true;
  if (normal) normal.needsUpdate = true;
  frame.computeBoundingBox();
  frame.computeBoundingSphere();
  // Mirror the whole leaf about x = 3 so the pulls stay on the closing
  // edge. Retain both glass faces, the track depth and the closed opening.
  lounge.scale.x = -1;
  lounge.position.x = 6;
  lounge.updateMatrix();
  kitchen.userData.slideX = travel.kitchen;
  lounge.userData.slideX = travel.lounge;
  return true;
}
