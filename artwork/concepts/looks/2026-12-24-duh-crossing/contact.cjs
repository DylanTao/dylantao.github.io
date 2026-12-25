const { chromium } = require("playwright");
const fs = require("fs"),
  path = require("path");
const dir = path.resolve(".jekyll-cache/visual-qa/duh");
const exportDir = dir;
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 780, height: 420 } });
    const urls = ["before", "after"].map(
      (tag) => "data:image/png;base64," + fs.readFileSync(path.join(dir, tag, "390x844-light-frame0.png")).toString("base64")
    );
    const result = await p.evaluate(async (urls) => {
      const canvas = document.createElement("canvas");
      canvas.width = 780;
      canvas.height = 192;
      const context = canvas.getContext("2d");
      for (const [i, url] of urls.entries()) {
        const img = new Image();
        img.src = url;
        await img.decode();
        context.drawImage(img, 0, 652, 390, 192, 390 * i, 0, 390, 192);
      }
      return canvas.toDataURL("image/webp", 0.95);
    }, urls);
    fs.writeFileSync(path.join(exportDir, "seat.webp"), Buffer.from(result.split(",")[1], "base64"));
    const movie = "data:video/webm;base64," + fs.readFileSync(path.join(dir, "dance/dance.webm")).toString("base64");
    await p.setContent('<video id="dance" width="128" height="128" muted controls src="' + movie + '"></video>');
    console.log(
      await p.evaluate(async () => {
        const video = document.querySelector("video");
        let count = 0,
          start = 0,
          last = 0;
        const seen = (now, m) => {
          if (!count) start = now;
          last = now;
          count++;
          video.requestVideoFrameCallback(seen);
        };
        video.requestVideoFrameCallback(seen);
        await video.play();
        await new Promise((resolve) => (video.onended = resolve));
        return { actualSize: [video.videoWidth, video.videoHeight], elapsed: last - start, count, duration: video.duration };
      })
    );
  } finally {
    await browser.close();
  }
})();
