// Rule 3 of the December 7 restraint pass, read from the numbers (assets/js/sound/gesture-foley.mjs):
// contact sounds are felt more than heard. The rendered measurements live in
// bin/render_site_sound.cjs --interface; this keeps the parameters from drifting back.
import assert from "node:assert/strict";
import test from "node:test";
import { TUNING, createGestureFoley } from "../assets/js/sound/gesture-foley.mjs";
import { TUNINGS, engineNotes } from "../assets/js/sound/sound-lab.mjs";
import { MODES, play } from "../assets/js/sound/score.mjs";

const before = TUNINGS.before;
const dB = (ratio) => 20 * Math.log10(ratio);
const level = ({ base, perForce }, force) => base + perForce * force;

test("preparing a pour stays silent and even an early landing plays the exact loop", () => {
  function capture(sampleRate, frames) {
    const buffers = [],
      started = [];
    const connect = (next) => next;
    const context = {
      state: "suspended",
      currentTime: 0,
      sampleRate,
      createBuffer(channels, length) {
        const data = new Float32Array(length);
        buffers.push(data);
        return { getChannelData: () => data };
      },
      createBufferSource: () => ({
        connect,
        playbackRate: { setTargetAtTime() {} },
        start() {
          started.push(this.buffer.getChannelData(0));
        },
        stop() {},
        addEventListener() {},
      }),
      createBiquadFilter: () => ({ connect, frequency: {} }),
      createGain: () => ({ connect, gain: { cancelScheduledValues() {}, setTargetAtTime() {} } }),
    };
    const foley = createGestureFoley({ context, dry: {} });
    foley.preparePour();
    assert.equal(buffers.length, 0);
    context.state = "running";
    for (let i = 0; i < frames; i++) foley.preparePour();
    assert.deepEqual(foley.evidence(), { active: 0, cues: {} });
    assert.equal(started.length, 0);
    // Four batches finish the stream. One further call prepares exactly
    // the next drop, even if the hand stays in the air for many frames.
    assert.equal(buffers.length, frames > 4 ? 2 : frames ? 1 : 0);
    // A drop at the start of the stream has its own seed and buffer.
    foley.play("drip", 0.3);
    if (frames > 4) assert.equal(started[0], buffers[1]);
    foley.play("pour", 0.5);
    foley.preparePour();
    assert.equal(buffers.length, 2);
    assert.equal(started.length, 2);
    return started;
  }
  for (const rate of [44100, 48000]) {
    const cold = capture(rate, 0);
    assert.ok(cold[1].some((v) => Math.abs(v) > 0.8));
    for (const frames of [1, 2, 3, 4, 5, 15]) assert.deepEqual(capture(rate, frames), cold);
  }
});

test("the mug is a felt-footed set-down: a low body, one short partial under it, nothing above 2 kHz", () => {
  const { modes, attack, tone } = TUNING.materials.ceramic;
  const body = modes.filter(([hz]) => hz >= 160 && hz <= 260);
  const partials = modes.filter(([hz]) => hz > 260);
  assert.ok(body.length >= 1, "the desk answers between 160 and 260 Hz");
  assert.equal(partials.length, 1, "one ceramic partial");
  const [[hz, weight, decay]] = partials;
  assert.ok(hz >= 1100 && hz <= 1400, `the partial sits near 1.1 to 1.4 kHz, not ${hz}`);
  const loudestBody = Math.max(...body.map(([, w]) => w));
  assert.ok(dB(weight / loudestBody) <= -12, "the partial is at least 12 dB under the body");
  assert.ok(decay * Math.log(100) <= 0.04, "the partial is 40 dB down in about 35 ms");
  assert.ok(
    modes.every(([f]) => f < 2000),
    "nothing above 2 kHz"
  );
  assert.ok(tone && tone <= 0.1, "its grain of noise is darkened");
  assert.ok(attack >= 0.002 && attack <= 0.008, "a soft front, not a click");
});

test("the ice contact stays under the mug, below 2 kHz and fades within 75 ms", () => {
  const { modes, attack } = TUNING.materials.ice;
  assert.ok(attack >= 0.003 && attack <= 0.008);
  assert.ok(TUNING.levels.ice < level(TUNING.levels.landCeramic, 0.2));
  assert.ok(modes.every(([hz, , decay]) => hz < 2000 && decay * Math.log(100) < 0.075));
});

test("the mug, pour and drip are quieter than before by the agreed margins", () => {
  for (const force of [0.08, 0.3, 0.6, 1])
    assert.ok(dB(level(TUNING.levels.landCeramic, force) / level(before.levels.landCeramic, force)) <= -10, `land ${force}`);
  for (const force of [0.06, 0.2, 0.8, 1]) {
    assert.ok(dB(level(TUNING.levels.pour, force) / level(before.levels.pour, force)) <= -8, `pour ${force}`);
    assert.ok(dB(level(TUNING.levels.drip, force) / level(before.levels.drip, force)) <= -6, `drip ${force}`);
  }
  // The pour keeps its character: the same balance of thin and full streams.
  const ratio = (l) => l.perForce / l.base;
  assert.ok(Math.abs(ratio(TUNING.levels.pour) - ratio(before.levels.pour)) < 0.3);
});

test("the retired press is still available in the listening archive", () => {
  assert.ok(dB(TUNING.levels.latch / before.levels.latch) <= -6);
  assert.ok(
    TUNING.materials.latch.modes.every(([hz]) => hz <= 1300),
    "every latch mode under about 1.3 kHz"
  );
});

test("a Style step sits under 1 kHz and the quieter slider still moves continuously", () => {
  const { modes, attack } = TUNING.materials.detent;
  // Even the fastest playback variation at the top end stays under 1 kHz.
  assert.ok(modes.every(([hz]) => hz * 1.016 * 1.21 < 1000));
  assert.ok(attack >= 0.005);
  assert.ok(dB(TUNING.levels.detent / before.levels.detent) < -8);
  assert.ok(dB(TUNING.levels.rail / before.levels.rail) < -6);
});

test("the instrument lab's events are over within a quarter second, at the same pitches as before", () => {
  for (const mode of MODES)
    for (const [event, detail] of [
      ["tap", {}],
      ["open", {}],
      ["close", {}],
      ["switch", { on: true }],
      ["point", { index: 2 }],
    ]) {
      const notes = play(event, mode, detail);
      const old = engineNotes(event, notes, "before");
      assert.deepEqual(
        notes.map((n) => n.midi),
        old.map((n) => n.midi),
        `${mode} ${event}: pitches follow the hour's key, unchanged`
      );
      for (const n of notes) {
        assert.ok(n.length <= 0.35, `${mode} ${event} rings ${n.length} s`);
        assert.ok(n.room <= 0.1, `${mode} ${event} sends ${n.room} to the room`);
      }
    }
});
