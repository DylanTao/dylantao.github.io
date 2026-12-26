// The static SVG already carries the plotted samples. Read them back so the
// accessible slider and the chart cannot drift apart.
const graph = document.querySelector(".dw-time__graph");
if (graph) {
  const slider = graph.querySelector("input");
  const plot = graph.querySelector(".dw-time__plot");
  const cursor = graph.querySelector(".dw-time__cursor");
  const minute = graph.querySelector("[data-dw-minute]");
  const labels = graph.querySelectorAll("[data-dw-readout]");
  const series = Array.from(plot.querySelectorAll("polyline"), (line) => line.points);
  const height = plot.querySelector("svg").viewBox.baseVal.height;
  const last = series[0].numberOfItems - 1;
  function render() {
    const index = slider.valueAsNumber;
    const minutes = index / 2;
    cursor.style.left = (index * 100) / last + "%";
    minute.textContent = "At " + minutes + " min";
    const counts = series.map((line, i) => {
      const y = line.getItem(index).y;
      cursor.children[i].style.top = (y * 100) / height + "%";
      labels[i].textContent = "≈" + (height - y);
      return height - y;
    });
    slider.setAttribute("aria-valuetext", `${minutes} minutes, about ${counts[0]} words with the text box and ${counts[1]} with DesignWeaver`);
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
  slider.hidden = cursor.hidden = false;
  graph.closest(".dw-time").querySelector("[data-dw-invite]").hidden = false;
  render();
}
