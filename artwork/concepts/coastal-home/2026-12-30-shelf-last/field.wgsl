@group(0) @binding(8) var<storage,read> detail:array<vec4f>;
@group(0) @binding(9) var<storage,read> field:array<vec4f>;
fn cellMoment(i:u32,cell:vec2i)->vec2f{
 var c=cell;
 if(c.x<0||c.x>=8){c.x=select(15-c.x,-1-c.x,c.x<0);c.y=7-c.y;}
 if(c.y<0||c.y>=8){c.y=select(15-c.y,-1-c.y,c.y<0);c.x=7-c.x;}
 return field[640u+64u*i+u32(c.x+8*c.y)].xy;
}
fn ambient(p:vec3f,n:vec3f,i:u32)->vec3f{
 let outer=max(max(limitsLo[i]-p,p-limitsHi[i]),vec3f(0.));
 let coverage=1.-smoothstep(0.,.25,max(outer.x,max(outer.y,outer.z)));
 let fallbackValue=max(vec3f(0.),fallback[0]+fallback[1]*n.x+fallback[2]*n.y+fallback[3]*n.z);
 if(i==0u||coverage<=0.){return fallbackValue;}
 let f=clamp((p-limitsLo[i])/(limitsHi[i]-limitsLo[i])*2.-vec3f(.5),vec3f(0.),vec3f(1.));
 var result=vec3f(0.);
 var total=0.;
 for(var k=0u;k<8u;k++){
  let j=select(56u,80u,i==3u)+k;
  let source=field[j];
  if(source.w<.5){continue;}
  let corner=vec3u(k&1u,(k>>1u)&1u,k>>2u);
  let weights=select(vec3f(1.)-f,f,corner==vec3u(1u));
  var w=weights.x*weights.y*weights.z;
  if(w<=0.){continue;}
  let off=p+n*.035-source.xyz;
  let dist=length(off);
  let d=off/max(dist,1e-8);
  let v=d/max(dot(abs(d),vec3f(1.)),1e-8);
  let uv=select(v.xy,(vec2f(1.)-abs(v.yx))*select(vec2f(1.),vec2f(-1.),v.xy<vec2f(0.)),v.z<0.);
  let cell=(uv*.5+vec2f(.5))*8.-vec2f(.5);
  let b=vec2i(floor(cell));
  let a=fract(cell);
  let m=mix(mix(cellMoment(j,b),cellMoment(j,b+vec2i(1,0)),a.x),mix(cellMoment(j,b+vec2i(0,1)),cellMoment(j,b+vec2i(1)),a.x),a.y);
  let variance=max(.0001,m.y-m.x*m.x);
  let excess=max(0.,dist-m.x);
  let vis=variance/(variance+excess*excess);
  let side=max(.05,(dot(n,-d)+1.)*.5);
  w*=vis*vis*vis*side*side;
  let idx=128u+j*4u;
  let value=field[idx]+field[idx+1u]*n.x+field[idx+2u]*n.y+field[idx+3u]*n.z;
  result+=max(value.xyz,vec3f(0.))*w;
  total+=w;
 }
 return mix(fallbackValue,result/max(1e-6,total),coverage);
}
fn linenTerms(p:vec3f,eye:vec3f,normal:vec3f)->vec4f{
 let width=max(length(dpdx(p)),length(dpdy(p)));
 let weave=sin(p.x*590.)*sin(p.z*590.+p.y*590.);
 let k=width*590.;
 let pigment=.90+.07*weave*exp(-.5*k*k)+.10*grain(p*95.);
 let height=(1.-smoothstep(.025,.12,width))*grain(p*140.)*.0004;
 var x=dpdx(-eye);
 var y=dpdy(-eye);
 let xs=max(length(x),1e-10);
 let ys=max(length(y),1e-10);
 x/=xs;y/=ys;
 let r1=cross(y,normal);
 let r2=cross(normal,x);
 let det=dot(x,r1);
 let grad=sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2);
 let bump=abs(det)*normal-grad;
 let norm=select(normal,bump*inverseSqrt(dot(bump,bump)),dot(bump,bump)>1e-12);
 return vec4f(norm,pigment);
}
