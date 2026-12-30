// Port of the live pool film, including the slope's screen-space bandwidth.
struct Material {diffuse:vec3f, normal:vec3f, roughness:f32, spec:vec3f, alpha:f32}
struct Basins {west:vec4f, east:vec4f}
@group(0) @binding(8) var poolDepth:texture_2d<f32>;
@group(0) @binding(9) var<uniform> pool:Basins;
@group(0) @binding(10) var baseZ:texture_2d<u32>;

fn film(v:Vary, front:bool)->Material{
 let p=v.world.xz;
 let west=distance(p,pool.west.xy)<distance(p,pool.east.xy);
 let rim=select(pool.east,pool.west,west);
 let offset=p-rim.xy;
 let uvBed=offset/(rim.zw-.06);
 let bed=textureSampleLevel(poolDepth,linear,.5+.5*uvBed,0.).rg;
 let depth=.255*select(bed.g,bed.r,west);
 let t=u.flags.x;
 let wind=offset+.026*sin(offset.yx*vec2f(12.,9.)+t*.82)+.015*sin((offset.xy+offset.yx)*17.-t*1.7);
 let a=vec4f(dot(wind,vec2f(6.,26.)),dot(wind,vec2f(-9.,41.)),dot(wind,vec2f(16.,57.)),dot(wind,vec2f(-22.,-13.)))-t*vec4f(4.,6.4,8.1,3.7);
 let b=vec4f(dot(wind,vec2f(41.,28.)),dot(wind,vec2f(38.,168.)),dot(wind,vec2f(67.,-39.)),dot(wind,vec2f(-51.,187.)))-t*vec4f(8.,12.,10.,12.8);
 let wa=cos(a)*(1.-smoothstep(vec4f(.35),vec4f(2.45),fwidth(a)));
 let wb=cos(b)*(1.-smoothstep(vec4f(.35),vec4f(2.45),fwidth(b)));
 let slope=vec2f(dot(wa,vec4f(.14,-.10,.09,-.24)),dot(wa,vec4f(.6,.48,.31,-.14)))+
           vec2f(dot(wb,vec4f(.17,.06,.12,-.04)),dot(wb,vec4f(.13,.27,-.09,.21)));
 let coverage=smoothstep(.0,.031,depth+.0012*slope.y);
 let plain=normalize(v.normal)*select(-1.,1.,front);
 let n=normalize(plain+(scene.view*vec4f(.09*slope.x,0.,.09*slope.y,0.)).xyz);
 let skim=pow(1.-saturate(dot(n,normalize(-v.eye))),4.);
 let glint=smoothstep(1.,1.58,slope.y+.85*slope.x);
 let alpha=clamp(.048+.698*coverage+.38*skim+.032*slope.y,0.,.97);
 let albedo=u.diffuse.rgb*v.color*(1.+.2*coverage*slope.y)+vec3f(.82,.97,1.)*coverage*(.21*glint+.11*skim);
 let dxy=max(abs(dpdx(plain)),abs(dpdy(plain)));
 let rough=min(max(u.diffuse.a,.0525)+max(max(dxy.x,dxy.y),dxy.z),1.);
 return Material(albedo,n,rough,vec3f(.04),alpha);
}
