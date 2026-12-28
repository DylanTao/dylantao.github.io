import * as THREE from "../three.module.min.js";

// Wrist-to-fold offsets in metres, measured on the skinned hands. All
// readers share the wrist targets but the pads of their fingers differ.
const bookPitch = Math.PI / 3;
export function bookGrip(avatar) {
  switch (avatar) {
    case "lizard":
      return [0.1542, 0.0885];
    case "rick-and-morty":
      return [0.1479, 0.0871];
    case "south-park":
      return [0.136, 0.0973];
    default:
      return [0.145, 0.095];
  }
}

// Seat the lower edge on the fingers. The wrist drives position, but
// rolling the wrist must not tip the pages away from the reader.
const up = new THREE.Vector3(0, 1, 0),
  inverseWrist = new THREE.Quaternion();
export function holdFieldBook(book, facing) {
  book.parent.getWorldQuaternion(inverseWrist).invert();
  book.position
    .set(0, ...book.userData.grip)
    .applyAxisAngle(up, facing)
    .applyQuaternion(inverseWrist);
  book.rotation.set(-bookPitch, facing, 0, "YXZ");
  book.quaternion.premultiply(inverseWrist);
}

// Two pages share a single small map. The visitor sees the same sun as on
// the masthead. Draw it once, on the first visit that needs the book.
export function fieldBookTexture() {
  const sheet = document.createElement("canvas");
  sheet.width = 512;
  sheet.height = 336;
  const pen = sheet.getContext("2d");
  const ink = "#193947",
    rust = "#d85e27",
    sea = "#347c84";
  pen.fillStyle = "#fff6de";
  pen.fillRect(0, 0, 512, 336);
  const gutter = pen.createLinearGradient(233, 0, 279, 0);
  gutter.addColorStop(0, "#52351a00");
  gutter.addColorStop(0.5, "#52351a60");
  gutter.addColorStop(1, "#52351a00");
  pen.fillStyle = gutter;
  pen.fillRect(233, 0, 46, 336);
  for (let x = 0; x < 512; x += 256) {
    pen.fillStyle = ink;
    pen.fillRect(x + 25, 46, 204, 2);
    pen.fillRect(x + 25, 298, 204, 2);
    pen.font = "bold 20px Georgia, serif";
    pen.fillText(x ? "Giant kelp" : "La Jolla", x + 25, 35);
    pen.font = "italic 14px Georgia, serif";
    pen.fillText(x ? "17" : "16", x ? 467 : 25, 317);
  }
  const fill = (d, color) => {
    pen.fillStyle = color;
    pen.fill(new Path2D(d));
  };
  pen.fillStyle = rust;
  pen.beginPath();
  pen.arc(115, 124, 49, 0, Math.PI * 2);
  pen.fill();
  fill("M25 92 L48 98 68 125 93 130 102 153 153 161 173 173 25 173Z", ink);
  for (let i = 0; i < 3; i++) {
    pen.save();
    pen.translate(0, i * 15);
    fill("M25 178 Q63 168 129 181 T229 177 L229 184 Q164 195 127 187 T25 185Z", sea);
    pen.restore();
  }
  // The folded coast on the left and a pressed frond on the right.
  pen.fillStyle = ink;
  for (const [i, w] of [196, 178, 190, 126].entries()) pen.fillRect(25, 239 + i * 13, w, 5);
  fill("M355 285 C439 232 322 144 416 62 C329 157 453 237 360 287Z", ink);
  for (let i = 0; i < 9; i++) {
    pen.save();
    pen.translate([401, 384, 378, 377, 381, 387, 391, 389, 380][i], 82 + i * 22);
    pen.scale(i % 2 ? 1 : -1, 1);
    pen.rotate(0.08 * (i % 3));
    fill("M0 0 Q14 -21 31 -20 T76 -41 Q51 -2 27 -10 Q22 -13 0 0Z", i % 3 ? "#546630" : sea);
    pen.fillStyle = "#a66025";
    pen.beginPath();
    pen.ellipse(8, -8, 7, 4, -0.8, 0, Math.PI * 2);
    pen.fill();
    pen.restore();
  }
  pen.fillStyle = rust;
  pen.fillRect(442, 264, 38, 4);
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The reader faces local +Z. The tops of the pages point along +Z, so a
// reader's right is local -X. Leave the sides and underside unprinted.
export function openFieldBook(put, cover, pages) {
  for (const side of [-1, 1]) {
    const angle = side * 0.095;
    function leaf(width, thickness, length, offset, material) {
      const g = new THREE.BoxGeometry(width, thickness, length);
      const y = offset + (Math.sin(0.095) * width) / 2;
      const x = -0.16 + (side * Math.cos(0.095) * width) / 2;
      const o = put(g, material, [x, y, 0]);
      o.rotation.z = angle;
      return g;
    }
    leaf(0.148, 0.003, 0.188, -0.004, cover);
    const { uv, normal } = leaf(0.144, 0.008, 0.182, 0.001, pages).attributes;
    for (let i = 0; i < uv.count; i++) {
      if (normal.getY(i) > 0) uv.setXY(i, (1 - uv.getX(i)) * 0.5 + (side < 0 ? 0.5 : 0), 1 - uv.getY(i));
      else uv.setXY(i, 0.01, 0.01);
    }
  }
}

// The seated rig puts the neck at 1.15 m, with the book just below it.
// Aim at the illustrations 4 cm above the centre of the fold. Eye height
// varies by 15 cm between heads. In the rotated head frame the target must
// have the eyes' local Y for the +Z sightline to pass through it.
export function fitReading(clip, avatar) {
  if (clip.name !== "reading") return clip;
  const eye = clip.tracks.find((t) => t.name === "EyeL.position");
  const index = clip.tracks.findIndex((t) => t.name === "Head.quaternion");
  if (!eye || index < 0) return clip;
  const [height, reach] = bookGrip(avatar);
  const y = height + 0.04 * Math.sin(bookPitch) - 0.15;
  const z = 0.36 + reach + 0.04 * Math.cos(bookPitch);
  const pitch = Math.asin(eye.values[1] / Math.hypot(y, z)) - Math.atan2(y, z);
  if (!(pitch > 0 && pitch < 0.8)) return clip;
  const tracks = clip.tracks.slice();
  const head = tracks[index].clone();
  const q = new THREE.Quaternion(Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2));
  for (let i = 0; i < head.values.length; i += 4) q.toArray(head.values, i);
  tracks[index] = head;
  return new THREE.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
}
