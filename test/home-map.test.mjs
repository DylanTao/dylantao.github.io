// The "Find your way" map (bin/build_home_map.mjs): drawn from the house's own data, so it must agree
// with the configuration the scene loads, and its committed partial must be what the data gives today.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GEOMETRY, OUTPUT, buildMap, layoutMap, loadHouse, packRow, routineLines, warpFrom, withNeighbours } from "../bin/build_home_map.mjs";

const root = new URL("..", import.meta.url);
const house = loadHouse(fileURLToPath(root));
const { manifest } = house;
const layout = layoutMap(manifest, house.finish, house.roomBounds);
const ids = layout.cells.map((cell) => cell.id);

// Every destination the scene knows: its rooms, its walk places and its two views.
const expected = new Set([...manifest.rooms.map((room) => room.id), ...Object.keys(manifest.walk.places), ...Object.keys(manifest.views)]);

test("every room, place and view of the configuration has exactly one cell, and nothing else does", () => {
  assert.equal(new Set(ids).size, ids.length, "no destination is drawn twice");
  assert.deepEqual([...ids].sort(), [...expected].sort());
});

test("the committed partial is what the house's data draws today", () => {
  const { partial } = buildMap(fileURLToPath(root));
  const committed = readFileSync(new URL(OUTPUT, root), "utf8").replace(/\r\n/g, "\n");
  assert.equal(committed, partial, "run node bin/build_home_map.mjs");
  for (const id of expected) assert.match(committed, new RegExp(`data-world-destination="${id}"`), id);
});

test("cells sit inside the drawing, on their level, without overlapping", () => {
  for (const cell of layout.cells) {
    assert.ok(cell.x >= 0 && cell.x + cell.w <= GEOMETRY.width + 0.5, `${cell.id} is inside the map`);
    assert.ok(cell.w >= GEOMETRY.minCell - 0.5, `${cell.id} is wide enough for its name`);
    assert.equal(cell.y, GEOMETRY.top + cell.row * GEOMETRY.row);
  }
  for (const row of new Set(layout.cells.map((cell) => cell.row))) {
    const cells = layout.cells.filter((cell) => cell.row === row).sort((a, b) => a.x - b.x);
    for (let i = 1; i < cells.length; i++)
      assert.ok(cells[i].x >= cells[i - 1].x + cells[i - 1].w - 0.2, `${cells[i - 1].id} and ${cells[i].id} do not overlap`);
  }
});

test("the levels follow the house: the entrance on the clifftop, the upper rooms above, the terrace in front", () => {
  const level = Object.fromEntries(layout.cells.map((cell) => [cell.id, cell.level]));
  assert.equal(level.entrance, "clifftop");
  for (const room of manifest.rooms.filter((r) => r.floor >= 1.2)) assert.equal(level[room.id], "upper", room.id);
  for (const id of ["kitchen", "lounge", "gym", "study", "library"]) assert.equal(level[id], "living", id);
  for (const id of ["ocean-baths", "speakeasy", "garden", "outside"]) assert.equal(level[id], "sea", id);
  // Seen from the sea, north is on the left: the gym (north end) left of the kitchen, the kitchen left
  // of the cave study (south end).
  const x = Object.fromEntries(layout.cells.map((cell) => [cell.id, cell.x]));
  assert.ok(x.gym < x.kitchen && x.kitchen < x.study);
  assert.ok(x["ocean-baths"] < x.speakeasy);
});

test("reading and tab order go level by level from the top, north to south", () => {
  for (let i = 1; i < layout.cells.length; i++) {
    const [a, b] = [layout.cells[i - 1], layout.cells[i]];
    assert.ok(a.row < b.row || (a.row === b.row && a.x < b.x), `${a.id} before ${b.id}`);
  }
});

test("arrow-key neighbours: along the level, and to the nearest cell on the next level", () => {
  const cells = withNeighbours([
    { id: "a", row: 0, x: 0, w: 100 },
    { id: "b", row: 0, x: 200, w: 100 },
    { id: "c", row: 2, x: 0, w: 100 },
    { id: "d", row: 2, x: 150, w: 100 },
    { id: "e", row: 2, x: 400, w: 100 },
  ]);
  const by = Object.fromEntries(cells.map((cell) => [cell.id, cell]));
  assert.deepEqual([by.a.left, by.a.right, by.a.up, by.a.down], [null, "b", null, "c"]);
  assert.deepEqual([by.b.left, by.b.right, by.b.down], ["a", null, "d"]);
  assert.equal(by.e.up, "b", "an empty level between is skipped");
  // In the real map every neighbour exists and is symmetric along a level.
  const real = Object.fromEntries(layout.cells.map((cell) => [cell.id, cell]));
  for (const cell of layout.cells) {
    for (const key of ["left", "right", "up", "down"]) if (cell[key]) assert.ok(real[cell[key]], `${cell.id}.${key}`);
    if (cell.right) assert.equal(real[cell.right].left, cell.id);
  }
});

test("packing keeps order, removes overlap and stays as near the truth as it can", () => {
  const items = packRow(
    [
      { want: 10, width: 10 },
      { want: 12, width: 10 },
      { want: 50, width: 10 },
    ],
    2,
    0,
    100
  );
  assert.deepEqual(
    items.map((item) => item.at),
    [5, 17, 50]
  );
  const clipped = packRow([{ want: -20, width: 10 }], 0, 0, 100);
  assert.equal(clipped[0].at, 5);
  const warp = warpFrom([
    [0, 0],
    [10, 40],
  ]);
  assert.equal(warp(5), 20);
  assert.equal(warp(12), 42);
});

test("the plain lines come from the routine, and every cell has one", () => {
  const lines = routineLines(manifest);
  assert.match(lines.kitchen, /breakfast/i);
  for (const cell of layout.cells) assert.ok(cell.line.length > 3, `${cell.id} has a line`);
});
