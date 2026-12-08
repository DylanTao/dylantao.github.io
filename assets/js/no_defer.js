document.addEventListener("DOMContentLoaded", () => {
  const compatBootstrap = Boolean(window.alFolio && window.alFolio.compatBootstrap);
  const computedTheme =
    typeof window.determineComputedTheme === "function" ? window.determineComputedTheme() : document.documentElement.dataset.theme || "light";

  document.querySelectorAll("table").forEach((table) => {
    if (computedTheme === "dark") {
      table.classList.add("table-dark");
    } else {
      table.classList.remove("table-dark");
    }

    const insideExcludedParent =
      table.closest('[class*="news"]') ||
      table.closest('[class*="card"]') ||
      table.closest('[class*="archive"]') ||
      table.closest("pre") ||
      table.closest("code");

    if (!insideExcludedParent) {
      table.classList.add("table", "table-hover");
      // Give the table its own sideways scroller. Never mark its parent: a Markdown table's parent
      // is the whole post body, which then became one scroll box with a bar of its own (December 8).
      const parent = table.parentElement;
      if (parent && parent.children.length === 1 && parent.matches("div, figure") && !parent.matches("#markdown-content, .reading-flow")) {
        parent.classList.add("table-responsive");
      } else if (parent) {
        const wrapper = document.createElement("div");
        wrapper.className = "table-responsive";
        parent.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }

      if (compatBootstrap) {
        table.setAttribute("data-toggle", "table");
      }
    }
  });
});
