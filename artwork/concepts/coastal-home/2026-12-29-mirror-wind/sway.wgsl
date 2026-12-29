// The same two gust fronts as the water port in 2026-12-29-wave-port/waves.wgsl.
// Lowbias32 by Chris Wellons. Preserve the integer overflow in the wind shader.
fn hash(x: u32) -> u32 {
  let a = (x ^ (x >> 16u)) * 0x7feb352du;
  let b = (a ^ (a >> 15u)) * 0x846ca68bu;
  return b ^ (b >> 16u);
}
fn unit(x: u32) -> f32 { return f32(hash(x)) * 2.3283064365386963e-10; }
fn gust(psi: f32, xi: f32) -> f32 {
  let cell = floor(psi / CELL);
  var sum = 0.;
  for (var j = 0; j < 2; j++) {
    let n = cell - f32(j);
    let id = u32(i32(n) + 65536) * 3u;
    let u = psi - (n + .8 * unit(id + 2u)) * CELL;
    let shape = smoothstep(0., RISE, u) * exp(-max(0., u - RISE) / DECAY) * (1. - smoothstep(CUT0, CUT1, u));
    let h = unit(id + 1u);
    let strength = step(PRESENCE, h) * (.35 + .65 * smoothstep(PRESENCE, 1., h));
    sum += strength * (.65 + .35 * cos(FREQ * xi + TAU * unit(id + 3u))) * shape;
  }
  return BASE + AMP * sum;
}

// plant-motion.mjs. Wind delay varies by species. Lean shortens the
// vertical reach of the stem, keeping the arc close to its original length.
fn sway(p: vec3f, plant: vec4f, wind: vec4f, clock: f32) -> vec3f {
  let d = wind.xy;
  let across = vec2f(-d.y, d.x);
  let psi = clock - dot(p.xz, d) / max(wind.w, .5);
  let omega = plant.y;
  let speed = wind.z * gust(psi - 2. / omega, dot(p.xz, across));
  let push = plant.x * pow(max(speed, 0.), DRAG);
  let rock = .3 * sin(omega * psi + 1.3 * sin(dot(p.xz, vec2f(.23, -.41))));
  let veer = VEER * (.6 * sin(ROCK37 * psi + 1.3) + .4 * sin(ROCK13 * psi + 4.1));
  var lean = push * ((1. + rock) * d + veer * across);
  let phase = dot(p.xz, vec2f(3.1, 2.3));
  lean += plant.z * smoothstep(.6, 6., speed) * vec2f(sin(clock * 17. + phase), cos(clock * 13. + 1.3 * phase));
  let reach = length(lean);
  let limit = .35 * plant.w;
  if (reach > limit) { lean *= limit / reach; }
  return vec3f(lean.x, -dot(lean, lean) / (2. * plant.w), lean.y);
}
