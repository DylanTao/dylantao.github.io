import { BufferAttribute, Vector3 } from "../three.module.min.js";
import { bindGliders } from "./gliders.mjs";
import { coastWind } from "./wind-field.mjs";
import { bindWaterGarden } from "./water-garden.mjs";

// Runtime glue for the land beyond the mainland's walls (bin/build_coastal_hinterland.py, loaded
// lazily by the controller): the gliders, the gliderport's wind sock, and the outside camera's
// terrain grid.
//
// The retained grid (manifest `cameraCollision`) covers only the mainland and its beach. The build
// samples the new land into `hinterland.cameraGrid` on the same 2 m lattice; once the land is in
// the scene the two are merged so the camera cannot dip into it. Where both have a cell, the
// retained grid's value wins, so later changes to the mainland's grid carry through untouched.

export function mergeCameraGrid(base, extra) {
  if (!base || !extra?.elevations?.length || base.step !== extra.step) return base;
  const step = base.step;
  const offset = (a, b) => (a - b) / step;
  const aligned = (a, b) => Math.abs(offset(a, b) - Math.round(offset(a, b))) < 1e-6;
  if (!aligned(base.origin[0], extra.origin[0]) || !aligned(base.origin[1], extra.origin[1])) return base;
  const x0 = Math.min(base.origin[0], extra.origin[0]),
    z0 = Math.min(base.origin[1], extra.origin[1]),
    x1 = Math.max(base.origin[0] + (base.width - 1) * step, extra.origin[0] + (extra.width - 1) * step),
    z1 = Math.max(base.origin[1] + (base.height - 1) * step, extra.origin[1] + (extra.height - 1) * step);
  const width = Math.round((x1 - x0) / step) + 1,
    height = Math.round((z1 - z0) / step) + 1;
  // Cells neither grid samples are open sea: the lowest elevation either grid records.
  let floor = Infinity;
  for (const value of base.elevations) floor = Math.min(floor, value);
  const elevations = new Array(width * height).fill(floor);
  for (const grid of [extra, base]) {
    const di = Math.round(offset(grid.origin[0], x0)),
      dj = Math.round(offset(grid.origin[1], z0));
    for (let j = 0; j < grid.height; j++)
      for (let i = 0; i < grid.width; i++) elevations[(j + dj) * width + i + di] = grid.elevations[j * grid.width + i];
  }
  return { ...base, origin: [x0, z0], width, height, elevations };
}

// How a wind cone hangs (radians below horizontal) for the coast wind's `extension`, 0 in calm to 1
// at 15 knots: nearly straight down in still air, a few degrees below level when full.
export const sockDroop = (extension) => 0.05 + 1.2 * (1 - Math.min(1, Math.max(0, extension))) ** 1.4;

// The gliderport's wind sock follows the coast's one wind (wind-field.mjs coastWind.vane). The
// controller steps that wind at the start of each frame; the sock reads it when it is drawn, once
// per wind instant, so it turns and fills with the gusts and holds still whenever the wind does
// (pause, reduced motion, a hidden page). The node's local +Z runs from the hoop down the sock.
export function bindWindsock(root, entry, wind = coastWind) {
  const node = entry && root.getObjectByName(entry.node);
  if (!node || typeof wind?.vane !== "function") return null;
  const [x, , z] = entry.pivot;
  const vane = {},
    state = (node.userData.windsock = { yaw: 0, extension: 0, droop: 0, seconds: NaN });
  let posedSeconds = NaN,
    posedMinute = NaN;
  node.rotation.order = "YXZ";
  const pose = () => {
    const { seconds, minute } = wind.state;
    if (seconds === posedSeconds && minute === posedMinute) return;
    posedSeconds = seconds;
    posedMinute = minute;
    wind.vane(x, z, seconds, vane);
    state.yaw = vane.yaw;
    state.extension = vane.extension;
    state.droop = sockDroop(vane.extension);
    state.seconds = seconds;
    node.rotation.set(state.droop, vane.yaw, 0);
    // A slack sock bunches toward its hoop; the hoop itself stays round.
    node.scale.set(1, 1, 0.86 + 0.14 * vane.extension);
    node.updateMatrixWorld(true);
  };
  node.traverse((part) => {
    if (part.isMesh) part.onBeforeRender = pose;
  });
  pose();
  return { node, state, pose };
}

