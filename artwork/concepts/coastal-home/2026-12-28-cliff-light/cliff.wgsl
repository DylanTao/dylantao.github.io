// Lambert diffuse terms used by Three r164. display() comes from ../2026-12-28-pacific-display/display.wgsl.
struct Scene {
  view: mat4x4f, projection: mat4x4f, sun: vec4f, light: vec4f, up: vec4f, sky: vec4f, ground: vec4f,
  exposure: f32, lift: f32,
}
@group(0) @binding(0) var<uniform> options: Scene;
struct Vertex {
  @builtin(position) pos: vec4f,
  @location(0) normal: vec3f,
  @location(1) albedo: vec3f,
}
@vertex fn cliff(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) color: vec3f) -> Vertex {
  let p = options.projection * (options.view * vec4f(position,1));
  let n = normalize((options.view * vec4f(normal,0)).xyz);
  return Vertex(vec4f(p.xy, .5 * (p.z+p.w), p.w), n, color);
}
@fragment fn sandstone(v: Vertex, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let n = normalize(v.normal) * select(-1.,1.,front);
  let cosine = saturate(dot(n,options.sun.xyz));
  let diffuse = v.albedo * 0.3183098861837907;
  let ambient = mix(options.ground.xyz, options.sky.xyz, .5*dot(n,options.up.xyz)+.5);
  return vec4f(display(cosine*options.light.xyz*diffuse + ambient*diffuse),1.);
}
