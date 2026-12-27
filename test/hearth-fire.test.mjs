import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { createFurnitureFire, drawHearths } from "../assets/js/home-scene/furniture-fire.mjs";
import { createSilkscreenDrawing, silkInksAt } from "../assets/js/home-scene/silkscreen-world.mjs";

test("the hearth burns three splits while visible and holds its fuel offscreen and in a still", (t) => {
  const room = new THREE.Scene();
  const fire = createFurnitureFire(room);
  t.after(() => fire.dispose());
  const logs = room.children.filter((node) => node.name.startsWith("Hearth · burning split"));
  assert.equal(logs.length, 3);
  const before = fire.evidence();
  fire.update(0);
  for (let i = 1; i <= 24; i++) fire.update(i / 24);
  const after = fire.evidence();
  for (const i of [0, 1, 2]) {
    assert.ok(after.fuel[i] < before.fuel[i]);
    assert.ok(after.char[i] > before.char[i]);
  }
  const heights = logs.map((log) => log.scale.y);
  fire.update(20, { visible: false });
  assert.deepEqual(fire.evidence(), after);
  fire.update(21, { reduced: true });
  const paused = fire.evidence();
  assert.ok(paused.still);
  assert.deepEqual(paused.fuel, after.fuel);
  fire.update(70, { reduced: true });
  assert.deepEqual(fire.evidence(), paused);
  fire.update(70.1);
  assert.ok(fire.evidence().steps - after.steps <= 3, "resume skips elapsed time offscreen");
  logs.forEach((log, i) => assert.ok(log.scale.y < heights[i]));
});

test("the silkscreen hearth takes its two inks and paper from the current hour", (t) => {
  const room = new THREE.Scene();
  const fire = createFurnitureFire(room);
  const paper = createSilkscreenDrawing({});
  t.after(() => {
    fire.dispose();
    paper.dispose();
  });
  fire.update(0, { look: "silkscreen", reduced: true });
  const depth = new THREE.Texture();
  let draws = 0;
  const renderer = {
    autoClear: true,
    render(scene) {
      draws++;
      const { uniforms } = scene.children[0].material;
      assert.equal(uniforms.sceneDepth.value, depth);
      assert.equal(uniforms.overprint.value, true);
      const palette = silkInksAt(minute);
      assert.deepEqual(
        uniforms.silkInks.value.map((ink) => ink.toArray()),
        [palette.inks[0], palette.inks[2], palette.paper]
      );
    },
  };
  let minute;
  for (minute of [330, 720, 1090, 1330]) {
    paper.setHour(minute);
    drawHearths(renderer, room, new THREE.PerspectiveCamera(), depth, 800, 600, paper.hearthInks);
    assert.equal(renderer.autoClear, true);
  }
  assert.equal(draws, 4);
});
