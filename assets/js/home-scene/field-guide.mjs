import * as THREE from "../three.module.min.js";
import { FullScreenQuad } from "../vendor/three-r164/postprocessing/Pass.js";

export function createFieldGuideDrawing(uniforms) {
  const material = new THREE.ShaderMaterial({
    name: "Field guide · ink and opaque colour",
    uniforms: { ...uniforms, dusk: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 sheet;
      void main() { sheet = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tStructure, tAlbedo, tDiffuse;
      uniform vec2 printResolution;
      uniform vec4 printCamera, printSea, printDay;
      uniform bool printSubmerged;
      uniform float dusk;
      uniform mat4 printWorld;
      varying vec2 sheet;

      float hash(vec2 p) { return fract(sin(dot(p,vec2(19.12,47.4)))*17325.42); }
      vec3 face(vec4 s) { return normalize(vec3(s.xy, sqrt(max(0., 1.-dot(s.xy,s.xy))))); }
      vec3 placed(vec2 uv, float z) {
        vec2 onLens = (uv - .5) * printResolution * printCamera.w;
        return vec3(onLens * mix(1.,z,printCamera.z),-z);
      }
      vec3 pigmentAt(vec2 uv) {
        vec3 hdr = max(texture2D(tDiffuse,uv).rgb,0.);
        return sqrt(hdr/(hdr+.125));
      }
      // The reef's kelp, fish and caustics move in the lit pass. Its structure
      // buffer can be empty. Trade the four structure taps for four colour taps
      // here, so the nib follows the actual leaf edges on both sides of a pixel.
      vec3 reef(vec2 stepPx, vec3 ground) {
        vec3 px = vec3(stepPx,0.);
        vec3 stain = pigmentAt(sheet);
        vec3 rim = .25*(pigmentAt(sheet+px.xz)+pigmentAt(sheet-px.xz)
                      + pigmentAt(sheet+px.zy)+pigmentAt(sheet-px.zy));
        float edge = length(rim-stain);
        stain = mix(stain,rim,.20);
        float value = dot(stain,vec3(.26,.61,.13));
        float green = smoothstep(.018,.16,stain.g-stain.b);
        float orange = smoothstep(.005,.20,stain.r-stain.g);
        vec3 dark = vec3(.105,.205,.245);
        vec3 jade = vec3(.30,.57,.535);
        vec3 paper = mix(vec3(.54,.72,.68),ground,.61);
        vec3 colour = mix(dark,jade,smoothstep(.15,.60,value));
        colour = mix(colour,paper,smoothstep(.55,.88,value));
        colour = mix(colour,vec3(.43,.48,.235)*(.56+value),green*.78);
        colour = mix(colour,vec3(.94,.47,.19)*(.50+value),orange);
        return mix(colour,vec3(.09,.155,.155),.61*smoothstep(.024,.105,edge));
      }
      void main() {
        vec2 px = 1. / printResolution;
        float sun = clamp(printDay.x,0.,1.);
        vec3 ground = mix(vec3(.69,.715,.71), vec3(.964,.938,.843),sun);
        float tooth = .986 + .021 * hash(floor(gl_FragCoord.xy));
        if (printSubmerged) {
          gl_FragColor = vec4(reef(px,ground)*tooth,1.);
          return;
        }
        // The open sheet follows the page's night blue (#292736). Use actual
        // daylight here. The key alone also goes away in daytime shade.
        vec3 nightPaper = vec3(41.,39.,54.)/255.;
        ground = mix(ground,nightPaper,dusk);
        vec4 shape = texture2D(tStructure,sheet);
        vec3 here = (printWorld * vec4(placed(sheet,shape.w),1.)).xyz;
        vec3 ray = normalize(mat3(printWorld)*placed(sheet,1.));
        vec3 eye = printWorld[3].xyz;
        vec3 hdr = max(texture2D(tDiffuse,sheet).rgb,0.);
        float light = dot(hdr,vec3(.26,.61,.13));
        float line = 0.;
        vec3 colour = ground;
        float t = (eye.y-printSea.x)/max(-ray.y,.0002);
        bool sea = printSea.w > .5 && t > 0. && ray.y < -.0002 && t*dot(ray,-printWorld[2].xyz) < shape.w-.02;
        if (!sea && shape.z >= .5) {
          vec4 coat = texture2D(tAlbedo,sheet);
          float bits = floor(coat.a * 255. + .5);
          float kind = floor(bits / 64.);
          float exposed = mod(floor(bits / 32.),2.);
          float key = mod(bits,32.) / 31.;
          vec3 localColour = kind > 2.5 ? pow(hdr/(hdr+.23),vec3(.46)) : coat.rgb;
          float grey = dot(localColour,vec3(.26,.61,.13));
          // A warm cheek also has more green than the mean of red and
          // blue. Keep the plant stipple off ochre skin and timber.
          float green = smoothstep(.045,.19,localColour.g - .5*(localColour.r+localColour.b))
                      * smoothstep(-.045,.035,localColour.g-localColour.r);
          vec3 localDust = mix(vec3(grey),localColour,.86);
          vec3 pigment = mix(ground,localDust,.76);
          pigment = mix(pigment,mix(vec3(.27,.335,.19),vec3(.55,.61,.31),grey),green*.70);
          // A single wash follows the cast shadow; lamps keep their coloured core.
          // Eight samples describe the sunlit fraction. Keep a leaf edge from
          // flipping almost the entire wash when just one sample changes.
          float cut = smoothstep(.17,.77,key);
          float room = exposed > .5 ? cut : smoothstep(.065,.17,light);
          float shade = .24 + mix(.15,.30,sun) * (1.-room);
          colour = mix(pigment, pigment*vec3(.64,.72,.72),shade);
          // Two washes of blue-violet for unlit forms. Let the actual lamp
          // pool lift the material's colour and place a warm paper highlight
          // on the desk, independent of the distant window and shelves.
          float pool = smoothstep(.045,.58,light);
          vec3 shadow = nightPaper * .62 + localDust * vec3(.28,.31,.42);
          shadow *= .79 + .21 * smoothstep(.001,.085,light);
          vec3 lightWash = mix(localDust,vec3(.985,.805,.67),.38);
          vec3 evening = mix(shadow,lightWash,pool);
          evening = mix(evening,vec3(1.,.895,.74),.67*smoothstep(.7,2.1,light));
          colour = mix(colour,evening,dusk);
          if (kind > .5 && kind < 1.5) colour = mix(colour,vec3(1.,.78,.37),.80);

          vec3 n = face(shape);
          // Once a pixel covers a whole paving bevel, individual normal
          // samples give a row of dashes. Fade only the fold against a level
          // surface. The depth and material edges retain their full line.
          vec3 up = vec3(printWorld[0].y,printWorld[1].y,printWorld[2].y);
          float tilt = mix(abs(printWorld[2].y),abs(ray.y),printCamera.z);
          float metres = printCamera.w * mix(1.,shape.w,printCamera.z) / max(.06,tilt);
          float fine = smoothstep(.005,.010,metres);
          vec2 wobble = vec2(sin(here.x*6. + here.y*3.),sin(here.z*7. - here.y*4.));
          vec2 taps[4] = vec2[4](vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1));
          for (int i=0;i<4;i++) {
            vec2 offset = taps[i] * clamp(printResolution.y/800.,.79,1.36) + .10 * wobble;
            vec4 other = texture2D(tStructure,sheet+offset*px);
            float depth = smoothstep(.022,.085,abs(shape.w-other.w) / max(1.,shape.w*.19));
            vec3 adjacent = face(other);
            float fold = smoothstep(.43,.76,length(n-adjacent));
            // Keep a trace of the joint so the floorboards still read as wood.
            fold *= 1. - .74 * fine * smoothstep(.97,.998,max(dot(up,n),dot(up,adjacent)));
            float seam = step(.5,abs(other.z-shape.z))*.42;
            line = max(line,max(depth,max(.32*fold,seam)));
          }
          float weight = mix(.66,.35,smoothstep(7.,42.,shape.w));
          // A lavender pen on dark paper changes to deep ink in the light.
          vec3 pen = mix(vec3(.54,.49,.64),vec3(.145,.10,.19),smoothstep(.03,.31,light));
          colour = mix(colour,mix(vec3(.105,.12,.095),pen,dusk),line * weight);
          // Isolated ruled stems and stipple describe plant form in close views.
          vec2 p = vec2(here.x+here.z*.71,here.y-here.z*.21);
          float span = .054;
          vec2 cell = floor(p/span);
          vec2 mark = fract(p/span)-vec2(.3+.34*hash(cell),.44+.13*hash(cell+4.));
          float grain = 1.-smoothstep(.045,.168,length(mark * vec2(1.,.53)));
          float clear = 1.-smoothstep(.2,.74,max(fwidth(p.x),fwidth(p.y))/span);
          colour = mix(colour,vec3(.16,.22,.105),.48*green*grain*clear);
          colour = mix(colour,ground,.87*smoothstep(35.,190.,shape.w));
        }
        // Lay down a pale wash over the shoal. The edge of the modelled shelf is
        // abrupt, so let the lit water carry the colour out into open water.
        float under = clamp(printSea.x-here.y,0.,3.);
        float contourWidth = clamp(fwidth(under),.012,.035);
        if (sea) {
          vec3 p = eye + t*ray;
          vec3 pacific = mix(vec3(.34,.49,.52),vec3(.51,.67,.645),sun);
          float shelf = 1.-smoothstep(.1,.47,under);
          float turquoise = (hdr.b-hdr.r)/max(.03,hdr.r+hdr.g+hdr.b);
          shelf = mix(shelf,1.-smoothstep(.05,.32,turquoise),.62);
          float lit = smoothstep(.14,.58,light);
          vec3 sand = mix(vec3(.55,.675,.59),vec3(.81,.82,.665),sun);
          colour = mix(pacific,sand,.52*shelf);
          colour += vec3(.15,.12,.09) * (lit-.48);
          float edge = min(abs(under-.12),abs(under-.37));
          float contour = 1.-smoothstep(.3,1.5,edge/contourWidth);
          colour = mix(colour,vec3(.22,.37,.37),contour*.27*(1.-smoothstep(9.,19.,t)));
          // Break the brush at both ends and lift it as ripples recede below a pixel.
          vec2 q = vec2(p.x*.26,p.z*1.26+.22*sin(p.x*.95+printSea.y*.44));
          float row = floor(q.y);
          float tip = abs(fract(q.x+.61*row)-.5);
          float taper = 1.-smoothstep(.02,.30,tip);
          float wetInk = taper * (1.-smoothstep(0.,.045+.048*taper,abs(fract(q.y)-.5)));
          colour = mix(colour,vec3(.19,.34,.38),wetInk*.5*(1.-smoothstep(7.,17.,t)));
          colour = mix(colour,ground,.78*smoothstep(.83,1.63,light));
          colour = mix(colour,ground,smoothstep(27.,280.,t)*.76);
          vec3 cove = mix(vec3(.105,.15,.225),vec3(.245,.36,.43),shelf);
          cove += vec3(.26,.23,.31) * (lit + .5*wetInk*(1.-smoothstep(5.,16.,t)));
          colour = mix(colour,mix(cove,nightPaper,smoothstep(35.,220.,t)),dusk);
        }
        gl_FragColor = vec4(colour*tooth,1.);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  return {
    render(renderer, daylight = 1) {
      material.uniforms.dusk.value = 1 - THREE.MathUtils.smoothstep(daylight, 0.01, 0.65);
      quad.render(renderer);
    },
    dispose() {
      material.dispose();
      quad.dispose();
    },
  };
}
