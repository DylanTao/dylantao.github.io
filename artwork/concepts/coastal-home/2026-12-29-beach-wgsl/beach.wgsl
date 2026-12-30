// Port of the *last* colour and roughness assignments of the beach program.
fn beach(v:Vary,front:bool)->Material{
 let p=v.world;
 let detail=stoneNoise(p*3.2);
 let pores=grainNoise(p*95.);
 let wet=1.-smoothstep(-7.30,-7.03,p.y+(detail-.5)*.045);
 var c=mix(vec3f(.76,.64,.45),vec3f(.43,.37,.27),wet);
 c*=vec3f(.92+.08*detail+.025*pores);
 let foot=max(length(dpdx(p)),length(dpdy(p)));
 var relief=.0005;
 if(u.flags.x>.5){
  let loose=smoothstep(-7.05,-6.79,p.y+.045*(detail-.5))*(1.-smoothstep(.035,.14,foot));
  if(loose>0.){
   let bank=mat2x2f(.947,.321,-.321,.947)*p.xz;
   let sweep=grainNoise(vec3f(bank*vec2f(1.4,6.2)+detail*.9,2.1))-.5;
   let trail=(grainNoise(vec3f(bank*vec2f(7.7,27.)+sweep*.88,4.9))-.5)*(1.-smoothstep(.009,.042,foot));
   let grit=(pores-.5)*(1.-smoothstep(.003,.019,foot));
   let drift=(detail-.5)*.38+sweep*.245+trail*.27;
   let shell=smoothstep(.245,.43,grit+.21*trail);
   let deposit=c*vec3f(1.28,1.,.78)*(1.+drift+.52*grit)+vec3f(.27,.23,.19)*shell;
   c=mix(c,min(vec3f(.99),deposit),loose);
   relief+=loose*(drift*.012+grit*.0013);
  }
 }else{
  relief=stoneNoise(p*32.)*.001;
 }
 let base=normalize(v.normal)*select(-1.,1.,front);
 let height=(1.-smoothstep(.025,.12,foot))*relief;
 let dx=dpdx(v.eye); let dy=dpdy(v.eye);
 let xs=max(length(dx),1e-10); let ys=max(length(dy),1e-10);
 let r1=cross(dy/ys,base); let r2=cross(base,dx/xs);
 let det=dot(dx/xs,r1);
 let gradient=sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2);
 let bump=abs(det)*base-gradient;
 let n=select(base,normalize(bump),dot(bump,bump)>1e-12);
 let dxy=max(abs(dpdx(base)),abs(dpdy(base)));
 let rough=mix(.96,.34,1.-smoothstep(-7.30,-7.03,p.y));
 return Material(c,n,min(1.,max(rough,.0525)+max(max(dxy.x,dxy.y),dxy.z)),vec3f(.04));
}
fn seaGlass(v:Vary,front:bool)->Material{
 let c=u.diffuse.rgb*v.color;
 let m=u.penumbra.z;
 let n=normalize(v.normal)*select(-1.,1.,front);
 let dxy=max(abs(dpdx(n)),abs(dpdy(n)));
 let rough=min(1.,max(u.diffuse.w,.0525)+max(max(dxy.x,dxy.y),dxy.z));
 return Material(c*(1.-m),n,rough,mix(vec3f(.04),c,m));
}
