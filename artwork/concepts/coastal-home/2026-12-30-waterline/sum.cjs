// Independently test the final accumulation after matching the wave direction and phase.
function sum(source) {
  const before = "f.displacement += a*weight*vec3f(q*d.x*c,s,q*d.y*c);";
  if (source.split(before).length !== 2) throw Error("Unexpected displacement accumulation");
  return source.replace(before, "f.displacement = fma(vec3f(a*weight),vec3f(q*d.x*c,s,q*d.y*c),f.displacement);");
}
module.exports = { sum };
