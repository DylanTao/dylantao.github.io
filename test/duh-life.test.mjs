import test from "node:test";
import assert from "node:assert/strict";
import {
  createDuhLife,
  DUH_LIFE_TIMING as T,
  DUH_TEMPERAMENTS,
  duhTemperament,
  duhPieceFor,
  DUH_PIECES,
  DUH_LIFE_KEYS,
} from "../assets/js/companion/duh-life.mjs";
import { DUH_FORMS, idleDuhForm } from "../assets/js/companion/duh-portrait.mjs";
import { DUH_ACTS, DUH_ACTIVITIES, DUH_RESTS, DUH_HOLD_LOOP } from "../assets/js/companion/duh-acts.mjs";

// A fake clock: advance the machine in fixed steps, collecting every command it gives.
function run(life, seconds, ctx = {}, step = 0.25) {
  const out = [];
  for (let t = 0; t < seconds - 1e-9; t += step) out.push(...life.step(step, { quiet: true, available: [...DUH_ACTIVITIES], ...ctx }));
  return out;
}
const store = () => {
  const map = new Map();
  return { map, get: (k) => map.get(k) ?? null, set: (k, v) => map.set(k, v) };
};
const first = (commands, what) => commands.find((c) => c.do === what);

test("a quiet visit: a walk first, then one activity, never more than one a minute", () => {
  const life = createDuhLife({ random: () => 0 });
  const early = run(life, T.walkFirst + 0.5);
  assert.equal(first(early, "walk")?.speed, 58);
  assert.equal(life.state, "walk");
  life.finished();
  // Until the visitor has been idle long enough and the first activity is due, only walks.
  for (let t = 0; t < T.activityFirst - T.walkFirst - 1; t += 0.25)
    for (const c of life.step(0.25, { quiet: true, available: [...DUH_ACTIVITIES] })) {
      assert.equal(c.do, "walk");
      life.finished();
    }
  const commands = [];
  let activities = [];
  for (let i = 0; i < 400 * 4; i++) {
    const out = life.step(0.25, { quiet: true, available: [...DUH_ACTIVITIES] });
    commands.push(...out);
    for (const c of out) {
      if (c.do === "activity") activities.push({ name: c.name, at: life.evidence().time });
      if (c.do === "activity" || c.do === "walk") life.finished(c.name);
    }
  }
  assert.ok(activities.length >= 3);
  for (let i = 1; i < activities.length; i++) assert.ok(activities[i].at - activities[i - 1].at >= T.activityGap[0] - 0.01);
  // A different one each time until all have been seen.
  const round = activities.slice(0, DUH_TEMPERAMENTS.realistic.activities.length).map((a) => a.name);
  assert.deepEqual([...round].sort(), [...DUH_TEMPERAMENTS.realistic.activities].sort());
});

test("the order of states: rest, walk, rest, activity, rest", () => {
  const life = createDuhLife({ random: () => 0.5 });
  for (let i = 0; i < 4 * 200; i++) {
    for (const c of life.step(0.25, { quiet: true, available: ["ballet"] })) if (c.do === "walk" || c.do === "activity") life.finished(c.name);
    if (life.evidence().seen.length) break;
  }
  const h = life.evidence().history;
  assert.deepEqual(h.slice(0, 2), ["walk", "rest"]);
  assert.ok(h.includes("activity"));
  assert.equal(h.at(-1), "rest");
});

test("quiet rules: nothing starts while the visitor scrolls, types, selects or is busy with Duh", () => {
  const life = createDuhLife();
  // Input every two seconds keeps the idle clock short: no walk, no activity.
  const commands = [];
  for (let i = 0; i < 120 * 4; i++) {
    if (i % 8 === 0) commands.push(...life.input(i % 16 ? "scroll" : "key"));
    commands.push(...life.step(0.25, { quiet: true, available: [...DUH_ACTIVITIES] }));
  }
  assert.equal(commands.filter((c) => c.do === "walk" || c.do === "activity").length, 0);
  // The page says it is not quiet (reading beside it, a selection): nothing starts.
  assert.deepEqual(
    run(createDuhLife(), 200, { quiet: false }).filter((c) => c.do !== "gesture"),
    []
  );
  // Busy (held, in the air, holding an edge): nothing at all.
  assert.deepEqual(run(createDuhLife(), 200, { busy: true }), []);
});

