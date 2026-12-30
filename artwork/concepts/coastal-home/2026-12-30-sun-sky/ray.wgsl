struct Corner {@builtin(position) clip:vec4f,@location(0) d:vec3f}
@vertex fn plane(@location(0) p:vec2f,@location(1) st:vec2f,@location(2) f:f32)->Corner{
 return Corner(vec4f(p.x,-p.y,0.,1.),cubeDir(u32(f),2.*st-1.));
}
fn cubeDir(face:u32,uv:vec2f)->vec3f{
 switch(face){
 case 0u:{return vec3f(1.,uv.y,uv.x);}
 case 1u:{return vec3f(-uv.x,1.,-uv.y);}
 case 2u:{return vec3f(-uv.x,uv.y,1.);}
 case 3u:{return vec3f(-1.,uv.y,-uv.x);}
 case 4u:{return vec3f(-uv.x,-1.,uv.y);}
 default:{return vec3f(uv,-1.);}
 }
}
