// Returning readers may still have the earlier commit-only module cached.
import { createContributionHistory, createCommitRange, coverageFreshness, commitDateEvidence } from "./build-rhythm-calendar.mjs?v=profile-20261228";
import {
  historyGeometry,
  calendarGeometry,
  weeklyGeometry,
  interpolateGeometry,
  interpolateHistoryTransform,
  projectHistory,
} from "./build-rhythm-geometry.mjs?v=profile-20261228";

const NS = "http://www.w3.org/2000/svg";
const number = new Intl.NumberFormat("en-US");
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const label = (value) => date.format(new Date(`${value}T00:00:00Z`));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const el = (tag, attributes = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
};
const set = (node, attributes) => {
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
};
const text = (parent, value, x, y, anchor = "start") => {
  const node = el("text", { x, y, "text-anchor": anchor });
  node.textContent = value;
  parent.append(node);
  return node;
};
const abbreviated = (value) => (value >= 1000 ? `${number.format(value / 1000)}k` : number.format(value));

const contributions = (value) => `${number.format(value)} ${value === 1 ? "contribution" : "contributions"}`;

export function mountContributionOverview(overview, source) {
  const history = createContributionHistory(source);
  const freshness = coverageFreshness(history);
  const root = overview.closest("[data-github-activity]");
  const historyChart = overview.querySelector("[data-rhythm-chart]");
  const detailChart = overview.querySelector("[data-rhythm-detail-chart]");
  const historyReadout = overview.querySelector("[data-rhythm-history-readout]");
  const detailReadout = overview.querySelector("[data-rhythm-readout]");
  const yearPicker = overview.querySelector("[data-rhythm-year]");
  const controls = [...overview.querySelectorAll("[data-rhythm-view]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const firstYear = history.years[0].year,
    lastYear = history.years.at(-1).year;
  let range = createCommitRange(history, lastYear, lastYear);
  let year = range.years.at(-1),
    view = "daily";
  let historyDate = range.coveredThrough,
    detailDate = year.coveredThrough;
  let historyLayout, detailLayout;
  let historyPainted = [],
    detailPainted = [],
    historyTransform;
  let tableScope = null,
    resizeFrame = 0;
  let retargets = 0;
  const rangeLabel = () => (range.startYear === range.endYear ? String(range.startYear) : `${range.startYear}–${range.endYear}`);
  const yearMenu = overview.querySelector("#rhythm-years");
  const yearOptions = [...history.years.map(({ year }) => String(year)).reverse(), "all"].map((value) => {
    const option = document.createElement("button");
    option.type = "button";
    option.tabIndex = -1;
    option.value = value;
    option.textContent = value === "all" ? "All years" : value;
    yearMenu.append(option);
    return option;
  });
  const allYears = () => range.startYear !== range.endYear;
  const cumulative = () => allYears() || view === "cumulative";
  const coverage = root.querySelector("[data-rhythm-coverage]");
  coverage.dataset.stale = String(freshness.stale);
  coverage.textContent = `Updated ${label(history.completeThrough)}`;
  const historyDefs = el("defs");
  const clip = el("clipPath", { id: "rhythm-history-clip" }),
    clipRect = el("rect");
  clip.append(clipRect);
  historyDefs.append(clip);
  historyChart.append(historyDefs);
  const historyAxis = el("g", { "aria-hidden": "true" });
  const line = el("path", { class: "build-rhythm-cumulative-line", "data-rhythm-cumulative-line": "", "clip-path": "url(#rhythm-history-clip)" });
  const dot = el("circle", { class: "build-rhythm-inspection-dot", r: 3.5, "aria-hidden": "true" });
  const historyInspector = inspector("history", "rhythm-history-instructions");
  historyChart.append(historyAxis, line, dot, historyInspector);

  const detailDefs = el("defs");
  for (const kind of ["precoverage", "unverified"]) {
    const pattern = el("pattern", { id: `rhythm-${kind}`, patternUnits: "userSpaceOnUse", width: 5, height: 5 });
    pattern.append(
      el("path", {
        d: kind === "precoverage" ? "M-1 1L1-1M0 5L5 0M4 6L6 4" : "M0 2.5H5",
        fill: "none",
        stroke: "var(--rhythm-muted)",
        "stroke-opacity": 0.4,
        "stroke-width": 0.7,
      })
    );
    detailDefs.append(pattern);
  }
  detailChart.append(detailDefs);
  const detailMarks = el("g", { "aria-hidden": "true" }),
    detailAxis = el("g", { "aria-hidden": "true" });
  const marker = el("rect", { class: "build-rhythm-inspection-mark", rx: 2, "aria-hidden": "true" });
  const detailInspector = inspector("detail", "rhythm-detail-instructions");
  detailChart.append(detailMarks, detailAxis, marker, detailInspector);
  let markNodes = new Map();

  function inspector(kind, instructions) {
    return el("rect", {
      "data-rhythm-inspector": kind,
      class: "build-rhythm-inspector",
      fill: "transparent",
      tabindex: 0,
      role: "slider",
      "aria-describedby": instructions,
      "aria-valuemin": 0,
    });
  }
  function motion(chart) {
    let frame = 0,
      finish = () => {},
      ticket = 0;
    chart.dataset.transitioning = "false";
    return {
      run(paint, animate) {
        if (frame) retargets++;
        cancelAnimationFrame(frame);
        frame = 0;
        const epoch = ++ticket,
          start = performance.now();
        const box = chart.getBoundingClientRect();
        finish = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          paint(1);
          chart.dataset.transitioning = "false";
        };
        if (!animate || reduced.matches || document.hidden || box.bottom < 0 || box.top > innerHeight) {
          finish();
          return;
        }
        chart.dataset.transitioning = "true";
        paint(0);
        const tick = (now) => {
          if (epoch !== ticket) return;
          const progress = clamp((now - start) / 220, 0, 1);
          paint(1 - (1 - progress) ** 3);
          if (progress < 1) frame = requestAnimationFrame(tick);
          else {
            frame = 0;
            chart.dataset.transitioning = "false";
          }
        };
        frame = requestAnimationFrame(tick);
      },
      finish() {
        if (!frame) return;
        ticket++;
        finish();
      },
    };
  }
  const historyMotion = motion(historyChart),
    detailMotion = motion(detailChart);
  const absence = (kind) => (kind === "future" ? "Future date" : "No data");
  const dailyEntries = () => year.cells.filter((day) => day.inYear);
  const detailEntries = () => (view === "daily" ? dailyEntries() : year.weeks);
  const selectedDetail = () =>
    detailPainted.find((mark) => (mark.day ? mark.date === detailDate : mark.week.days.some((day) => day.date === detailDate)));
  const recordedDays = () => range.days.filter((day) => day.recorded);
  const weekKind = (week) =>
    week.recorded
      ? week.commits === 0
        ? "zero"
        : "recorded"
      : commitDateEvidence(
          week.days.find((day) => day.inYear),
          history,
          freshness.today
        );

  function updateHistorySelection() {
    if (!cumulative()) return;
    const point = historyPainted.find((entry) => entry.date === historyDate);
    if (!point) return;
    set(dot, { cx: point.x, cy: point.y });
    const day = range.days.find((entry) => entry.date === historyDate);
    historyReadout.textContent = `${label(day.date)} · ${contributions(day.growth)} so far`;
    set(historyInspector, {
      "aria-label": "Explore cumulative GitHub contributions",
      "aria-valuemax": Math.max(0, historyPainted.length - 1),
      "aria-valuenow": historyPainted.indexOf(point),
      "aria-valuetext": historyReadout.textContent,
    });
  }
  function updateDetailSelection() {
    if (cumulative()) return;
    const mark = selectedDetail();
    if (!mark) return;
    set(marker, { x: mark.x - 1, y: mark.y - 1, width: mark.width + 2, height: mark.height + 2 });
    if (mark.day) {
      const day = mark.day,
        kind = commitDateEvidence(day, history, freshness.today);
      detailReadout.textContent = `${label(day.date)} · ${day.recorded ? contributions(day.commits) : absence(kind)}`;
    } else {
      const week = mark.week;
      const first = week.coveredFrom ?? week.days.find((day) => day.inYear).date;
      const last = week.coveredThrough ?? week.days.findLast((day) => day.inYear).date;
      const dates = first === last ? label(first) : `${label(first).split(",")[0]} – ${label(last)}`;
      detailReadout.textContent = `${dates} · ${week.recorded ? contributions(week.commits) : absence(weekKind(week))}`;
    }
    set(detailInspector, {
      "aria-label": `Explore ${view} GitHub contributions for ${year.year}`,
      "aria-valuemax": Math.max(0, detailPainted.length - 1),
      "aria-valuenow": detailPainted.indexOf(mark),
      "aria-valuetext": detailReadout.textContent,
    });
  }
  function metadata() {
    const whole = allYears(),
      lineView = cumulative();
    yearPicker.value = whole ? "all" : String(year.year);
    const period = whole ? "All years" : yearPicker.value;
    yearPicker.querySelector("span").textContent = period;
    yearPicker.setAttribute("aria-label", `Contribution year, ${period}`);
    for (const option of yearOptions) option.setAttribute("aria-pressed", String(option.value === yearPicker.value));
    overview.querySelector("[data-rhythm-total]").textContent = number.format(range.total);
    const unit = range.total === 1 ? "contribution" : "contributions";
    overview.querySelector("[data-rhythm-total-label]").textContent = unit;
    overview.querySelector("[data-rhythm-period]").textContent = whole ? "across all years" : `in ${period}`;
    root.querySelector("[data-rhythm-profile]").href =
      "https://github.com/DylanTao" + (whole ? "" : `?tab=overview&from=${range.coveredFrom}&to=${range.coveredThrough}`);
    overview.querySelector(".github-activity-segments").hidden = whole;
    overview.querySelector(".build-rhythm-legend").hidden = lineView || view !== "daily";
    controls.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.rhythmView === view)));
    historyChart.toggleAttribute("hidden", !lineView);
    historyReadout.hidden = !lineView;
    detailChart.toggleAttribute("hidden", lineView);
    detailReadout.hidden = lineView;
    set(historyChart, {
      "data-start-year": range.startYear,
      "data-end-year": range.endYear,
      "data-view": "cumulative",
      "aria-label": `Cumulative contributions for ${rangeLabel()}`,
    });
    set(detailChart, {
      "data-year": year.year,
      "data-view": view,
      "aria-label": `${view === "daily" ? "Daily" : "Weekly"} GitHub contributions for ${year.year}`,
    });
    renderTable();
  }
  function renderHistory(animate, resizeOnly = false) {
    if (!cumulative()) return;
    const box = historyChart.getBoundingClientRect(),
      width = box.width,
      height = box.height;
    // Wait for space beyond the axes. A hidden chart can report a zero box
    // while the surrounding page is still being laid out.
    if (width <= 50 || height <= 39) {
      historyLayout = null;
      return;
    }
    // Switching to all years already painted the taller view. The resulting
    // resize notification must not finish that animation on its first frame.
    const drawn = historyChart.viewBox.baseVal;
    if (resizeOnly && historyLayout && drawn.width === width && drawn.height === height) return;
    const target = historyGeometry(range, width, height);
    const from = animate && historyTransform ? historyTransform : target.transform;
    historyLayout = target;
    set(historyChart, { viewBox: `0 0 ${width} ${height}`, "data-y-maximum": target.maximum });
    set(historyInspector, {
      x: target.plot.left,
      y: target.plot.top,
      width: target.plot.right - target.plot.left,
      height: target.plot.bottom - target.plot.top,
    });
    set(clipRect, {
      x: target.plot.left - 2,
      y: target.plot.top - 2,
      width: target.plot.right - target.plot.left + 4,
      height: target.plot.bottom - target.plot.top + 4,
    });
    historyAxis.replaceChildren();
    for (const value of [0, target.maximum / 2, target.maximum]) {
      const y = target.y(value);
      historyAxis.append(el("line", { x1: target.plot.left, x2: target.plot.right, y1: y, y2: y, class: "build-rhythm-gridline" }));
      text(historyAxis, abbreviated(value), target.plot.left - 9, y + 3, "end");
    }
    if (range.startYear === range.endYear) {
      for (const [month, name] of [
        [0, "Jan"],
        [3, "Apr"],
        [6, "Jul"],
        [9, "Oct"],
      ])
        text(historyAxis, name, target.x(`${range.startYear}-${String(month + 1).padStart(2, "0")}-01`), height - 5);
    } else {
      const span = target.plot.right - target.plot.left;
      const step = Math.max(1, Math.ceil((range.years.length * 52) / span));
      const lastX = target.x(`${range.endYear}-01-01`);
      // Align the whole axis to the space beside the last January. Moving
      // only the final label back can close the gap to its neighbour.
      const space = width - lastX;
      const anchor = space >= 36 ? "start" : space >= 18 ? "middle" : "end";
      range.years.forEach((row, index) => {
        const x = target.x(`${row.year}-01-01`);
        const last = row.year === range.endYear;
        if (!last && index && (index % step !== 0 || lastX - x < 52)) return;
        text(historyAxis, row.year, x, height - 5, anchor);
      });
    }
    line.dataset.firstDate = range.coveredFrom;
    line.dataset.lastDate = range.coveredThrough;
    line.dataset.endpointValue = String(range.total);
    line.dataset.recordedDays = String(range.recordedDays);
    line.dataset.basis = "selected-range-recorded";
    historyMotion.run((progress) => {
      historyTransform = interpolateHistoryTransform(from, target.transform, progress);
      historyPainted = projectHistory(target.points, historyTransform);
      // Recorded points stop at source coverage; no flat extension into later dates.
      line.setAttribute("d", historyPainted.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(""));
      updateHistorySelection();
    }, animate);
  }
  function renderDetail(animate) {
    if (cumulative()) return;
    const box = detailChart.getBoundingClientRect(),
      width = box.width,
      height = box.height;
    // The narrow calendar splits into two blocks. Allow for both month
    // labels, the day gutter and the gaps before calculating square sizes.
    if (width < 120 || height < 90) return;
    const target =
      view === "daily"
        ? calendarGeometry(year, width, height, getComputedStyle(detailChart).getPropertyValue("--rhythm-halves").trim() === "2")
        : weeklyGeometry(year, width, height);
    const from = detailPainted.length ? detailPainted : target.marks;
    detailLayout = target;
    set(detailChart, { viewBox: `0 0 ${width} ${height}`, "data-calendar-blocks": target.blocks });
    set(detailInspector, { x: 0, y: 0, width, height });
    detailAxis.replaceChildren();
    target.labels.forEach((entry) => text(detailAxis, entry.text, entry.x, entry.y));
    const nextNodes = new Map();
    const maximum = Math.max(1, ...year.cells.map((day) => day.commits ?? 0));
    for (const mark of target.marks) {
      const node = markNodes.get(mark.key) ?? el("rect");
      node.setAttribute("rx", view === "daily" ? Math.min(3, mark.width * 0.17) : 1.5);
      const kind = mark.day ? commitDateEvidence(mark.day, history, freshness.today) : weekKind(mark.week);
      set(node, {
        "data-rhythm-slot": "",
        "data-date": mark.date,
        "data-key": mark.key,
        "data-evidence": kind,
        "data-partial": String(Boolean(mark.week?.partial)),
      });
      node.style.setProperty("--rhythm-intensity", `${mark.day ? 25 + (75 * Math.log1p(mark.day.commits ?? 0)) / Math.log1p(maximum) : 85}%`);
      nextNodes.set(mark.key, node);
      detailMarks.append(node);
    }
    for (const [key, node] of markNodes) if (!nextNodes.has(key)) node.remove();
    markNodes = nextNodes;
    detailMotion.run((progress) => {
      detailPainted = interpolateGeometry(from, target.marks, progress);
      for (const mark of detailPainted) set(markNodes.get(mark.key), { x: mark.x, y: mark.y, width: mark.width, height: mark.height });
      updateDetailSelection();
    }, animate);
  }
  const recordsDisclosure = root.querySelector("[data-rhythm-records]");
  function renderTable() {
    if (!recordsDisclosure?.open || tableScope === rangeLabel()) return;
    const fragment = document.createDocumentFragment();
    for (const day of recordedDays()) {
      const row = document.createElement("tr"),
        heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = day.date;
      row.append(heading);
      row.insertCell().textContent = number.format(day.commits);
      fragment.append(row);
    }
    const body = root.querySelector("[data-rhythm-table-body]");
    body.replaceChildren(fragment);
    body.closest(".build-rhythm-table-wrap").scrollTop = 0;
    root.querySelector("[data-rhythm-table-caption]").textContent = `GitHub contributions · ${rangeLabel()}`;
    tableScope = rangeLabel();
  }

  function showChart(animate = false) {
    delete overview.dataset.inspecting;
    metadata();
    if (cumulative()) {
      detailMotion.finish();
      renderHistory(animate);
    } else {
      historyMotion.finish();
      renderDetail(animate);
    }
  }
  function chooseYear(value, selected = null) {
    const whole = value === "all";
    const next = history.years.find((row) => row.year === (whole ? lastYear : Number(value)));
    if (!next) return;
    const animate = cumulative() && (whole || view === "cumulative") && !selected;
    year = next;
    range = createCommitRange(history, whole ? firstYear : year.year, year.year);
    historyDate = detailDate = selected ?? range.coveredThrough;
    if (selected) view = "daily";
    showChart(animate);
  }
  const picker = yearPicker.parentElement;
  let aboveAllYears;
  const reveal = { block: "nearest", inline: "nearest", behavior: "instant" };
  function focusYear(button) {
    button.focus({ preventScroll: true });
    button.scrollIntoView(reveal);
  }
  function toggleYears(open) {
    aboveAllYears = null;
    yearMenu.hidden = !open;
    yearPicker.setAttribute("aria-expanded", String(open));
    if (open) {
      // Frame the card below the fixed header if the grid would be cut off.
      // On very short screens keep the active option in view first.
      if (yearMenu.getBoundingClientRect().bottom > innerHeight) overview.scrollIntoView({ ...reveal, block: "start" });
      yearMenu.scrollIntoView(reveal);
      focusYear(yearMenu.querySelector('[aria-pressed="true"]'));
    }
  }
  yearPicker.addEventListener("click", () => toggleYears(yearMenu.hidden));
  yearMenu.addEventListener("click", (event) => {
    const option = event.target.closest("button");
    if (!option) return;
    if (option.value !== yearPicker.value) chooseYear(option.value);
    toggleYears(false);
    focusYear(yearPicker);
  });
  picker.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (yearMenu.hidden) {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      toggleYears(true);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      toggleYears(false);
      focusYear(yearPicker);
      return;
    }
    if (event.key === "Tab") {
      toggleYears(false);
      yearPicker.focus({ preventScroll: true });
      return;
    }
    const index = yearOptions.indexOf(event.target);
    const last = yearOptions.length - 1;
    const columns = Number(getComputedStyle(yearMenu).getPropertyValue("--year-columns")) || 3;
    let next = { Home: 0, End: last, ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - columns, ArrowDown: index + columns }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    // All years spans the remaining columns. Remember which one led here
    // so that Up retraces Down, unless the grid has since changed width.
    if (event.key === "ArrowDown") {
      if (index >= last - (last % columns)) return;
      if (next >= last) {
        aboveAllYears = { index, columns };
        next = last;
      }
    } else {
      if (event.key === "ArrowUp" && index === last && aboveAllYears?.columns === columns) next = aboveAllYears.index;
      aboveAllYears = null;
    }
    if (yearOptions[next]) focusYear(yearOptions[next]);
  });
  // On a phone the grid takes up a row. Let the tapped control receive its
  // click before removing that row and moving the controls beneath it.
  document.addEventListener("click", (event) => {
    if (!yearMenu.hidden && !picker.contains(event.target)) toggleYears(false);
  });
  controls.forEach((button) =>
    button.addEventListener("click", () => {
      const next = button.dataset.rhythmView;
      if (next === view) return;
      const wasLine = cumulative();
      if (wasLine) detailDate = historyDate;
      else if (next === "cumulative") historyDate = detailDate > range.coveredThrough ? range.coveredThrough : detailDate;
      view = next;
      showChart(!wasLine && !cumulative());
    })
  );

  function point(event, chart) {
    const box = chart.getBoundingClientRect();
    const dimensions = chart.viewBox.baseVal;
    return { x: ((event.clientX - box.left) * dimensions.width) / box.width, y: ((event.clientY - box.top) * dimensions.height) / box.height };
  }
  function inspectHistory(event) {
    if (!historyLayout) return;
    const p = point(event, historyChart);
    // Use the last painted positions, including every interrupted motion frame.
    const plot = historyLayout.plot;
    const visible = historyPainted.filter((mark) => mark.x >= plot.left && mark.x <= plot.right && mark.y >= plot.top && mark.y <= plot.bottom);
    const nearest = visible.reduce((best, mark) => (!best || Math.abs(mark.x - p.x) < Math.abs(best.x - p.x) ? mark : best), null);
    if (nearest) {
      historyDate = nearest.date;
      updateHistorySelection();
    }
  }
  // The inspector spans the axes and gutters too. Only a real mark can answer.
  function signalInspection(event, mark) {
    if (!event.isTrusted || !mark || detailChart.dataset.transitioning === "true") return;
    const index = detailPainted.indexOf(mark);
    const beats = detailPainted.slice(index, index + 3).map(({ day, week }) => (day ?? week).commits > 0);
    if (beats[0]) detailInspector.dispatchEvent(new CustomEvent("rhythm:inspect", { bubbles: true, detail: { beats } }));
  }
  function inspectDetail(event) {
    const p = point(event, detailChart);
    // Weekly bars may be only a few pixels tall. The column remains a full-height target.
    const hit = detailPainted.findLast(
      (mark) => p.x >= mark.x && p.x <= mark.x + mark.width && (mark.week || (p.y >= mark.y && p.y <= mark.y + mark.height))
    );
    if (hit) {
      detailDate = hit.date;
      updateDetailSelection();
      if (event.type === "pointerdown" && event.isPrimary && event.button === 0) signalInspection(event, hit);
    }
  }
  // The snapshot date gives way to the exact value on inspection. Touch
  // keeps its last value until a tap outside the chart or a change of view.
  for (const node of [historyInspector, detailInspector]) {
    const show = () => {
      overview.dataset.inspecting = "true";
    };
    const hide = () => {
      delete overview.dataset.inspecting;
    };
    node.addEventListener("focus", show);
    node.addEventListener("blur", hide);
    node.addEventListener("pointerdown", show);
    node.addEventListener("pointermove", show);
    node.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && !node.matches(":focus-visible")) hide();
    });
  }
  for (const event of ["pointermove", "pointerdown"]) {
    historyInspector.addEventListener(event, inspectHistory);
    detailInspector.addEventListener(event, inspectDetail);
  }
  historyInspector.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      chooseYear(historyDate.slice(0, 4), historyDate);
      detailInspector.focus();
      return;
    }
    const days = recordedDays(),
      index = days.findIndex((day) => day.date === historyDate);
    const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: days.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    historyDate = days[clamp(target, 0, days.length - 1)].date;
    updateHistorySelection();
  });
  detailInspector.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const entries = detailEntries();
    const index = entries.findIndex((entry) => (view === "daily" ? entry.date === detailDate : entry.days.some((day) => day.date === detailDate)));
    const target = {
      ArrowLeft: index - (view === "daily" ? 7 : 1),
      ArrowRight: index + (view === "daily" ? 7 : 1),
      ArrowUp: view === "daily" ? index - 1 : undefined,
      ArrowDown: view === "daily" ? index + 1 : undefined,
      Home: entries.findIndex((entry) => entry.recorded),
      End: entries.findLastIndex((entry) => entry.recorded),
    }[event.key];
    if (target === undefined || (target < 0 && ["Home", "End"].includes(event.key))) return;
    event.preventDefault();
    const next = clamp(target, 0, entries.length - 1);
    const selected = entries[next];
    detailDate = view === "daily" ? selected.date : (selected.coveredThrough ?? selected.days.find((day) => day.inYear).date);
    updateDetailSelection();
    if (next !== index && !event.repeat) signalInspection(event, selectedDetail());
  });
  recordsDisclosure.addEventListener("toggle", renderTable);
  const finishMotion = () => {
    historyMotion.finish();
    detailMotion.finish();
  };
  reduced.addEventListener("change", () => {
    if (reduced.matches) finishMotion();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) finishMotion();
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) finishMotion();
  }).observe(overview);
  // Either plot can disappear and return at the same width, or change
  // height independently. Coalesce the notifications into one paint.
  const resized = new Set();
  const plots = new ResizeObserver((entries) => {
    for (const entry of entries) resized.add(entry.target);
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      if (resized.has(historyChart)) renderHistory(false, true);
      if (resized.has(detailChart)) renderDetail(false);
      resized.clear();
    });
  });
  plots.observe(historyChart);
  plots.observe(detailChart);

  window.getCommitOverviewEvidence = () => ({
    years: history.years.map((row) => row.year),
    total: history.total,
    canonicalWeeks: history.canonicalWeeks.length,
    sourceCutoff: history.completeThrough,
    sourceCalendar: "github_public_calendar_labels",
    completionTimezone: history.completionTimezone,
    rangeStart: range.startYear,
    rangeEnd: range.endYear,
    rangeTotal: range.total,
    recordedDays: range.recordedDays,
    rangeWeeks: range.weeks.length,
    carryIn: range.carryIn,
    lifetimeTotal: range.lifetime,
    cumulativeBasis: "selectedRangeRecorded",
    year: year.year,
    yearTotal: year.total,
    focusYear: year.year,
    view: cumulative() ? "cumulative" : view,
    selectedDate: detailDate,
    historySelectedDate: historyDate,
    lastCumulativeDate: range.coveredThrough,
    historyFirstDate: range.coveredFrom,
    historyEndpointValue: range.total,
    transitioning: historyChart.dataset.transitioning === "true" || detailChart.dataset.transitioning === "true",
    historyTransitioning: historyChart.dataset.transitioning === "true",
    detailTransitioning: detailChart.dataset.transitioning === "true",
    historyTransform: { ...historyTransform },
    targetHistoryTransform: { ...historyLayout?.transform },
    historySelectedPoint: historyPainted.find((entry) => entry.date === historyDate),
    detailSelectedBox:
      !cumulative() && selectedDetail()
        ? {
            key: selectedDetail().key,
            date: selectedDetail().date,
            x: selectedDetail().x,
            y: selectedDetail().y,
            width: selectedDetail().width,
            height: selectedDetail().height,
          }
        : null,
    calendarBlocks: detailLayout?.blocks,
    retargets,
    plotHeight: detailChart.getBoundingClientRect().height,
    historyPlotHeight: historyChart.getBoundingClientRect().height,
    summary: overview.querySelector("[data-rhythm-summary]").textContent,
    readout: detailReadout.textContent,
    historyReadout: historyReadout.textContent,
    tabStops: overview.querySelectorAll('svg [tabindex="0"]').length,
  });
  showChart();
  overview.dataset.state = "ready";
}
