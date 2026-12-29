// The shirt and sleeves share the same bind pose on all five figures. Keep
// both lighting passes on that cloth when a sleeve bends or the view turns.
// Plain cotton in the natural look, the bath and unknown lab drawings.
const shirts = ["realistic", "cosmic", "field-guide", "pencil", "paint", "silkscreen", "thermal"];
export function shirtFor(look, activity) {
  return activity === "soak" ? 0 : Math.max(0, shirts.indexOf(look));
}

export const COTTON_GLSL = /* glsl */ `
vec3 cottonPrint(vec2 p, vec3 base, float pixel, float design) {
  // The last design is insulation. It belongs to the thermal field alone.
  if (design < .5 || design > 5.5) return base;
  float edge = max(.001, pixel * .6);
  if (design < 1.5) {
    // Cosmic. An oblique orange band with a narrow pale trail.
    float line = p.y - .35 * p.x;
    float panel = 1. - smoothstep(.035-edge, .035+edge, abs(line-1.175));
    float rim = 1. - smoothstep(.009-edge, .009+edge, abs(line-1.116));
    return mix(mix(vec3(.022,.055,.15), vec3(.96,.19,.04), panel), vec3(.85,.84,.71), rim);
  }
  if (design < 2.5) {
    // Field Guide. Ochre yoke on olive canvas.
    float seam = p.y + .23 * abs(p.x) - 1.238;
    return mix(vec3(.065,.10,.052), vec3(.55,.34,.105), smoothstep(-edge,edge,seam));
  }
  if (design < 3.5) {
    // Pencil. Average the sailor stripes at a distance to avoid shimmer.
    float stripe = .5 + .5 * cos(100. * (p.y-1.17));
    float ink = 1. - smoothstep(.24-edge*20., .24+edge*20., stripe);
    ink = mix(ink, .33, smoothstep(.007,.028,pixel));
    return mix(vec3(.67), vec3(.022), ink * smoothstep(.98,1.01,p.y) * (1.-smoothstep(1.23,1.25,p.y)));
  }
  if (design < 4.5) {
    // Paint. A single crest follows the ribs.
    float wave = p.y + .018 * sin(19.*p.x);
    return mix(vec3(.028,.104,.18), vec3(.69,.73,.58), 1.-smoothstep(.021-edge,.021+edge,abs(wave-1.15)));
  }
  // Silkscreen. Two broad fields survive the halftone.
  return mix(vec3(.43,.09,.032), vec3(.88,.78,.52), smoothstep(1.18-edge,1.18+edge,p.y));
}
`;