test("a scroll stops a piece in progress; a pointer move does not", () => {
  const life = createDuhLife({ random: () => 0 });
  let cmd = null;
  for (let i = 0; i < 4 * 200 && !cmd; i++) {
    for (const c of life.step(0.25, { quiet: true, available: ["cooking"] })) {
      if (c.do === "walk") life.finished();
      if (c.do === "activity") cmd = c;
    }
  }
  assert.equal(cmd.name, "cooking");
  assert.deepEqual(life.input("pointer"), []);
  assert.equal(life.state, "activity");
  assert.deepEqual(life.input("scroll"), [{ do: "stop" }]);
  assert.equal(life.state, "rest");
});

test("a pointer resting near gets one small answer, a different one next time, with a cooldown", () => {
  const life = createDuhLife();
  const near = { near: true, resting: true, quiet: true };
  const a = run(life, T.attendDwell + 0.25, near);
  assert.equal(first(a, "gesture")?.name, "wave");
  life.finished();
  assert.deepEqual(
    run(life, T.attendCooldown - 1, near).filter((c) => c.do === "gesture"),
    []
  );
  const b = run(life, 2, near);
  assert.equal(first(b, "gesture")?.name, "lean");
  // A pointer that keeps moving near it is not resting: no answer.
  const moving = createDuhLife();
  assert.deepEqual(
    run(moving, 5, { near: true, resting: false }).filter((c) => c.do === "gesture"),
    []
  );
});

test("nothing runs under Pause motion, reduced motion or a hidden tab", () => {
  const life = createDuhLife();
  assert.deepEqual(run(life, 600, { still: true }), []);
  assert.equal(life.evidence().time, 0);
  assert.deepEqual(run(life, 600, { hidden: true }), []);
  assert.equal(life.evidence().time, 0);
  // A piece in progress stops when motion is paused, and nothing starts until it resumes.
  const playing = createDuhLife();
  run(playing, T.walkFirst + 0.5);
  assert.equal(playing.state, "walk");
  assert.deepEqual(playing.step(0.25, { still: true }), [{ do: "stop" }]);
  assert.equal(playing.state, "rest");
  assert.deepEqual(run(playing, 300, { still: true, near: true, resting: true }), []);
});

test("learning: two throws to the side in a visit and it keeps to that side, remembered between visits", () => {
  const local = store(),
    session = store();
  const life = createDuhLife({ local, session });
  assert.deepEqual(life.thrown(null), []);
  assert.deepEqual(life.thrown("left"), []);
  assert.deepEqual(life.thrown("left"), [{ do: "aside", side: "left" }]);
  assert.equal(life.state, "aside");
  assert.equal(JSON.parse(local.map.get(DUH_LIFE_KEYS.aside)), "left");
  // Aside: no walks, no activities, no answers to the pointer, however long.
  assert.deepEqual(run(life, T.roamAfter - 1, { near: true, resting: true }), []);
  assert.equal(life.allowApproach(), false);
  // A new visit (a new session) starts aside.
  const again = createDuhLife({ local, session: store() });
  assert.equal(again.state, "aside");
  assert.equal(again.aside, "left");
});

test("aside: after a good while it roams the margins; the first input sends it back", () => {
  const life = createDuhLife({ local: store() });
  life.thrown("right");
  life.thrown("right");
  const roam = run(life, T.roamAfter + 1);
  assert.deepEqual(roam, [{ do: "roam" }]);
  assert.equal(life.state, "roam");
  assert.deepEqual(life.input("pointer"), [{ do: "stop" }, { do: "return" }]);
  assert.equal(life.state, "aside");
  // It does not roam again straight away.
  assert.deepEqual(run(life, T.roamAfter - 1), []);
});

test("set down by hand is an invitation back", () => {
  const local = store();
  const life = createDuhLife({ local });
  life.thrown("left");
  life.thrown("left");
  assert.deepEqual(life.placed(), [{ do: "unaside" }]);
  assert.equal(life.state, "rest");
  assert.equal(JSON.parse(local.map.get(DUH_LIFE_KEYS.aside)), null);
  // And the count starts over: one more throw is not enough.
  assert.deepEqual(life.thrown("left"), []);
});

