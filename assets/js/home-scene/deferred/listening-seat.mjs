// The olive mohair already has a fine pile in realism.mjs. At room scale,
// separate the tucked seams and the roll at the front of the seat instead.
const names = [
  "sofa_seat__bar_moss_mohair",
  "sofa_back__bar_moss_mohair",
  "sofa_channels__bar_moss_mohair",
  "loggia_shoulder_backing__walnut_and_mohair_2",
].map((part) => "core_speakeasy_" + part);

export function dressListeningSeat(root) {
  const panels = root.getObjectsByProperty("isMesh", true).filter((mesh) => mesh.material.name === "listening room olive mohair");
  const material = panels[0]?.material;
  if (panels.length !== names.length || !names.every((name) => panels.some((p) => p.name === name && p.material === material))) return false;
  if (!material.vertexColors || material.map || material.color.getHex() !== 0x625d40) return false;
  if (panels.some((p) => !p.geometry.attributes.color)) return false;
  for (const panel of panels) {
    const { position: p, color } = panel.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      // The back follows a 670 mm radius. Darken the fold where the
      // cushion disappears behind the upholstery and the welt meets it.
      const r = Math.hypot(p.getX(i) + 9.465, p.getZ(i) + 8.57);
      let shade = 1;
      if (panel.name === names[0]) shade = 0.62 + 0.38 * Math.min(1, Math.max(0, (0.71 - r) / 0.16));
      if (panel.name === names[1]) shade = 0.64 + 0.36 * Math.min(1, Math.max(0, (y - 0.46) / 0.16));
      if (panel.name === names[2]) shade = 0.38;
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
    }
  }
  material.color.setHex(0x86845c);
  return true;
}

// The delivered shell maps the entire vault in plan. At a vertical cut
// both ends of each edge then sample the same texel. Project those faces
// like the neighbouring jambs, leaving the carved ceiling and its top alone.
// See stone_uv in bin/coastal_listening_joinery.py. glTF inverts V.
export function mapVaultCuts(shell) {
  const vault = shell?.getObjectByName("core_speakeasy_cut_vault__listening_room_sedimentary_stone");
  if (vault?.material?.name !== "listening room sedimentary stone") return false;
  const { position, normal, uv } = vault.geometry.attributes;
  if (!uv || !normal || !position || position.count !== 1016 || normal.count !== position.count || uv.count !== position.count) return false;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.001) continue;
    const u = Math.abs(normal.getX(i)) > 0.999 ? -position.getZ(i) : position.getX(i);
    const v = position.getY(i);
    uv.setXY(i, (u + 0.056 * Math.sin(v * 1.14)) / 1.81, 1 - (v + 0.052 * Math.sin(u * 1.47)) / 1.67);
  }
  uv.needsUpdate = true;
  return true;
}

// The glass has a 9 mm reveal at either end of each panel. The copper
// capping above it should meet at each bend. Fit the decoded decagons once,
// before upload. Keep the straight runs and the joints over the posts.
// Source dimensions from bin/coastal_listening_loggia.py, in metres.
export function joinLoggiaRail(root) {
  const rail = root.getObjectByName("core_speakeasy_loggia_guard_cap__listening_room_brushed_copper");
  if (rail?.material?.name !== "listening room brushed copper") return false;
  const { geometry } = rail;
  const { position } = geometry.attributes;
  const index = geometry.index;
  if (!position || !index || geometry.groups.length) return false;
  // The ten panels around the sea corner turn 9° apiece. A shorter
  // diagonal closes the other end against the cliff.
  const corners = Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 1) * Math.PI) / 20;
    return [-9.08 + 0.66 * Math.cos(a), 11.59 + 0.66 * Math.sin(a), a, Math.PI / 40];
  });
  const bevel = Math.atan2(0.24, 0.27) / 2;
  corners.push([-11.67, 12.25, Math.PI / 2 + bevel, bevel]);
  const centre = 0.936,
    radius = 0.011;
  const fitted = position.clone();
  const joint = new Uint8Array(position.count);
  for (const [k, [x, z, a, half]] of corners.entries()) {
    const spokes = new Uint8Array(20);
    for (let i = 0; i < position.count; i++) {
      const dx = position.getX(i) - x,
        dz = -position.getZ(i) - z;
      if (Math.abs(dx) > 0.02 || Math.abs(dz) > 0.02) continue;
      // Locate each end in the straight tube's frame. Recover the nearest
      // spoke so Draco quantization cannot leave a hairline between faces.
      const y = position.getY(i) - centre;
      const side = Math.sign(dz * Math.cos(a) - dx * Math.sin(a));
      const mid = a + side * half;
      const setback = side * (dz * Math.cos(mid) - dx * Math.sin(mid));
      const across = dx * Math.cos(mid) + dz * Math.sin(mid);
      const slot = (Math.round((Math.atan2(across, y) * 5) / Math.PI) + 10) % 10;
      const spoke = (slot * Math.PI) / 5;
      if (Math.abs(setback - 0.009) > 0.0003 || Math.hypot(across - radius * Math.sin(spoke), y - radius * Math.cos(spoke)) > 0.0003) return false;
      // An oblique cut is wider by the secant of the half turn.
      const r = (radius * Math.sin(spoke)) / Math.cos(half);
      fitted.setXYZ(i, x + r * Math.cos(a), centre + radius * Math.cos(spoke), -z - r * Math.sin(a));
      joint[i] = k + 1;
      spokes[slot + (side > 0 ? 10 : 0)]++;
    }
    // The export splits each spoke across three flat-shaded faces.
    if (spokes.some((n) => n !== 3)) return false;
  }
  // Drop the paired end caps hidden inside each closed joint.
  const faces = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (joint[a] && joint[a] === joint[b] && joint[a] === joint[c]) continue;
    faces.push(a, b, c);
  }
  if (index.count - faces.length !== corners.length * 2 * 8 * 3) return false;
  geometry.setAttribute("position", fitted);
  geometry.setIndex(faces);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return true;
}
