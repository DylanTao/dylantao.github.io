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
      uniform float depth,clock,drops,altitude,day;
      uniform vec2 slope;
      varying vec2 point;
      float rand(vec2 p){return fract(sin(dot(p,vec2(51.27,17.6)))*4357.21);}
      void main(){
        float t=clock*.9;
        float x=point.x;
        float rim=point.y+slope.y+x*slope.x-depth*1.55
          +.042*sin(4.4*x+t)+.017*sin(10.3*x-2.2*t)+.006*sin(31.*x+3.*t);
        float wet=1.-smoothstep(-.012,.012,rim);
        float sun=smoothstep(.03,.6,altitude);
        float light=.035+.965*day;
        vec3 sky=mix(vec3(.62,.43,.28),vec3(.26,.43,.64),sun);
        vec3 water=mix(vec3(.036,.16,.14),vec3(.011,.083,.105),clamp(-rim,0.,1.));
        vec3 film=mix(sky,water,wet)*light;
        float edge=exp(-abs(rim)*58.);
        film*=1.-.68*edge;
        film+=vec3(.68,.9,1.)*exp(-abs(rim-.018)*170.)*light;
        float weight=max(1.-smoothstep(.015,.37,abs(depth)),depth>0.?1.-wet:wet);
        weight=max(weight,edge)*(1.-smoothstep(.78,1.,abs(depth)));
        if(drops>0.){
          vec2 q=point*vec2(6.,4.);
          vec2 cell=floor(q);
          float seed=rand(cell);
          vec2 p=fract(q)-vec2(.25+.5*seed,.26+.46*rand(cell.yx+8.));
          p.y+=(1.-drops)*seed*.31;
          float r=.026+.11*seed;
          float ring=1.-smoothstep(.012,.032,abs(length(p)-r));
          float glint=1.-smoothstep(0.,.035,length(p-r*vec2(-.39,.63)));
          float bead=(ring*.32+glint*.67)*drops*step(.65,seed);
          film=mix(film,vec3(.96,1.,1.)*light,clamp(bead*2.,0.,1.));
          weight=max(weight,bead);
        }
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
    update(column, time, camera, day, altitude, style) {
      if (below && column && !column.submerged) emerged = time;
      below = !!column?.submerged;
      if (!column || below) emerged = -Infinity;
      const drops = Math.max(0, 1 - (time - emerged) / 1.6);
      mesh.visible = !!column && style === "realistic" && (Math.abs(column.depth) < CROSSING || drops > 0);
      if (!mesh.visible) return;
      uniforms.depth.value = column.depth / CROSSING;
      uniforms.drops.value = drops;
      uniforms.clock.value = time;
      uniforms.day.value = day;
      uniforms.altitude.value = altitude;
      const matrix = camera.matrixWorld.elements;
      uniforms.slope.value.set(matrix[1] * camera.aspect, THREE.MathUtils.clamp(-matrix[9] * camera.projectionMatrix.elements[5], -0.86, 0.86));
    },
    dispose() {
      mesh.removeFromParent();
      material.dispose();
      mesh.geometry.dispose();
    },
  };
}
