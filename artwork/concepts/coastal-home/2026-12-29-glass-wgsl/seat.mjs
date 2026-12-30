// The exported downward-facing closures span the pool mouths. Sink the
// outside foot and its attached cap below the bowl, keeping the rim, floor,
// glass planes, beach, and every original triangle.
export function seatTidePools(root) {
  let g;
  root.traverse((o) => {
    if (o.material?.name === "golden coastal sandstone" && o.geometry.attributes.position.count === 26751) g = o.geometry;
  });
  const p = g?.attributes.position;
  if (p?.count !== 26751 || g.index?.count !== 46303 * 3) return 0;
  const caps = [
    [687, 688, -6.7114, -6.85],
    [22002, 13183, -6.8755, -7.01],
  ];
  for (const [face, start, y] of caps) {
    const seen = new Set();
    for (let k = face * 3; k < (face + 62) * 3; k++) {
      const i = g.index.array[k];
      if (i < start || i >= start + 64 || Math.abs(p.getY(i) - y) > 0.0002) return 0;
      seen.add(i);
    }
    if (seen.size !== 64) return 0;
  }
  for (const [, start, , base] of caps) for (let j = 0; j < 64; j++) p.setY(start + j, base);
  p.needsUpdate = true;
  return 128;
}
