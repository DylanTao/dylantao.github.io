// Live foundation geometry, material and light constants. Use bottom-left
// source rows directly. Flipping clip Y also preserves the signs of dpdy.
struct Light { position:vec4f, colour:vec4f }
struct Params {
 model:mat4x4f, mv:mat4x4f, proj:mat4x4f, norm:mat3x3f,
 diffuse:vec4f, flags:vec4f, fog:vec4f, sun:vec4f, spot:vec4f,
 penumbra:vec4f, lights:array<Light,8>
}
@group(0) @binding(0) var<uniform> u:Params;

struct Vary {
 @builtin(position) clip:vec4f,
 @location(0) color:vec3f,
 @location(1) world:vec3f,
 @location(2) normal:vec3f,
 @location(3) eye:vec3f,
 @location(4) shadowCoord:vec4f,
}
@vertex fn vs(@location(0) pos:vec3f,@location(1) normal:vec3f,@location(2) rgb:vec3f)->Vary{
 let v=vec4f(pos,1.);
 let eye=u.mv*v;
 let q=u.proj*eye;
 let world=u.model*v;
 let norm=u.norm*normal;
 let coord=scene.shadow*(world+vec4f(worldDirection(norm)*scene.settings.x,0.));
 return Vary(vec4f(q.x,-q.y,.5*(q.z+q.w),q.w),rgb,world.xyz,normalize(norm),eye.xyz,coord);
}
fn hash31(pos:vec3f)->f32{
 var p=fract(pos*.1031);
 p+=vec3f(dot(p,p.yzx+33.33));
 return fract((p.x+p.y)*p.z);
}
fn grainNoise(p:vec3f)->f32{
 let i=floor(p);
 var f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash31(i),hash31(i+vec3f(1,0,0)),f.x),
                mix(hash31(i+vec3f(0,1,0)),hash31(i+vec3f(1,1,0)),f.x),f.y),
            mix(mix(hash31(i+vec3f(0,0,1)),hash31(i+vec3f(1,0,1)),f.x),
                mix(hash31(i+vec3f(0,1,1)),hash31(i+vec3f(1,1,1)),f.x),f.y),f.z);
}
fn stoneNoise(p:vec3f)->f32{
 // The host checks that surfaceOctaves is three for every replayed draw.
 return grainNoise(p)*.57+grainNoise(p*2.03)*.28+grainNoise(p*4.17)*.15;
}
fn sandHash(p:vec2f)->vec2f{
 var q=fract(p.xyx*vec3f(.1031,.1030,.0973));
 q+=vec3f(dot(q,q.yzx+33.33));
 return fract((q.xx+q.yz)*q.zy);
}
fn sandCells(x:vec2f)->vec2f{
 let n=floor(x); let f=fract(x);
 var a=8.; var b=8.;
 for(var j=-1;j<=1;j++){
  for(var i=-1;i<=1;i++){
   let h=vec2f(f32(i),f32(j));
   let r=h+sandHash(n+h)-f;
   let d=dot(r,r);
   if(d<a){b=a;a=d;}else if(d<b){b=d;}
  }
 }
 return sqrt(vec2f(a,b));
}
struct Material { diffuse:vec3f, normal:vec3f, roughness:f32 }
fn sandstone(v:Vary,front:bool)->Material{
 let p=v.world; let soil=u.flags.x; let shell=u.flags.y;
 var c=u.diffuse.rgb*v.color;
 let detail=stoneNoise(p*3.2);
 let layers=stoneNoise(vec3f(p.x*.45,p.y*9.+detail*1.8,p.z*.45));
 let erosion=stoneNoise(vec3f(p.x*2.,p.y*.30,p.z*2.));
 let pigment=.89+.10*detail+.07*layers;
 let flatNormal=normalize(cross(dpdx(p),dpdy(p)));
 let up=abs(flatNormal.y); let foot=max(length(dpdx(p)),length(dpdy(p)));
 var bed=(p.y+.2*stoneNoise(vec3f(p.x*.18,3.1,p.z*.18))-.05*detail)/.26;
 bed+=.27*sin(bed*1.9+1.3)+.095*sin(bed*4.1);
 let distanceBed=abs(fract(bed+.5)-.5);
 let width=max(foot/.26,fwidth(bed));
 var show=0.;
 if(up<.92){show=smoothstep(.45,.75,stoneNoise(vec3f(p.x*.46,floor(bed+.5)*2.3,p.z*.38)));}
 let steep=1.-smoothstep(.6,.92,up);
 let resolved=1.-smoothstep(.075,.39,width);
 let line=(1.-smoothstep(.025+.35*width,.22+.70*width,distanceBed))*resolved*steep*(.12+.88*show);
 let phase=bed*16.+8.*erosion+1.3*detail;
 let lamina=.5*cos(phase)*smoothstep(.48,.70,layers)*show*steep*(1.-smoothstep(.6,2.6,fwidth(phase)));
 var stain=0.;
 if(up<.92){stain=stoneNoise(vec3f(p.x*.12,floor(bed)*1.37,p.z*.12));}
 let face=smoothstep(0.,max(.14,1.5*width),distanceBed)*steep*resolved;
 let iron=(smoothstep(.31,.7,stain)-.5)*face;
 let side=select(p.xy,p.zy,abs(flatNormal.x)>abs(flatNormal.z));
 var zone=0.;
 if(up<.75&&foot<.045){zone=smoothstep(.6,.74,stoneNoise(vec3f(p.x*.17,p.y*.23,p.z*.17)))*(1.-smoothstep(.35,.75,up));}
 var pit=0.;
 let fade=1.-smoothstep(.012,.045,foot);
 if(zone*fade>0.){
  let cells=sandCells(side*vec2f(5.2,8.3)+vec2f(.9*erosion,1.4*detail));
  pit=(1.-smoothstep(.09,.47,cells.x))*smoothstep(.035,.38,cells.y-cells.x)*zone*fade;
 }
 var varnish=0.;
 if(up<.8){varnish=smoothstep(.6,.86,stoneNoise(vec3f(p.x*1.4,p.y*.06,p.z*1.4)))*(1.-smoothstep(.3,.8,up));}
 c*=vec3f(pigment*(1.-.22*line+.036*lamina)*(1.-.15*pit));
 c=mix(c,c*vec3f(1.06,.96,.84),smoothstep(.5,.85,erosion)*.18);
 c*=1.-vec3f(.13,.24,.34)*iron;
 c=mix(c,c*vec3f(.72,.68,.64),varnish*.45);
 let shelf=soil*steep*smoothstep(5.7,6.7,p.y)*(1.-smoothstep(.12,1.4,abs(p.z-16.1)));
 let ash=1.-smoothstep(.08,.32,foot);
 if(shelf*ash>0.){
  let level=p.y+.135*erosion+.05*detail;
  let seam=grainNoise(vec3f(p.x*.38,level*2.85,p.z*.4))-.5;
  c*=vec3f(1.+shelf*ash*(.85*seam+.24*(layers-.5)-.11*iron));
 }
 let ground=smoothstep(.72,.92,flatNormal.y)*smoothstep(4.5,5.5,p.y)*soil;
 let cover=grainNoise(vec3f(p.x*.6,7.7,p.z*.6));
 var shoots=0.;
 if(ground>0.){shoots=(grainNoise(vec3f(p.x*13.+p.z*5.,p.y*8.,p.z*6.))-.5)*(1.-smoothstep(.018,.080,foot));}
 let grass=smoothstep(.36,.68,cover*.56+erosion*.31+detail*.13+.40*shoots);
 let earth=vec3f(.38,.255,.136)*(.76+.48*detail);
 let straw=mix(vec3f(.205,.205,.086),vec3f(.44,.36,.144),smoothstep(.28,.75,detail+.46*shoots));
 c=mix(c,mix(earth,straw,grass)*(1.+.31*shoots),ground*.80);
 let soffit=smoothstep(.72,.92,-flatNormal.y)*soil;
 let bluff=1.-smoothstep(.60,.72,up);
 let mineral=mat3x3f(2.,14.,-5.,-10.,5.,10.,11.,2.,10.)*(1./15.);
 let gp=select(p*95.,mineral*(p*vec3f(51.,72.,51.)),up<.72);
 var grain=0.;
 if(foot<.016){grain=grainNoise(gp)-.5;}
 let grit=.42*grain*(1.-smoothstep(.004,.012,foot));
 let rock=bluff*soil*grain*(1.-smoothstep(.005,.016,foot))*(.56+.55*show+.38*zone);
 c*=vec3f(1.+ground*grit+.195*rock+soffit*(.75*grit+.12*(layers-.5)+.08*(detail-.5)));
 let wet=1.-smoothstep(-6.55,-6.1,p.y+.15*(detail-.5));
 let algae=1.-smoothstep(0.,.22,abs(p.y+6.95+.1*(detail-.5)));
 var shellBits=0.;
 if(p.y> -6.95&&p.y< -6.15&&foot<.012){
  shellBits=shell*step(.82,grainNoise(p*58.))*smoothstep(-6.95,-6.7,p.y)*(1.-smoothstep(-6.4,-6.15,p.y))*(1.-smoothstep(.004,.012,foot));
 }
 c*=vec3f(1.-.38*wet);
 c=mix(c,vec3f(.12,.14,.06),algae*.55);
 c=mix(c,vec3f(.62,.6,.55),shellBits*.7);
 let sandHeight= -.012*iron-.006*pit-.009*line+.0009*lamina+.002*shellBits+ground*(.006*shoots+.00085*grit)+.00087*rock+.00060*soffit*grit;
 let film=wet*(1.-smoothstep(-7.04,-6.35,p.y+.13*(detail-.5)));
 let base=normalize(v.normal)*select(-1.,1.,front);
 let height=(1.-smoothstep(.025,.12,foot))*stoneNoise(p*3.)*.022+sandHeight;
 let dx=dpdx(v.eye); let dy=dpdy(v.eye);
 let xs=max(length(dx),1e-10); let ys=max(length(dy),1e-10);
 let r1=cross(dy/ys,base); let r2=cross(base,dx/xs);
 let det=dot(dx/xs,r1);
 let gradient=sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2);
 let bump=abs(det)*base-gradient;
 let n=select(base,normalize(bump),dot(bump,bump)>1e-12);
 let dxy=max(abs(dpdx(base)),abs(dpdy(base)));
 let rough=mix(u.diffuse.w,mix(.32,.51,erosion),film);
 return Material(c,n,min(1.,max(rough,.0525)+max(max(dxy.x,dxy.y),dxy.z)));
}