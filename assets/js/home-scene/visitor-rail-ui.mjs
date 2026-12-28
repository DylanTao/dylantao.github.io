export function bindVisitorRailUi(ui, listen, actions) {
  const panel = ui.querySelector("[data-world-visit-controls]");
  if (!panel) return () => {};
  const entries = [...ui.querySelectorAll("[data-world-visit-start]")];
  const cancel = ui.querySelector("[data-world-visit-cancel]");
  const note = ui.querySelector("[data-world-places-note]");
  const roomInstructions = note?.textContent;
  const caption = panel.querySelector("[data-world-visit-caption]");
  const play = panel.querySelector("[data-world-visit-play]");
  const scrub = panel.querySelector("[data-world-visit-scrub]");
  const prior = panel.querySelector("[data-world-visit-prior]");
  const next = panel.querySelector("[data-world-visit-next]");
  const takeOver = panel.querySelector("[data-world-visit-takeover]");
  for (const entry of entries)
    listen(entry, "click", () => {
      if (!entry.hasAttribute("aria-disabled")) actions.start(entry.dataset.worldVisitStart);
    });
  listen(play, "click", actions.togglePause);
  listen(prior, "click", () => actions.skip(-1));
  listen(next, "click", () => actions.skip(1));
  let stills = false;
  listen(scrub, "input", () => {
    if (stills) actions.seek({ view: scrub.valueAsNumber - 1 });
    else actions.seek({ seconds: scrub.valueAsNumber });
  });
  listen(takeOver, "click", () => actions.stop({ keepView: true }));
  listen(panel.querySelector("[data-world-visit-return]"), "click", () => actions.stop());
  let shown = false;
  let preparing = null;
  if (cancel)
    listen(cancel, "click", () => {
      const choice = entries.find((entry) => entry.dataset.worldVisitStart === preparing);
      actions.cancel();
      choice?.focus({ preventScroll: true });
    });
  return ({ ready, state, pose, pending = null }) => {
    if (pending !== preparing) {
      if (cancel) cancel.hidden = !pending;
      for (const entry of entries) {
        if (entry.dataset.worldVisitStart === pending) entry.setAttribute("aria-disabled", "true");
        else entry.removeAttribute("aria-disabled");
      }
      if (note) note.textContent = pending ? "Opening the coast…" : roomInstructions;
      preparing = pending;
    }
    for (const entry of entries) entry.hidden = pending ? entry.dataset.worldVisitStart !== pending : !ready || Boolean(state);
    panel.hidden = !state;
    if (!state) {
      shown = false;
      return;
    }
    // During reduced motion a whole shot is one still. Native arrows, Home,
    // End and touch all use the same scale, even for unequal shot lengths.
    const changed = stills !== state.reduced;
    const moveFocus = state.reduced && scrub.ownerDocument.activeElement === play;
    if (!shown || changed) {
      stills = state.reduced;
      scrub.min = stills ? 1 : 0;
      scrub.max = stills ? state.shotCount : state.duration;
      scrub.step = stills ? 1 : 0.05;
      if (!stills) scrub.removeAttribute("aria-valuetext");
    }
    if (stills) {
      const view = state.shotIndex + 1;
      if (scrub.valueAsNumber !== view) scrub.value = view;
      const description = `View ${view} of ${state.shotCount}. ${pose.caption}`;
      if (scrub.getAttribute("aria-valuetext") !== description) scrub.setAttribute("aria-valuetext", description);
    } else if (!shown || changed || state.obstruction || scrub.ownerDocument.activeElement !== scrub) {
      // Restore the last valid position even with focus after a rejected cut.
      scrub.value = state.seconds;
    }
    if (caption.textContent !== pose.caption) caption.textContent = pose.caption;
    play.hidden = state.reduced;
    play.textContent = state.paused ? "Play" : "Pause";
    prior.disabled = !state.hasPrior;
    next.disabled = !state.hasNext;
    takeOver.hidden = pose.lift !== null;
    if (!shown || moveFocus) {
      shown = true;
      (play.hidden ? scrub : play).focus({ preventScroll: true });
    }
  };
}
