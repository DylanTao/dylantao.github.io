fn line(p:vec3f,n:vec3f,a:vec3f,b:vec3f)->f32{
 let first=a-p; let last=b-p;
 var u=first; var v=last;
 var x=dot(n,u); var y=dot(n,v);
 if(max(x,y)<=0.){return 0.;}
 let d=b-a;
 var fraction=1.;
 if(x<0.||y<0.){
  let cut=(y*u-x*v)/(y-x);
  if(x<0.){u=cut;fraction=y/(y-x);x=0.;}
  else{v=cut;fraction=x/(x-y);y=0.;}
 }
 let q0=length(u); let q1=length(v);
 let c=dot(u,v); var denom=q0*q1+c;
 if(c<0.){
  let cp=cross(first,d)*fraction;
  denom=dot(cp,cp)/(q0*q1-c);
 }
 if(min(q0,q1)<=0.||denom<=0.){return 0.;}
 return fraction*length(d)*(x/q0+y/q1)/denom;
}
