// A fixed example from the article. The passage changes what the reader
// knows, never the clock or the library's actual closing time.
const library = document.querySelector(".library-hours");
if (library) {
  const arrival = library.querySelector('input[type="range"]');
  const time = library.querySelector(".library-arrival strong");
  const hour = library.querySelector(".library-hour");
  const minute = library.querySelector(".library-minute");
  const passages = library.querySelectorAll("[data-source]");
  const outcome = library.querySelector(".library-outcome");

  function visit() {
    const minutes = arrival.valueAsNumber;
    const label = Math.floor(minutes / 60) + (minutes % 60 ? ":" + (minutes % 60) : "") + " pm";
    const first = library.querySelector('[name="visit"]:checked').value === "first";
    const source = library.querySelector('[name="passage-length"]:checked').value;
    const closing = first ? 4 : 6;
    const open = minutes < closing * 60;

    time.textContent = label;
    arrival.setAttribute("aria-valuetext", label);
    hour.setAttribute("transform", `rotate(${minutes / 2} 240 30)`);
    minute.setAttribute("transform", `rotate(${minutes * 6} 240 30)`);
    library.dataset.open = String(open);
    for (const passage of passages) {
      passage.hidden = passage.dataset.source !== source;
    }
    const result = open ? `Open until ${closing} pm.` : `Closed at ${closing} pm.`;
    const mismatch = first && !open && minutes < 6 * 60;
    const reason = {
      short: mismatch
        ? "The summary would send you to a locked door."
        : first
          ? "The summary still gets the closing time wrong."
          : "The summary works this week.",
      full: "The clue tells you to check which Friday is different.",
      entry: first ? "The staff meeting moves closing time up by two hours." : "The staff meeting was last week.",
    };
    const answer = result + " " + reason[source];
    if (outcome.textContent !== answer) outcome.textContent = answer;
  }

  library.addEventListener("input", visit);
  visit();
  library.hidden = false;
}
