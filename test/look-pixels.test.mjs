import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PICTURE_WIDTH,
  SCENE,
  chooserStops,
  dissolve,
  dissolveOrder,
  lookPicture,
  lookPictures,
  pixelAt,
  sceneView,
} from "../assets/js/look-pixels.mjs";

// The live looks, read from the one list in assets/js/theme.js.
const themeSource = readFileSync(new URL("../assets/js/theme.js", import.meta.url), "utf8");
const worlds = [...themeSource.matchAll(/\{ id: "([^"]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));

const colours = (picture) => {
  const seen = new Set();
  for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) seen.add(pixelAt(picture, x, y).join(","));
  return seen;
};

test("the scene: one label map, every row as wide as the first, every label known to every look", () => {
  assert.equal(SCENE.height, 27);
  for (const row of SCENE.rows) assert.equal(row.length, SCENE.width);
  const labels = new Set(SCENE.rows.join(""));
  assert.deepEqual(
    [...labels].filter((label) => !". o - v = ~ ^ * # % : c g | T W w _ G L d p A P s".split(" ").includes(label)),
    []
  );
  // The house is anchored right: the narrowest window still holds the whole house.
  const view = sceneView(72);
  assert.equal(view.at(71, 5), SCENE.rows[5][SCENE.width - 1]);
});

test("every live look has its own picture, and the chooser's stops follow window.siteArt.worlds", () => {
  assert.equal(worlds.length, 6);
  for (const world of worlds)
    assert.ok(
      lookPictures.some((entry) => entry.id === world.id),
      world.id
    );
  assert.deepEqual(chooserStops(worlds), worlds);
  // A look that is drawn but not built is shown only on a proof sheet, after the live looks.
  const proof = chooserStops(worlds, { coming: true });
  assert.equal(proof.length, 7);
  assert.deepEqual(proof.slice(0, 6), worlds);
  assert.deepEqual(proof[6], { id: "screen-print", name: "Screen print", coming: true });
  assert.ok(!worlds.some((world) => world.id === "screen-print"));
});

test("pictures are the window's size, drawn once, opaque, and the same on every draw", () => {
  for (const width of [PICTURE_WIDTH, 83, 72]) {
    for (const entry of lookPictures) {
      const picture = lookPicture(entry.id, width);
      assert.equal(picture.width, width);
      assert.equal(picture.height, SCENE.height);
      assert.equal(picture.data.length, width * SCENE.height * 4);
      for (let i = 3; i < picture.data.length; i += 4) assert.equal(picture.data[i], 255, entry.id);
      assert.equal(lookPicture(entry.id, width), picture);
      assert.deepEqual(entry.draw(sceneView(width)).data, picture.data);
    }
  }
  // An unknown look falls back to Photoreal's picture rather than a blank window.
  assert.deepEqual(lookPicture("not-a-look").data, lookPicture("realistic").data);
});

test("each picture keeps its look's law", () => {
  // Graphite noir: no pixel has colour.
  const graphite = lookPicture("pencil");
  for (const colour of colours(graphite)) {
    const [r, g, b] = colour.split(",").map(Number);
    assert.ok(r === g && g === b, colour);
  }
  // Thermal print: every pixel is on the one heat scale, or the instrument's pale brackets.
  const heat = ["#0e0719", "#2a0c4b", "#4c1580", "#8b1f88", "#c92f62", "#ec5a34", "#f8922a", "#fdc53f", "#ffeb8a", "#fffbe8", "#efe6f6"].map((hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")
  );
  for (const colour of colours(lookPicture("thermal"))) assert.ok(heat.includes(colour), colour);
  // The screen print: three inks on paper.
  assert.equal(colours(lookPicture("screen-print")).size, 4);
  // Field notes and Cosmic cel are flat: a small palette, no dithered ramps.
  assert.ok(colours(lookPicture("field-guide")).size <= 20);
  assert.ok(colours(lookPicture("cosmic")).size <= 16);
});

test("no two looks draw the same picture", () => {
  const pictures = lookPictures.map((entry) => lookPicture(entry.id));
  for (let a = 0; a < pictures.length; a++)
    for (let b = a + 1; b < pictures.length; b++) {
      let differ = 0;
      for (let i = 0; i < pictures[a].data.length; i += 4)
        if (
          pictures[a].data[i] !== pictures[b].data[i] ||
          pictures[a].data[i + 1] !== pictures[b].data[i + 1] ||
          pictures[a].data[i + 2] !== pictures[b].data[i + 2]
        )
          differ++;
      assert.ok(
        differ > (pictures[a].data.length / 4) * 0.5,
        lookPictures[a].id + " and " + lookPictures[b].id + " differ in only " + differ + " pixels"
      );
    }
});

test("the block dissolve: a fixed order of 2 x 2 blocks, all of one picture at 0, all of the other at 1", () => {
  const ranks = dissolveOrder(PICTURE_WIDTH, SCENE.height);
  assert.equal(ranks.length, PICTURE_WIDTH * SCENE.height);
  assert.deepEqual(dissolveOrder(PICTURE_WIDTH, SCENE.height), ranks);
  for (const rank of ranks) assert.ok(rank >= 0 && rank < 1);
  // Every pixel of a block shares its block's place.
  assert.equal(ranks[0], ranks[1]);
  assert.equal(ranks[0], ranks[PICTURE_WIDTH]);
  assert.equal(ranks[0], ranks[PICTURE_WIDTH + 1]);
  const from = lookPicture("realistic"),
    to = lookPicture("thermal"),
    out = { data: new Uint8ClampedArray(from.data.length) };
  assert.deepEqual(dissolve(out, from, to, ranks, 0).data, from.data);
  assert.deepEqual(dissolve(out, from, to, ranks, 1).data, to.data);
  // Halfway, about half the blocks have turned, and turning further only adds blocks.
  dissolve(out, from, to, ranks, 0.5);
  let turned = 0;
  for (let i = 0; i < ranks.length; i++) if (ranks[i] < 0.5) turned++;
  assert.ok(Math.abs(turned / ranks.length - 0.5) < 0.05);
  const later = ranks.filter((rank) => rank < 0.7).length;
  assert.ok(later > turned);
});
