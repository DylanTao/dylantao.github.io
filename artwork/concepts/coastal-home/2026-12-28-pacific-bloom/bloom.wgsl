// Bloom on a linear RGBA16F image. UVs and kernel offsets refer to
// the destination of this pass, including the half-resolution bright pass.
struct Params {
  invSize: vec2f,
  axis: vec2f,
  threshold: f32,
  transition: f32,
  radius: f32,
  strength: f32,
  weights: array<vec4f, 3>,
}
@group(0) @binding(0) var linear: sampler;
@group(0) @binding(1) var<uniform> p: Params;
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var b: texture_2d<f32>;
@group(0) @binding(4) var c: texture_2d<f32>;
@group(0) @binding(5) var d: texture_2d<f32>;
@group(0) @binding(6) var e: texture_2d<f32>;

@vertex fn cover(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(select(-1., 3., i == 1u), select(-1., 3., i == 2u), 0., 1.);
}

@fragment fn bright(@builtin(position) xy: vec4f) -> @location(0) vec4f {
  let colour = textureSample(src, linear, xy.xy * p.invSize);
  let luminance = dot(colour.rgb, vec3f(.299, .587, .114));
  return colour * smoothstep(p.threshold, p.threshold + p.transition, luminance);
}

override taps: u32 = 3u;

@fragment fn blur(@builtin(position) xy: vec4f) -> @location(0) vec4f {
  let uv = xy.xy * p.invSize;
  var mass = p.weights[0].x;
  var rgb = textureSampleLevel(src, linear, uv, 0.).rgb * mass;
  for (var k = 1u; k < taps; k++) {
    let step = p.axis * p.invSize * f32(k);
    let weight = p.weights[k / 4u][k % 4u];
    let a = textureSampleLevel(src, linear, uv + step, 0.).rgb;
    let z = textureSampleLevel(src, linear, uv - step, 0.).rgb;
    rgb += (a + z) * weight;
    mass += 2. * weight;
  }
  return vec4f(rgb / mass, 1.);
}

fn contribution(f: f32) -> f32 {
  return mix(f, 1.2 - f, p.radius);
}

@fragment fn combine(@builtin(position) xy: vec4f) -> @location(0) vec4f {
  let uv = xy.xy * p.invSize;
  return p.strength * (
    contribution(1.) * textureSample(src, linear, uv) +
    contribution(.8) * textureSample(b, linear, uv) +
    contribution(.6) * textureSample(c, linear, uv) +
    contribution(.4) * textureSample(d, linear, uv) +
    contribution(.2) * textureSample(e, linear, uv)
  );
}

// Set both blend equations to source-alpha times source plus destination.
@fragment fn add(@builtin(position) xy: vec4f) -> @location(0) vec4f {
  return textureSample(src, linear, xy.xy * p.invSize);
}
