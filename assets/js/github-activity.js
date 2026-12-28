(async () => {
  const root = document.querySelector("[data-github-activity]");
  if (!root || root.dataset.state !== "loading") return;
  try {
    const data = JSON.parse(root.querySelector("#github-calendar-data").textContent);
    const { mountContributionOverview } = await import(new URL("build-rhythm-overview.mjs?v=landscape-20261228", document.currentScript.src));
    mountContributionOverview(root.querySelector("[data-build-rhythm-overview]"), data);
    root.dataset.state = "ready";
  } catch {
    root.dataset.state = "unavailable";
  }
})();
