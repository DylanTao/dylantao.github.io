import * as THREE from "../three.module.min.js";
import { finishPhysicalMaterial, prepareGuideHair } from "./realism.mjs";

// Two monitors and two laptops share one glass mesh. The exporter can reorder its vertices, so follow each connected
// sheet and tell the displays apart by their width in metres.
const screenSize = 512;
const displays = [
  { width: 0.952, panel: [8, 8, 480, 270] },
  { width: 0.697, panel: [8, 294, 304, 171] },
  { width: 0.366, panel: [328, 294, 176, 110] },
  { width: 0.302, panel: [328, 420, 128, 83] },
];
function screenUV(geometry) {
  const p = geometry.attributes.position,
    index = geometry.index;
  if (!p || !index) return null;
  const parent = Array.from({ length: p.count }, (_, i) => i);
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < index.count; i++) parent[root(index.getX(i))] = root(index.getX(i - (i % 3)));
  const sheets = new Map();
  for (let i = 0; i < p.count; i++) {
    const id = root(i);
    if (!sheets.has(id)) sheets.set(id, { corners: [], normal: new THREE.Vector3() });
    sheets.get(id).corners.push(i);
  }
  const at = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < index.count; i += 3) {
    const a = at(index.getX(i));
    sheets.get(root(index.getX(i))).normal.add(
      at(index.getX(i + 1))
        .sub(a)
        .cross(at(index.getX(i + 2)).sub(a))
    );
  }
  const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  const found = new Set();
  for (const { corners, normal } of sheets.values()) {
    if (!normal.length()) return null;
    // Every display faces the chair, on the north side of the desk.
    normal.normalize().multiplyScalar(Math.sign(normal.x) || 1);
    const right = new THREE.Vector3(0, 1, 0).cross(normal).normalize(),
      up = normal.clone().cross(right);
    const places = corners.map((i) => [at(i).dot(right), at(i).dot(up)]);
    const span = (k) => [Math.min(...places.map((c) => c[k])), Math.max(...places.map((c) => c[k]))];
    const [left, end] = span(0),
      [low, high] = span(1);
    const display = displays.findIndex((d) => Math.abs((end - left) / d.width - 1) < 0.03);
    if (display < 0 || found.has(display)) return null;
    found.add(display);
    const [x, y, w, h] = displays[display].panel;
    corners.forEach((i, k) => {
      const s = (places[k][0] - left) / (end - left),
        t = (high - places[k][1]) / (high - low);
      uv.setXY(i, (x + s * w) / screenSize, 1 - (y + t * h) / screenSize);
    });
  }
  return found.size === displays.length ? uv : null;
}

// The MacBook rests on its desktop: the sun going down over the water.
function desktopPicture(ctx, x, y, w, h) {
  const fade = (top, bottom, stops) => {
    const paint = ctx.createLinearGradient(0, top, 0, bottom);
    for (const [at, color] of stops) paint.addColorStop(at, color);
    ctx.fillStyle = paint;
    ctx.fillRect(x, top, w, bottom - top);
  };
  const horizon = y + h * 0.6;
  fade(y, horizon, [
    [0, "#233a55"],
    [0.5, "#6d6379"],
    [0.82, "#c57f62"],
    [1, "#e3a06a"],
  ]);
  ctx.fillStyle = "#f7b26a";
  ctx.beginPath();
  ctx.arc(x + w * 0.5, horizon, h * 0.19, Math.PI, 0);
  ctx.fill();
  fade(horizon, y + h, [
    [0, "#4d7480"],
    [0.3, "#28566a"],
    [1, "#132f42"],
  ]);
  for (const [k, width] of [0.34, 0.24, 0.13].entries()) {
    ctx.fillStyle = k ? "#b98a6d" : "#e3a878";
    ctx.fillRect(x + w * (0.5 - width / 2), horizon + h * (0.045 + k * 0.06), w * width, h * 0.018);
  }
  // A menu bar and a short row of tools.
  ctx.fillStyle = "#2d4259";
  ctx.fillRect(x, y, w, h * 0.045);
  ctx.fillStyle = "#3a5566";
  ctx.fillRect(x + w * 0.29, y + h * 0.875, w * 0.42, h * 0.095);
  for (const [k, color] of ["#dd905a", "#8fb8b0", "#e6d6b4", "#75a7c5", "#c9705a", "#9fb27c"].entries()) {
    ctx.fillStyle = color;
    ctx.fillRect(x + w * (0.308 + k * 0.066), y + h * 0.893, w * 0.046, h * 0.06);
  }
}

