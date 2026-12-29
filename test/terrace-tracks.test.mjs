import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { fitTerraceTracks } from "../assets/js/home-scene/terrace-tracks.mjs";
import { BODY } from "../assets/js/home-scene/colliders.mjs";

const base = new URL("../assets/models/home/", import.meta.url);
const config = JSON.parse(readFileSync(new URL("manifest.json", base)));
const box = () => new THREE.Box3();

test("both sliding panels and the full travel of each pull clear the built rooms", async () => {
  const shell = await nativeHouseGeometry(config.shell, config, base);
  const leaves = config.facade.doors.map(({ node }) => shell.getObjectByName(node));
  const closed = leaves.map((leaf) => box().setFromObject(leaf, true));
  assert.equal(fitTerraceTracks(shell), true);
  shell.updateMatrixWorld(true);
  assert.equal(fitTerraceTracks(shell), false);
  const swept = [];
  const point = new THREE.Vector3();
  for (const [i, leaf] of leaves.entries()) {
    const rest = box().setFromObject(leaf, true);
    assert.ok(rest.min.distanceTo(closed[i].min) < 0.001 && rest.max.distanceTo(closed[i].max) < 0.001);
    const slide = leaf.userData.slideX;
    assert.ok(slide < -1.65);
    const panel = box(),
      pull = box();
    leaf.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) {
        point.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld);
        (Math.abs(point.z - 3.56) > 0.031 ? pull : panel).expandByPoint(point);
      }
    });
    assert.ok(pull.min.x > rest.max.x - 0.17 && pull.max.x < rest.max.x - 0.09);
    // Include the brackets connecting the two handles through the glass.
    for (const part of [panel, pull]) {
      part.min.x += slide;
      swept.push(part.expandByScalar(0.001));
    }
    if (leaf.userData.facadeDoor === "lounge") {
      for (const [x] of config.retreat.patioRoute.slice(1, 3)) {
        assert.ok(x - BODY.radius > rest.max.x + slide && x + BODY.radius < rest.max.x);
      }
    }
  }
  const triangle = new THREE.Triangle();
  for (const file of new Set([config.shell, ...config.rooms.map((r) => r.file).filter(Boolean)])) {
    const root = file === config.shell ? shell : await nativeHouseGeometry(file, config, base);
    root.traverse((o) => {
      if (!o.isMesh || leaves.some((leaf) => leaf.getObjectById(o.id))) return;
      const {
        index,
        attributes: { position },
      } = o.geometry;
      const bounds = box().setFromBufferAttribute(position).applyMatrix4(o.matrixWorld);
      const possible = swept.filter((b) => b.intersectsBox(bounds));
      if (!possible.length) return;
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        triangle.setFromAttributeAndIndices(
          position,
          index ? index.getX(j) : j,
          index ? index.getX(j + 1) : j + 1,
          index ? index.getX(j + 2) : j + 2
        );
        triangle.a.applyMatrix4(o.matrixWorld);
        triangle.b.applyMatrix4(o.matrixWorld);
        triangle.c.applyMatrix4(o.matrixWorld);
        for (const b of possible) assert.ok(!b.intersectsTriangle(triangle), o.name + " enters sweep " + swept.indexOf(b));
      }
    });
  }
});
