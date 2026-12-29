(function () {
  const constellation = document.querySelector("[data-paper-constellation]");
  const workbench = document.querySelector("[data-publication-workbench]");
  const switcher = document.querySelector("[data-publication-view-switcher]");
  if (!constellation || !workbench || !switcher) return;

  const viewButtons = Array.from(switcher.querySelectorAll("[data-publication-view-button]"));
  const viewPanels = Array.from(workbench.querySelectorAll("[data-publication-view-panel]"));
  const viewStatus = switcher.querySelector("[data-publication-view-status]");
  const paperButtons = Array.from(constellation.querySelectorAll("[data-constellation-paper]"));
  const workshopButtons = Array.from(constellation.querySelectorAll("[data-constellation-workshop]"));
  const nodeButtons = [...paperButtons, ...workshopButtons];
  const nodeKey = (button) => button.dataset.publicationKey ?? button.dataset.constellationNodeId;
  const isAvailable = (key) => key === "workshop" || visiblePaperKeys.has(key);
  const graphNodes = Array.from(constellation.querySelectorAll("[data-constellation-node-id]"));
  const graphEdges = Array.from(constellation.querySelectorAll("[data-constellation-edge]"));
  const desktop = constellation.querySelector("[data-constellation-desktop]");
  const overviewLabel = desktop?.getAttribute("aria-label") || "Paper constellation";
  const zoomButton = constellation.querySelector("[data-constellation-zoom]");
  const mapNodes = graphNodes
    .filter((node) => desktop?.contains(node))
    .sort((a, b) => parseFloat(a.style.getPropertyValue("--node-x")) - parseFloat(b.style.getPropertyValue("--node-x")));
  const mapPaths = graphEdges.filter((edge) => desktop?.contains(edge)).map((edge) => [edge, edge.getAttribute("d")]);
  const mobileSurface = constellation.querySelector("[data-constellation-mobile]");
  const mobileTrail = constellation.querySelector("[data-constellation-mobile-trail]");
  const mobileGraph = constellation.querySelector("[data-constellation-mobile-graph]");
  const mobileEdges = Array.from(constellation.querySelectorAll("[data-constellation-mobile-edge]"));
  const mobileRails = Array.from(constellation.querySelectorAll("[data-constellation-mobile-rail]"));
  const mobileMemberships = Array.from(constellation.querySelectorAll("[data-constellation-mobile-membership]"));
  const detail = constellation.querySelector("[data-constellation-detail]");
  const detailDock = constellation.querySelector("[data-constellation-detail-dock]");
  const sidebar = workbench.querySelector("[data-publication-sidebar]");
  const detailArticles = Array.from(constellation.querySelectorAll("[data-constellation-detail-paper]"));
  const clearButton = constellation.querySelector("[data-constellation-clear]");
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobileQuery = window.matchMedia("(max-width: 820px)");
  const readingStarts = Array.from(constellation.querySelectorAll("[data-reading-start]"));
  const readingKeys = () => constellation.querySelector("[data-reading-start][open]")?.dataset.readingKeys.split("|") || [];

  let currentView = "list";
  let pinnedKey = null;
  let lastPinnedControl = null;
  let restoringFocus = false;
  let mobileGeometryFrame = 0;
  let visiblePaperKeys = new Set(paperButtons.map((button) => button.dataset.publicationKey));

  const centerWithin = (element, rootRect) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: rect.left - rootRect.left + rect.width / 2,
      y: rect.top - rootRect.top + rect.height / 2,
    };
  };

  const mobileNode = (id) =>
    Array.from(constellation.querySelectorAll("[data-constellation-mobile-node-id]")).find((node) => node.dataset.constellationMobileNodeId === id);

  const mobileNodeAnchor = (id, rootRect) => centerWithin(mobileNode(id)?.querySelector("[data-constellation-mobile-anchor]"), rootRect);

  const mobileThreadStart = (id, rootRect) => {
    const label = Array.from(constellation.querySelectorAll("[data-constellation-mobile-rail-start]")).find(
      (candidate) => candidate.dataset.constellationMobileRailStart === id
    );
    return centerWithin(label?.querySelector("i"), rootRect);
  };

  const mobileThreadOrigin = (id, rootRect) => {
    const origin = Array.from(constellation.querySelectorAll("[data-constellation-mobile-thread-origin]")).find(
      (candidate) => candidate.dataset.constellationMobileThreadOrigin === id
    );
    return centerWithin(origin, rootRect);
  };

  const mobileEndpoint = (kind, id, rootRect) => {
    if (kind === "thread") return mobileThreadStart(id, rootRect);
    return mobileNodeAnchor(id, rootRect);
  };

  const mobileCurve = (source, target) => {
    const controlY = source.y + (target.y - source.y) / 2;
    return `M ${source.x.toFixed(2)} ${source.y.toFixed(2)} C ${source.x.toFixed(2)} ${controlY.toFixed(2)}, ${target.x.toFixed(
      2
    )} ${controlY.toFixed(2)}, ${target.x.toFixed(2)} ${target.y.toFixed(2)}`;
  };

  const updateMobileGeometry = () => {
    mobileGeometryFrame = 0;
    if (!mobileQuery.matches || currentView !== "constellation" || !mobileTrail || !mobileGraph) return;
    const rootRect = mobileTrail.getBoundingClientRect();
    if (rootRect.width <= 0 || rootRect.height <= 0) return;

    mobileGraph.setAttribute("viewBox", `0 0 ${rootRect.width.toFixed(2)} ${rootRect.height.toFixed(2)}`);
    mobileGraph.setAttribute("width", rootRect.width.toFixed(2));
    mobileGraph.setAttribute("height", rootRect.height.toFixed(2));

    const lastRow = constellation.querySelector("[data-constellation-mobile-paper-row]:last-child");
    const lastRowRect = lastRow?.getBoundingClientRect();
    const railEndY = lastRowRect ? lastRowRect.bottom - rootRect.top - 10 : rootRect.height - 10;
    mobileRails.forEach((rail) => {
      const thread = rail.dataset.constellationMobileRail;
      const start = mobileThreadStart(thread, rootRect);
      const origin = mobileThreadOrigin(thread, rootRect);
      if (!start || !origin) {
        rail.setAttribute("d", "");
        return;
      }
      const controlY = start.y + (origin.y - start.y) * 0.62;
      rail.setAttribute(
        "d",
        `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} C ${start.x.toFixed(2)} ${controlY.toFixed(2)}, ${origin.x.toFixed(
          2
        )} ${controlY.toFixed(2)}, ${origin.x.toFixed(2)} ${origin.y.toFixed(2)} L ${origin.x.toFixed(2)} ${railEndY.toFixed(2)}`
      );
    });

    // Keep the long connections in the margin until they clear the text.
    // Order the branches by their destination, including after a font resize.
    const boundary = mobileThreadOrigin("design", rootRect)?.y;
    const gutter = mobileThreadOrigin("situate", rootRect)?.x;
    const links = mobileEdges.map((edge) => ({
      edge,
      source: mobileEndpoint(edge.dataset.edgeSourceKind, edge.dataset.edgeSource, rootRect),
      target: mobileEndpoint(edge.dataset.edgeTargetKind, edge.dataset.edgeTarget, rootRect),
    }));
    const branches = links
      .filter(({ edge, target }) => target && ["paper", "draft"].includes(edge.dataset.edgeSourceKind) && edge.dataset.edgeTargetKind === "future")
      .sort((a, b) => a.target.x - b.target.x);
    for (const link of links) {
      const { edge, source, target } = link;
      const lane = branches.indexOf(link);
      if (!source || !target) {
        edge.setAttribute("d", "");
      } else if (lane >= 0 && boundary && gutter) {
        const x = gutter * (0.31 + (0.9 * lane) / Math.max(1, branches.length - 1));
        const turn = boundary - 22;
        const elbowY = turn - (turn - target.y) * 0.54;
        edge.setAttribute(
          "d",
          `M ${source.x} ${source.y} Q ${x} ${source.y - 18} ${x} ${source.y - 54} L ${x} ${turn} C ${x} ${elbowY}, ${target.x} ${elbowY}, ${target.x} ${target.y}`
        );
      } else if (source.x === target.x && gutter) {
        const x = source.x + gutter * 0.24;
        edge.setAttribute("d", `M ${source.x} ${source.y} C ${x} ${source.y}, ${x} ${target.y}, ${target.x} ${target.y}`);
      } else {
        edge.setAttribute("d", mobileCurve(source, target));
      }
    }

    mobileMemberships.forEach((membership) => {
      const source = mobileNodeAnchor(membership.dataset.membershipPaper, rootRect);
      const threadOrigin = mobileThreadOrigin(membership.dataset.membershipThread, rootRect);
      if (!source || !threadOrigin) {
        membership.setAttribute("d", "");
        return;
      }
      const target = { x: threadOrigin.x, y: source.y };
      const controlX = source.x + (target.x - source.x) / 2;
      membership.setAttribute(
        "d",
        `M ${source.x.toFixed(2)} ${source.y.toFixed(2)} C ${controlX.toFixed(2)} ${source.y.toFixed(2)}, ${controlX.toFixed(
          2
        )} ${target.y.toFixed(2)}, ${target.x.toFixed(2)} ${target.y.toFixed(2)}`
      );
    });
  };

  const scheduleMobileGeometry = () => {
    if (mobileGeometryFrame) window.cancelAnimationFrame(mobileGeometryFrame);
    mobileGeometryFrame = window.requestAnimationFrame(updateMobileGeometry);
  };

  const paperLabel = (key) => {
    const button = nodeButtons.find((candidate) => nodeKey(candidate) === key);
    return button?.querySelector("strong")?.textContent?.replace(/\s+/g, " ").trim() || key;
  };

  const broadcastFocus = (paperKeys, label) => {
    document.dispatchEvent(
      new CustomEvent("publication:focus", {
        detail: { paperKeys, label, source: "paper-constellation" },
      })
    );
  };

  const broadcastClear = () => {
    document.dispatchEvent(new CustomEvent("publication:clear", { detail: { source: "paper-constellation" } }));
  };

  // Use the measured viewBox, including after the sidebar or the type changes.
  // The overview stays fixed. Only extra paths revealed by focus need detours.
  function routeFocusPaths() {
    if (!desktop || mobileQuery.matches || desktop.hasAttribute("data-constellation-zoomed")) return;
    const box = desktop.querySelector(".paper-constellation-lines").getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Titles already mask the paths beneath them. Treat only markers as
    // obstacles so a caption can't force a curve through another paper.
    const obstacles = [];
    for (const node of mapNodes) {
      for (const mark of node.querySelectorAll(
        ".paper-constellation-paper-core, .paper-constellation-future-mark, .paper-constellation-diamond, .paper-constellation-draft > i"
      )) {
        const r = mark.getBoundingClientRect();
        if (!r.width) continue;
        obstacles.push({
          id: node.dataset.constellationNodeId,
          left: r.left - box.left - 10,
          right: r.right - box.left + 10,
          top: r.top - box.top - 10,
          bottom: r.bottom - box.top + 10,
        });
      }
    }
    for (const [path, original] of mapPaths) {
      const { edgeSource, edgeTarget } = path.dataset;
      if (edgeTarget !== "workshop") continue;
      const coords = original.match(/[\d.]+/g).map(Number);
      const [x, y] = coords,
        [endX, endY] = coords.slice(-2);
      const dx = endX - x,
        dy = endY - y;
      const nearby = obstacles.filter((o) => o.id !== edgeSource && o.id !== edgeTarget);
      // Enter the diamond in angular order. The outer arcs pass above
      // the corresponding inner questions. Recheck clearance against actual
      // marker sizes on each resize before using the preferred bend.
      const preferred =
        {
          "future-minor-01": -0.025,
          "future-major-01": 0.125,
          "future-major-02": 0.13,
          "future-minor-02": 0.065,
          "future-minor-07": -0.055,
          "future-minor-03": -0.1,
          li2027authorship: -0.14,
          han2027proactive: -0.015,
          "draft-2": -0.112,
          "draft-1": -0.071,
          tao2026whw: 0.105,
          tao2024designweaver: 0.3,
        }[edgeSource] ?? 0;
      for (let step = 0; step <= 48; step++) {
        const bend = preferred + Math.ceil(step / 2) * (step % 2 ? 0.04 : -0.04);
        const cx = x + dx / 2 - dy * bend,
          cy = y + dy / 2 + dx * bend;
        if (cx < 1 || cy < 1 || cx > 99 || cy > 99) continue;
        let clear = true;
        for (let i = 1; i < 100; i++) {
          const t = i / 100,
            u = 1 - t;
          const px = ((x + dx * t - 2 * u * t * dy * bend) * box.width) / 100;
          const py = ((y + dy * t + 2 * u * t * dx * bend) * box.height) / 100;
          if (nearby.some((o) => px > o.left && px < o.right && py > o.top && py < o.bottom)) {
            clear = false;
            break;
          }
        }
        if (clear) {
          path.setAttribute("d", `M ${x} ${y} Q ${cx} ${cy} ${endX} ${endY}`);
          break;
        }
      }
    }
  }

  // Only revisions and open questions carry lineage backwards. Stop at
  // published work so a shared topic never becomes an inferred ancestor.
  function questionOrigins(id) {
    const origins = new Set();
    if (!id?.startsWith("future-")) return origins;
    origins.add(id);
    for (const target of origins) {
      if (!target.startsWith("future-") && !target.startsWith("draft-")) continue;
      for (const [edge] of mapPaths) {
        if (edge.dataset.edgeTarget === target) origins.add(edge.dataset.edgeSource);
      }
    }
    return origins;
  }

  const connectedState = (paperKeys) => {
    const active = new Set(paperKeys);
    const related = new Set();
    const activeEdges = new Set();
    const origins = questionOrigins(paperKeys.length === 1 ? paperKeys[0] : null);

    graphEdges.forEach((edge) => {
      const source = edge.dataset.edgeSource;
      const target = edge.dataset.edgeTarget;
      if (edge.hasAttribute("data-workshop-question") && !active.has(target)) return;
      const earlier = origins.has(target) && origins.has(source) && (target.startsWith("future-") || target.startsWith("draft-"));
      if (!active.has(source) && !active.has(target) && !earlier) return;
      activeEdges.add(edge);
      if (!active.has(source)) related.add(source);
      if (!active.has(target)) related.add(target);
    });

    return { active, related, activeEdges };
  };

  // Only the desktop map changes scale. The phone layout keeps its chronological list.
  // Put the anonymous markers above the selected paper. One peer fits alongside it,
  // two fit below it. Their labels always have half a map's width to themselves.
  const neighborhood = (key, papers, markers) => {
    const positions = new Map();
    const row = (items, y) => {
      items.forEach((id, i) => positions.set(id, { x: ((i + 0.5) * 100) / items.length, y }));
    };
    // Keep the event near the center so its longer name clears the frame.
    if (markers.includes("workshop")) {
      markers.splice(markers.indexOf("workshop"), 1);
      markers.splice(Math.floor(markers.length / 2), 0, "workshop");
    }
    row(markers, 16);
    if (papers.length < 2) {
      row([key, ...papers], markers.length ? 59 : 44);
    } else {
      row([key], markers.length ? 41 : 26);
      row(papers, 70);
    }
    return positions;
  };

  const updateZoom = (requested = desktop?.hasAttribute("data-constellation-zoomed")) => {
    if (!zoomButton || !desktop) return;
    const papers = [],
      markers = [];
    if (pinnedKey && pinnedKey !== "workshop" && !mobileQuery.matches) {
      const { related } = connectedState([pinnedKey]);
      // Keep the left-to-right order of the authored map.
      for (const node of mapNodes) {
        const id = node.dataset.constellationNodeId;
        if (!related.has(id)) continue;
        if (node.hasAttribute("data-constellation-future") || id.startsWith("draft-") || id === "workshop") markers.push(id);
        else if (visiblePaperKeys.has(id)) papers.push(id);
      }
    }
    zoomButton.hidden = !pinnedKey || pinnedKey === "workshop" || mobileQuery.matches;
    const zoomed = requested && !zoomButton.hidden;
    zoomButton.setAttribute("aria-pressed", String(zoomed));
    zoomButton.textContent = zoomed ? "Show full map" : papers.length || markers.length ? "Zoom to connections" : "Zoom to paper";
    for (const node of mapNodes) {
      const lens = node.querySelector(".constellation-lens");
      if (!lens) continue;
      const current = !zoomButton.hidden && node.dataset.constellationNodeId === pinnedKey;
      lens.hidden = !current;
      lens.setAttribute("aria-pressed", String(current && zoomed));
      if (!current) {
        node.querySelector(".constellation-figure")?.remove();
        continue;
      }
      const target = node.querySelector("[data-constellation-paper]");
      lens.title = zoomButton.textContent;
      lens.setAttribute("aria-label", zoomed ? "Show full map" : "Zoom in on " + paperLabel(pinnedKey));
      if (!zoomed) node.querySelector(".constellation-figure")?.remove();
      else if (target.dataset.spacePreview && !node.querySelector(".constellation-figure")) {
        const image = new Image();
        image.className = "constellation-figure";
        image.alt = "";
        image.src = target.dataset.spacePreview;
        target.append(image);
      }
    }
    if (!zoomed && !desktop.hasAttribute("data-constellation-zoomed")) return;

    desktop.toggleAttribute("data-constellation-zoomed", zoomed);
    desktop.setAttribute("aria-label", zoomed ? `Connections to ${paperLabel(pinnedKey)}` : overviewLabel);
    const positions = zoomed ? neighborhood(pinnedKey, papers, markers) : null;
    for (const node of mapNodes) {
      const id = node.dataset.constellationNodeId;
      const point = positions?.get(id);
      node.querySelector(".constellation-relation")?.remove();
      if (point && id !== pinnedKey && id !== "workshop" && !id.startsWith("draft-")) {
        const path = graphEdges.find(
          ({ dataset: d }) => (d.edgeSource === id && d.edgeTarget === pinnedKey) || (d.edgeTarget === id && d.edgeSource === pinnedKey)
        );
        if (path) {
          const caption = document.createElement("span");
          caption.className = "constellation-relation";
          if (node.dataset.workStatus) caption.textContent = node.dataset.workStatus === "ongoing" ? "Ongoing" : "Planned";
          else if (path.classList.contains("paper-constellation-edge-bridge")) caption.textContent = "Shared question";
          else caption.textContent = path.dataset.edgeSource === id ? "Earlier work" : "Builds on this";
          node.append(caption);
        }
      }
      node.hidden = zoomed && !point;
      // The original --node-x and --node-y remain intact when the offsets clear.
      node.style.left = point ? point.x + "%" : "";
      node.style.top = point ? point.y + "%" : "";
    }
    for (const [edge, original] of mapPaths) {
      if (!positions) {
        edge.setAttribute("d", original);
        continue;
      }
      const { edgeSource, edgeTarget } = edge.dataset;
      const peer = edgeSource === pinnedKey ? edgeTarget : edgeTarget === pinnedKey ? edgeSource : null;
      const from = positions.get(pinnedKey),
        to = positions.get(peer);
      edge.setAttribute("d", to ? mobileCurve(from, to) : "");
    }
    if (!zoomed) routeFocusPaths();
  };

  const updateGraphFocus = (paperKeys = readingKeys()) => {
    const keys = paperKeys.filter((key) => isAvailable(key) || key.startsWith("draft-") || key.startsWith("future-"));
    const hasFocus = keys.length > 0;
    const { active, related, activeEdges } = connectedState(keys);

    if (hasFocus) constellation.classList.add("paper-constellation-interactive");
    constellation.classList.toggle("paper-constellation-has-focus", hasFocus);
    graphNodes.forEach((node) => {
      const nodeId = node.dataset.constellationNodeId;
      const isActive = active.has(nodeId);
      const isRelated = related.has(nodeId);
      node.classList.toggle("paper-constellation-node-active", isActive);
      node.classList.toggle("paper-constellation-node-related", isRelated);
      node.classList.toggle("paper-constellation-node-muted", hasFocus && !isActive && !isRelated);
    });
    graphEdges.forEach((edge) => {
      const isActive = activeEdges.has(edge);
      edge.classList.toggle("paper-constellation-edge-active", isActive);
      edge.classList.toggle("paper-constellation-edge-muted", hasFocus && !isActive);
    });
    mobileMemberships.forEach((membership) => {
      const paperKey = membership.dataset.membershipPaper;
      const isActive = active.has(paperKey) || related.has(paperKey);
      membership.classList.toggle("paper-constellation-mobile-membership-active", isActive);
      membership.classList.toggle("paper-constellation-mobile-membership-muted", hasFocus && !isActive);
    });
  };

  const restoreDetailDock = () => {
    if (!detail || !detailDock || detail.parentElement === detailDock) return;
    detailDock.append(detail);
    scheduleMobileGeometry();
  };

  const placeMobileDetail = (key) => {
    if (!detail || !detailDock) return;
    if (!mobileQuery.matches || !key) {
      restoreDetailDock();
      return;
    }
    const slot = Array.from(constellation.querySelectorAll("[data-constellation-detail-slot]")).find(
      (candidate) => candidate.dataset.constellationDetailSlot === key
    );
    if (!slot || detail.parentElement === slot) return;
    slot.append(detail);
    scheduleMobileGeometry();
  };

  const showDetail = (key) => {
    if (!detail) return;
    detail.hidden = false;
    detailArticles.forEach((article) => {
      article.hidden = article.dataset.constellationDetailPaper !== key;
    });
    if (clearButton) clearButton.hidden = false;
    detail.classList.add("paper-constellation-detail-active");
    nodeButtons.forEach((button) => button.setAttribute("aria-pressed", String(nodeKey(button) === key)));
  };

  const hideDetail = () => {
    if (!detail) return;
    detail.hidden = true;
    detailArticles.forEach((article) => {
      article.hidden = true;
    });
    if (clearButton) clearButton.hidden = true;
    detail.classList.remove("paper-constellation-detail-active");
    nodeButtons.forEach((button) => button.setAttribute("aria-pressed", "false"));
  };

  const clearPinned = ({ broadcast = true, restoreFocus = false } = {}) => {
    const previousKey = pinnedKey;
    let focusTarget = lastPinnedControl;
    if (restoreFocus && previousKey) {
      const preferredSurface = mobileQuery.matches ? mobileSurface : desktop;
      focusTarget = nodeButtons.find((button) => preferredSurface?.contains(button) && nodeKey(button) === previousKey);
    }
    // A programmatic focus return is not a new preview.
    if (restoreFocus && focusTarget?.isConnected) {
      restoringFocus = true;
      focusTarget.focus({ preventScroll: true });
      restoringFocus = false;
    }
    pinnedKey = null;
    lastPinnedControl = null;
    updateZoom(false);
    hideDetail();
    restoreDetailDock();
    updateGraphFocus();
    if (broadcast) {
      if (currentView === "constellation" && readingKeys().length) broadcastFocus(readingKeys(), "Reading path");
      else broadcastClear();
    }
  };

  const pinPaper = (key, control) => {
    if (pinnedKey === key) {
      clearPinned({ restoreFocus: true });
      return;
    }
    clearTrace();
    pinnedKey = key;
    lastPinnedControl = control;
    updateGraphFocus([key]);
    showDetail(key);
    updateZoom();
    placeMobileDetail(key);
    if (key === "workshop") broadcastClear();
    else broadcastFocus([key], paperLabel(key));
  };

  const previewPaper = (key) => {
    if (restoringFocus || !isAvailable(key)) return;
    updateGraphFocus([key]);
    if (key === "workshop") broadcastClear();
    else broadcastFocus([key], paperLabel(key));
  };

  // Previewing another paper leaves the inspector, zoom and pressed state alone.
  const clearPreview = () => {
    if (pinnedKey) return previewPaper(pinnedKey);
    const keys = traceKeys();
    updateGraphFocus(keys);
    if (!trace && keys.length) broadcastFocus(keys, "Reading path");
    else broadcastClear();
  };

  const applyFilter = (keys) => {
    visiblePaperKeys = new Set(keys);
    graphNodes.forEach((node) => {
      const paperButton = node.querySelector("[data-constellation-paper]");
      const paperKey = paperButton?.dataset.publicationKey;
      const filtered = Boolean(paperKey && !visiblePaperKeys.has(paperKey));
      node.classList.toggle("paper-constellation-node-filtered", filtered);
      if (paperButton) {
        paperButton.disabled = filtered;
        paperButton.tabIndex = filtered ? -1 : 0;
        node.setAttribute("aria-hidden", filtered ? "true" : "false");
      }
    });
    graphEdges.forEach((edge) => {
      const sourceIsHidden = edge.dataset.edgeSourceKind === "paper" && !visiblePaperKeys.has(edge.dataset.edgeSource);
      const targetIsHidden = edge.dataset.edgeTargetKind === "paper" && !visiblePaperKeys.has(edge.dataset.edgeTarget);
      edge.classList.toggle("paper-constellation-edge-filtered", sourceIsHidden || targetIsHidden);
    });
    mobileMemberships.forEach((membership) => {
      membership.classList.toggle("paper-constellation-mobile-membership-filtered", !visiblePaperKeys.has(membership.dataset.membershipPaper));
    });
    if (pinnedKey && !isAvailable(pinnedKey)) clearPinned();
    else if (pinnedKey) updateZoom();
    if (currentView === "constellation") clearPreview();
  };

  const currentFilterKeys = () => {
    const role = document.querySelector('input[name="publication-role-filter"]:checked')?.value || "all";
    const type = document.querySelector('input[name="publication-type-filter"]:checked')?.value || "all";
    return paperButtons
      .filter((button) => {
        const roleMatches = role === "all" || button.dataset.publicationRole === role;
        const typeMatches = type === "all" || button.dataset.publicationGroup === type;
        return roleMatches && typeMatches;
      })
      .map((button) => button.dataset.publicationKey);
  };

  const setView = (view) => {
    if (!viewPanels.some((panel) => panel.dataset.publicationViewPanel === view)) return;
    if (view !== currentView) clearTrace();
    currentView = view;
    workbench.dataset.publicationView = view;
    viewPanels.forEach((panel) => {
      panel.hidden = panel.dataset.publicationViewPanel !== view;
    });
    viewButtons.forEach((button) => {
      const active = button.dataset.publicationViewButton === view;
      button.classList.toggle("publication-view-button-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (viewStatus) viewStatus.textContent = view === "list" ? "Paper List shown." : "Paper Constellation shown.";

    if (view === "constellation") {
      applyFilter(currentFilterKeys());
      constellation.classList.remove("paper-constellation-entered");
      if (reduceMotionQuery.matches) {
        constellation.classList.add("paper-constellation-entered");
      } else {
        window.requestAnimationFrame(() => constellation.classList.add("paper-constellation-entered"));
      }
      scheduleMobileGeometry();
    } else {
      clearPinned();
      spaceView?.clear();
    }
  };

  let trace = null;
  const traceButtons = constellation.querySelectorAll("[data-trace-group]");
  const traceKeys = () => trace?.split(" ") ?? readingKeys();
  const setTrace = (group) => {
    trace = group;
    // The map and phone trail have separate controls for the same project.
    for (const button of traceButtons) {
      button.setAttribute("aria-pressed", String(group === button.dataset.traceGroup));
    }
  };
  const clearTrace = () => setTrace(null);
  // Zoom and Escape can move a different node underneath a stationary
  // pointer. A boundary crossing alone is not a request to preview it.
  function bindPreview(button, preview) {
    let hovered = false;
    button.addEventListener("pointermove", (event) => {
      if (hovered || event.pointerType === "touch") return;
      hovered = true;
      preview();
    });
    button.addEventListener("pointerleave", () => {
      if (hovered) clearPreview();
      hovered = false;
    });
    button.addEventListener("focus", preview);
    button.addEventListener("blur", clearPreview);
  }
  for (const button of traceButtons) {
    if (button.hasAttribute("data-trace-question")) {
      const key = button.dataset.traceGroup;
      const labels = Array.from(questionOrigins(key)).filter(isAvailable).map(paperLabel);
      if (labels.length) {
        // End with a question title so its punctuation can close the sentence.
        labels.sort((a, b) => Number(a.endsWith("?")) - Number(b.endsWith("?")));
        const titles = new Intl.ListFormat("en").format(labels);
        button.setAttribute("aria-description", "This work builds on " + titles + (titles.endsWith("?") ? "" : "."));
      }
      const preview = () => {
        updateGraphFocus([key]);
        broadcastClear();
      };
      bindPreview(button, preview);
    }
    button.addEventListener("click", () => {
      if (pinnedKey) clearPinned();
      const group = button.dataset.traceGroup;
      setTrace(trace === group ? null : group);
      updateGraphFocus(traceKeys());
    });
  }
  nodeButtons.forEach((button) => {
    const key = nodeKey(button);
    bindPreview(button, () => previewPaper(key));
    const magnify = (enabled) => {
      if (!desktop.contains(button) || key === "workshop") return;
      if (key !== pinnedKey) pinPaper(key, button);
      updateZoom(enabled);
    };
    button.addEventListener("click", (event) => {
      if (event.detail === 2 && desktop.contains(button) && key !== "workshop") magnify(true);
      else pinPaper(key, button);
    });
    if (desktop.contains(button) && key !== "workshop") {
      button.setAttribute("aria-keyshortcuts", "+ -");
      button.parentElement.querySelector(".constellation-lens").addEventListener("click", () => {
        magnify(!desktop.hasAttribute("data-constellation-zoomed"));
        button.focus({ preventScroll: true });
      });
      button.addEventListener("keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || !["+", "=", "-"].includes(event.key)) return;
        if (event.key === "-" && pinnedKey !== key) return;
        event.preventDefault();
        magnify(event.key !== "-");
      });
      button.addEventListener(
        "wheel",
        (event) => {
          // A single step on a paper. Leave page scrolling and browser zoom alone elsewhere.
          if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY) return;
          const closer = event.deltaY < 0;
          if (closer === desktop.hasAttribute("data-constellation-zoomed")) return;
          if (!closer && key !== pinnedKey) return;
          event.preventDefault();
          magnify(closer);
        },
        { passive: false }
      );
    }
  });

  // Anchor the switcher so the way back to the list stays in view on phones.
  const mapHash = `#${switcher.id}`;
  const syncView = () => {
    const view = window.location.hash === mapHash ? "constellation" : "list";
    if (currentView === view) return;
    setView(view);
    // A bibliography target can be hidden at the time the browser tries to scroll.
    if (view === "list" && window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target?.closest('[data-publication-view-panel="list"]')) target.scrollIntoView();
    }
  };
  window.addEventListener("hashchange", syncView);
  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.publicationViewButton;
      if (currentView === view) return;
      const url = new URL(window.location.href);
      url.hash = view === "constellation" ? mapHash : "";
      window.history.pushState(window.history.state, "", url);
      setView(view);
    });
  });

  readingStarts.forEach((route) => {
    route.addEventListener("toggle", () => {
      if (currentView !== "constellation") return;
      if (space && !space.hidden && route.open) setSpatial(false);
      if (pinnedKey) clearPinned();
      clearTrace();
      updateGraphFocus();
      const keys = readingKeys();
      if (!trace && keys.length) broadcastFocus(keys, "Reading path");
      else broadcastClear();
      scheduleMobileGeometry();
    });
  });

  zoomButton?.addEventListener("click", () => updateZoom(!desktop?.hasAttribute("data-constellation-zoomed")));

  // A click on the background, including the SVG curves, returns to the whole map.
  // Never intercept links, controls or a touch inside the mobile reading panel.
  constellation.addEventListener("click", (event) => {
    if ((!pinnedKey && !trace) || !event.target.closest("[data-constellation-desktop], [data-constellation-mobile]")) return;
    if (event.target.closest("button, a, [data-constellation-future], [data-constellation-detail]")) return;
    clearTrace();
    clearPinned();
  });

  clearButton?.addEventListener("click", () => clearPinned({ restoreFocus: true }));

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.key !== "Escape" || currentView !== "constellation" || (!pinnedKey && !trace)) return;
    clearTrace();
    event.preventDefault();
    clearPinned({ restoreFocus: true });
  });

  document.addEventListener("publication:focus", (event) => {
    if (event.detail?.source === "paper-constellation" || currentView !== "constellation") return;
    updateGraphFocus(event.detail?.paperKeys || []);
  });

  document.addEventListener("publication:clear", (event) => {
    if (event.detail?.source === "paper-constellation" || currentView !== "constellation") return;
    clearPreview();
  });

  document.addEventListener("publication:filter", (event) => {
    applyFilter(event.detail?.visiblePaperKeys || []);
  });

  const handleMobileBreakpoint = () => {
    updateZoom(false);
    if (pinnedKey) {
      placeMobileDetail(pinnedKey);
    } else {
      restoreDetailDock();
    }
    scheduleMobileGeometry();
  };

  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", handleMobileBreakpoint);
  } else {
    mobileQuery.addListener(handleMobileBreakpoint);
  }
  window.addEventListener("resize", scheduleMobileGeometry, { passive: true });
  window.addEventListener("load", scheduleMobileGeometry, { once: true });

  if ("ResizeObserver" in window && mobileTrail) {
    const mobileGeometryObserver = new ResizeObserver(scheduleMobileGeometry);
    mobileGeometryObserver.observe(mobileTrail);
    constellation
      .querySelectorAll(
        "[data-constellation-mobile-paper-row], .paper-constellation-mobile-future-field, [data-constellation-detail-slot='workshop']"
      )
      .forEach((node) => {
        mobileGeometryObserver.observe(node);
      });
  }
  if (desktop && "ResizeObserver" in window) new ResizeObserver(routeFocusPaths).observe(desktop);
  document.fonts?.ready.then(routeFocusPaths);
  document.fonts?.ready.then(scheduleMobileGeometry);

  // Keep the same inspector and controls when crossing the mobile breakpoint.
  // The mobile slot is inline, while the desktop dock shares the Scholar rail.
  if (sidebar && detailDock) {
    sidebar.prepend(detailDock);
    // A sticky column stops at the bottom of the map. When a reader picks a
    // low node, reserve the distance already travelled so even a late-loading
    // figure can grow downwards. Don't chase the reader as they scroll away.
    const column = sidebar.parentElement;
    new MutationObserver(() => {
      if (mobileQuery.matches || !detailDock.querySelector(":scope > :not([hidden])")) {
        column.style.removeProperty("--inspector-travel");
        return;
      }
      const travel = parseFloat(getComputedStyle(sidebar).top) - column.getBoundingClientRect().top;
      column.style.setProperty("--inspector-travel", Math.max(0, Math.ceil(travel)) + "px");
    }).observe(detailDock, { subtree: true, attributes: true, attributeFilter: ["hidden"], childList: true });
  }
  const mode = constellation.querySelector("[data-space-mode]");
  const space = constellation.querySelector("[data-space]");
  const explanation = constellation.querySelector(".paper-constellation-future-note");
  const overview = explanation.textContent;
  let spaceView,
    request = 0;
  async function setSpatial(enabled) {
    const ticket = ++request;
    if (enabled && !spaceView) {
      const { mountSpace } = await import(mode.dataset.spaceMode);
      if (ticket !== request) return;
      spaceView = mountSpace(space, desktop, connectedState, detailDock);
    }
    if (mobileQuery.matches) enabled = false;
    if (pinnedKey) clearPinned();
    clearTrace();
    updateGraphFocus();
    desktop.hidden = enabled;
    space.hidden = !enabled;
    explanation.textContent = enabled
      ? "Each outline marks a research thread. Newer work sits higher. Percentages show my estimates. Drag or use the arrow keys to rotate."
      : overview;
    [...mode.children].forEach((b, i) => b.setAttribute("aria-pressed", String(enabled === Boolean(i))));
    if (enabled) spaceView.refresh();
    else spaceView?.clear();
  }
  if (mode && space && desktop && "ResizeObserver" in window) {
    mode.hidden = false;
    [...mode.children].forEach(
      (b, i) =>
        (b.onclick = () =>
          setSpatial(Boolean(i)).catch(() => {
            mode.hidden = true;
            desktop.hidden = false;
            space.hidden = true;
          }))
    );
    mobileQuery.addEventListener("change", () => {
      if (mobileQuery.matches && !space.hidden) setSpatial(false);
    });
    document.addEventListener("publication:filter", () => {
      if (!space.hidden) spaceView?.refresh();
    });
  }
  switcher.hidden = false;
  syncView();
  applyFilter(currentFilterKeys());
  scheduleMobileGeometry();
})();
