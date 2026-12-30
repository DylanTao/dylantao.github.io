const { chromium } = require("playwright"),
  path = require("node:path"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch();
  const out = path.resolve(process.argv[2]);
  fs.mkdirSync(out, { recursive: true });
  try {
    for (const block of [true, false]) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
      p.setDefaultTimeout(12000);
      await p.route(/livereload\.js/, (r) => r.fulfill({ contentType: "application/javascript", body: "" }));
      p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 140)));
      if (block) await p.route(/ninja-keys\.min\.js/, (r) => r.abort());
      await p.goto("http://127.0.0.1:8080/projects/designweaver/#chairs", { waitUntil: "domcontentloaded" });
      await p.evaluate(() => document.fonts.ready);
      await p.locator("#chair-p3").click();
      await p.mouse.move(8, 350);
      await p.locator("#search-toggle").click();
      if (block) {
        await p.waitForTimeout(3400);
        console.log("open", await p.locator("dialog:visible").count(), await p.evaluate(() => !!customElements.get("ninja-keys")));
        await p.screenshot({ path: path.join(out, "offline.png") });
      } else {
        const input = p.getByRole("textbox", { name: "Search site" });
        await input.fill("no legs");
        await p.waitForTimeout(280);
        await p.screenshot({ path: path.join(out, "query.png") });
        await input.press("Enter");
        await p.waitForTimeout(750);
        console.log(
          "selected",
          await p.evaluate(() => [location.hash, document.getElementById("dw-chair-42").checked, document.getElementById("dw-chair-3").checked])
        );
        await p.screenshot({ path: path.join(out, "chosen.png") });
      }
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