test("a landing is not followed by a walk straight away", () => {
  const life = createDuhLife({ local: store(), session: store() });
  run(life, T.walkFirst + 0.5, { busy: true });
  life.thrown(null);
  assert.deepEqual(run(life, T.walkFirst - 0.5), []);
  assert.deepEqual(
    run(life, 1).map((c) => c.do),
    ["walk"]
  );
});

test("one throw to each side teaches nothing; it takes two to the same side", () => {
  const life = createDuhLife({ local: store(), session: store() });
  assert.deepEqual(life.thrown("left"), []);
  assert.deepEqual(life.thrown("right"), []);
  assert.equal(life.state === "aside", false);
  assert.deepEqual(life.thrown("right"), [{ do: "aside", side: "right" }]);
});

test("music drops what it is doing, keeps going through a pause of motion, and ends with a bow", () => {
  const life = createDuhLife({ random: () => 0 });
  run(life, T.walkFirst + 0.5);
  const piece = duhPieceFor({ musicOn: true, recordTitle: "A Tugboat for Two" });
  assert.equal(piece.hold, "guitar");
  assert.deepEqual(life.music(piece), [{ do: "stop" }, { do: "music", piece, halfTime: false }]);
  assert.equal(life.state, "music");
  assert.deepEqual(run(life, 30, { still: true }), []);
  assert.equal(life.state, "music");
  assert.deepEqual(run(life, 300, { near: true, resting: true }), []);
  assert.deepEqual(life.music(null), [{ do: "music-end" }]);
  life.finished();
  assert.equal(life.state, "rest");
});

test("the piece decides what Duh takes up", () => {
  assert.equal(duhPieceFor({ musicOn: false, recordTitle: "A Tugboat for Two" }), null);
  assert.equal(duhPieceFor({ musicOn: true, coastal: { theme: "realistic" } }).hold, "sway");
  assert.equal(duhPieceFor({ musicOn: true, coastal: { theme: "toon" } }).hold, "banjo");
  assert.equal(duhPieceFor({ musicOn: true, coastal: { theme: "paint" } }).hold, "mandolin");
  assert.deepEqual(duhPieceFor({ musicOn: true, coastal: { theme: "silkscreen" } }), {
    key: "silkscreen",
    title: "Five Inks at Noon",
    bpm: 90,
    meter: 4,
    hold: "guitar",
  });
  assert.equal(duhPieceFor({ musicOn: true, coastal: { selected: "silkscreen" } }).hold, "guitar");
  assert.equal(duhPieceFor({ musicOn: true, coastal: { theme: "print" } }).meter, 5);
  assert.equal(duhPieceFor({ musicOn: true, recordTitle: "Meme record" }).hold, "deck");
  for (const piece of Object.values(DUH_PIECES)) assert.ok(DUH_HOLD_LOOP[piece.hold], piece.title);
});

test("temperament: Graphite noir is slower, quieter and leaves the workout and the breaking out", () => {
  const noir = duhTemperament("pencil"),
    real = duhTemperament("realistic");
  assert.equal(duhTemperament("unknown"), real);
  assert.ok(noir.tempo < real.tempo && noir.often > real.often && noir.walk.speed < real.walk.speed);
  assert.ok(!noir.activities.includes("workout") && !noir.activities.includes("street-dance"));
  for (const t of Object.values(DUH_TEMPERAMENTS)) {
    for (const name of [...t.activities, ...t.attend, t.pat]) assert.ok(DUH_ACTS[name], name);
    assert.ok(DUH_RESTS[t.rest]);
  }
  // Under noir the first walk comes later, at its own slow pace.
  const life = createDuhLife({ look: "pencil" });
  const out = run(life, T.walkFirst + 0.5);
  assert.equal(first(out, "walk"), undefined);
  const later = run(life, T.walkFirst);
  assert.equal(first(later, "walk")?.arms, "behind");
  // A pat is answered in the look's own way; a change of look changes the rest pose.
  assert.equal(first(createDuhLife({ look: "pencil" }).pat(), "gesture").name, "pat-glance");
  assert.equal(first(createDuhLife().pat(), "gesture").name, "pat-bounce");
  assert.deepEqual(createDuhLife().setLook("pencil"), [{ do: "rest", pose: "folded" }]);
});

