import * as THREE from "../three.module.min.js";

// The native channel and ballistic spill sheets carry the water's actual shape.
// These sub-centimetre travelling normals keep its surveyed level and clear
// walking lane fixed. This is prescribed flow, not a free-surface fluid solver.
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
        shader.vertexShader = "varying vec3 vRillWorld;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRillWorld = (modelMatrix * vec4(position, 1.)).xyz;"
        );
        shader.fragmentShader =
          "varying vec3 vRillWorld;\nuniform float rillTime, rillSpeed, rillKind;\nuniform vec2 rillOrigin, rillAxis;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
          vec2 rillAcross = vec2(rillAxis.y, -rillAxis.x);
          float rillS = dot(vRillWorld.xz-rillOrigin, rillAxis);
          float rillT = dot(vRillWorld.xz-rillOrigin, rillAcross);
          vec3 rillUpView = normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
          float rillFall = 1.-smoothstep(.42,.78,abs(dot(normal,rillUpView)));
          float rillAir = 0.;
          float rillSlope, rillCrossSlope;
          if (rillKind > 1.5) {
            // Travel time measured from the spout, in seconds. Stretch the
            // flutes as the sheet accelerates through its half-metre drop.
            float drop = max(.618 - vRillWorld.y, 0.);
            float flight = (sqrt(.04 + 19.62*drop) - .2)/9.81;
            float phase = (flight-rillTime)*22.;
            float bend = sin(43.*rillT + phase)*.48 + sin(phase*1.57 - 17.*rillT)*.36;
            float rib = sin(rillT*146. + 1.7*bend);
            float fine = sin(rillT*321. + phase*1.14 + bend);
            float taper = 1.-smoothstep(.004,.018,fwidth(rillT));
            float edge = smoothstep(.304,.323,abs(rillT-.017));
            float landing = smoothstep(.417,.51,drop);
            rillCrossSlope = (.081+drop*.27)*rib + .057*fine*taper;
            rillSlope = .055*cos(phase*2.+rillT*29.) + .068*bend;
            rillAir = .025 + (.12+.095*bend)*pow(max(rib,0.),4.)
                      + .145*edge + landing*(.51+.24*fine);
          } else if (rillKind > .5) {
            // Signed offset from the finite contact line. Wave fronts wrap
            // around both ends of the sheet and attenuate into the trough.
            float t = rillT-.017;
            vec2 offset = vec2(rillS-.19, t-clamp(t,-.323,.323));
            float d = length(offset);
            vec2 radial = offset/max(d,.005);
            float drift = rillTime*rillSpeed;
            float phase = (d-drift)*72. + .48*sin(39.*rillT + 6.*rillTime);
            float chop = sin(113.*rillT + 11.*rillTime) * cos(157.*d-5.*rillTime);
            float swell = (.18*cos(phase) + .054*cos(phase*1.87 + rillT*16.))*exp(-6.*d);
            rillSlope = radial.x*swell + .019*cos(28.*rillT - drift*29.);
            rillCrossSlope = radial.y*swell + .021*sin(34.*rillS+25.*rillT-drift*39.);
            rillAir = (1.-smoothstep(.006,.064+.023*chop,d))*(.66+.24*chop);
          } else {
            float rillAlong = mix(rillS, vRillWorld.y, rillFall);
            float rillPhase = rillAlong+rillTime*rillSpeed;
            rillSlope = .063*cos(rillPhase*89.76+rillT*7.1)
                       +.028*cos(rillPhase*202.68-rillT*18.3);
            rillCrossSlope = .023*cos(rillT*67.4+rillPhase*21.7);
          }
          vec3 rillAlongView = normalize(mat3(viewMatrix)*vec3(rillAxis.x,0.,rillAxis.y));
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
      };
      material.customProgramCacheKey = () => key + "/arrival-rill-v2";
      material.needsUpdate = true;
      bound.push({ mesh: mesh.name, material: material.name, falling });
    }
  });
  if (bound.length !== 2) throw new Error("Arrival channel and spill surfaces must both be delivered");
  return {
    evidence: () => ({
      meshes: bound.map((row) => ({ ...row })),
      origin: [...origin],
      direction: [...direction],
      speed,
      time: time.value,
      ior: 1.333,
      sourceWaterlineUnchanged: true,
      model: "Native shallow channel and gravity spill sheets with travelling sub-centimetre normals",
    }),
    dispose: () => (bound.length = 0),
  };
}
