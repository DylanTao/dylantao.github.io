struct Ocean {
 mirror:mat4x4f,back:mat4x4f,eyeTime:vec4f,info:vec4f,
 camera:mat4x4f,fog:vec4f,params:vec4f
}
@group(0) @binding(0) var<uniform> ocean:Ocean;
struct Layer {
 hit:vec4f, world:vec4f, n:vec4f, field:vec4f, base:vec4f,
 terms:vec4f, irradiance:vec4f, shore:vec4f, dark:vec4f, lit:vec4f
}
struct Outputs { reflected:vec4f,lit:vec4f,composite:vec4f, layered:vec4f }
@group(0) @binding(4) var<storage,read> pixels:array<Layer>;
@group(0) @binding(5) var<storage,read_write> result:array<Outputs>;
const IOR=1.333;
const IOR2=1.776889;
// reflection functions inserted by driver
@compute @workgroup_size(64)
fn joined(@builtin(global_invocation_id) id:vec3u) {
 let i=id.x;
 if(i>=arrayLength(&pixels)){return;}
 let p=pixels[i];
 let waveZ=p.terms.w;let groundZ=p.irradiance.w;
 if(waveZ>=1.){result[i]=Outputs(vec4f(0.),vec4f(0.),vec4f(p.shore.rgb,groundZ),p.shore);return;}
 let reflection=mirror(p.hit,p.world.xyz,p.n.xyz,p.field.x,p.field.y,p.field.z,p.base.rgb,p.n.w,p.world.w);
 let colour=mix(reflection+p.terms.rgb,vec3f(.80,.84,.83)*p.irradiance.rgb,p.base.w*.83);
 let dist=-(ocean.camera*vec4f(p.world.xyz,1.)).z;
 var amount=smoothstep(ocean.params.x,ocean.params.y,dist);
 if(ocean.params.z>0.){let e=ocean.params.z*dist;amount=1.-exp(-e*e);}
 let fogged=mix(colour,ocean.fog.rgb,ocean.fog.w*amount);
 let visible=waveZ<=groundZ;
 result[i]=Outputs(vec4f(reflection,select(0.,1.,visible)),vec4f(colour,1.),
                   vec4f(select(p.shore.rgb,fogged,visible),min(waveZ,groundZ)),
                   vec4f(select(p.shore.rgb,p.dark.rgb+(p.lit.rgb-p.dark.rgb)*fogged,visible),1.));
}
