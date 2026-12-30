fn cubeDir(p:vec2u,size:u32,border:f32)->vec3f{
 let face=p.x/size+3u*(p.y/size);
 let uv=(vec2f(p%vec2u(size))+.5-border)*2./(f32(size)-2.*border)-1.;
 switch(face){
 case 0u:{return vec3f(1.,uv.y,uv.x);}
 case 1u:{return vec3f(-uv.x,1.,-uv.y);}
 case 2u:{return vec3f(-uv.x,uv.y,1.);}
 case 3u:{return vec3f(-1.,uv.y,-uv.x);}
 case 4u:{return vec3f(-uv.x,-1.,uv.y);}
 default:{return vec3f(uv,-1.);}
 }
}
