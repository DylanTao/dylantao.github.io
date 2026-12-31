import * as THREE from "../../three.module.min.js";
import { FullScreenQuad } from "../../vendor/three-r164/postprocessing/Pass.js";

// Apparent surface temperature by material, in Celsius: a base (above the air, or absolute for
// heated water and ice), a response to the sun and an emissivity. How long the surface holds a
// contact print (`hold`, seconds) comes from what it is made of (THERMAL-FIELD.md, Contact
// prints). A `channel` scales the base by a machine's lagged state (a hob after dinner); a glowing
// material adds the heat of its own light. Polished surfaces reflect the cold sky.
const ambient = { temperature: [0, 1.2, 0.93], hold: 45 };
const HOLD = { wood: 60, leather: 150, cloth: 240, bed: 600, stone: 12 };
const rule = (temperature, extra = {}) => ({ temperature, hold: HOLD.stone, ...extra });
export function thermalSurface(object, material) {
  const name = `${object.name ?? ""} ${material?.name ?? ""}`.toLowerCase();
  // Heated water is held at its own temperature whatever the air does.
  if (/bath_water|onsen_water|onsen water|onsen turquoise/.test(name)) return rule([41, 0, 0.97], { opaque: true, absolute: true });
  if (/spring bath water/.test(name)) return rule([40, 0, 0.97], { opaque: true, absolute: true });
  if (/infinity.*water|pool.water/.test(name)) return rule([27, 0, 0.97], { opaque: true, absolute: true });
  if (object.userData?.water || /^(pacific|ocean).*water|water.*rill|rill.*water|waterfall|falling water|collecting water|flowing spring/.test(name))
    return rule([-1.5, 0.5, 0.96], { opaque: true });
  if (/whiskey ice/.test(name)) return rule([3, 0, 0.96], { absolute: true });
  if (/espresso crema|table liquid/.test(name)) return rule([38, 0, 0.96], { channel: "coffee" });
  // The tea garden's tea (tea-set.mjs), made when the garden's lantern comes up for the evening,
  // and the pot and the cups warm around it.
  if (/steeped tea/.test(name)) return rule([38, 0, 0.96], { channel: "tea" });
  if (/kyusu|yunomi/.test(name)) return rule([26, 0, 0.94], { channel: "tea" });
  if (/coastal glazing|glass|mirror/.test(name) && !/washi|eyeglass|tempered|monitor|hopper/.test(name)) return rule([-1, 1, 0.32], { opaque: true });
  if (/charred billet|burning wood|ember|fireplace fuel|hearth warm flame|split oak and embers/.test(name)) return rule([53, 0, 0.96]);
  if (/fireplace.*(?:steel|bowl)|soot/.test(name)) return rule([15, 0, 0.81]);
  if (object.isSkinnedMesh) {
    // Animals: fur and feathers insulate, so a coat shows a few degrees over the air and bare
    // skin (eyes, beak, nose) more. People: skin, then clothes over it.
    if (/seal|sea lion|pelican|gull|rabbit|raccoon|plumage|coat/.test(name)) {
      if (/gloss/.test(name)) return rule([12, 0, 0.98]);
      if (/rabbit/.test(name)) return rule([9, 0, 0.98]);
      if (/plumage/.test(name)) return rule([4, 0, 0.98]);
      return rule([7, 0, 0.98]);
    }
    const skin = /skin|face|flesh|hand|scales/.test(name);
    return rule([skin ? 13 : 7.5, 0, 0.98], { hold: HOLD.cloth });
  }
  if (/flame|bulb|filament|light.*(diode|emitter)|lantern lit/.test(name)) return rule([22, 0, 0.95]);
  // A shade is warm because its lamp is: the lamp's own source and its glow carry the rest.
  if (/washi|lantern|lampshade|diffuser/.test(name)) return rule([1.5, 0, 0.96], { hold: HOLD.cloth });
  // Machines that run with the house: the desk's screens and computer, the hob and the espresso machine.
  if (/monitor screen|screen code|pc circuit|pc rgb|pc black steel|pc tempered/.test(name)) return rule([11, 0, 0.95], { channel: "desk" });
  // Both laptops. The MacBook's black coat radiates well, so it reads hot where bare aluminium would mirror the room.
  if (/black magnesium laptop|space black aluminium/.test(name)) return rule([13, 0, 0.9], { channel: "desk" });
  if (/range cast iron|range black glass|induction black glass/.test(name)) return rule([55, 0, 0.9], { channel: "hob" });
  if (/espresso enamel/.test(name)) return rule([24, 0, 0.92], { channel: "espresso" });
  if (/kitchen_espresso_cup|warm glazed porcelain/.test(name) && /espresso/.test(name)) return rule([26, 0, 0.94], { channel: "coffee" });
  if (/recessed radiator/.test(name)) return rule([28, 0, 0.93], { channel: "radiator" });
  // The gym's wall screen: a panel kept warm by its own electronics. A heat picture cannot show its lettering.
  if (/training display/.test(name)) return rule([6, 0, 0.95]);
  if (/thermal swing hemp/.test(name)) return rule([3.8, 2, 0.98], { hold: HOLD.cloth });
  if (/thermal swing walnut/.test(name)) return rule([5, 4, 0.96], { hold: HOLD.wood });
  if (/sandstone|cliff|mainland|boulder|bedrock|travertine|limestone|basalt|greenstone|concrete|cut stone|paving|ceramic|porcelain|grout/.test(name))
    return rule([1.8, 8, 0.94]);
  if (/greenery|flora|leaf|lavender|agave|grass|fern|bamboo|maple/.test(name)) return { temperature: [-0.4, 5, 0.97], hold: 20 };
  if (/aluminium|chrome|brass|nickel|polished steel|bronze|copper/.test(name)) return rule([0, 2, 0.48]);
  if (/duvet|sleep.*(linen|wool|textile)|sage textile|mattress/.test(name)) return { temperature: [0.9, 4.6, 0.96], hold: HOLD.bed };
  if (/leather/.test(name)) return { temperature: [0.9, 4.6, 0.96], hold: HOLD.leather };
  if (/fabric|boucle|textile|linen|mohair|wool|velvet|cushion|upholster|jute|felt/.test(name))
    return { temperature: [0.9, 4.6, 0.96], hold: HOLD.cloth };
  if (/oak|walnut|cedar|ash\b|teak|wood|bamboo/.test(name)) return { temperature: [0.9, 4.6, 0.96], hold: HOLD.wood };
  return ambient;
}

