// Run against the controller source from the repo root. The full browser test
// exercises the real pick and motion. This isolates boundary input sequences.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const fn = process.argv[2] || "assets/js/home-scene/controller.mjs";
const source = fs.readFileSync(fn, "utf8").replaceAll("\r\n", "\n");
const from = source.indexOf("const canvas = renderer.domElement;"),
  to = source.indexOf('listen(canvas, "pointerleave"', from);
assert(from > 0 && to > from);
const script = source.slice(from, to);
const setup = new (require("node:vm").Script)(script);
const trials = [
  ["slight motion", [3], 5, "", "tap"],
  ["fractional", [5.5], 5.5, "", "coast"],
  ["return to contact", [80, 0], 0, "room", ""],
  ["last event alone", [], 70, "room", ""],
  ["genuine tap", [], 0, "room", "room"],
  ["return carrying record", [80], 0, "record", ""],
  ["record back out", [80, 1], 1, "record", ""],
  ["release outside", [22], 80, "record", "coast drop"],
  ["fling", [12, 16, 21, 25], 25, "", "coast"],
  ["flick while paused", [10, 20], 26, "pause", ""],
  ["pan without move", [], 0, "pan", ""],
];
let failed = 0;
for (const pointerType of ["touch", "mouse", "pen"]) {
  for (const [name, moves, end, mode, expected] of trials) {
    let pointer = null,
      result = [],
      calls = [],
      listeners = {};
    const canvas = { setAttribute() {}, setPointerCapture() {}, getBoundingClientRect: () => ({ width: 390, height: 884 }) };
    const s = {
      renderer: { domElement: canvas },
      config: { rooms: [] },
      canvasLabel: () => "",
      listen: (e, n, f) => (listeners[n] = f),
      walkButton: null,
      interruptShotMove() {},
      clearOpeningView() {},
      visit: null,
      inertia: {
        stop() {},
        clearTrack() {},
        track() {},
        release() {
          result.push("coast");
          return true;
        },
      },
      touches: new Map(),
      pointer,
      pick: () => (mode === "room" ? null : { userData: { action: { type: mode, index: 12 } } }),
      explore: { explore() {} },
      followClock: false,
      pinch: null,
      orbitDrag: (x, y) => [x, y],
      orbitBy: (x, y) => {
        calls.push([x, y]);
        return { yaw: x, pitch: y };
      },
      labEnabled: false,
      currentRoom: "overview",
      roomAt: () => "gym",
      showHint() {},
      visitRoom() {
        result.push("room");
      },
      dropRecord(i) {
        assert.equal(i, 12);
        result.push("drop");
      },
      activate() {
        result.push("tap");
      },
      requestFrame() {},
      reduced: false,
      paused: mode === "pause",
    };
    setup.runInNewContext(s);
    const event = (dx) => ({ pointerType, button: mode === "pan" ? 2 : 0, clientX: 160 + dx, clientY: 422, pointerId: 6, timeStamp: 10 });
    listeners.pointerdown(event(0));
    for (const x of moves) listeners.pointermove(event(x));
    listeners.pointerup(event(end));
    if (result.join(" ") !== expected || s.pointer !== null || s.touches.size !== 0 || (name === "return to contact" && calls.length !== 2)) {
      failed++;
      console.log(pointerType, name, result, calls);
    }
  }
}
console.log({ cases: trials.length * 3, failed });
if (failed) process.exitCode = 1;
