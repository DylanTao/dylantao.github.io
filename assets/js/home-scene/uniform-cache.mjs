// Skip uniform-array uploads that would not change anything (December 6, 2026).
//
// Three r164 caches single uniforms (a float, a colour, a matrix) and skips the GL call when the value
// is unchanged, but its array setters (vec3 arrays, vec4 arrays, float arrays, the shadow-matrix
// array) upload on every material refresh. Every mesh in the home has its own material, so each draw
// refreshes its material, and the light installations (installLine*, installPoint*) and the static
// light field (slfRegion*, slfFallback) re-sent fifteen arrays per draw: about 44,000 GL calls and
// 1.9 million floats a frame while walking at the clifftop entrance, almost all of them the values the
// program already held. On ANGLE/Direct3D 11 each one also dirties the program's constant buffer.
//
// A WebGL uniform belongs to one program and one location object; three asks for each location once,
// when it builds the program, and no other code in the home sets uniforms itself. So the value last
// sent to a location is the value the program holds, and an identical upload can be dropped without
// changing a pixel. The comparison is exact (Float32 to Float32 after the same conversion the GL call
// does), and only the plain two-argument form is cached.
// Scene-owned lighting arrays are read by many materials between writes. A unique revision
// identifies one array at one write, including when the same location alternates lighting packs.
// Unregistered arrays (including Three's shared scratch buffers) always compare every element.
const revisions = new WeakMap();
let revision = 0;
export function markLightUniforms(uniforms) {
  for (const { value } of Object.values(uniforms)) if (value instanceof Float32Array) revisions.set(value, ++revision);
}

export function installUniformCache(gl) {
  if (!gl || gl.__uniformCache) return gl?.__uniformCache || null;
  const values = new WeakMap();
  const stats = { sent: 0, skipped: 0 };
  const wrap = (name, valueIndex) => {
    const send = gl[name];
    if (typeof send !== "function") return;
    gl[name] = function (location, a, b, c) {
      const data = valueIndex === 1 ? a : b;
      // uniformMatrix*fv(location, transpose, data) and uniform*fv(location, data); offsets bypass.
      if (location && data && data.length !== undefined && (valueIndex === 1 ? b === undefined : c === undefined)) {
        let held = values.get(location);
        const current = revisions.get(data);
        if (current !== undefined && held?.revision === current) {
          stats.skipped++;
          return;
        }
        if (held && held.length === data.length) {
          held.revision = current;
          let same = true;
          for (let i = 0; i < data.length; i++)
            if (held[i] !== Math.fround(data[i])) {
              same = false;
              break;
            }
          if (same) {
            stats.skipped++;
            return;
          }
          held.set(data);
        } else {
          held = Float32Array.from(data);
          held.revision = current;
          values.set(location, held);
        }
        stats.sent++;
      }
      return send.call(gl, location, a, b, c);
    };
  };
  for (const name of ["uniform1fv", "uniform2fv", "uniform3fv", "uniform4fv"]) wrap(name, 1);
  for (const name of ["uniformMatrix3fv", "uniformMatrix4fv"]) wrap(name, 2);
  gl.__uniformCache = stats;
  return stats;
}
