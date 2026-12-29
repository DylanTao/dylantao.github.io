// What Duh does with its time: one state machine, no DOM. The page feeds it time, the visitor's input
// and what it can see (the pointer near, music playing, a throw to the side); the machine answers with
// commands the page carries out. Every timing is in DUH_LIFE_TIMING, and everything that changes with
// the look is in DUH_TEMPERAMENTS: nothing else in Duh knows which look the page is in.
//
// States: rest, attend (a small answer to the pointer or a pat), walk, activity, music, aside (it has
// learned to keep to one side) and roam (moving about the margins after a long quiet while aside).

export const DUH_LIFE_TIMING = Object.freeze({
  // The pointer counts as near inside this radius (px), and has to rest there this long (s).
  attendRadius: 110,
  attendDwell: 0.9,
  // Between two answers to the same pointer.
  attendCooldown: 9,
  // No walk or activity starts within this long of the visitor scrolling, typing, selecting or pointing.
  inputQuiet: 3,
  // The first walk after the page settles, and the gap between walks (multiplied by the temperament).
  walkFirst: 6,
  walkGap: 11,
  // Activities need the visitor idle this long, and come at most once a minute or two.
  activityIdle: 20,
  activityFirst: 45,
  activityGap: [60, 120],
  // Learning: this many throws to the side in one visit, a landing within this share of the width.
  asideThrows: 2,
  asideBand: 0.22,
  // While aside: idle this long before it stretches and moves about the margins, then this long between.
  roamAfter: 90,
  roamGap: 30,
  // Music: how long the page waits to know what is playing before it chooses for an unknown piece.
  musicUnknown: 3,
});

// The temperament of each look. Photoreal is the default; a look not listed here uses it.
// tempo: playback speed of every piece; often: multiplies the gaps (higher is quieter); activities:
// the repertoire in the order it is offered (what is not listed is left out); attend: the small
// answers to a pointer, taken in turn; pat: the answer to a pat on the head; rest: the pose it keeps;
// walk: its pace (px/s) and what its arms do; approach: whether it comes over to a pointer that rests
// a little way off; halfTime: it moves to every other beat of the music.
function temperament(id, { tempo, often, activities, attend, pat, speed, approach = false, roll = false, arms = "balance" }) {
  return Object.freeze({
    id,
    tempo,
    often,
    activities: Object.freeze(activities),
    attend: Object.freeze(attend),
    pat,
    rest: "tucked",
    walk: Object.freeze({ speed, arms, roll }),
    approach,
    halfTime: false,
  });
}
export const DUH_TEMPERAMENTS = Object.freeze({
  realistic: Object.freeze({
    id: "realistic",
    tempo: 1,
    often: 1,
    activities: Object.freeze(["street-dance", "ballet", "heel-toe", "body-wave", "workout", "climb", "cooking"]),
    attend: Object.freeze(["wave", "lean", "step-aside"]),
    pat: "pat-bounce",
    rest: "tucked",
    walk: Object.freeze({ speed: 58, arms: "balance", roll: true }),
    approach: true,
    halfTime: false,
  }),
  // Quick held cels. The broad wave reads even when the drawing changes only on twos.
  cosmic: temperament("cosmic", {
    tempo: 1.15,
    often: 1,
    speed: 68,
    roll: true,
    approach: true,
    activities: ["street-dance", "heel-toe", "climb", "workout"],
    attend: ["wave", "step-aside", "lean"],
    pat: "pat-bounce",
  }),
  // Stop to inspect a field specimen, then climb for a better view.
  "field-guide": temperament("field-guide", {
    tempo: 0.94,
    often: 1.15,
    speed: 51,
    activities: ["climb", "body-wave", "muse", "cooking"],
    attend: ["lean", "glance", "wave"],
    pat: "pat-glance",
  }),
  // A print moves into register with a pair of level steps. No bouncing on a pat.
  silkscreen: temperament("silkscreen", {
    tempo: 0.9,
    often: 1.35,
    speed: 46,
    arms: "behind",
    activities: ["ballet", "heel-toe", "muse"],
    attend: ["step-aside", "glance"],
    pat: "pat-glance",
  }),
  // Wet paint lingers on the end of a lean and in the sweep of an arm.
  paint: temperament("paint", {
    tempo: 0.82,
    often: 1.3,
    speed: 42,
    activities: ["ballet", "body-wave", "cooking", "muse"],
    attend: ["lean", "wave"],
    pat: "pat-glance",
  }),
  // A brief burst followed by a longer cooling interval, even on a busy page.
  thermal: temperament("thermal", {
    tempo: 1.08,
    often: 1.45,
    speed: 63,
    roll: true,
    activities: ["workout", "street-dance", "climb"],
    attend: ["wave", "glance"],
    pat: "pat-bounce",
  }),
  // Graphite noir: the same Duh in a quieter mood. Slower, less often, a long look at nothing and the
  // ballet rather than the workout or the breaking, a slow walk with its hands behind it, a lean with
  // its arms folded, a glance in answer instead of a wave, and it does not come over uninvited.
  // Melancholy, never sinister: its eyes are low, not narrowed, and a pat still earns a small smile.
  pencil: Object.freeze({
    id: "pencil",
    tempo: 0.72,
    often: 1.6,
    activities: Object.freeze(["muse", "ballet", "climb", "cooking"]),
    attend: Object.freeze(["glance", "lean"]),
    pat: "pat-glance",
    rest: "folded",
    walk: Object.freeze({ speed: 36, arms: "behind", roll: false }),
    approach: false,
    halfTime: true,
  }),
});
// These are first choices at night, before lunch, in the afternoon and after
// supper in La Jolla. The room on the page and the unseen pieces still win.
const firstPiece = {
  realistic: ["body-wave", "cooking", "workout", "street-dance"],
  cosmic: ["heel-toe", "workout", "climb", "street-dance"],
  "field-guide": ["muse", "climb", "body-wave", "cooking"],
  pencil: ["muse", "climb", "muse", "ballet"],
  paint: ["body-wave", "ballet", "muse", "cooking"],
  thermal: ["street-dance", "workout", "climb", "workout"],
  silkscreen: ["muse", "heel-toe", "ballet", "heel-toe"],
};

