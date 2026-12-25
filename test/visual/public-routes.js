const DEFAULT_VISUAL_PORT = 4000;

function getVisualPort() {
  const parsedPort = Number(process.env.VISUAL_PORT || DEFAULT_VISUAL_PORT);
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error(`VISUAL_PORT must be an integer from 1 to 65535; received "${process.env.VISUAL_PORT}".`);
  }
  return parsedPort;
}

function usesExternalVisualServer() {
  return process.env.NO_WEBSERVER === "1";
}

// Keep the homepage last: its canvas/compositing work can leave Linux
// Chromium unable to capture the next image-heavy route in the same worker.
const ALL_SITEWIDE_ROUTES = [
  {
    id: "blog-index",
    path: "/blog/",
    readySelector: ".blog-index .header-bar",
    contentSelector: ".blog-index",
    fullPage: true,
  },
  {
    id: "blog-page-2",
    path: "/blog/page/2/",
    readySelector: ".blog-index .header-bar",
    contentSelector: ".blog-index",
    fullPage: true,
  },
  {
    id: "blog-science-communication",
    path: "/blog/2026/science-communication-is-kindness/",
    readySelector: ".blog-post .post-title",
    contentSelector: ".blog-post #markdown-content",
  },
  {
    id: "blog-research-skills",
    path: "/blog/2026/research-skills-starter-pack/",
    readySelector: ".blog-post .post-title",
    contentSelector: ".blog-post #markdown-content",
  },
  {
    id: "blog-portfolio-guide",
    path: "/blog/2026/build-your-portfolio-website/",
    readySelector: ".blog-post .post-title",
    contentSelector: ".blog-post #markdown-content",
  },
  {
    id: "blog-distributed-cognition",
    path: "/blog/2026/specialists-generalists-ai-distributed-cognition/",
    readySelector: ".blog-post .post-title",
    contentSelector: ".blog-post #markdown-content",
  },
  {
    id: "blog-studio-log",
    path: "/blog/2026/when-the-website-talks-back/",
    readySelector: ".blog-post .post-title",
    contentSelector: ".blog-post #markdown-content",
    fullPage: true,
  },
  {
    id: "projects-index",
    path: "/projects/",
    readySelector: ".projects [data-project-card-grid]",
    contentSelector: ".projects",
    fullPage: true,
  },
  {
    id: "publications",
    path: "/publications/",
    readySelector: "[data-publication-workbench]",
    contentSelector: "[data-publication-workbench]",
    fullPage: true,
  },
  {
    id: "ai-profile",
    path: "/ai/",
    readySelector: "[data-ai-view] .ai-profile-header",
    contentSelector: "[data-ai-view]",
    fullPage: true,
  },
  {
    id: "publication-context-what-happened",
    path: "/publications/what-happened-and-why/",
    readySelector: '[data-publication-context-page="tao2026whw"]',
    contentSelector: ".publication-context-page",
    fullPage: true,
  },
  {
    id: "publication-context-designweaver",
    path: "/publications/designweaver/",
    readySelector: '[data-publication-context-page="tao2024designweaver"]',
    contentSelector: ".publication-context-page",
    fullPage: true,
  },
  {
    id: "cv",
    path: "/cv/",
    readySelector: ".cv .card",
    contentSelector: ".cv",
    fullPage: true,
  },
  {
    id: "news",
    path: "/news/",
    readySelector: ".news .news-timeline-item",
    contentSelector: ".news",
    fullPage: true,
  },
  {
    id: "github-activity",
    path: "/github-activity/",
    readySelector: "[data-github-activity][data-state='ready']",
    contentSelector: ".github-activity-page",
    fullPage: true,
  },
  {
    id: "roadmap",
    path: "/roadmap/",
    readySelector: ".roadmap .roadmap-tiles",
    contentSelector: ".roadmap",
    fullPage: true,
  },
  {
    id: "blog-archive-2026",
    path: "/blog/2026/",
    readySelector: ".archive table tr",
    contentSelector: ".archive",
    fullPage: true,
  },
  {
    id: "project-context-aware-encoding",
    path: "/projects/context-aware-encoding/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-graphhscn",
    path: "/projects/graphhscn/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-designweaver",
    path: "/projects/designweaver/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-la-jolla",
    path: "/projects/la-jolla/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-graphics-lab",
    path: "/projects/graphics-lab/",
    readySelector: "[data-graphics-lab-index] .graphics-lab-experiment",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-house-in-the-cliff",
    path: "/projects/house-in-the-cliff/",
    readySelector: ".project-detail [data-build-diary] .build-diary-entry",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-graphics-performance",
    path: "/projects/graphics-performance/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-light-paths",
    path: "/projects/light-paths/",
    readySelector: "[data-light-lab][data-light-lab-state='idle']",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-what-happened-and-why",
    path: "/projects/what-happened-and-why/",
    readySelector: ".trace-paper-page .trace-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-website-revamp",
    path: "/projects/website-revamp/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-openai-build-week",
    path: "/projects/openai-build-week/",
    readySelector: "[data-openai-build-week-story][data-state='ready']",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-paper-constellation",
    path: "/projects/paper-constellation/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-build-rhythm",
    path: "/projects/build-rhythm/",
    readySelector: ".project-detail .project-case-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-pip",
    path: "/projects/p/",
    readySelector: "[data-pip-studio][data-renderer]",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-homepage-desk-scene",
    path: "/projects/homepage-desk-scene/",
    readySelector: ".desk-scene-evidence-pair",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-scholar-lens",
    path: "/projects/scholar-lens/",
    readySelector: '.project-case-summary[aria-label="Scholar Lens summary"]',
    contentSelector: ".project-detail article",
  },
  {
    id: "project-wall-of-rejection",
    path: "/projects/wall-of-rejection/",
    readySelector: '.project-case-summary[aria-label="Wall of Rejection summary"]',
    contentSelector: ".project-detail article",
  },
  {
    id: "project-ikea-project-cards",
    path: "/projects/ikea-project-cards/",
    readySelector: ".site-experiment-evidence-figure img",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-dogtor-portal",
    path: "/projects/dogtor-portal/",
    readySelector: ".project-detail .dogtor-project-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-hci-spooder-man",
    path: "/projects/hci-spooder-man/",
    readySelector: ".project-detail .hci-spooder-hero",
    contentSelector: ".project-detail article",
  },
  {
    id: "project-not-a-good-driver",
    path: "/projects/not-a-good-driver/",
    readySelector: '.project-case-summary[aria-label="Not A Good Driver summary"]',
    contentSelector: ".project-detail article",
  },
  {
    id: "design-lab",
    path: "/design-lab/",
    readySelector: "#work .design-work-row",
    contentSelector: ".design-lab",
    fullPage: true,
  },
  {
    id: "secret-locked",
    path: "/blog/2026/sirui-research-thoughts/",
    readySelector: "#sirui-private-message",
    contentSelector: ".sirui-private-note",
    minContentHeight: 20,
  },
  {
    id: "home",
    path: "/",
    readySelector: "#home-title",
    contentSelector: ".home-page",
    fullPage: true,
  },
];

