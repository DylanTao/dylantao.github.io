fn palette(index:u32)->mat4x4f {
 return mat4x4f(detail[index],detail[index+1u],detail[index+2u],detail[index+3u]);
}
fn posed(xyz:vec3f,id:u32,d:Draw)->vec3f {
 if(d.energy.w>=0.){return xyz;}
 let mat=u32(-1.-d.energy.w);
 let a=u32(d.energy.y)+3u*id;
 let vertex=palette(mat)*detail[a];
 let joint=vec4u(detail[a+1u]);
 let weight=detail[a+2u];
 var local=vec4f(0.);
 local+=palette(mat+8u+4u*joint.x)*vertex*weight.x;
 local+=palette(mat+8u+4u*joint.y)*vertex*weight.y;
 local+=palette(mat+8u+4u*joint.z)*vertex*weight.z;
 local+=palette(mat+8u+4u*joint.w)*vertex*weight.w;
 return (palette(mat+4u)*local).xyz;
}
