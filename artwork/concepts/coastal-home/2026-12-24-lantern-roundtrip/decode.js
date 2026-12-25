// Only the lab's own little-endian, SH0 fixtures. No support for arbitrary uploads.
// 4 texels per instance. Right-up-back orientation, position and opacity, XYZ
// scale, XYZW quaternion, RGB display colour. Unused lanes stay zero.
const C0 = 0.28209479177387814;
function ply(bytes) {
  const header = new TextDecoder().decode(bytes.subarray(0, 512)).split("end_header\n")[0];
  const count = +header.match(/element vertex (\d+)/)[1];
  const offset = header.length + 11;
  if (bytes.length !== offset + count * 68 || !/^ply\nformat binary_little_endian 1\.0/.test(header)) throw Error("Expected a teaching PLY");
  const input = new DataView(bytes.buffer, bytes.byteOffset + offset);
  const dst = new Float32Array(16 * count);
  for (let i = 0; i < count; i++) {
    const value = (k) => input.getFloat32(i * 68 + 4 * k, true);
    const d = i * 16;
    for (let j = 0; j < 3; j++) {
      const sign = j === 0 ? 1 : -1;
      dst[d + j] = sign * value(j);
      dst[d + 4 + j] = Math.exp(value(10 + j));
      dst[d + 8 + j] = sign * value(14 + j);
      dst[d + 12 + j] = 0.5 + C0 * value(6 + j);
    }
    dst[d + 3] = 1 / (1 + Math.exp(-value(9)));
    dst[d + 11] = value(13);
  }
  return dst;
}

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// The v3 file has five consecutive attribute planes for these SH0 fixtures.
// Decode from the compressed wire bytes and compare every lane to Niantic's
// PLY export before drawing. https://github.com/nianticlabs/spz/tree/v2.1.0
async function spz(bytes) {
  const b = await inflate(bytes);
  const h = new DataView(b.buffer);
  const n = h.getUint32(8, true);
  if (h.getUint32(0, true) !== 0x5053474e || h.getUint32(4, true) !== 3 || h.getUint32(12, true) !== 0x0c00 || b.length !== 16 + n * 20)
    throw Error("Expected an SPZ v3 SH0 file, 12 fractional bits");
  const dst = new Float32Array(n * 16);
  for (let i = 0; i < n; i++) {
    const d = i * 16;
    dst[d + 3] = b[16 + 9 * n + i] / 255;
    for (let j = 0; j < 3; j++) {
      const k = i * 3 + j;
      dst[d + j] = ((h.getUint32(16 + 3 * k, true) << 8) >> 8) / 4096;
      dst[d + 4 + j] = Math.exp(b[16 + 13 * n + k] / 16 - 10);
      dst[d + 12 + j] = 0.5 + (C0 * (b[16 + 10 * n + k] / 255 - 0.5)) / 0.15;
    }
    const word = h.getUint32(16 + 16 * n + 4 * i, true);
    const omitted = word >>> 30;
    let rest = 1;
    for (let j = 0; j < 4; j++) {
      if (j === omitted) continue;
      const part = word >>> (10 * (2 - j + Number(j > omitted)));
      const component = ((part & 511) * (part & 512 ? -1 : 1) * Math.SQRT1_2) / 511;
      dst[d + 8 + j] = component;
      rest -= component * component;
    }
    dst[d + 8 + omitted] = Math.sqrt(Math.max(0, rest));
  }
  return dst;
}
