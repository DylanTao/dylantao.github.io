// Arithmetic model supported by the vertex comparison on the measured GPU.
function phase(source) {
  function edit(before, after) {
    if (source.split(before).length !== 2) throw Error("Unexpected Pacific expression: " + before);
    source = source.replace(before, after);
  }
  edit("vec2f(d.x*t.x+d.y*t.y, d.y*t.x-d.x*t.y)", "vec2f(fma(d.y,t.y,d.x*t.x), fma(d.y,t.x,-d.x*t.y))");
  edit("k*dot(d,p)-motion.y*ocean.eyeTime.w+motion.z", "fma(k,dot(d,p),-motion.y*ocean.eyeTime.w)+motion.z");
  return source;
}
module.exports = { phase };
