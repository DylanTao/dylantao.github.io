// Linear input from the half-float beauty, air and bloom passes.
// Three r164 ACES fit and sRGB curve, with the site's existing shadow lift.
struct Settings { exposure: f32, lift: f32 }
@group(0) @binding(0) var frame: texture_2d<f32>;
@group(0) @binding(1) var<uniform> options: Settings;

@vertex fn cover(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let x = select(-1.0,3.0,i==1u);
  let y = select(-1.0,3.0,i==2u);
  return vec4f(x,y,0,1);
}
fn display(c: vec3f) -> vec3f {
  let input = mat3x3f(vec3f(.59719,.076,.02840),vec3f(.35458,.90834,.13383),vec3f(.04823,.01566,.83777));
  let output = mat3x3f(vec3f(1.60475,-.10208,-.00327),vec3f(-.53108,1.10813,-.07276),vec3f(-.07367,-.00605,1.07602));
  let v = input * (c * (options.exposure / .6));
  let fit = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081);
  let mapped = saturate(output * fit);
  let light = dot(mapped,vec3f(.2126,.7152,.0722));
  let shade = max(0.,1. - light*3.);
  let color = mapped * (1. + options.lift * shade * shade / (1. + 14. * light));
  return select(pow(color, vec3f(.41666)) * 1.055 - .055, color * 12.92, color <= vec3f(.0031308));
}
@fragment fn pixel(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let pixel = textureLoad(frame,vec2i(p.xy),0);
  return vec4f(display(pixel.rgb),pixel.a);
}
