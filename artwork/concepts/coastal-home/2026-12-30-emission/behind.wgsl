struct Draw {
 view:mat4x4f,
 model:mat4x4f,
 energy:vec4f,
 tint:vec4f,
 optical:vec4f,
 trans:vec4f,
 spec:vec4f,
};
struct Scene {
 projection:mat4x4f,
 fog:vec4f,
 view:mat4x4f,
 eye:vec4f
};
@group(0) @binding(0) var<storage,read> packet:array<Draw>;
@group(0) @binding(1) var<uniform> scene:Scene;
@group(0) @binding(2) var glass:texture_2d<f32>;
@group(0) @binding(3) var lin:sampler;
struct Out {
 @builtin(position) position:vec4f,
 @location(0) depth:f32,
 @location(1) @interpolate(flat) id:u32,
 @location(2) xyz:vec3f,
 @location(3) normal:vec3f
};
@vertex fn vs(@location(0) xyz:vec3f,@location(1) normal:vec3f,@builtin(instance_index) id:u32)->Out{
 let item=packet[id];
 let v=item.view*(item.model*vec4f(xyz,1.));
 let q=scene.projection*v;
 let reversed=normalize((item.view*vec4f(-normal,0.)).xyz);
 return Out(vec4f(q.x,-q.y,(q.z+q.w)*0.5,q.w),-v.z,id,xyz,reversed);
}
// BICUBIC
@fragment fn fs(incoming:Out)->@location(0) vec4f{
 let eyeNormal=normalize(incoming.normal);
 let spread=max(abs(dpdx(eyeNormal)),abs(dpdy(eyeNormal)));
 let geo=max(spread.x,max(spread.y,spread.z));
 let item=packet[incoming.id];
 var gain=1.;
 if(scene.fog.w>0.){
   if(scene.fog.z>0.){
     let distance=incoming.depth*scene.fog.z;
     gain=exp(-distance*distance);
   }else{
     gain=1.-smoothstep(scene.fog.x,scene.fog.y,incoming.depth);
   }
 }
 if(item.trans.x==0.){
   return vec4f(item.energy.rgb*gain,item.energy.a);
 }
 let v=normalize(scene.eye.xyz-incoming.xyz);
 let n=normalize((vec4f(eyeNormal,0.)*scene.view).xyz);
 let ior=item.trans.y;
 let rough=min(1.,max(.0525,item.trans.z)+geo);
 let ray=normalize(refract(-v,normalize(n),1./ior))*item.trans.w;
 let projected=scene.projection*scene.view*vec4f(incoming.xyz+ray,1.);
 let uv=(projected.xy/projected.w+1.)*0.5;
 // TRANSMISSION
 return vec4f((1.-F)*(tint*light.rgb)*item.trans.x*gain,1.);
}
