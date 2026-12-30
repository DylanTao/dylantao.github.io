@vertex fn vs(@location(0) xyz:vec3f,@builtin(instance_index) id:u32,@builtin(vertex_index) vid:u32)->Out{
 let d=packet[id];
 let v=d.view*(d.model*vec4f(xyz,1.));
 let q=scene.projection*v;
 var color=vec3f(1.);
 var world=xyz;var n=vec3f(0.,1.,0.);
 if(d.energy.a>0.){
  let ix=u32(d.energy.x)-1u;
  let pointer=u32(d.energy.y)+2u*vid;
  n=normalValues[ix]*detail[pointer].xyz;
  color=detail[pointer+1u].xyz;
  world=(transforms[ix]*vec4f(xyz,1.)).xyz;
 }
 return Out(vec4f(q.xy,(q.z+q.w)*0.5,q.w),color,world,-v.xyz,n,d.energy.rgb);
}
@fragment fn fs(incoming:Out,@builtin(front_facing) facing:bool)->@location(0) vec4f{
 if(incoming.direct.x==0.){return vec4f(0.);}
 let orient=select(-1.,1.,facing);
 let surface=normalize(incoming.normal)*orient;
 let index=u32(incoming.direct.x)-1u;
 let light=shadeSurface(incoming.point,incoming.toEye,surface,incoming.paint,index);
 let emission=select(vec3f(0.),energy.rgb,materialKind[index]==3u);
 return vec4f(light+emission,1.);
}
