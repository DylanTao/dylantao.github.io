// duh's studio (/duh/studio/): each piece by name on a plain floor, music by piece without sound, a
// pat beside a poke, and the learning, for review one at a time. It only calls duh's own controls
// (duh-page.mjs: duhPlay, duhMusic, duhPat, duhPoke, duhThrown, duhPlace).
const studio = document.querySelector("[data-duh-studio]");
if (studio) start();

function start() {
  const stage = studio.querySelector("[data-duh-studio-stage]"),
    rock = studio.querySelector("[data-duh-studio-rock]"),
    status = studio.querySelector("[data-duh-studio-status]");
  const duh = () => document.querySelector(".duh-companion");
  // Its spot on the floor: the middle of the stage, or a step from the rock for the climb.
  function spot(name) {
    const r = stage.getBoundingClientRect(),
      ground = r.bottom - 46;
    if (name === "climb") return { x: rock.getBoundingClientRect().left - 50, y: ground - 30 };
    return { x: r.left + r.width * 0.36, y: ground - 30 };
  }
  function place(name) {
    const p = spot(name);
    duh()?.duhPlace(p.x, p.y);
  }
  const say = (text) => (status.textContent = text);
  studio.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    const el = duh();
    if (!button || !el?.duhPlay) return;
    if (button.dataset.duhPlay) {
      const name = button.dataset.duhPlay;
      place(name);
      // The climb needs the rock measured from where duh now stands: one frame later.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => say(el.duhPlay(name) ? `${button.textContent}.` : "Reduced motion or no room here: duh keeps still."))
      );
    } else if ("duhPat" in button.dataset) say(el.duhPat() ? "A pat on the head." : "A pat on the head (held still).");
    else if ("duhPoke" in button.dataset) say(`A poke: ${el.duhPoke()}.`);
    else if ("duhMusic" in button.dataset) {
      if (button.dataset.duhMusic) place("music");
      el.duhMusic(button.dataset.duhMusic || null);
      say(button.dataset.duhMusic ? `As if ${button.textContent} were playing (no sound here).` : "The music stops.");
    } else if (button.dataset.duhThrown)
      say(el.duhThrown(button.dataset.duhThrown) ? `duh keeps to the ${button.dataset.duhThrown}.` : "Once more and it learns.");
    else if ("duhPlace" in button.dataset) {
      place("rest");
      say("Set down by hand: invited back.");
    }
  });
  // On arrival duh comes to the floor.
  const ready = () => (duh()?.duhPlace ? place("rest") : requestAnimationFrame(ready));
  requestAnimationFrame(ready);
}