export function thermalWeather(minute, day, outdoors) {
  const cycle = Math.cos(((minute - 950) / 1440) * Math.PI * 2);
  const laggedSun = Math.max(0, Math.cos(((minute - 905) / 1440) * Math.PI * 2));
  const air = outdoors ? 18.8 + 3.9 * cycle : 20.2 + 1.4 * cycle;
  return [air, 0.68 * laggedSun + 0.32 * day, outdoors ? 0.47 : 0.13, outdoors ? 11.8 + 1.6 * cycle : 16.4];
}

// The viewfinder reads temperature from the structure pass: two bytes of temperature and one of
// the strongest source's share, which a screen-space march toward that source can take back where
// something stands in its way (a heat shadow).
export const TEMPERATURE_GLSL = /* glsl */ `
  uniform sampler2D tStructure, tAlbedo;
  uniform vec2 printResolution;
  uniform vec4 printCamera, printSea, thermalSpan, thermalShade;
  uniform bool printSubmerged, printOverWater;
  uniform sampler2D tDepth;
  uniform vec2 thermalUnproject;
  uniform mat4 printWorld;
  uniform vec4 printPool, printPoolBox, printBath, printBathBox;
  // The bath's and the pool's water are not in the structure pass (it sees through them): where
  // the view ray meets their surface before anything else, the picture reads the water.
  float waterOver(vec2 uv, float depth, inout float temperature) {
    vec2 onLens = (uv - .5) * printResolution * printCamera.w;
    vec3 ray = normalize(mat3(printWorld) * vec3(onLens, -1.)), eye = printWorld[3].xyz;
    float along = dot(ray, -printWorld[2].xyz), found = 0., nearest = depth;
    for (int k = 0; k < 2; k++) {
      vec4 level = k == 0 ? printBath : printPool, box = k == 0 ? printBathBox : printPoolBox;
      if (level.w < .5 || ray.y > -1e-3) continue;
      float t = (level.y - eye.y) / ray.y;
      vec3 hit = eye + ray * t;
      if (t <= 0. || t * along > nearest + .02 || hit.x < box.x || hit.x > box.z || hit.z < box.y || hit.z > box.w) continue;
      nearest = t * along;
      temperature = k == 0 ? 40.5 : 27.;
      found = 1.;
    }
    return found;
  }
  float seaOrSky(vec2 uv) {
    vec2 onLens = (uv - .5) * printResolution * printCamera.w;
    vec3 ray = normalize(mat3(printWorld) * vec3(onLens, -1.));
    float sea = step(ray.y, -.0004) * printSea.w * step(printSea.x, printWorld[3].y);
    float water = 17.8 + .32 * sin(ray.x * 19.);
    // A wave can cover the eye above mean sea level. Under it, a ray
    // missing the solid pass meets water even when we look straight up.
    // At the wave, the solid pass omits both the sea and the sky dome.
    // Only the displaced ocean mesh writes depth between them.
    if (printSubmerged || printOverWater) {
      sea = printSubmerged ? 1. : 1. - step(.999995, texture2D(tDepth, uv).r);
      // Keep the Pacific's narrow simulated range. Sample the drift in
      // world space so a turn doesn't drag stripes across the water.
      vec3 p = printWorld[3].xyz + ray * 2.8;
      float surge = sin(1.0472 * printSea.y + .45 * p.z);
      float band = 1.4 * p.y + .37 * p.z + .35 * surge + sin(.84 * p.x + .25 * p.z);
      water = 17.8 + .32 * (.65 * sin(band) + .35 * sin(1.6 * band - .81 * p.x));
    }
    return mix(7. + 4. * exp(-abs(ray.y) * 13.), water, sea);
  }
  // How much of the source's share does not reach this pixel: a march across the sheet toward it,
  // through the view depth the structure pass left, looking for anything in front of the line.
  vec3 thermalView(vec2 uv, float depth) {
    return vec3((uv * 2. - 1.) * thermalUnproject * depth, -depth);
  }
  float heatShadow(vec2 uv) {
    if (thermalShade.w < .5) return 0.;
    float depth = texture2D(tStructure, uv).w;
    if (depth > 5000.) return 0.;
    // The line from this point to the source, in the camera's space; a step across the sheet
    // toward the source looks along it, and what the view depth shows there is an occluder only
    // when it stands on that line (not above it, as a hood does over a fire seen from above).
    vec3 p = thermalView(uv, depth), f = thermalView(thermalShade.xy, thermalShade.z), line = f - p;
    float length2 = max(dot(line, line), 1e-4);
    vec2 to = thermalShade.xy - uv;
    float blocked = 0.;
    // Sixteen steps, each pixel starting at its own fraction of a step, so the shadow's edge is
    // a soft grain rather than a staircase.
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 0; i < 16; i++) {
      vec2 q = uv + to * ((float(i) + jitter) / 18.);
      float there = texture2D(tStructure, q).w;
      if (there > 5000.) continue;
      vec3 o = thermalView(q, there);
      float s = clamp(dot(o - p, line) / length2, 0., 1.);
      float gap = length(o - p - line * s);
      blocked = max(blocked, (1. - smoothstep(.04, .18, gap)) * smoothstep(.04, .14, s) * (1. - smoothstep(.62, .8, s)));
    }
    return blocked;
  }
  float temperature(vec2 uv, float shade) {
    vec4 s = texture2D(tStructure, uv);
    float water = 0.;
    if (waterOver(uv, s.z < .5 ? 1e5 : s.w, water) > .5) return water;
    if (s.z < .5) return seaOrSky(uv);
    // Two channels retain sub-degree differences in the byte target; the third is the share.
    vec3 encoded = texture2D(tAlbedo, uv).rgb;
    return 85. * (encoded.x + encoded.y / 255.) - 5. - shade * 40. * encoded.z;
  }
`;

