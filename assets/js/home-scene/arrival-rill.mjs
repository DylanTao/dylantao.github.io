import * as THREE from "../three.module.min.js";

// The entrance keeps the native spill sheets. The terrace sheet contracts
// between the fixed bronze outlet and the basin. Both use prescribed flow.
const terraceFlow = `
  uniform float rillTime, rillKind;
  uniform vec2 rillOrigin, rillAxis;
  // The spout in coastal_workout_garden.py runs from z = 0 to .646.
  // Its centre is 17 mm toward -Z from the origin.
  const float rillCenter = -.017;
  const float halfMouth = .323;
  const float halfFoot = .300;
  float rillFlight(float drop) {
    return (sqrt(.04 + 19.62*drop) - .2)/9.81;
  }
  float rillFlutter(float t, float phase) {
    return .005*sin(t*47.+phase) + .003*sin(t*81.-phase*.68);
  }
`;

export function createArrivalRill(root, descriptor, time, finishes = ["arrival flowing spring water", "arrival spring rill spill"]) {
  if (!descriptor) return null;
  const origin = descriptor.origin,
    direction = descriptor.direction,
    speed = descriptor.speed;
  if (
    !Array.isArray(origin) ||
    origin.length !== 2 ||
    !origin.every(Number.isFinite) ||
    !Array.isArray(direction) ||
    direction.length !== 2 ||
    !direction.every(Number.isFinite) ||
    Math.abs(Math.hypot(...direction) - 1) > 1e-6 ||
    !Number.isFinite(speed) ||
    speed <= 0 ||
    !time
  )
    throw new TypeError("Arrival flow requires its surveyed basis and positive speed");
  const uniforms = {
      rillTime: time,
      rillPencil: { value: false },
      rillOrigin: { value: new THREE.Vector2(...origin) },
      rillAxis: { value: new THREE.Vector2(...direction) },
      rillSpeed: { value: speed },
    },
    bound = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    for (const material of [mesh.material].flat()) {
      if (!finishes.includes(material?.name)) continue;
      if (!material.isMeshPhysicalMaterial) throw new TypeError("Arrival water must retain its native physical material");
      // The terrace cascade has a single surveyed lip and a shallow receiving basin.
      // The entrance has several separate steps, so keep its own channel waves.
      const falling = material.name === finishes[1],
        terrace = finishes[0] === "garden collecting water";
      mesh.castShadow = false;
      mesh.userData.fixedMaterial = mesh.userData.noContactOcclusion = mesh.userData.noVolumeDepth = true;
      mesh.userData.walk = "through";
      material.map = material.bumpMap = material.normalMap = material.roughnessMap = null;
      material.ior = 1.333;
      material.metalness = 0;
      material.color.setRGB(0.58, 0.78, 0.74);
      material.transmission = 0.88;
      material.thickness = falling ? 0.001 : 0.01;
      if (terrace) {
        material.color.setRGB(0.86, 0.94, 0.92);
        // Only 7 mm separate the 112 mm surface from the basalt floor.
        // A longer screen-space ray pulls the foreground rocks into the pool.
        material.thickness = falling ? 0.009 : 0.007;
        material.transmission = falling ? 0.96 : 0.91;
      }
      material.attenuationColor = new THREE.Color(0.55, 0.82, 0.76);
      material.attenuationDistance = 2;
      material.roughness = 0.075;
      material.side = THREE.DoubleSide;
      material.forceSinglePass = true;
      const before = material.onBeforeCompile,
        key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        before?.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms, { rillKind: { value: terrace ? (falling ? 2 : 1) : 0 } });
        shader.vertexShader = terraceFlow + "varying vec3 vRillWorld;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          if (rillKind > 1.5) {
            // The delivered sheet's vertices are in world metres. Keep the lip
            // pinned, then bring the final row through the 3 mm air gap.
            vec2 across = vec2(rillAxis.y, -rillAxis.x);
            float t = dot(position.xz-rillOrigin, across)-rillCenter;
            float drop = clamp(.618-position.y,0.,.503);
            float weight = drop/.503;
            float phase = (rillFlight(drop)-rillTime)*22.;
            transformed.xz += weight*(rillAxis*rillFlutter(t,phase)
                             - across*t*((halfMouth-halfFoot)/halfMouth));
            transformed.y -= .004*smoothstep(.315,.503,drop);
          }
          vRillWorld = (modelMatrix * vec4(transformed, 1.)).xyz;`
        );
        shader.fragmentShader =
          terraceFlow + "varying vec3 vRillWorld;\nuniform float rillSpeed;\nuniform bool rillPencil;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
          vec2 rillAcross = vec2(rillAxis.y, -rillAxis.x);
          float rillS = dot(vRillWorld.xz-rillOrigin, rillAxis);
          float rillT = dot(vRillWorld.xz-rillOrigin, rillAcross);
          vec3 rillUpView = normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
          vec3 rillAlongView = normalize(mat3(viewMatrix)*vec3(rillAxis.x,0.,rillAxis.y));
          float rillFall = 1.-smoothstep(.42,.78,abs(dot(normal,rillUpView)));
          float rillAir = 0.;
          float rillPressure = 0.;
          float rillSlope, rillCrossSlope;
          if (rillKind > 1.5) {
            // Travel time measured from the spout, in seconds. Stretch the
            // flutes as the sheet accelerates through its half-metre drop.
            float drop = max(.618 - vRillWorld.y, 0.);
            float flight = rillFlight(drop);
            float phase = (flight-rillTime)*22.;
            // The native sheet has only four flat facets down the drop.
            // Follow the tangent of its trajectory between those rows.
            vec3 sheet = normalize(rillAlongView + rillUpView*(.245/(.2+9.81*flight)));
            normal = dot(normal,sheet)<0. ? -sheet : sheet;
            rillFall = 1.;
            float t = (rillT-rillCenter)*halfMouth/mix(halfMouth,halfFoot,drop/.507);
            float bend = sin(43.*t + phase)*.6 + sin(phase*1.57 - 17.*t)*.4;
            float rib = sin(t*116. + 2.7*bend + sin(37.*t)*1.87);
            float fine = sin(t*418. + phase*1.14 + 2.*rib);
            float taper = 1.-smoothstep(.002,.010,fwidth(t));
            float edge = smoothstep(.308,.323,abs(t));
            float landing = smoothstep(.458+.022*bend+.008*rib,.51,drop);
            rillCrossSlope = (.14+drop*.32)*rib + .129*fine*taper + edge*sign(t)*.37;
            rillSlope = .064*cos(phase*2.+t*29.) + .097*bend;
            float streak = max(0.,.67*rib+.33*fine);
            rillAir = .012 + (.18+.16*bend)*streak*streak*taper
                      + .16*edge + landing*(.42+.078*fine*taper);
            if (rillPencil) {
              // A broken nib follows the accelerating flutes. The side edge
              // survives a longer view after the fine marks have faded.
              float nib = clamp(fwidth(t),.001,.014);
              float rim = smoothstep(.323-2.*nib,.323,abs(t));
              float line = 1.-smoothstep(.08,.12+fwidth(rib),abs(rib));
              float weight = smoothstep(-.54,.46,bend)*taper;
              float salt = .5+.5*fine*taper;
              rillPressure = .043 + .54*rim + .40*line*weight
                           + .09*streak*taper + .27*landing*salt;
            }
          } else if (rillKind > .5) {
            // Signed offset from the finite contact line. Wave fronts wrap
            // around both ends of the sheet and attenuate into the trough.
            float t = rillT-rillCenter;
            float foot = clamp(t,-halfFoot,halfFoot)*halfMouth/halfFoot;
            // Six folds across the native lower edge, half-width .323 m.
            float landing = .19+.0104*sin(foot*(6.*3.141593/halfMouth))+rillFlutter(foot,(rillFlight(.503)-rillTime)*22.);
            vec2 offset = vec2(rillS-landing, t-clamp(t,-halfFoot,halfFoot));
            float d = length(offset);
            vec2 radial = offset/max(d,.005);
            float drift = rillTime*rillSpeed;
            float phase = (d-drift)*72. + .48*sin(39.*rillT + 6.*rillTime);
            float chop = sin(113.*t + 11.*rillTime+2.*sin(t*53.)) * cos(157.*d-5.*rillTime+phase);
            float swell = (.18*cos(phase) + .054*cos(phase*1.87 + rillT*16.))*exp(-6.*d);
            rillSlope = radial.x*swell + .019*cos(28.*rillT - drift*29.);
            rillCrossSlope = radial.y*swell + .021*sin(34.*rillS+25.*rillT-drift*39.);
            // The first return from the bronze edge. Mirror the finite line
            // of impact across the lip, reverse only the normal component
            // of travel, and attenuate over the *whole* reflected path.
            // Coordinates of the three exposed inner faces, allowing 2 mm
            // of overlap into the surveyed rectangle.
            const float front = .368;
            const float ends = .848;
            const float middle = -.03;
            vec2 echo = vec2(2.*front-rillS-landing, offset.y);
            float pathLength = length(echo);
            float returnWave = .109*cos((pathLength-drift)*72.+.48*sin(39.*rillT+6.*rillTime))*exp(-6.*pathLength);
            vec2 slope = vec2(-echo.x,echo.y)*(returnWave/max(pathLength,.005));
            // The water curves up the last few millimetres of the metal.
            // Fade this narrow highlight before it becomes subpixel.
            vec2 edge = vec2(front-rillS, ends-abs(rillT-middle));
            vec2 curl = exp(-max(edge,vec2(0.))*350.)*(1.-smoothstep(vec2(.002),vec2(.012),fwidth(edge)));
            slope += curl*vec2(.46,.46*sign(rillT-middle));
            rillSlope += slope.x;
            rillCrossSlope += slope.y;
            // Fine pockets of air advect away from the contact. Resolve their
            // average rather than sparkling when each cell is subpixel.
            vec2 cell = vec2(t,d-.31*drift)*92.;
            vec3 hash = fract(floor(cell).xyx*vec3(.1031,.1030,.0973));
            hash += dot(hash,hash.yzx+33.33);
            vec3 seed = fract((hash.xxy+hash.yzz)*hash.zyx);
            float size = clamp(fwidth(cell.x)+fwidth(cell.y),.06,.8);
            float bubble = length(fract(cell)-.5-(seed.xy-.5)*.53)-.07-.13*seed.z;
            float foam = mix(1.-smoothstep(-size*.5,size*.5,bubble),.068,smoothstep(.32,.74,size));
            rillAir = (1.-smoothstep(.005,.044+.018*chop,d))*(.45+.18*chop)
                    + (1.-smoothstep(.025,.097+.03*chop,d))*foam*.38;
            if (rillPencil) {
              float arc = smoothstep(.74,1.,cos(phase))*exp(-10.*d);
              rillPressure = .35*rillAir+.18*arc*(1.-smoothstep(.01,.04,fwidth(d)));
            }
          } else {
            float rillAlong = mix(rillS, vRillWorld.y, rillFall);
            float rillPhase = rillAlong+rillTime*rillSpeed;
            rillSlope = .063*cos(rillPhase*89.76+rillT*7.1)
                       +.028*cos(rillPhase*202.68-rillT*18.3);
            rillCrossSlope = .023*cos(rillT*67.4+rillPhase*21.7);
          }
          vec3 rillAcrossView = normalize(mat3(viewMatrix)*vec3(rillAcross.x,0.,rillAcross.y));
          vec3 rillTangent = normalize(mix(rillAlongView,rillUpView,rillFall));
          normal = normalize(normal-rillTangent*rillSlope-rillAcrossView*rillCrossSlope);`
        );
        // Entrained air scatters the existing diffuse light instead of
        // transmitting it. No emissive stripe or extra transparent pass.
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <transmission_fragment>",
          `#include <transmission_fragment>
          if (rillKind > .5) {
            vec3 aerated = (reflectedLight.directDiffuse+reflectedLight.indirectDiffuse) * vec3(1.44,1.19,1.23);
            totalDiffuse = mix(totalDiffuse, aerated, rillAir);
          }`
        );
        // Transmissive water leaves the structure pass clear for the stone
        // behind it. Use signed alpha in the half-float beauty target to
        // carry the visible sheet's pencil pressure to pencil-world.mjs.
        // Scale it above the additive bloom pass's ~1 alpha offset.
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          if (rillPencil && rillKind > .5) gl_FragColor.a = -128.*min(1.,rillPressure);`
        );
      };
      material.customProgramCacheKey = () => key + "/arrival-rill-v5";
      material.needsUpdate = true;
      bound.push({ mesh: mesh.name, material: material.name, falling });
    }
  });
  if (bound.length !== 2) throw new Error("Arrival channel and spill surfaces must both be delivered");
  return {
    setPencil(enabled) {
      uniforms.rillPencil.value = finishes[0] === "garden collecting water" && enabled;
    },
    evidence: () => ({
      pencil: uniforms.rillPencil.value,
      meshes: bound.map((row) => ({ ...row })),
      origin: [...origin],
      direction: [...direction],
      speed,
      time: time.value,
      ior: 1.333,
      sourceWaterlineUnchanged: true,
      model:
        finishes[0] === "garden collecting water"
          ? "A contracting sheet from the bronze lip to the fixed basin, with travelling ripples at its foot"
          : "Native shallow channel and gravity spill sheets with travelling sub-centimetre normals",
    }),
    dispose: () => (bound.length = 0),
  };
}