function selectedRouteIds() {
  const value = process.env.VISUAL_ROUTE_IDS?.trim();
  if (!value) return null;

  const ids = [
    ...new Set(
      value
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    ),
  ];
  const knownIds = new Set(ALL_SITEWIDE_ROUTES.map((route) => route.id));
  const unknownIds = ids.filter((id) => !knownIds.has(id));
  if (unknownIds.length > 0) {
    throw new Error(`Unknown VISUAL_ROUTE_IDS: ${unknownIds.join(", ")}. Known route ids: ${[...knownIds].join(", ")}.`);
  }
  return new Set(ids);
}

const routeIds = selectedRouteIds();
const SITEWIDE_ROUTES = routeIds ? ALL_SITEWIDE_ROUTES.filter((route) => routeIds.has(route.id)) : ALL_SITEWIDE_ROUTES;
const DESK_ROUTE = ALL_SITEWIDE_ROUTES.find((route) => route.id === "home");

function getPublicBaseURL() {
  if (process.env.VISUAL_BASE_URL && !usesExternalVisualServer()) {
    throw new Error("VISUAL_BASE_URL requires NO_WEBSERVER=1 so Playwright cannot start one server and inspect another.");
  }
  return process.env.VISUAL_BASE_URL || `http://127.0.0.1:${getVisualPort()}/al-folio`;
}

function publicRouteUrl(routePath, baseURL = getPublicBaseURL()) {
  const normalizedBase = baseURL.endsWith("/") ? baseURL : `${baseURL}/`;
  const normalizedPath = routePath.replace(/^\//, "");
  return new URL(normalizedPath, normalizedBase).toString();
}

module.exports = {
  ALL_SITEWIDE_ROUTES,
  DEFAULT_VISUAL_PORT,
  DESK_ROUTE,
  SITEWIDE_ROUTES,
  getPublicBaseURL,
  getVisualPort,
  publicRouteUrl,
  usesExternalVisualServer,
};
