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
