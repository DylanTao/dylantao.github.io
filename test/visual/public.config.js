const path = require("path");
const { devices } = require("@playwright/test");
const { getPublicBaseURL, getVisualPort, usesExternalVisualServer } = require("./public-routes");

const repoRoot = path.resolve(__dirname, "../..");
const baseURL = getPublicBaseURL();
const visualPort = getVisualPort();
// GitHub draws WebGL in software, and the same test takes up to three times as long there on one
// machine as on another. The limits below only have to catch a hang, so they leave room for the slowest.
const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
const suiteName = process.argv.some((argument) =>
  /(?:desk-scene|estate-redesign|static-light-field|companion|duh|footer-coast|footer-dusk|coastal-finish|loading-drawing|architecture-finish|room-journeys)\.spec\.js/.test(
    argument
  )
)
  ? "scene"
  : process.argv.some((argument) => argument.includes("sitewide.spec.js"))
    ? "site"
    : "combined";

const webServer = usesExternalVisualServer()
  ? undefined
  : {
      command: `bundle exec jekyll serve --host 127.0.0.1 --port ${visualPort} --baseurl /al-folio --trace --no-watch`,
      cwd: repoRoot,
      url: `${baseURL.replace(/\/$/, "")}/`,
      reuseExistingServer: process.env.VISUAL_REUSE_SERVER === "1",
      stdout: "pipe",
      stderr: "pipe",
      timeout: 600000,
    };

module.exports = {
  testDir: __dirname,
  testMatch: [
    "sitewide.spec.js",
    "paper-constellation.spec.js",
    "build-rhythm-story.spec.js",
    "desk-scene.spec.js",
    "estate-redesign.spec.js",
    "coastal-finish.spec.js",
    "loading-drawing.spec.js",
    "architecture-finish.spec.js",
    "room-journeys.spec.js",
    "static-light-field.spec.js",
    "companion.spec.js",
    "duh.spec.js",
    "footer-coast.spec.js",
    "footer-dusk.spec.js",
    "brand-finish.spec.js",
    "reading-effects.spec.js",
    "navigation-motion.spec.js",
    "site-sound.spec.js",
  ],
  timeout: software ? 600000 : 300000,
  expect: {
    // One frame can hold the page for a minute there (sceneWait in helpers.js).
    timeout: software ? 300000 : 15000,
  },
  forbidOnly: Boolean(process.env.CI),
  preserveOutput: "always",
  // GitHub's Linux Chromium runner intermittently rejects screenshots under
  // concurrent capture. package.json also separates site and WebGL runs so
  // each stream receives a fresh browser process.
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI
    ? [["line"], ["html", { open: "never", outputFolder: path.join(repoRoot, "playwright-report", `public-${suiteName}`) }]]
    : "line",
  outputDir: path.join(repoRoot, "test-results", `public-visual-${suiteName}`),
  use: {
    baseURL,
    browserName: "chromium",
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    // Exercise the same Windows GPU backend as the visible preview. Shader-
    // intensive scene checks otherwise silently use CPU WebGL in headless Chrome.
    // Worker processes reload this config without the CLI's spec arguments.
    // Keep the backend independent of suiteName so they preserve the setting.
    launchOptions: process.platform === "win32" ? { args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] } : {},
  },
  webServer,
  projects: [
    {
      name: "desktop-1440",
      use: { viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "laptop-1280",
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: "tablet-768",
      use: { viewport: { width: 768, height: 1024 } },
    },
    {
      name: "mobile-390",
      use: {
        ...devices["Pixel 5"],
        deviceScaleFactor: 1,
        viewport: { width: 390, height: 1000 },
      },
    },
  ],
};
