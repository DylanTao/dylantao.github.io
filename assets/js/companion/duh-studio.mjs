// duh's studio (/duh/studio/): every piece on a stage of its own, drawn large enough to judge, with its
// name, what sets it off on the site, and a replay; then the page's own duh on a plain floor, for a pat
// beside a poke, music by piece without sound, how it gets about, and the learning. The stages draw their
// own duh (duh-stage.mjs); the floor only calls the page duh's controls (duh-page.mjs: duhPlay, duhMusic,
// duhPat, duhPoke, duhThrown, duhPlace, duhTravel).
import { DUH_ACTS, duhActBounds } from "./duh-acts.mjs";
import { createDuhStage, duhStageLength } from "./duh-stage.mjs";
import { duhTemperament } from "./duh-life.mjs";

// Every piece in the repertoire, and what sets each off on the site.
const PIECES = [
  ["street-dance", "Street dance", "After a quiet stretch with room to dance. Photoreal, Cosmic cel and Thermal print."],
  ["heel-toe", "Heel and toe", "On a quiet page in Photoreal, Cosmic cel or Silkscreen. Watch the second pair of steps speed up."],
  ["body-wave", "Body wave", "On a quiet page in Photoreal, Field notes or Brushwork. Follow the wave from hand to hand."],
  ["ballet", "Ballet", "On a quiet page with room for a turn. Brushwork and Silkscreen try this first."],
  ["workout", "A workout", "On a quiet page. Thermal print starts with a workout."],
  ["climb", "Climbing", "On its own, when an edge it could sit on is a few steps away and the way up is clear. Here, the rock."],
  ["cooking", "Cooking", "On a quiet page with space for the pan. Photoreal, Field notes, Graphite noir and Brushwork."],
  ["muse", "A long look", "On its own, on a quiet page. Graphite noir's first choice."],
  ["wave", "Wave", "A pointer resting near it (within 110 px, for about a second). Photoreal answers wave, lean, step aside, in turn."],
  ["lean", "Lean", "A pointer resting nearby. In Field notes and Brushwork, duh leans closer first."],
  ["step-aside", "Step aside", "A pointer resting nearby and room to move. In Silkscreen, duh takes two steps to make way."],
  ["glance", "Glance", "A pointer resting near it. Graphite noir answers with a glance instead of a wave."],
  ["pat-bounce", "Pat: a bounce", "A tap on the top of the head. Photoreal, Cosmic cel and Thermal print."],
  ["pat-glance", "Pat: a glance", "A tap on the top of the head. Graphite noir, Field notes, Brushwork and Silkscreen."],
  ["stretch", "Stretch", "After a minute and a half kept aside (once it has learned to keep to one side), before it moves about the margins."],
  ["music-in", "Takes up the music", "Music starts (a record, or a look's score): it takes up what the piece is played on."],
  ["music-strum", "Strums", "While a piece plays that has a guitar, a mandolin or a banjo in it."],
  ["music-deck", "At the deck", "While a piece plays that it does not know, or the page's own score."],
  ["music-sway", "Sways", "While a slow piece in three plays."],
  ["music-out", "Puts the music down", "The music stops."],
];

const studio = document.querySelector("[data-duh-studio]");
if (studio) start();

