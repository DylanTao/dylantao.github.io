// Two area sources from assets/js/home-scene/light-well.mjs. The center
// projection changes orientation when the receiver crosses the ellipse.
fn ellipse(p:vec3f, n:vec3f, center:vec3f, radius:vec2f) -> f32 {
  var previous = normalize(center + vec3f(radius.x, 0., 0.) - p);
  var sum = 0.;
  for(var k=1; k<=16; k++) {
    let angle = f32(k)*.39269908;
    let corner = normalize(center + vec3f(cos(angle)*radius.x, 0., sin(angle)*radius.y) - p);
    let axis = cross(previous,corner);
    let len = length(axis);
    if(len>1e-6) {
      sum += acos(clamp(dot(previous,corner),-1.,1.))*dot(n,axis/len);
    }
    previous = corner;
  }
  return max(0.,select(.5,-.5,p.y<center.y)*sum);
}
fn wellIncident(p:vec3f,n:vec3f)->vec3f {
  let aperture=scene.well[0];
  let patchLight=scene.well[1];
  let low=scene.well[2];
  let high=scene.well[3];
  if(low.w<.5 || any(p<low.xyz) || any(p>high.xyz) || p.y>aperture.y-.02) {
    return vec3f(0.);
  }
  let radius=vec2f(aperture.w/high.w,aperture.w);
  var incident=scene.well[4].xyz*ellipse(p,n,aperture.xyz,radius);
  if(patchLight.w>.5 && p.y>patchLight.y+.01) {
    incident+=scene.well[5].xyz*ellipse(p,n,patchLight.xyz,radius);
  }
  return incident;
}