// The register and dot plates are properties of the viewfinder. They follow the measured
// temperature bands, including at a shadow edge or contact mark. Thin isotherms every seventh of
// the span show the shape of the field: how heat falls away from what makes it.
export function createThermalDrawing(uniforms) {
  const material = new THREE.ShaderMaterial({
    name: "Thermal camera · registered temperature plates",
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 sheet;
      void main() { sheet = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      ${TEMPERATURE_GLSL}
      varying vec2 sheet;
      vec3 ink(float heat) {
        // The hottest eighth of the palette belongs to lamps and flame.
        // Compress the bright tail smoothly so the monitor, face and hair
        // can share a small frame. The meter and isotherms keep their scale.
        float hot = max(heat - .70, 0.);
        heat = min(heat,.70) + .30 * hot / (.30 + hot);
        vec3 c = mix(vec3(.031,.035,.155), vec3(.145,.087,.420), smoothstep(.00,.22,heat));
        c = mix(c, vec3(.360,.115,.520), smoothstep(.17,.41,heat));
        c = mix(c, vec3(.790,.140,.340), smoothstep(.36,.60,heat));
        c = mix(c, vec3(.987,.345,.140), smoothstep(.52,.75,heat));
        c = mix(c, vec3(1.,.765,.280), smoothstep(.69,.88,heat));
        return mix(c, vec3(1.,.982,.840), smoothstep(.87,1.,heat));
      }
      float dotPlate(vec2 p, float period, float coverage) {
        vec2 cell = fract(p / period) - .5;
        float distance = length(cell);
        float r = mix(.08,.36,coverage);
        return 1.-smoothstep(r-.04,r+.04,distance);
      }
      void main() {
        vec2 px = 1. / printResolution;
        float shade = heatShadow(sheet);
        float c = temperature(sheet, shade), left = temperature(sheet - vec2(px.x, 0.), shade), right = temperature(sheet + vec2(px.x, 0.), shade);
        float above = temperature(sheet + vec2(0., px.y), shade), under = temperature(sheet - vec2(0., px.y), shade);
        float filtered = (c * .56 + .11 * (left + right + above + under) - thermalSpan.x) * thermalSpan.y;
        vec3 colour = ink(filtered);
        float mid = smoothstep(.09,.36,filtered)*(1.-smoothstep(.72,.99,filtered));
        vec2 paper = mat2(.866,.5,-.5,.866) * gl_FragCoord.xy;
        float period = clamp(printResolution.y / 145., 3.4, 8.);
        float dots = dotPlate(paper, period, mid);
        float edge = smoothstep(.45,4.,max(abs(left-right),abs(above-under)));
        colour = mix(colour, ink(filtered - .19), .48 * dots * mid);
        // Isotherms: where the smoothed temperature crosses a seventh of the span, away from edges.
        float bands = filtered * 7.;
        float isotherm = 1. - min(abs(fract(bands - .5) - .5) / max(fwidth(bands), 1e-4), 1.);
        colour = mix(colour, ink(filtered + .16), .42 * isotherm * (1. - edge) * step(.02, filtered));
        float shifted = (temperature(sheet + px * vec2(1.35, -.65), shade) - c) * thermalSpan.y;
        colour += edge * vec3(.34*max(shifted,0.), .09*abs(shifted), .48*max(-shifted,0.));
        // Register a darker line only along a measured change between hot
        // surfaces. The same four neighbours already set the dot coverage.
        float ridge = edge * smoothstep(.72,1.,filtered);
        colour = mix(colour,vec3(.64,.135,.22),.52*ridge);
        float scan = .014 * cos(gl_FragCoord.y * 3.14159);
        float vignette = 1. - .27 * pow(min(length((sheet - .5) * vec2(1.25,1.4)), 1.), 2.);
        // A relief line in the viewfinder lets a swimmer see a nearby
        // blade even at the temperature of the surrounding water. Depth
        // never enters the temperature, spot readings or automatic span.
        if (printSubmerged) {
          float d = texture2D(tDepth, sheet).r;
          vec2 dx = vec2(px.x,0.), dy = vec2(0.,px.y);
          vec4 around = vec4(texture2D(tDepth, sheet + dx).r, texture2D(tDepth, sheet - dx).r,
                             texture2D(tDepth, sheet + dy).r, texture2D(tDepth, sheet - dy).r);
          float back = max(max(around.x,around.y),max(around.z,around.w));
          float front = min(min(around.x,around.y),min(around.z,around.w));
          float closest = min(d, front);
          float z = printCamera.x * printCamera.y / mix(printCamera.y, printCamera.x, closest);
          float visible = 1. - smoothstep(4.,10.5,z);
          // Window depth varies linearly across a projected plane. Opposite
          // steps cancel on a slope, leaving the break at a fin or leaf.
          float bend = (back - d) - (d - front);
          float gap = bend / max(1. - closest,.00001);
          float face = smoothstep(.06,.36,gap);
          float reverse = smoothstep(.06,.36,-gap);
          // A pale lip on the near side and a dark cut on the far side.
          float lit = smoothstep(-.22,.22,((around.y-around.x)+(around.z-around.w))/max(1.-closest,.00001));
          colour *= 1. - .69 * visible * reverse;
          colour = mix(colour, vec3(.96,.76,.89), visible * face * (.43 + .24*lit));
        }
        gl_FragColor = vec4(max(colour * (vignette + scan), 0.), 1.);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  return {
    material,
    render: (renderer) => quad.render(renderer),
    dispose() {
      material.dispose();
      quad.dispose();
    },
  };
}

// The instrument's own reading of the picture: one temperature per cell of a small grid, two bytes
// each, for the automatic level and span and for a spot reading at a point. `thermalProbe` is the
// grid's origin and step on the sheet (step 0 reads one point).
export function createThermalMeter(uniforms, { width = 48, height = 32 } = {}) {
  const probe = { value: new THREE.Vector4(0, 0, 1, 1) };
  const material = new THREE.ShaderMaterial({
    name: "Thermal camera · meter",
    uniforms: { ...uniforms, thermalProbe: probe },
    vertexShader: /* glsl */ `
      varying vec2 sheet;
      void main() { sheet = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      ${TEMPERATURE_GLSL}
      uniform vec4 thermalProbe;
      varying vec2 sheet;
      void main() {
        vec2 uv = thermalProbe.xy + sheet * thermalProbe.zw;
        float t = clamp((temperature(uv, heatShadow(uv)) + 5.) / 85., 0., 1.) * 255.;
        gl_FragColor = vec4(floor(t) / 255., fract(t), 0., 1.);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  const grid = new THREE.WebGLRenderTarget(width, height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const point = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  grid.texture.name = point.texture.name = "Thermal meter";
  const pixels = new Uint8Array(width * height * 4),
    one = new Uint8Array(4);
  let pending = null;
  const decode = (bytes, i) => 85 * ((bytes[i] + bytes[i + 1] / 255) / 255) - 5;
  function release() {
    if (!pending) return;
    pending.gl.deleteSync(pending.fence);
    pending.gl.deleteBuffer(pending.buffer);
    pending = null;
  }
  const values = () => Array.from({ length: width * height }, (_, i) => decode(pixels, i * 4));
  return {
    // Draws the grid and starts reading it back without waiting. Returns the temperatures of an
    // earlier reading once the GPU has delivered them, or null. `still` reads at once.
    measure(renderer, { still = false, dry = false } = {}) {
      const target = renderer.getRenderTarget();
      const gl = renderer.getContext();
      let delivered = null;
      if (pending) {
        const state = gl.clientWaitSync(pending.fence, 0, 0);
        if (state === gl.TIMEOUT_EXPIRED && !still) return null;
        if (state !== gl.WAIT_FAILED) {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pending.buffer);
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          delivered = values();
        }
        release();
        if (!still) return delivered;
      }
      probe.value.set(0.5 / width, 0.5 / height, 1, 1);
      try {
        renderer.setRenderTarget(grid);
        quad.render(renderer);
        if (dry) return null;
        if (still || !gl.fenceSync) {
          renderer.readRenderTargetPixels(grid, 0, 0, width, height, pixels);
          return values();
        }
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, pixels.byteLength, gl.STREAM_READ);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          pending = { gl, fence, buffer };
          gl.flush();
        } else gl.deleteBuffer(buffer);
      } finally {
        renderer.setRenderTarget(target);
      }
      return delivered;
    },
    // One temperature at a point of the sheet (0..1 from the bottom left). A synchronous read of a
    // single texel: for a spot meter under the pointer, not for every frame.
    at(renderer, u, v) {
      const target = renderer.getRenderTarget();
      probe.value.set(u, v, 0, 0);
      try {
        renderer.setRenderTarget(point);
        quad.render(renderer);
        renderer.readRenderTargetPixels(point, 0, 0, 1, 1, one);
      } finally {
        renderer.setRenderTarget(target);
      }
      return decode(one, 0);
    },
    dispose() {
      release();
      material.dispose();
      quad.dispose();
      grid.dispose();
      point.dispose();
    },
  };
}
