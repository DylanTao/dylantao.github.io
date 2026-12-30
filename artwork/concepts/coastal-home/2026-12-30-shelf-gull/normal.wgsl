fn posedNormal(n:vec3f,id:u32,d:Draw)->vec3f{
 if(d.energy.w>=0.){return n;}
 let mat=u32(-1.-d.energy.w);
 let a=u32(d.energy.y)+3u*id;
 let j=vec4u(detail[a+1u]);
 let w=detail[a+2u];
 var skin=w.x*palette(mat+8u+4u*j.x);
 skin+=w.y*palette(mat+8u+4u*j.y);
 skin+=w.z*palette(mat+8u+4u*j.z);
 skin+=w.w*palette(mat+8u+4u*j.w);
 return (palette(mat+4u)*skin*palette(mat)*vec4f(n,0.)).xyz;
}
