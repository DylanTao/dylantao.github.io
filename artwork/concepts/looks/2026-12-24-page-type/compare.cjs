// Run in the site root. Supply a directory for the local evidence and the previous compiled main.css.
const { chromium } = require("playwright");
const { preparePage, collectRuntimeErrors } = require(process.cwd() + "/test/visual/helpers.js");
const fs = require("node:fs"),
  zlib = require("node:zlib"),
  assert = require("node:assert/strict");
const [dir, original] = process.argv.slice(2);
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const routes = {
  home: "/",
  publications: "/publications/",
  cv: "/cv/",
  blog: "/blog/",
  guide: "/blog/2026/build-your-portfolio-website/",
  project: "/projects/designweaver/",
};
const gz = (body) => zlib.gzipSync(body, { level: 8 }).length;
(async () => {
  const browser = await chromium.launch();
  try {
    const prior = fs.readFileSync(original);
    console.log("Original", prior.length, gz(prior));
    const sizes = {};
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: "reduce", timezoneId: "America/Los_Angeles" });
      const errors = collectRuntimeErrors(p);
      await preparePage(p, "light");
      await p.route("**/compare-original.css", (r) => r.fulfill({ contentType: "text/css", body: prior }));
      await p.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
      for (const [key, path] of Object.entries(routes)) {
        const url = base + path;
        await p.goto(url, { waitUntil: "load" });
        await p.addStyleTag({ content: "*,*::before,*::after{transition:none!important; animation:none!important}" });
        const load = async () =>
          p.evaluate(async () => {
            document.body.getBoundingClientRect();
            await document.fonts.ready;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          });
        const links = await p.evaluate(() =>
          Array.from(document.querySelectorAll("link[rel=stylesheet]"), (l) => l.href).filter((x) =>
            /\/(main|finishes|house|long-post|papers)\.css/.test(x)
          )
        );
        assert.ok(links[0].includes("/main.css") && links.at(-1).includes("/finishes.css"));
        assert.equal(
          links.some((x) => x.includes("house.css")),
          key === "home"
        );
        assert.equal(
          links.some((x) => x.includes("long-post.css")),
          key === "guide"
        );
        for (const url of links)
          if (!sizes[url]) {
            const response = await p.request.get(url);
            assert.ok(response.ok());
            const body = await response.body();
            sizes[url] = [body.length, gz(body)];
          }
        await load();
        const metric = () =>
          p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - innerWidth,
            height: document.body.scrollHeight,
            headings: [...document.querySelectorAll("main :is(h1,h2,h3),[role=main] :is(h1,h2,h3)")]
              .filter((n) => n.getClientRects().length)
              .map((n) => Math.round(n.getBoundingClientRect().height)),
          }));
        const current = await metric();
        await p.evaluate((urls) => {
          window.sheetsToTest = urls.map((url) => Array.from(document.styleSheets).find((s) => s.href === url));
          window.sheetsToTest.forEach((s) => (s.disabled = true));
          const old = document.createElement("link");
          old.rel = "stylesheet";
          old.id = "comparison";
          old.href = new URL("compare-original.css", urls[0]).href;
          return new Promise((resolve, reject) => {
            old.onload = () => resolve();
            old.onerror = () => reject(new Error("baseline load failed"));
            window.sheetsToTest[0].ownerNode.after(old);
          });
        }, links);
        await load();
        const before = await metric();
        const sample = key === "guide";
        if (sample) {
          await p.evaluate(() => (document.documentElement.dataset.artStyle = "field-guide"));
          await load();
          await p.screenshot({ path: dir + "/before-" + width + ".png" });
        }
        await p.evaluate(() => {
          document.getElementById("comparison").remove();
          window.sheetsToTest.forEach((s) => (s.disabled = false));
        });
        await load();
        const after = await metric();
        if (sample) {
          await p.screenshot({ path: dir + "/after-" + width + ".png" });
          console.log(
            "Field notes",
            width,
            await p.evaluate(() => [...document.fonts].filter((f) => f.family.includes("Newsreader")).map((f) => f.status)),
            after.overflow
          );
        }
        console.log(
          JSON.stringify({
            key,
            width,
            css: links.map((l) => l.split("/").at(-1).split("?")[0]),
            gzip: links.reduce((sum, u) => sum + sizes[u][1], 0),
            overflow: current.overflow,
            before: before.height,
            after: current.height,
            changed: current.headings.filter((x, i) => x !== before.headings[i]).length,
          })
        );
        assert.equal(current.overflow, 0);
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log("Sizes", JSON.stringify(sizes));
  } finally {
    await browser.close();
  }
})();
