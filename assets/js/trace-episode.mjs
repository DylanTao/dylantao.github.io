// The action history is the same for each answer. Replay it once without changing the selected repair.
function mountReplay(example) {
  const button = example.querySelector(".trace-episode__replay");
  const label = button.querySelector("span");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const caption = example.querySelector(".tr-replay");
  const drawing = example.querySelector(".trace-lamp");
  const answers = example.querySelector("fieldset");
  const frames = [
    ["original", "You start with a round green lamp."],
    ["variation", "The tool changes both the shape and the color."],
    ["undo", "Undo restores the original. The reason is still unknown."],
  ];
  let timer;

  function stop() {
    clearTimeout(timer);
    delete example.dataset.frame;
    caption.hidden = true;
    label.textContent = "Replay edit";
  }

  function show(index) {
    if (index === frames.length || reduced.matches || document.hidden || document.documentElement.dataset.motion === "paused") return stop();
    const [frame, text] = frames[index];
    example.dataset.frame = frame;
    caption.textContent = text;
    caption.hidden = false;
    timer = setTimeout(() => show(index + 1), 1550);
  }

  button.addEventListener("click", () => {
    if (example.dataset.frame) return stop();
    label.textContent = "Stop replay";
    show(0);
  });
  answers.addEventListener("click", stop);
  example.addEventListener("change", () => {
    stop();
    if (!matchMedia("(max-width: 760px)").matches) return;
    // If the reader scrolled past the drawing, reveal it without pushing any choice off screen.
    const top = drawing.getBoundingClientRect().top;
    const margin = parseFloat(getComputedStyle(drawing).scrollMarginTop);
    if (top < margin && answers.getBoundingClientRect().bottom - top + margin <= innerHeight) {
      drawing.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });
  example.addEventListener("keydown", (event) => {
    if (event.key === "Escape") stop();
  });
  reduced.addEventListener("change", stop);
  document.addEventListener("visibilitychange", stop);
  new MutationObserver(stop).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }).observe(example);
  }
  button.hidden = false;
}

document.querySelectorAll("[data-trace-episode]").forEach(mountReplay);
