// Round the exposed flanks below the three cormorant shelves before
// the first GPU upload. Leave the shoulders and the 35 shared edges
// between sandstone materials intact. Even a flat split can change
// Walk's sampling. These ten leave every surface height unchanged.
// Each row gives the two faces, outward bend and distance along the
// edge in percent. The worn notch on the western rock bends inward.
export function wearRoosts(root) {
  let gold, bluff;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material?.name === "golden coastal sandstone") gold = o.geometry;
    if (o.material?.name === "La Jolla bluff sandstone") bluff = o.geometry;
  });
  if (
    gold?.attributes.position?.count !== 26751 ||
    bluff?.attributes.position?.count !== 34005 ||
    gold.index?.count !== 46303 * 3 ||
    bluff.index?.count !== 64065 * 3
  )
    return false;
  const plan = [
    [
      gold,
      [
        [23892, 23893, 2, 65],
        [23744, 23764, 1.5, 65],
        [23771, 23792, 5, 35],
        [23773, 23794, 3],
        [23775, 23796, 2, 65],
      ],
    ],
    [
      bluff,
      [
        [1491, 1512, 3, 45],
        [1495, 1516, 5],
        [1503, 1524, -1.5],
        [1507, 1528, 1.5],
        [1110, 1111, 5],
      ],
    ],
  ];
  const edits = [];
  for (const [g, rows] of plan) {
    const p = g.attributes.position,
      ids = g.index.array;
    const added = rows.length;
    const next = new ids.constructor(ids.length + 3 * added * 2);
    next.set(ids);
    let end = ids.length;
    if (
      Object.values(g.attributes).some(
        (attr) => attr.itemSize !== 3 || attr.count !== p.count || attr.isInterleavedBufferAttribute || !(attr.array instanceof Float32Array)
      )
    )
      return false;
    const attrs = Object.entries(g.attributes).map(([name, attr]) => {
      const a = new attr.array.constructor(attr.array.length + added * 3);
      a.set(attr.array);
      return [name, attr, a];
    });
    for (const [j, [left, right, d, t = 50]] of rows.entries()) {
      let u, v, upper;
      const k = p.count + j;
      for (const face of [left, right]) {
        const i = face * 3;
        const tri = ids.subarray(i, i + 3);
        const edge = tri.findIndex((a, index) => p.getY(a) === p.getY(tri[(index + 1) % 3]));
        if (edge === -1) return false;
        const a = tri[edge],
          b = tri[(edge + 1) % 3],
          c = tri[(edge + 2) % 3],
          y = p.getY(a);
        if (![-6527, -6561, -6657].includes(Math.round(y * 1000)) || p.getY(c) === y) return false;
        if (face === left) {
          u = a;
          v = b;
          upper = p.getY(c) > y;
        } else if (u !== b || v !== a || upper === p.getY(c) > y) return false;
        next.set([a, k, c], i);
        next.set([k, b, c], end);
        end += 3;
      }
      if (!upper) [u, v] = [v, u];
      for (const [name, attr, a] of attrs) {
        const at = k * 3;
        for (let i = 0; i < 3; i++) a[at + i] = a[u * 3 + i] + ((a[v * 3 + i] - a[u * 3 + i]) * t) / 100;
        if (name === "position") {
          a[at] -= ((p.getZ(v) - p.getZ(u)) * d) / 100;
          a[at + 2] += ((p.getX(v) - p.getX(u)) * d) / 100;
        }
        if (name === "normal") {
          const n = Math.hypot(a[at], a[at + 1], a[at + 2]);
          if (!n) return false;
          for (let i = 0; i < 3; i++) a[at + i] /= n;
        }
      }
    }
    edits.push([g.index, next], ...attrs.map(([, attr, a]) => [attr, a]));
  }
  for (const [attr, array] of edits) {
    attr.array = array;
    attr.count = array.length / attr.itemSize;
    attr.needsUpdate = true;
  }
  return true;
}