export const duhTemperament = (look) => DUH_TEMPERAMENTS[look] || DUH_TEMPERAMENTS.realistic;

// What is known of each piece, from its score (bin/coastal_world_scores.py, bin/render_desk_records.py),
// keyed by the recording id a look plays (assets/js/theme.js) and by a desk record's title. `hold` is
// what Duh takes up for it, chosen on purpose: an instrument the piece is played on where Duh can hold
// one, an easy seated sway for the slow pieces in three, and the DJ deck only for music with no
// acoustic player it could hold (the synthesised page score, or a record it does not know).
export const DUH_PIECES = Object.freeze({
  // Cello and guitar in three, 83 bpm: slow and low. It sways.
  realistic: { title: "The Water on the Sill", bpm: 83, meter: 3, hold: "sway" },
  // Plucked violin and banjo trading questions in two, 99 bpm. A banjo.
  toon: { title: "The Spare Key", bpm: 99, meter: 2, hold: "banjo" },
  // Guitar with the violin answering, 103 bpm in four. The guitar.
  watercolour: { title: "A Pocketful of Sky", bpm: 103, meter: 4, hold: "guitar" },
  // Viola and guitar, a walking pulse in three, 90 bpm. Graphite noir's piece: it sways.
  "all-the-windows-open": { title: "All the Windows Open", bpm: 90, meter: 3, hold: "sway" },
  // Viola bow against the glints of a mandolin, 91 bpm in three. The mandolin.
  paint: { title: "Copper in the Last Light", bpm: 91, meter: 3, hold: "mandolin" },
  // Mandolin and guitar, five beats grouped three and two, 104 bpm. The guitar.
  print: { title: "Five Cuts in Pearwood", bpm: 104, meter: 5, hold: "guitar" },
  // Silkscreen's guitar and whistle, four beats to the bar.
  silkscreen: { title: "Five Inks at Noon", bpm: 90, meter: 4, hold: "guitar" },
  // The first desk sleeve: an offbeat guitar bass under banjo and mandolin, 116 bpm in four. The guitar.
  "A Tugboat for Two": { title: "A Tugboat for Two", bpm: 116, meter: 4, hold: "guitar" },
  "All the Windows Open": { title: "All the Windows Open", bpm: 90, meter: 3, hold: "sway" },
  "A Pocketful of Sky": { title: "A Pocketful of Sky", bpm: 103, meter: 4, hold: "guitar" },
  "Five Cuts in Pearwood": { title: "Five Cuts in Pearwood", bpm: 104, meter: 5, hold: "guitar" },
  // Anything else: the synthesised page score or an unknown record.
  unknown: { title: "", bpm: 96, meter: 4, hold: "deck" },
});
// The piece from siteSound.evidence(): a desk record by title, else the look's recording, else unknown.
export function duhPieceFor(evidence) {
  if (!evidence?.musicOn) return null;
  const key = evidence.recordTitle || evidence.coastal?.theme || evidence.coastal?.selected;
  if (key && DUH_PIECES[key]) return { key, ...DUH_PIECES[key] };
  return key ? { key, ...DUH_PIECES.unknown } : null;
}