test("each look has its own pace and responses, with no extra approaches on the quieter pages", () => {
  const expected = {
    realistic: ["wave", "pat-bounce", 58],
    cosmic: ["wave", "pat-bounce", 68],
    "field-guide": ["lean", "pat-glance", 51],
    silkscreen: ["step-aside", "pat-glance", 46],
    pencil: ["glance", "pat-glance", 36],
    paint: ["lean", "pat-glance", 42],
    thermal: ["wave", "pat-bounce", 63],
  };
  for (const [look, [answer, pat, speed]] of Object.entries(expected)) {
    const life = createDuhLife({ look });
    assert.equal(life.allowApproach(), ["realistic", "cosmic"].includes(look));
    const hover = first(run(life, 1, { near: true, resting: true }), "gesture");
    assert.equal(hover.name, answer);
    assert.equal(hover.tempo, duhTemperament(look).tempo);
    life.finished();
    assert.equal(first(life.pat(), "gesture").name, pat);
    assert.equal(first(run(createDuhLife({ look }), 10), "walk").speed, speed);
  }
});

test("changing looks begins a new gesture sequence without skipping the existing cooldown", () => {
  const life = createDuhLife();
  const hover = { near: true, resting: true };
  assert.equal(first(run(life, 1, hover), "gesture").name, "wave");
  life.finished();
  life.setLook("pencil");
  assert.deepEqual(run(life, T.attendCooldown - 1, hover), []);
  assert.equal(first(run(life, 2, hover), "gesture").name, "glance");
});

test("the clock suggests only a fresh piece the page has room for in each look", () => {
  const orders = new Set();
  for (const [look, temper] of Object.entries(DUH_TEMPERAMENTS)) {
    const choices = [];
    for (const minute of [0, 360, 720, 1140]) {
      const life = createDuhLife({ look, random: () => 0 });
      const ctx = { minute, available: [...DUH_ACTIVITIES] };
      const choose = () => first(life.step(220, ctx), "activity")?.name;
      const name = choose();
      assert.ok(temper.activities.includes(name), look + " " + minute);
      choices.push(name);
      life.finished(name);
      const next = choose();
      assert.ok(temper.activities.includes(next));
      assert.notEqual(next, name);
      life.finished(next);
      const other = temper.activities.find((n) => n !== name && n !== next);
      ctx.available = [other];
      assert.equal(choose(), other, "never force a piece through the page");
    }
    assert.ok(new Set(choices).size >= 3);
    orders.add(choices.join("|"));
  }
  assert.equal(orders.size, 7);
});

test("the calendar does not wake Duh, advance the visit or interrupt a piece", () => {
  const life = createDuhLife({ look: "pencil", random: () => 0 });
  let times = 0;
  const ctx = {
    get minute() {
      times++;
      return 1010;
    },
    available: [...DUH_ACTIVITIES],
  };
  for (const flag of ["hidden", "busy", "still", "near"]) {
    ctx[flag] = true;
    life.step(220, ctx);
    delete ctx[flag];
    assert.equal(times, 0);
  }
  assert.equal(first(life.step(1, ctx), "activity").name, "muse");
  assert.equal(times, 1);
  assert.deepEqual(life.step(1, { minute: 1140, available: [...DUH_ACTIVITIES] }), []);
  life.finished("muse");
  assert.equal(first(life.step(240, { minute: 1140, available: [...DUH_ACTIVITIES] }), "activity").name, "ballet");
});

test("each world opens with its own silhouette and keeps all six familiar forms", () => {
  const old = ["apple", "dot", "peach", "watermelon", "square", "triangle"];
  const openings = new Set();
  for (const look of Object.keys(DUH_TEMPERAMENTS)) {
    const cycle = [];
    for (let i = 0; i <= DUH_FORMS.length; i++) {
      const shape = idleDuhForm(look, i);
      if (i && shape === cycle[0]) break;
      assert.ok(DUH_FORMS.includes(shape));
      assert.ok(!cycle.includes(shape));
      cycle.push(shape);
    }
    for (const shape of old) assert.ok(cycle.includes(shape), look + ": " + shape);
    assert.equal(idleDuhForm(look, cycle.length), cycle[0]);
    openings.add(cycle[0]);
  }
  assert.equal(openings.size, 7);
  assert.equal(openings.has("dot"), false);
  assert.deepEqual(
    old.map((_, i) => idleDuhForm("realistic", i)),
    old
  );
  assert.equal(idleDuhForm("other", 0), "apple");
});