// The two near tiles use metre coordinates in the house frame. Grow small, three-sided
// sprays out of the existing crowns before the material and shadow passes see them. No
// alpha cards, extra draws or per-frame work. The base triangle sits just under the skin.
export function growCoastalScrub(root) {
  let added = 0;
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material?.name !== "hinterland scrub canopy") return;
    if (!/^hinterland_flora_(09|10)_09/.test(mesh.name) && !/^hinterland_flora_(09|10)_09/.test(mesh.parent?.name)) return;
    const g = mesh.geometry;
    const { position, normal, color } = g.attributes;
    if (!g.index || !normal || !color || g.userData.scrubSprays || Object.keys(g.attributes).length !== 3) return;
    if (!position || [position, normal, color].some((a) => a.isInterleavedBufferAttribute)) return;

    // Deterministic placement, independent of load order and the site's other animation.
    let seed = 721;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3(),
      n = new Vector3();
    const axis = new Vector3(),
      side = new Vector3(),
      rise = new Vector3(),
      base = new Vector3(),
      p = new Vector3();
    const positions = [],
      normals = [],
      colors = [],
      indices = [];
    // Three triangles per spray. Keep each tile within its 16-bit index buffer.
    const limit = Math.min(1800, Math.floor((65535 - position.count) / 4));
    function vertex(i, tone) {
      positions.push(p.x, p.y, p.z);
      normals.push(axis.x, axis.y, axis.z);
      colors.push(Math.min(1, color.getX(i) * tone), Math.min(1, color.getY(i) * tone), Math.min(1, color.getZ(i) * tone));
      if (color.itemSize === 4) colors.push(color.getW(i));
    }
    for (let k = 0; k < g.index.count && indices.length < limit * 9; k += 3) {
      const i = g.index.getX(k);
      a.fromBufferAttribute(position, i);
      // Stay off the axis of the open stair. The greener pine needles and riparian
      // leaves have red/green below .8 in coastal_hinterland_props.py.
      if (a.z < 12 || a.z > 37 || Math.abs(a.x) > 22 || a.y > 15 || color.getX(i) < 0.8 * color.getY(i)) continue;
      b.fromBufferAttribute(position, g.index.getX(k + 1)).sub(a);
      c.fromBufferAttribute(position, g.index.getX(k + 2)).sub(a);
      n.crossVectors(b, c);
      const area = 0.5 * n.length();
      if (area < 0.0001 || n.normalize().y < -0.05) continue;
      side.set(n.z, 0, -n.x);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      rise.crossVectors(n, side);
      const count = Math.min(18, Math.floor(area * 16 + random()));
      for (let j = 0; j < count && indices.length < limit * 9; j++) {
        const u = Math.sqrt(random()),
          v = random();
        base
          .copy(a)
          .addScaledVector(b, u * (1 - v))
          .addScaledVector(c, u * v)
          .addScaledVector(n, -0.025);
        if (Math.abs(base.x) < 2.6) continue;
        const angle = random() * Math.PI * 2;
        const h = 0.09 + random() * 0.155;
        axis.copy(n).addScaledVector(side, 0.85 * random() - 0.425);
        axis.y += 0.55;
        axis.normalize();
        const first = position.count + positions.length / 3;
        const tint = 0.78 + random() * 0.38;
        for (let d = 0; d < 3; d++) {
          const t = angle + (d * Math.PI * 2) / 3;
          p.copy(base)
            .addScaledVector(side, h * 0.4 * Math.cos(t))
            .addScaledVector(rise, h * 0.4 * Math.sin(t));
          vertex(i, tint * 0.78);
          indices.push(first + d, first + ((d + 1) % 3), first + 3);
        }
        p.copy(base).addScaledVector(axis, h);
        vertex(i, 1.34 * tint);
      }
    }
    if (!indices.length) return;
    const extend = (attribute, values) => {
      const array = new attribute.array.constructor(attribute.array.length + values.length);
      array.set(attribute.array);
      const result = new BufferAttribute(array, attribute.itemSize, attribute.normalized);
      if (!attribute.normalized) array.set(values, attribute.array.length);
      else
        for (let k = 0; k < values.length; k++)
          result.setComponent(attribute.count + Math.floor(k / attribute.itemSize), k % attribute.itemSize, values[k]);
      return result;
    };
    g.setAttribute("position", extend(position, positions));
    g.setAttribute("normal", extend(normal, normals));
    g.setAttribute("color", extend(color, colors));
    g.setIndex(extend(g.index, indices));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    g.userData.scrubSprays = indices.length / 9;
    added += g.userData.scrubSprays;
  });
  return added;
}

export function bindHinterland(root, config, clock, wind = coastWind) {
  const gliders = bindGliders(root, config.hinterland?.gliders, clock);
  const windsock = bindWindsock(root, config.hinterland?.windsock, wind);
  const waterGarden = bindWaterGarden(root, clock);
  config.cameraCollision = mergeCameraGrid(config.cameraCollision, config.hinterland?.cameraGrid);
  return { gliders, windsock, waterGarden };
}
