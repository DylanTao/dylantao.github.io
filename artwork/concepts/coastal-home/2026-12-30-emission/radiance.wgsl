struct Draw {
 view:mat4x4f,
 model:mat4x4f,
 energy:vec4f
};
struct Scene {
 projection:mat4x4f,
 fog:vec4f
};
@group(0) @binding(0) var<storage,read> packet:array<Draw>;
@group(0) @binding(1) var<uniform> scene:Scene;

struct Out {
 @builtin(position) position:vec4f,
 @location(0) depth:f32,
 @location(1) @interpolate(flat) energy:vec4f
};
@vertex fn vs(@location(0) xyz:vec3f,@builtin(instance_index) id:u32)->Out{
 let item=packet[id];
 let v=item.view*(item.model*vec4f(xyz,1.));
 let q=scene.projection*v;
 return Out(vec4f(q.xy,(q.z+q.w)*0.5,q.w),-v.z,item.energy);
}
@fragment fn fs(incoming:Out)->@location(0) vec4f{
 if(incoming.energy.a==0.){return vec4f(0.);}
 var gain=1.;
 if(scene.fog.w>0.){
   if(scene.fog.z>0.){
     let distance=incoming.depth*scene.fog.z;
     gain=exp(-distance*distance);
   }else{
     gain=1.-smoothstep(scene.fog.x,scene.fog.y,incoming.depth);
   }
 }
 return vec4f(incoming.energy.rgb*gain,1.);
}