function start() {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const gallery = studio.querySelector("[data-duh-acts]");
  const status = studio.querySelector("[data-duh-studio-status]");
  const say = (text) => (status.textContent = text);
  const stages = [];
  const options = () => {
    const look = root.dataset.artStyle || "realistic";
    return { look, theme: root.dataset.themeMode || "noon", tempo: duhTemperament(look).tempo };
  };
  if (gallery) {
    for (const [name, title, trigger] of PIECES) {
      const card = document.createElement("article");
      card.className = "duh-act";
      card.dataset.duhAct = name;
      card.setAttribute("aria-labelledby", `duh-act-${name}`);
      card.innerHTML = `<canvas class="duh-act-stage" role="img"></canvas><h3 id="duh-act-${name}"></h3><p class="duh-act-trigger"><span>Sets it off:</span> </p><div class="duh-act-controls"><button type="button" data-duh-replay>Replay</button><button type="button" data-duh-frames aria-pressed="false">Frames</button><span class="duh-act-length"></span></div>`;
      card.querySelector("h3").textContent = title;
      card.querySelector(".duh-act-trigger").append(trigger);
      card.querySelector("[data-duh-replay]").setAttribute("aria-label", `Replay ${title}`);
      card.querySelector("[data-duh-frames]").setAttribute("aria-label", `${title} as six moments`);
      const canvas = card.querySelector("canvas");
      canvas.setAttribute("aria-label", `duh: ${title}`);
      gallery.append(card);
      stages.push({ name, title, card, canvas, stage: null, frames: false });
    }
    const draw = (entry) => {
      entry.stage?.stop();
      delete entry.card.dataset.playing;
      entry.stage = createDuhStage(entry.canvas, entry.name, options());
      const showFrames = entry.frames || reduced.matches;
      // Only what changed is written: every change in the page sets the page's duh measuring it again.
      const pressed = entry.card.querySelector("[data-duh-frames]");
      if (pressed.getAttribute("aria-pressed") !== String(showFrames)) pressed.setAttribute("aria-pressed", String(showFrames));
      const label = entry.card.querySelector(".duh-act-length"),
        length = `${duhStageLength(entry.name, options().tempo).toFixed(1)} s`;
      if (label.textContent !== length) label.textContent = length;
      if (showFrames) entry.stage.frames(6);
      else entry.stage.still();
    };
    // Each stage is drawn when it comes near the screen; a theme or look change redraws them.
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            const entry = stages.find((s) => s.card === e.target);
            if (entry && !entry.stage) draw(entry);
          }
      },
      { rootMargin: "300px 0px" }
    );
    stages.forEach((s) => seen.observe(s.card));
    // Redrawn only when the look or the time of day really changed (a write of the same value is no change).
    let drawnFor = JSON.stringify(options());
    new MutationObserver(() => {
      const now = JSON.stringify(options());
      if (now === drawnFor) return;
      drawnFor = now;
      stages.forEach((s) => s.stage && draw(s));
    }).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme-mode", "data-art-style"],
    });
    // A preference change during a replay stops it on this frame.
    reduced.addEventListener("change", () => stages.forEach((s) => s.stage && draw(s)));
    gallery.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      const entry = button && stages.find((s) => s.card.contains(button));
      if (!entry) return;
      if (!entry.stage) draw(entry);
      if ("duhReplay" in button.dataset) {
        // Under reduced motion a replay shows the six moments instead of moving.
        if (reduced.matches) {
          entry.frames = true;
          draw(entry);
          say(`${entry.title}: six moments (reduced motion).`);
          return;
        }
        entry.frames = false;
        entry.card.querySelector("[data-duh-frames]").setAttribute("aria-pressed", "false");
        for (const s of stages)
          if (s !== entry && s.stage?.playing) {
            s.stage.still();
            delete s.card.dataset.playing;
          }
        entry.card.dataset.playing = "true";
        say(`${entry.title}.`);
        entry.stage.play(() => delete entry.card.dataset.playing);
      } else if ("duhFrames" in button.dataset) {
        entry.frames = !entry.frames;
        draw(entry);
      }
    });
  }

  const stage = studio.querySelector("[data-duh-studio-stage]"),
    rock = studio.querySelector("[data-duh-studio-rock]");
  const duh = () => document.querySelector(".duh-companion");
  // Its spot on the floor: the middle of the stage, or a step from the rock for the climb.
  function spot(name) {
    const r = stage.getBoundingClientRect(),
      ground = r.bottom - 46;
    if (name === "climb") return { x: rock.getBoundingClientRect().left - 50, y: ground - 30 };
    const x = r.left + r.width * 0.36;
    // On a phone a hand can sweep across the rock. Make room for the whole
    // piece and restore the rock on the next invitation, before measuring a climb.
    const reach = name === "music" ? 80 : DUH_ACTS[name] ? duhActBounds(DUH_ACTS[name]).right : 0;
    if (reach && x + reach >= rock.getBoundingClientRect().left) {
      rock.hidden = true;
      return { x: r.left + r.width / 2, y: ground - 30 };
    }
    return { x, y: ground - 30 };
  }
  let invitation = 0;
  function place(name, onArrival) {
    const p = spot(name),
      ticket = invitation;
    duh()?.duhPlace(p.x, p.y, () => {
      if (ticket === invitation) onArrival?.();
    });
  }
  // Getting about (December 9): a short roll, a long jog across the floor to the foot of the rock, and
  // hops over a line of words set down in the way (taken up again by the next button). On a narrow floor
  // (a phone) the rock stands in the middle of the way, so it is put away until the next button.
  let words = null;
  function travel(kind, title) {
    const el = duh(),
      r = stage.getBoundingClientRect(),
      y = r.bottom - 76,
      left = r.left + 40;
    rock.hidden = rock.getBoundingClientRect().left - 50 - left < 320;
    const near = rock.hidden ? r.right - 40 : rock.getBoundingClientRect().left - 50;
    const from = kind === "roll" ? { x: Math.min(spot("rest").x, near), y } : { x: left, y };
    const to = kind === "roll" ? { x: Math.max(left, from.x - 90), y } : { x: Math.max(from.x + 160, near), y };
    const ticket = invitation;
    el.duhPlace(from.x, from.y, () => {
      if (kind === "hop") {
        words = document.createElement("p");
        words.className = "duh-studio-words";
        words.textContent = "A line of words in the way.";
        Object.assign(words.style, {
          position: "absolute",
          left: `${(from.x + to.x) / 2 - r.left - 70}px`,
          bottom: "60px",
          width: "140px",
          margin: "0",
          fontSize: "0.8rem",
          lineHeight: "1.2",
        });
        stage.append(words);
      }
      // The page measures itself again a frame after a change; then it sets off.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (ticket !== invitation) return;
          const style = el.duhTravel(to.x, to.y);
          say(style ? `${title}${style === "slide" ? " (a short slide under reduced motion)" : ""}.` : "duh keeps still.");
        })
      );
    });
  }
  studio.querySelector(".duh-studio-controls")?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    const el = duh();
    if (!button || !el?.duhPlay) return;
    invitation++;
    // Focusing a button can move the viewport. Its scroll event may arrive
    // just after the click and cancel a pat or bow that has already begun.
    const ticket = invitation;
    const afterScroll = (reply) =>
      requestAnimationFrame(() => {
        if (ticket === invitation) reply();
      });
    words?.remove();
    words = null;
    // Keep an instrument's clearance through the bow.
    if (!("duhMusic" in button.dataset && !button.dataset.duhMusic)) rock.hidden = false;
    if (button.dataset.duhTravel) travel(button.dataset.duhTravel, button.textContent);
    else if (button.dataset.duhPlay) {
      const name = button.dataset.duhPlay;
      // The page measures the rock as it comes to the floor.
      place(name, () =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (ticket === invitation) say(el.duhPlay(name) ? `${button.textContent}.` : "Reduced motion or no room here: duh keeps still.");
          })
        )
      );
    } else if ("duhPat" in button.dataset) afterScroll(() => say(el.duhPat() ? "A pat on the head." : "A pat on the head (held still)."));
    else if ("duhPoke" in button.dataset) afterScroll(() => say(`A poke: ${el.duhPoke()}.`));
    else if ("duhMusic" in button.dataset) {
      const key = button.dataset.duhMusic;
      say(key ? `As if ${button.textContent} were playing (no sound here).` : "The music stops.");
      if (!key) {
        afterScroll(() => el.duhMusic(null));
        return;
      }
      // A phone may have scrolled the floor out of sight to reach the song.
      // Leave the buttons in reach and let the scroll finish before placing Duh.
      const seat = spot("music").y;
      const top = Math.max(0, document.getElementById("navbar")?.getBoundingClientRect().bottom || 0);
      if (seat < top + 100 || seat > window.innerHeight - 64) {
        const stop = studio.querySelector('[data-duh-music=""]').getBoundingClientRect();
        const target = Math.max(top + 80, Math.min(top + 240, seat + window.innerHeight - stop.bottom - 24));
        window.scrollBy({ top: seat - target, behavior: "instant" });
      }
      afterScroll(() => place("music", () => el.duhMusic(key)));
    } else if (button.dataset.duhThrown)
      say(el.duhThrown(button.dataset.duhThrown) ? `duh keeps to the ${button.dataset.duhThrown}.` : "Once more and it learns.");
    else if ("duhPlace" in button.dataset) {
      place("rest");
      say("Set down by hand: invited back.");
    }
  });
  // When the floor comes into view, duh comes to it (once; after that it is where a hand puts it).
  let arrived = false;
  const floor = new IntersectionObserver(
    (entries) => {
      if (arrived || invitation || !entries.some((e) => e.intersectionRatio > 0.6)) return;
      const ready = () => (duh()?.duhPlace ? place("rest") : requestAnimationFrame(ready));
      arrived = true;
      floor.disconnect();
      requestAnimationFrame(ready);
    },
    { threshold: [0, 0.6, 1] }
  );
  floor.observe(stage);
}
