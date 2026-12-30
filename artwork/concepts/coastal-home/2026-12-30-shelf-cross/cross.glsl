float installationLine(vec3 p, vec3 n, vec3 a, vec3 b) {
  vec3 first = a-p, last = b-p;
  vec3 u = first, v = last;
  float x = dot(n,u), y = dot(n,v);
  if (max(x,y)<=0.) return 0.;
  vec3 d = b-a;
  float fraction = 1.;
  if (x<0. || y<0.) {
    vec3 cut = (y*u-x*v)/(y-x);
    if (x<0.) { u=cut; fraction=y/(y-x); x=0.; }
    else { v=cut; fraction=x/(x-y); y=0.; }
  }
  float q0=length(u), q1=length(v);
  float c=dot(u,v), denom=q0*q1+c;
  if (c<0.) {
    vec3 cp=cross(first,d)*fraction;
    denom=dot(cp,cp)/(q0*q1-c);
  }
  if (min(q0,q1)<=0. || denom<=0.) return 0.;
  return fraction*length(d)*(x/q0+y/q1)/denom;
}
