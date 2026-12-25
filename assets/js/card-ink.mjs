// Return the story to its plus. The card already reserves a 3.45rem strip beside the copy.
// Keep the marks on that moving surface and never duplicate the reader's words or controls.
export function dissolveCardInk(card) {
  const view = card?.ownerDocument?.defaultView;
  if (
    !view ||
    view.siteMotion?.paused ||
    view.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (view.navigator.webdriver && !/[?&]cinematic=live(?:&|$)/.test(view.location.search))
  )
    return null;
  const body = card.querySelector(".project-card-body");
  const story = body?.querySelector("[data-project-card-story]");
  const box = story?.getBoundingClientRect();
  if (!box?.width || !box.height || box.bottom <= 0 || box.top >= view.innerHeight) return null;

  const mark = card.ownerDocument.createElement("span");
  mark.className = "project-card-ink";
  mark.setAttribute("aria-hidden", "true");
  mark.inert = true;
  // The story has up to three rows. Their rules withdraw into the button in one stroke.
  for (let i = 0; i < story.childElementCount; i++) mark.append(card.ownerDocument.createElement("span"));
  body.append(mark);
  const animation = mark.animate(
    [
      { transform: "scaleY(1)", opacity: 0.74 },
      { transform: "scaleY(0.72)", opacity: 0.56, offset: 0.45 },
      { transform: "scaleY(0.04)", opacity: 0 },
    ],
    { duration: 240, easing: "ease-in", fill: "forwards" }
  );
  const remove = () => mark.remove();
  return {
    finished: animation.finished.then(remove, remove),
    cancel() {
      animation.cancel();
      remove();
    },
  };
}
