// Figure 8 is the published image. The cursor moves over its axes without drawing on either line.
const graph = document.querySelector(".dw-time__graph");
if (graph) {
  const slider = graph.querySelector("input");
  const plot = graph.querySelector(".dw-time__plot");
  const cursor = graph.querySelector(".dw-time__cursor");
  const minute = graph.querySelector("[data-dw-minute]");
  const labels = graph.querySelectorAll("[data-dw-readout]");
  const { baseline, designweaver } = JSON.parse(slider.dataset.counts);
  const last = Number(slider.max);
  let current = -1;
  function render() {
    const index = slider.valueAsNumber;
    if (index === current) return;
    current = index;
    const minutes = index / 2;
    cursor.style.left = (index * 100) / last + "%";
    minute.textContent = "At " + minutes + " min";
    const counts = [baseline[index], designweaver[index]];
    counts.forEach((words, i) => {
      cursor.children[i].style.top = 100 - words + "%";
      labels[i].textContent = "≈" + words;
    });
    slider.setAttribute(
      "aria-valuetext",
      `${minutes} ${minutes === 1 ? "minute" : "minutes"}, about ${counts[0]} words with the text box and ${counts[1]} with DesignWeaver`
    );
  }
  function choose(event) {
    const bounds = plot.getBoundingClientRect();
    slider.value = Math.round(((event.clientX - bounds.left) * last) / bounds.width);
    render();
  }
  slider.addEventListener("input", render);
  slider.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && !event.buttons && !slider.matches(":focus-visible")) choose(event);
  });
  slider.addEventListener("pointerdown", choose);
  slider.hidden = cursor.hidden = graph.querySelector(".dw-time__key").hidden = false;
  graph.closest(".dw-time").querySelector("[data-dw-invite]").hidden = false;
  render();
}
