const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// A cutaway/orbit view can place its camera outside the room's finite cage.
// Meter the authored room subject there; first-person and coast views meter
// the actual eye. No view direction, screen highlight or lamp enters this choice.
export function exposureMeterPoint(camera, subject, { firstPerson = false, outside = false } = {}) {
  const valid = (point) => point?.length === 3 && point.every(Number.isFinite);
  if (!valid(camera)) throw new RangeError("exposure camera must be a finite world point");
  return !firstPerson && !outside && valid(subject) ? subject : camera;
}

// Expose for a shaded room using its direction-independent diffuse mean. A lamp
// entering the view or a turn of the visitor's head cannot change this target.
// This is bounded camera compensation, separate from the physical light field.
export function interiorExposureGain(ambient, maximumGain = 1.8) {
  if (!Number.isFinite(maximumGain) || maximumGain < 1 || maximumGain > 2) throw new RangeError("exposure gain must be 1..2");
  if (
    !ambient?.ready ||
    !Number.isFinite(ambient.coverage) ||
    !Number.isFinite(ambient.luminance) ||
    !Number.isFinite(ambient.unoccludedLuminance) ||
    ambient.luminance <= 0 ||
    ambient.unoccludedLuminance <= 0
  )
    return 1;
  const relative = Math.sqrt(ambient.unoccludedLuminance / ambient.luminance),
    roomGain = clamp(relative, 1, maximumGain);
  return 1 + (roomGain - 1) * clamp(ambient.coverage, 0, 1);
}

// The inclined probe volume ends above the last flight. Its 25 cm falloff
// can pass in a single step, and the room above can briefly catch the eye.
// Meter between supported points along the descent. This only sets camera
// exposure, never the lighting of a room or the visitor's head direction.
export function arrivalExposureGain(field, eye, config, eyeHeight) {
  const hall = config.lightTransportRegions?.find((r) => r.id === "arrival-hall");
  const foyer = config.entrance?.foyer;
  if (!field || !hall?.frame || !foyer || hall.frame.along[1] !== 1 || hall.frame.origin[2] <= foyer[2])
    return interiorExposureGain(field?.ambientAt(eye));
  const { origin, slope } = hall.frame;
  const [x, , z] = eye;
  const bottom = origin[2],
    top = bottom + hall.max[2];
  const blend = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  const at = (y, depth) => interiorExposureGain(field.ambientAt([x, y + eyeHeight, depth]));
  if (z > top) {
    // From the bright court to shelter, over a little more than a second at a walk.
    if (z >= top + 2.5) return 1;
    return blend(at(origin[1] + slope * hall.max[2], top), 1, (z - top) / 2.5);
  }
  if (z < bottom) {
    const end = at(foyer[1], foyer[2]);
    if (z <= foyer[2]) return end;
    return blend(end, at(origin[1], bottom), (z - foyer[2]) / (bottom - foyer[2]));
  }
  return interiorExposureGain(field.ambientAt(eye));
}

export function createInteriorExposure() {
  let gain = 1,
    target = 1,
    initialized = false;
  return {
    update(ambient, delta, { instant = false, arrivalGain } = {}) {
      target = Number.isFinite(arrivalGain) ? clamp(arrivalGain, 1, 1.8) : interiorExposureGain(ambient);
      if (instant || !initialized) gain = target;
      else {
        const seconds = Number.isFinite(delta) ? clamp(delta, 0, 1) : 0;
        gain += (target - gain) * (1 - Math.exp(-seconds / 0.65));
        if (Math.abs(gain - target) < 0.0001) gain = target;
      }
      initialized = true;
      return gain;
    },
    evidence: () => ({ gain, target, maximumGain: 1.8, method: "position and direction-independent probe mean; 0.65 s adaptation" }),
  };
}
