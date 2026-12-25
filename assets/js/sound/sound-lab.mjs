// The sound lab's memory: the parameters each interface and object sound had before the December
// 2026 restraint passes, so _pages/sound-lab.md can play "before" beside "after" and
// bin/render_site_sound.cjs --tuning=before can measure them. Nothing on an ordinary page imports this.
import { TUNING } from "./gesture-foley.mjs";

const before = Object.freeze({
  materials: {
    ...TUNING.materials,
    latch: {
      modes: [
        [610, 0.62, 0.025],
        [1230, 0.22, 0.018],
        [1790, 0.08, 0.013],
      ],
      grain: 0.17,
      attack: 0.002,
    },
    detent: {
      modes: [
        [830, 0.55, 0.054],
        [2080, 0.21, 0.024],
        [350, 0.2, 0.035],
      ],
      grain: 0.12,
      attack: 0.003,
    },
    ceramic: {
      modes: [
        [236, 0.4, 0.05],
        [1630, 0.36, 0.075],
        [2890, 0.2, 0.046],
        [4350, 0.07, 0.027],
      ],
      grain: 0.1,
      attack: 0.0015,
    },
  },
  levels: {
    ...TUNING.levels,
    latch: 0.245,
    detent: 0.245,
    rail: 1,
    landCeramic: { base: 0.11, perForce: 0.52 },
    pour: { base: 0.03, perForce: 0.2 },
    drip: { base: 0.035, perForce: 0.11 },
  },
});

export const TUNINGS = Object.freeze({ before, after: TUNING });

// The instrument lab's events before the pass rang longer and sent more to the room. `notes` are the
// current score's notes for `event`; "before" gives them back as they were.
const BEFORE_NOTES = Object.freeze({
  tap: [{ length: 0.06 }],
  open: [{ length: 0.5 }, { length: 0.5 }, { length: 0.5 }],
  close: [{ length: 0.4 }, { length: 0.4 }],
  switch: [{ length: 0.5 }, { length: 0.7 }],
  point: [{ length: 0.45 }],
});
export function engineNotes(event, notes, tuning) {
  if (tuning !== "before" || !BEFORE_NOTES[event]) return notes;
  return notes.map((note, i) => {
    const { room: _room, ...rest } = note;
    return { ...rest, ...BEFORE_NOTES[event][i] };
  });
}