// Storage is optional: { get(key), set(key, value) } for local (between visits) and session (this visit).
const memory = () => {
  const map = new Map();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => map.set(k, v) };
};
const read = (store, key, fallback) => {
  try {
    const value = store.get(key);
    return value === null || value === undefined ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
};
const write = (store, key, value) => {
  try {
    store.set(key, JSON.stringify(value));
  } catch {
    /* Storage is optional. */
  }
};
export const DUH_LIFE_KEYS = Object.freeze({ aside: "duh-life-aside", throws: "duh-life-throws", seen: "duh-life-seen" });

// Count days, not pages. A short hop between papers or a second tab is still one visit.
// Keep just the last day and a capped count, entirely in this browser. A promising day
// can wait for a page with enough empty space. Check again before taking the turn.
export function glassVisit(store, day, random = Math.random) {
  const key = "duh-glass";
  let ticket = read(store, key, null);
  if (!Number.isInteger(ticket?.day) || !Number.isInteger(ticket.count) || ticket.count < 1 || ticket.count > 6) ticket = null;
  if (!ticket || day > ticket.day) {
    const count = Math.min(6, (ticket?.count || 0) + 1);
    ticket = { day, count, waiting: count > 1 && random() < (count - 1) * 0.05 };
    write(store, key, ticket);
  }
  if (ticket.day !== day || ticket.count < 2 || ticket.waiting !== true) return null;
  return () => {
    const latest = read(store, key, null);
    if (latest?.day !== day || latest.waiting !== true) return false;
    write(store, key, { ...ticket, waiting: false });
    const saved = read(store, key, null);
    return saved?.day === day && saved.waiting === false;
  };
}

export function createDuhLife({ look = "realistic", random = Math.random, local = memory(), session = memory(), timing = DUH_LIFE_TIMING } = {}) {
  const T = timing;
  let temper = duhTemperament(look);
  let state = "rest",
    time = 0,
    lastInput = 0,
    nextWalk = T.walkFirst * temper.often,
    nextActivity = T.activityFirst * temper.often,
    attendReady = 0,
    dwell = 0,
    attendIndex = 0,
    nextRoam = 0,
    music = null,
    musicSince = 0,
    lastActivity = null,
    started = 0;
  let aside = read(local, DUH_LIFE_KEYS.aside, null);
  // Throws to each side this visit: it learns a side only from throws to that same side.
  let throws = read(session, DUH_LIFE_KEYS.throws, null);
  if (!throws || typeof throws !== "object") throws = { left: 0, right: 0 };
  let seen = read(session, DUH_LIFE_KEYS.seen, []);
  if (!["left", "right"].includes(aside)) aside = null;
  if (aside) state = "aside";
  const history = [];
  const go = (next) => {
    if (next !== state) history.push(next);
    if (history.length > 40) history.shift();
    state = next;
  };
  const home = () => (aside ? "aside" : "rest");
  const gap = (seconds) => seconds * temper.often;
  const range = ([a, b]) => a + (b - a) * random();

  // Pick an activity: the first in the temperament's order not yet seen this visit, of those the page
  // can do here. Once all have been seen the round starts again, never with the one just done.
  function chooseActivity(available, minute) {
    const offered = temper.activities.filter((name) => available.includes(name));
    if (!offered.length) return null;
    let fresh = offered.filter((name) => !seen.includes(name));
    if (!fresh.length) {
      seen = [];
      fresh = offered.filter((name) => name !== lastActivity);
      if (!fresh.length) fresh = offered;
    }
    if (Number.isFinite(minute)) {
      const period = minute < 360 ? 0 : minute < 720 ? 1 : minute < 1140 ? 2 : 3;
      const choice = firstPiece[temper.id][period];
      if (fresh.includes(choice)) return choice;
    }
    return fresh[0];
  }
  function stopping() {
    return ["attend", "walk", "activity", "roam"].includes(state) ? [{ do: "stop" }] : [];
  }

  return {
    get state() {
      return state;
    },
    get temperament() {
      return temper;
    },
    get aside() {
      return aside;
    },
    get music() {
      return music;
    },
    // Whether the page may run its own small approach to a pointer (the old greeting).
    allowApproach() {
      return state === "rest" && temper.approach && !aside;
    },
    setLook(id) {
      const next = duhTemperament(id);
      if (next === temper) return [];
      temper = next;
      attendIndex = 0;
      dwell = 0;
      return [{ do: "rest", pose: temper.rest }];
    },
    // ctx: { still, hidden, busy, quiet, near, resting, available: [names], minute, phone }
    step(dt, ctx = {}) {
      const out = [];
      // A hidden tab is not time Duh lives through; nothing advances.
      if (ctx.hidden) return out;
      if (ctx.still) {
        // Pause motion and reduced motion: whatever was moving stops, and nothing new starts. Music
        // stays music (the page holds a still pose with the instrument).
        if (["attend", "walk", "activity", "roam"].includes(state)) {
          out.push({ do: "stop" });
          go(home());
        }
        return out;
      }
      time += Math.max(0, dt);
      if (music && !music.known && time - musicSince > T.musicUnknown) {
        music = { ...music, known: true };
      }
      if (ctx.busy) {
        dwell = 0;
        return out;
      }
      const idle = time - lastInput;
      // A pointer resting beside it is someone looking at it: it answers them rather than wandering off.
      const quietEnough = ctx.quiet !== false && !ctx.near && idle >= T.inputQuiet;
      if (state === "rest") {
        dwell = ctx.near && ctx.resting ? dwell + dt : 0;
        if (dwell >= T.attendDwell && time >= attendReady) {
          const name = temper.attend[attendIndex++ % temper.attend.length];
          dwell = 0;
          go("attend");
          started = time;
          out.push({ do: "gesture", name, tempo: temper.tempo });
        } else if (quietEnough && idle >= T.activityIdle && time >= nextActivity) {
          const name = chooseActivity(ctx.available || [], ctx.minute);
          if (name) {
            go("activity");
            started = time;
            out.push({ do: "activity", name, tempo: temper.tempo * (ctx.phone ? 1.2 : 1) });
          } else nextActivity = time + gap(T.walkGap);
        } else if (quietEnough && time >= nextWalk) {
          go("walk");
          started = time;
          out.push({ do: "walk", ...temper.walk });
        }
      } else if (state === "aside") {
        if (idle >= T.roamAfter && time >= nextRoam) {
          go("roam");
          started = time;
          out.push({ do: "roam" });
        }
      }
      return out;
    },
    // The visitor did something: "pointer" (moved), "scroll", "key" or "select". Moving the pointer
    // only resets the idle clock; scrolling, typing or selecting also stops a piece in progress.
    input(kind) {
      lastInput = time;
      const out = [];
      if (state === "roam") {
        go("aside");
        nextRoam = time + gap(T.roamGap);
        out.push({ do: "stop" }, { do: "return" });
        return out;
      }
      if (kind !== "pointer" && ["walk", "activity"].includes(state)) {
        out.push({ do: "stop" });
        if (state === "activity") nextActivity = time + gap(range(T.activityGap)) / 2;
        nextWalk = time + gap(T.walkGap);
        go(home());
      }
      return out;
    },
    // The page finished (or could not start) what the machine asked for.
    finished(name = null) {
      if (state === "activity") {
        if (name) {
          lastActivity = name;
          if (!seen.includes(name)) seen = [...seen, name];
          write(session, DUH_LIFE_KEYS.seen, seen);
        }
        nextActivity = time + gap(range(T.activityGap));
        nextWalk = time + gap(T.walkGap);
      } else if (state === "walk") nextWalk = time + gap(T.walkGap);
      else if (state === "attend") attendReady = time + T.attendCooldown;
      else if (state === "roam") nextRoam = time + gap(T.roamGap);
      if (["activity", "walk", "attend", "roam"].includes(state)) go(state === "roam" ? "aside" : home());
      else if (state === "music-out") go(home());
    },
    // A piece asked for by name (the studio): the machine keeps out of its way as for one of its own,
    // and finished() ends it the same way. Music keeps the floor.
    asked(kind = "activity") {
      if (state === "music" || state === "music-out") return [];
      const out = stopping();
      go(kind === "gesture" ? "attend" : "activity");
      started = time;
      return out;
    },
    // A pat on the head. The answer is the temperament's; a Duh aside stays aside.
    pat() {
      const out = stopping();
      if (state === "music") return [];
      go(aside ? "aside" : "attend");
      started = time;
      attendReady = time + T.attendCooldown;
      out.push({ do: "gesture", name: temper.pat, tempo: temper.tempo, pat: true });
      return out;
    },
    // A throw that ended at the side of the screen ("left" or "right"), or anywhere else (null).
    thrown(side) {
      lastInput = time;
      // Just landed: it gathers itself where it came down before it thinks of walking off.
      nextWalk = Math.max(nextWalk, time + gap(T.walkFirst));
      if (!side) return [];
      throws = { ...throws, [side]: (throws[side] || 0) + 1 };
      write(session, DUH_LIFE_KEYS.throws, throws);
      if (throws[side] < T.asideThrows || aside === side) return [];
      aside = side;
      write(local, DUH_LIFE_KEYS.aside, aside);
      const out = stopping();
      if (state !== "music") go("aside");
      out.push({ do: "aside", side });
      return out;
    },
    // Picked up and set down somewhere by hand: an invitation back.
    placed() {
      lastInput = time;
      // Put somewhere by hand, it stays there a while before it thinks of walking off.
      nextWalk = Math.max(nextWalk, time + gap(T.walkFirst));
      throws = { left: 0, right: 0 };
      write(session, DUH_LIFE_KEYS.throws, throws);
      if (!aside) return [];
      aside = null;
      write(local, DUH_LIFE_KEYS.aside, null);
      if (state === "aside" || state === "roam") go("rest");
      nextWalk = time + gap(T.walkGap);
      return [{ do: "unaside" }];
    },
    // What is playing changed: a piece from duhPieceFor(), or null when the music stops.
    music(piece) {
      const out = [];
      if (piece && !music) {
        out.push(...stopping());
        music = { ...piece, known: piece.key !== undefined };
        musicSince = time;
        go("music");
        out.push({ do: "music", piece, halfTime: temper.halfTime });
      } else if (piece && music && piece.key !== music.key) {
        music = { ...piece, known: true };
        out.push({ do: "music", piece, halfTime: temper.halfTime, change: true });
      } else if (!piece && music) {
        music = null;
        go("music-out");
        out.push({ do: "music-end" });
      }
      return out;
    },
    evidence() {
      return {
        state,
        time,
        look: temper.id,
        aside,
        throws,
        seen: [...seen],
        nextWalk,
        nextActivity,
        idle: time - lastInput,
        music: music ? music.key : null,
        history: [...history],
      };
    },
  };
}
