// Pin the offset to a mirror frame inside the page. Keep the original
// asynchronous test as a separate control. The camera and renderer stay live.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const root = process.env.WORK;
const input = fs.readFileSync(path.join(root, "april.cjs"), "utf8");
const a = input.indexOf("      if(i&&late)await p.waitForFunction");
const b = input.indexOf("          if (!e.labScene.captureSurfTime", a);
assert(a > 0 && b > a);
for (const distance of [2, 3]) {
  const source =
    input.slice(0, a) +
    `
      await host.evaluate(
        async (e, pose) => {
          if(pose.wanted>48){
            const at=pose.wanted-${distance};
            const deadline = performance.now()+45000;
            while(window.realMirror.frame<at){
              if(performance.now()>deadline)throw Error("No mirror");
              e.labScene.requestFrame();
              await new Promise(resolve=>requestAnimationFrame(resolve));
            }
            if(window.realMirror.frame!==at)throw Error("Missed frame");
          }
` +
    input.slice(b);
  const runner = path.join(root, "pin" + distance + ".cjs");
  fs.writeFileSync(runner, source);
  execFileSync(process.execPath, [runner, "--late"], { env: { ...process.env, OUT: path.join(root, "pin" + distance) }, stdio: "inherit" });
}
