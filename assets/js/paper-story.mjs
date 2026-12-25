// Mark the first real view of a figure. A chart is always legible without the observer,
// and a reader's place in a demonstration survives scrolling away and back.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionAllowed = () => !reducedMotion.matches && document.documentElement.dataset.motion !== "paused";
if ("IntersectionObserver" in window) {
  const seen = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (entry.intersectionRatio < 0.28) continue;
        observer.unobserve(entry.target);
        if (motionAllowed() && !document.hidden) entry.target.dataset.paperView = "";
      }
    },
    { threshold: 0.28 }
  );
  document.querySelectorAll("[data-paper-chart], [data-trace-episode]").forEach((figure) => seen.observe(figure));
}

// Preserve the complete figure and its captions. The guide is an optional layer above it.
const tour = document.querySelector("[data-paper-tour]");
if (tour) {
  const play = tour.querySelector("[data-tour-play]");
  const guide = tour.querySelector(".paper-tour__guide");
  const steps = [...tour.querySelectorAll("[data-region]")];
  let timer;
  let current = -1;
  function stop() {
    clearTimeout(timer);
    timer = null;
    play.textContent = current < 0 ? "Play steps" : "Resume";
    play.dataset.playing = "false";
  }

  function show(index) {
    current = index;
    for (const [i, step] of steps.entries()) {
      step.querySelector("button").setAttribute("aria-pressed", String(i === index));
    }
    guide.hidden = index < 0;
    if (!guide.hidden) {
      const [x, width] = steps[index].dataset.region.split(" ");
      guide.style.left = x + "%";
      guide.style.width = width + "%";
    }
  }

  function advance(index) {
    show(index);
    if (index === -1) return stop();
    play.textContent = "Pause";
    play.dataset.playing = "true";
    timer = setTimeout(() => advance(index + 1 === steps.length ? -1 : index + 1), 4200);
  }

  steps.forEach((step, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.append(...step.childNodes);
    step.append(button);
    button.addEventListener("click", () => {
      show(current === i ? -1 : i);
      stop();
    });
    button.addEventListener("keydown", (event) => {
      const keys = { ArrowLeft: (i + steps.length - 1) % steps.length, ArrowRight: (i + 1) % steps.length, Home: 0, End: steps.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = keys[event.key];
      show(next);
      stop();
      steps[next].querySelector("button").focus();
    });
  });
  play.addEventListener("click", () => {
    if (timer) stop();
    else advance(Math.max(0, current));
  });
  function syncMotion() {
    stop();
    play.hidden = !motionAllowed();
  }
  new MutationObserver(syncMotion).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  reducedMotion.addEventListener("change", syncMotion);
  syncMotion();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }).observe(tour);
  }
}

const copy = document.querySelector("[data-copy-bibtex]");
if (copy && navigator.clipboard?.writeText) {
  const status = copy.parentElement.querySelector('[role="status"]');
  const code = document.querySelector("#bibtex pre");
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = "Copied";
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(code);
      status.textContent = "Text selected. Use your device’s Copy command.";
    }
  });
}
