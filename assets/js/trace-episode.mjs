// The lamp is the only source of the designer's choice. The timeline just changes the point of view.
function mountEpisode(figure) {
  const timeline = figure.querySelector(".trace-episode__timeline");
  const steps = [...timeline.querySelectorAll("button")];
  const play = figure.querySelector(".trace-episode__play");
  const clock = play.querySelector("circle");
  const notes = [...figure.querySelector(".trace-episode__notes").children];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let progress;

  function stop() {
    progress?.cancel();
    progress = undefined;
    delete figure.dataset.playing;
    play.setAttribute("aria-label", current === steps.length - 1 ? "Replay the three steps" : "Play the three steps");
  }

  function show(index) {
    current = index;
    figure.dataset.step = index;
    steps.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      notes[i].setAttribute("aria-hidden", String(i !== index));
    });
  }

  function run() {
    figure.dataset.playing = "";
    play.setAttribute("aria-label", "Pause the steps");
    if (progress?.playState === "paused") return progress.play();
    progress = clock.animate({ strokeDashoffset: [1, 0] }, 8000);
    progress.onfinish = () => {
      if (!progress || document.hidden || reduced.matches || document.documentElement.dataset.motion === "paused") return stop();
      show(current + 1);
      if (current === steps.length - 1) stop();
      else run();
    };
  }

  function select(index) {
    show(index);
    stop();
  }

  steps.forEach((button, index) => {
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", (event) => {
      const last = steps.length - 1;
      const destinations = {
        Home: 0,
        End: last,
        ArrowLeft: index ? index - 1 : last,
        ArrowRight: index === last ? 0 : index + 1,
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      const next = destinations[event.key];
      select(next);
      steps[next].focus();
    });
  });

  play.addEventListener("click", () => {
    if (progress?.playState === "running") {
      progress.pause();
      delete figure.dataset.playing;
      play.setAttribute("aria-label", "Resume the steps");
      return;
    }
    if (current === steps.length - 1) show(0);
    run();
  });

  for (const input of document.querySelectorAll('.trace-lamp input[name="lamp-edit"]')) {
    input.addEventListener("change", () => select(1));
  }
  reduced.addEventListener("change", stop);
  document.addEventListener("visibilitychange", stop);
  new MutationObserver(stop).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) stop();
  }).observe(figure);

  show(0);
  timeline.hidden = play.hidden = false;
}

document.querySelectorAll("[data-trace-episode]").forEach(mountEpisode);
