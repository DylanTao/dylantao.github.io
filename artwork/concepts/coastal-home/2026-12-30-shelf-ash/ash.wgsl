@group(0) @binding(6) var<storage,read> ashNormal:array<f32>;
fn hash31(pos:vec3f)->f32{
 var p=fract(pos*.1031);
 p+=vec3f(dot(p,p.yzx+vec3f(33.33)));
 return fract((p.x+p.y)*p.z);
}
fn grain(p:vec3f)->f32{
 let i=floor(p);
 var f=fract(p);
 f=f*f*(vec3f(3.)-2.*f);
 return mix(mix(mix(hash31(i),hash31(i+vec3f(1,0,0)),f.x),
   mix(hash31(i+vec3f(0,1,0)),hash31(i+vec3f(1,1,0)),f.x),f.y),
   mix(mix(hash31(i+vec3f(0,0,1)),hash31(i+vec3f(1,0,1)),f.x),
   mix(hash31(i+vec3f(0,1,1)),hash31(i+vec3f(1,1,1)),f.x),f.y),f.z);
}
fn stone(p:vec3f)->f32{
 return grain(p)*.57+grain(p*2.03)*.28+grain(p*4.17)*.15;
}
fn ashTerms(p:vec3f,eye:vec3f,normal:vec3f)->vec4f{
 let warp=stone(p*vec3f(1.6,2.,.38));
 let growth=sin(p.x*115.+warp*23.+sin(p.z*.9)*1.2);
 let fibers=grain(p*vec3f(330.,180.,5.));
 let width=max(length(dpdx(p)),length(dpdy(p)));
 let fade=1.-smoothstep(.003,.025,width);
 let pigment=.86+.025*growth*fade+.07*fibers*fade+.08*warp;
 let height=(1.-smoothstep(.025,.12,width))*grain(p*vec3f(95.,24.,2.5))*.0007;
 var x=dpdx(-eye);
 var y=dpdy(-eye);
 let xs=max(length(x),1e-10);
 let ys=max(length(y),1e-10);
 x/=xs;
 y/=ys;
 let r1=cross(y,normal);
 let r2=cross(normal,x);
 let det=dot(x,r1);
 let grad=sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2);
 let bump=abs(det)*normal-grad;
 let norm=select(normal,bump*inverseSqrt(dot(bump,bump)),dot(bump,bump)>1e-12);
 return vec4f(norm,pigment);
}
