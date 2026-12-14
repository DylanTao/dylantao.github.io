import * as THREE from "../three.module.min.js";

// C1. The clifftop GLB bakes all three red patches into one mesh in metres.
// UV0 stores sway, COLOR_1 is occlusion, and the fourth colour channel must survive.
// Keep the field continuous across the carpet and its individual protruding blades.
export function shadeIceplant(mesh, texture) {
  if (!mesh?.isMesh || mesh.name !== "core_flora_red_iceplant") return false;
  const { geometry, material } = mesh;
  const { position, color, uv, uv1 } = geometry.attributes;
  if (
    material.name !== "iceplant red leaf" ||
    !material.vertexColors ||
    material.map ||
    material.bumpMap ||
    uv1 ||
    !position ||
    color?.count !== position.count ||
    uv?.count !== position.count
  )
    return false;

  const projection = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    // The large colour changes survive mip filtering at whole-cliff distance.
    const mound = 0.5 + 0.21 * Math.cos(3.8 * x + 1.47 * z) + 0.16 * Math.sin(5.2 * z - 0.91 * x) + 0.13 * Math.sin(7.1 * x + 6.8 * z);
    const pigment = THREE.MathUtils.clamp((mound - 0.14) * 1.75, 0, 1);
    if (uv.getX(i) > 0.01) color.setXYZ(i, 0.51 + 0.49 * pigment, 0.97, 0.95);
    else color.setXYZ(i, 0.32 + 0.68 * pigment, 0.92 - 0.37 * pigment, 0.74 - 0.25 * pigment);
    projection.setXY(i, x * 0.54 + z * 0.07, z * 0.54 - x * 0.07);
  }
  geometry.setAttribute("uv1", projection);
  color.needsUpdate = true;
  // bin/bake_iceplant.py packs linear reflectance and ridge height (red)
  // into one repeating, mipmapped texture. No cut-out or extra geometry.
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.channel = 1;
  texture.anisotropy = 4;
  material.color.setRGB(0.69, 0.355, 0.13);
  material.map = material.bumpMap = texture;
  material.bumpScale = 0.012;
  material.needsUpdate = true;
  return true;
}