// Three fictional files and a desktop for this room. Bake them once, with
// gutters for the smaller mip levels when the whole study fits in the home card.
function editorTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = screenSize;
  const ctx = canvas.getContext("2d");
  if (!ctx?.measureText) return null;
  const rect = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const pages = [
    [
      "pacific.js",
      [
        "// Swell off La Jolla",
        "const swell = [",
        "  { height: 0.6, period: 12 },",
        "  { height: 0.2, period: 8 }",
        "];",
        "",
        "function surface(time) {",
        "  let y = 0;",
        "  for (const wave of swell) {",
        "    const phase = 2 * Math.PI * time;",
        "    y += wave.height * Math.sin(",
        "      phase / wave.period",
        "    );",
        "  }",
        "  return y;",
        "}",
      ],
    ],
    [
      "daylight.js",
      [
        "// A day on the coast",
        "const dawn = 6.5;",
        "const dusk = 18.75;",
        "",
        "function light(hour) {",
        "  const day = dusk - dawn;",
        "  const t = (hour - dawn) / day;",
        "  if (t < 0 || t > 1) {",
        "    return 0;",
        "  }",
        "  return Math.sin(Math.PI * t);",
        "}",
      ],
    ],
    ["foam.js", ["function foam(s) {", "  const edge = 0.45;", "  if (s <= edge) {", "    return 0;", "  }", "  return s - edge;", "}"]],
  ];
  rect(0, 0, screenSize, screenSize, "#122031");
  desktopPicture(ctx, ...displays[3].panel);
  for (const [i, [title, lines]] of pages.entries()) {
    const [x, y, w, h] = displays[i].panel;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    const row = h / (lines.length + 2.5);
    rect(0, 0, w, h, "#1b2c40");
    rect(0, 0, w, row * 1.45, "#101c2e");
    rect(0, row * 1.45, 2.6 * row, h, "#17283b");
    rect(2.6 * row, 0, row * 8, 1.45 * row, "#2a3d51");
    rect(2.6 * row, 1.35 * row, row * 8, 1.5, "#dd905a");
    rect(0, h - row * 0.5, w, row * 0.5, "#213c51");
    rect(2.6 * row, row * (4.55 + i), w, row, "#2a4054");
    // Leave room for the last punctuation even with a wider system font.
    const columns = Math.max(...lines.map((line) => line.length));
    const size = row * 0.88;
    ctx.font = `600 ${size}px monospace`;
    const width = columns * ctx.measureText("M").width;
    const available = w - row * 4;
    if (width > available) ctx.font = `600 ${(size * available) / width}px monospace`;
    const advance = ctx.measureText("M").width;
    ctx.fillStyle = "#91b0c1";
    ctx.fillText(title, 3.5 * row, 1.05 * row);
    for (const [k, line] of lines.entries()) {
      const baseline = (2.4 + k) * row;
      ctx.fillStyle = "#59768c";
      ctx.fillText(String(k + 1), row * 0.75, baseline);
      let start = row * 3.4;
      for (const part of line.split(/(\b(?:function|const|return|if|for|of|let|Math)\b|\d+(?:\.\d+)?)/)) {
        if (!part) continue;
        ctx.fillStyle = line.startsWith("//")
          ? "#6e968e"
          : part === "Math"
            ? "#75a7c5"
            : /^\d/.test(part)
              ? "#96bfad"
              : /^[a-z]+$/.test(part)
                ? "#e09b67"
                : "#afc6ce";
        ctx.fillText(part, start, baseline);
        start += part.length * advance;
      }
    }
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

// Keep the authored strips if a room export changes or a canvas is
// unavailable. Only the cached physical materials belong to this pass.
function dressDisplays(meshes, textures) {
  const glass = meshes.find((m) => m.material.name === "monitor screen glass");
  if (!glass?.material.isMeshStandardMaterial || glass.material.emissiveMap) return;
  const strips = meshes.filter((m) => m.material.name?.startsWith("screen code "));
  if (strips.length !== 3) return;
  const uv = screenUV(glass.geometry);
  if (!uv) return;
  const map = textures.get("editor") ?? editorTexture();
  if (!map) return;
  textures.set("editor", map);
  glass.geometry.setAttribute("uv", uv);
  glass.material.emissiveMap = map;
  glass.material.emissive.setRGB(1, 1, 1);
  glass.material.needsUpdate = true;
  for (const m of strips) m.material.visible = false;
}

export function createArtDirection({ surfaceInk = false, shirtPrint } = {}) {
  // Separate authoring comparison, not a learned renderer or a tonal-art-map implementation.
  let contactLighting;
  const textures = new Map();
  const outlines = new Set();
  const gradient = new THREE.DataTexture(new Uint8Array([65, 155, 245]), 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;

  function texture(kind) {
    if (textures.has(kind)) return textures.get(kind);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 73.31) % 256,
        y = (i * 39.17) % 256;
      ctx.strokeStyle = kind === "ink" ? "rgba(25,34,43,.16)" : "rgba(55,38,20,.065)";
      ctx.fillStyle = ctx.strokeStyle;
      if (kind === "ink") {
        if (i < 400) {
          ctx.beginPath();
          ctx.arc(x, y, 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 3, y - 5);
          ctx.stroke();
        }
      } else if (kind === "fabric") {
        ctx.fillRect(x, y, 1, 5);
        ctx.fillRect(x, y, 5, 1);
      } else if (kind === "wood") {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 2, y + 8, x - 2, y + 22, x, y + 48);
        ctx.stroke();
      } else {
        ctx.fillRect(x, y, 1 + (i % 3), 1);
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    textures.set(kind, map);
    return map;
  }

  function apply(root, style) {
    const meshes = [];
    root.traverse((o) => {
      if (o.isMesh && !o.userData.outline && !o.userData.fixedMaterial) meshes.push(o);
    });
    for (const mesh of meshes) {
      if (mesh.isSkinnedMesh) prepareGuideHair(mesh);
      const base = (mesh.userData.baseMaterial ||= mesh.material);
      const cache = (mesh.userData.styleMaterials ||= {});
      if (!cache[style]) {
        const make = (source) => {
          if (style === "realistic") return finishPhysicalMaterial(source, mesh, contactLighting, shirtPrint);
          if (style === "illustrated") {
            const color = source.color.clone();
            const printPalette = {
              "chalk limestone": 0xf6c9a8,
              "warm cut stone": 0x85809d,
              "pale oak": 0xeaaa6e,
              "honey ash": 0xac653f,
              linen: 0xf7e5c7,
              "sage textile": 0x6fa5ac,
              "olive leaf": 0x3b9878,
              terracotta: 0xe76e50,
              "onsen turquoise": 0x4eb7bf,
            };
            if (printPalette[source.name]) color.setHex(printPalette[source.name]);
            else if (color.getHSL({}).l > 0.15) color.offsetHSL(0, 0.16, 0);
            const m = new THREE.MeshToonMaterial({ color, map: source.map || texture("ink"), gradientMap: gradient, side: source.side });
            m.name = source.name;
            // Printed shadows: blue color separation, a halftone screen, and
            // intersecting hatch marks. Stable screen-space ink never crawls.
            m.onBeforeCompile = (shader) => {
              if (surfaceInk) {
                shader.vertexShader = "varying vec3 vSurfaceInk;\n" + shader.vertexShader;
                shader.vertexShader = shader.vertexShader.replace(
                  "#include <project_vertex>",
                  "vSurfaceInk = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>"
                );
                shader.fragmentShader = "varying vec3 vSurfaceInk;\n" + shader.fragmentShader;
              }
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <opaque_fragment>",
                `
                float shade = 1.0 - smoothstep(-0.2, 0.85, dot(${surfaceInk ? "inverseTransformDirection(normal, viewMatrix)" : "normal"}, normalize(vec3(-0.6, 0.8, 0.4))));
                vec2 paper = gl_FragCoord.xy;
                float dots = 1.0 - smoothstep(0.14, 0.23, length(fract(paper / 5.0) - 0.5));
                float hatchA = 1.0 - smoothstep(0.09, 0.19, abs(fract((paper.x + paper.y * 1.4) / 9.0) - 0.5));
                float hatchB = 1.0 - smoothstep(0.08, 0.17, abs(fract((paper.x - paper.y * 1.1) / 13.0) - 0.5));
                ${
                  surfaceInk
                    ? `
                vec2 strokes = vec2(dot(vSurfaceInk, vec3(33.0, 46.0, 17.0)), dot(vSurfaceInk, vec3(27.0, -38.0, 21.0)));
                vec2 footprint = max(fwidth(strokes), vec2(0.015));
                vec2 lines = vec2(1.0) - smoothstep(vec2(0.09), vec2(0.09) + footprint, abs(fract(strokes) - 0.5));
                // Fade unresolved strokes into their average coverage instead of temporal shimmer.
                lines = mix(lines, vec2(0.18), smoothstep(vec2(0.35), vec2(0.8), footprint));
                hatchA = lines.x; hatchB = lines.y; dots = 0.0;
                `
                    : ""
                }
                outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.48, 0.57, 0.86) + vec3(0.028, 0.025, 0.10), shade * 0.66);
                float ink = dots * shade * 0.35 + hatchA * smoothstep(0.40, 0.85, shade) * 0.34 + hatchB * smoothstep(0.7, 1.0, shade) * 0.30;
                outgoingLight = mix(outgoingLight, vec3(0.025, 0.036, 0.068), min(ink, 0.72));
                #include <opaque_fragment>
              `
              );
            };
            return m;
          }
          const m = source.clone();
          m.roughness = style === "realistic" ? Math.min(m.roughness ?? 0.7, 0.7) : 0.86;
          if (mesh.isSkinnedMesh) m.roughness = /hair/i.test(source.name) ? 0.5 : /skin/i.test(source.name) ? 0.74 : 0.86;
          if (style === "realistic" && !source.map && !mesh.isSkinnedMesh) {
            const grain = /wood|oak|\bash\b/i.test(source.name) ? "wood" : /linen|textile|cotton|trousers/i.test(source.name) ? "fabric" : "stone";
            m.map = texture(grain);
            m.bumpMap = m.map;
            m.bumpScale = grain === "fabric" ? 0.013 : 0.025;
            m.roughness = grain === "fabric" ? 0.93 : grain === "wood" ? 0.46 : 0.62;
            if (/water|turquoise/i.test(source.name)) {
              m.roughness = 0.1;
              m.metalness = 0.25;
              m.bumpScale = 0.006;
            }
          }
          return m;
        };
        cache[style] = Array.isArray(base) ? base.map(make) : make(base);
      }
      mesh.material = cache[style];
      if (style === "illustrated" && !mesh.userData.inkOutline) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x202634, side: THREE.BackSide });
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            "#include <begin_vertex>",
            mesh.isSkinnedMesh
              ? "vec3 transformed = vec3(position + normal * 0.005);"
              : "vec3 transformed = vec3(position + normal * (0.014 + 0.004 * sin(position.x * 23.0 + position.y * 19.0)));"
          );
        };
        const outline = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat);
        if (mesh.isSkinnedMesh) {
          outline.bindMode = mesh.bindMode;
          outline.bind(mesh.skeleton, mesh.bindMatrix);
        }
        outline.userData.outline = true;
        outline.raycast = () => {};
        mesh.add(outline);
        mesh.userData.inkOutline = outline;
        outlines.add(outline);
      }
      if (mesh.userData.inkOutline) mesh.userData.inkOutline.visible = style === "illustrated";
      mesh.castShadow = mesh.receiveShadow = true;
    }
    if (style === "realistic") dressDisplays(meshes, textures);
  }

  return {
    apply,
    setContactLighting(uniforms) {
      contactLighting = uniforms;
    },
    forget(root) {
      root.traverse((o) => {
        if (o.userData.outline) outlines.delete(o);
      });
    },
    dispose() {
      gradient.dispose();
      textures.forEach((t) => t.dispose());
      outlines.forEach((o) => o.material.dispose());
      outlines.clear();
    },
  };
}
