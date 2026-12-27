import * as THREE from "../../three.module.min.js";

// A short band around the wave sampled at the eye. The colour on the far
// side of the waterline is analytic so the crossing needs no second world
// render. Both sides meet at the same pair of colours at zero depth.
export const CROSSING = 0.3;
export function createCrossing(root) {
  const uniforms = {
    depth: { value: 0 },
    clock: { value: 0 },
    drops: { value: 0 },
    altitude: { value: 0 },
    day: { value: 0 },
    slope: { value: new THREE.Vector2() },
    extent: { value: new THREE.Vector2(1, 1) },
    release: { value: 0 },
    sunRay: { value: new THREE.Vector3() },
    seaTint: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec2 point;
      void main(){
        point=position.xy;
        gl_Position=vec4(point,0.,1.);
      }`,
    fragmentShader: `
      uniform float depth,clock,drops,altitude,day,release;
      uniform vec2 slope,extent;
      uniform vec3 sunRay,seaTint;
      varying vec2 point;

      // Independent jitter, diameter and drainage per cell, fixed between exits.
      vec3 seeds(vec2 cell){
        vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.xxy+p.yzz)*p.zyx);
      }

      void main(){
        float horizon=point.y+slope.y+point.x*slope.x;
        float sun=smoothstep(.03,.6,altitude);
        float light=.035+.965*day;
        vec3 sky=mix(vec3(.62,.43,.28),vec3(.26,.43,.64),sun)*light;
        vec3 water=seaTint;
        float rim=1.;
        vec3 film=vec3(0.);
        float weight=0.;
        if(abs(depth)<1.){
          float t=clock*.9;
          float x=point.x*extent.x;
          float wave=.040*sin(4.4*x+t)+.015*sin(10.3*x-2.2*t)+.005*sin(31.*x+3.*t);
          rim=horizon-depth*1.55+wave;
          float pixel=max(fwidth(rim),.0005);
          float wet=1.-smoothstep(-pixel-.003,pixel+.003,rim);
          water*=mix(1.24,.72,smoothstep(.0,.75,-rim));

          // Only the far side of the wave needs a substitute. Match the two passes
          // at zero, handing the near side back to the scene within five centimetres.
          float edge=exp(-abs(rim)*68.);
          float bend=wave+.13*sin(5.*x-1.7*t);
          film=mix(sky*(1.-.38*smoothstep(0.,1.,rim)),water,wet);
          film*=1.-.53*edge;
          float lip=.008+.009*(.5+.5*sin(4.*x+t));
          float sheen=1.-smoothstep(.0,.003+pixel*1.35,abs(rim-lip));
          film+=vec3(.64,.89,1.)*sheen*(.53+bend)*light;
          weight=max(1.-smoothstep(.0,.16,abs(depth)),depth>0.?1.-wet:wet);
          weight=max(weight,max(edge,sheen))*(1.-smoothstep(.78,1.,abs(depth)));
        }

        // Gravity slides each column at its own speed. The random offset along
        // that column keeps a moving bead clear of the cell boundaries.
        vec2 q=point*extent*2.65;
        float aa=max(.0001,fwidth(q.y));
        if(drops>0. && rim>0.){
          float age=1.-drops;
          q.x+=release;
          vec3 lane=seeds(vec2(floor(q.x),release));
          q.y+=lane.x+age*age*(.20+1.6*lane.y);
          vec3 seed=seeds(floor(q));
          if(seed.z>.78){
            vec2 p=fract(q)-(.21+.58*seed.xy);
            float size=(seed.z-.78)/.22;
            float radius=.038+.112*size*size;
            p.y*=1.-.19*lane.y*age-.09*size;
            p.x+=.12*p.y*(seed.x-.5);
            p.x*=1.+.14*clamp(p.y/radius,-1.,1.);
            float distanceToEdge=length(p)-radius;
            if(distanceToEdge<aa){
              // A spherical cap bends the sky/water boundary in the opposite
              // direction to its reflection. The scene itself shows through the
              // centre. These are analytic rays, with no framebuffer readback.
              vec2 normalXY=p/radius;
              vec3 n=normalize(vec3(normalXY,sqrt(max(0.,1.-dot(normalXY,normalXY)))));
              vec3 incident=vec3(0.,0.,-1.);
              vec3 bounce=reflect(incident,n);
              vec3 through=refract(incident,n,1./1.333);
              float glint=pow(max(0.,dot(bounce,sunRay)),36.)*sun;
              float fresnel=.025+.975*pow(max(0.,1.-n.z),3.);
              vec3 view=mix(water,sky,smoothstep(-.18,.18,horizon+3.*through.y));
              vec3 reflection=mix(water,sky,smoothstep(-.2,.2,bounce.y));
              vec3 bead=mix(view,reflection,fresnel)+vec3(1.,.96,.88)*glint*light*2.;
              float opacity=(.12+.29*fresnel+.56*glint)*smoothstep(0.,.13,rim)
                *smoothstep(0.,.47+.49*lane.z,drops)*(1.-smoothstep(-aa,aa,distanceToEdge));
              float combined=opacity+weight*(1.-opacity);
              film=mix(film,bead,opacity/max(combined,.00001));
              weight=combined;
            }
          }
        }
        if(weight<=0.) discard;
        gl_FragColor=vec4(film,weight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.name = "Pacific meniscus";
  mesh.userData.noContactOcclusion = true;
  mesh.userData.walk = "through";
  mesh.frustumCulled = false;
  mesh.renderOrder = 10000;
  mesh.visible = false;
  root.add(mesh);
  let below = false;
  let emerged = -Infinity;
  return {
    update(column, time, camera, day, altitude, style, sunDirection, waterColor) {
      if (!column || style !== "realistic") {
        below = mesh.visible = false;
        emerged = -Infinity;
        return;
      }
      if (column.submerged && waterColor) uniforms.seaTint.value.copy(waterColor);
      if (below && !column.submerged) {
        emerged = time;
        uniforms.release.value = (time * 13) % 64;
      }
      below = column.submerged;
      if (below || time < emerged) emerged = -Infinity;
      const drops = Math.max(0, 1 - (time - emerged) / 1.6);
      mesh.visible = Math.abs(column.depth) < CROSSING || drops > 0;
      if (!mesh.visible) return;
      uniforms.depth.value = column.depth / CROSSING;
      uniforms.drops.value = drops;
      uniforms.clock.value = time;
      uniforms.day.value = day;
      uniforms.altitude.value = altitude;
      const matrix = camera.matrixWorld.elements;
      // Use the short side as one lens diameter in both orientations.
      uniforms.extent.value.set(Math.max(1, camera.aspect), Math.max(1, 1 / camera.aspect));
      if (sunDirection) uniforms.sunRay.value.copy(sunDirection).transformDirection(camera.matrixWorldInverse);
      else uniforms.sunRay.value.set(-0.48, altitude, 0.65).normalize();
      // The habitat updates its fog only underwater. Keep its last shallow
      // sample on emergence, and use the current daylight on approach.
      if ((!below && drops === 0) || !waterColor) uniforms.seaTint.value.setRGB(0.034, 0.114, 0.098).multiplyScalar(0.035 + 0.965 * day);
      uniforms.slope.value.set(matrix[1] * camera.aspect, THREE.MathUtils.clamp(-matrix[9] * camera.projectionMatrix.elements[5], -0.86, 0.86));
    },
    dispose() {
      mesh.removeFromParent();
      material.dispose();
      mesh.geometry.dispose();
    },
  };
}
