"""Repeat the one-press comparison from the repository root on the December 28 revision."""
import json
import os
import subprocess
from pathlib import Path

journal = Path(__file__).resolve().parent
folder = Path(os.environ["OUT"]).resolve()
folder.mkdir(parents=True, exist_ok=True)
probe = folder / "arrival.cjs"
baseline = journal.parent / "2026-12-28-first-footing" / "press.cjs"

# Reuse the original route, camera, clock and sampled events. The branch under
# study is input handling. Omit the earlier worker experiment altogether.
source = baseline.read_text(encoding="utf-8")
source = source[:source.index("// Dated,")] + r'''// Compare a Playwright click requested during a room visit at two local revisions.
const controls = new Map();
if (file.startsWith("old")) {
  const git=require("node:child_process").execFileSync;
  for(const name of ["controller.mjs","walk-entry.mjs","walk-controls.mjs","scene-busy.mjs"]){
    controls.set(name,git("git",["show","9c97b8852:assets/js/home-scene/"+name],{encoding:"utf8",maxBuffer:2000000}).replaceAll("\r\n","\n"));
  }
}

''' + source[source.index("const read = "):]
source = source[:source.index('if (file.startsWith("early"))')] + source[source.index('stamp(controlName, "function enter()'):]
source = source.replace('const controller = read("controller.mjs");', '''
stamp("walk-entry.mjs",'on(button, "click", () => {','$& window.mark?.("clicked");');
const controller = read("controller.mjs");''').replace('|| "button-1"', '|| "new-1"')
probe.write_text(source, encoding="utf-8")

for name in ("old-1", "new-1", "new-2", "old-2"):
    subprocess.run(["node", str(probe), name], check=True)

for name in ("old-1", "new-1", "new-2", "old-2"):
    trace = json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))
    events = trace["events"]

    def at(event):
        return next(ms for ms, key in events if key == event)

    request = at("walk")
    click = at("clicked")
    arrival = at("available")
    walk = at("walking")
    print(name, "click", click-request, "arrival", arrival-request, "walk", walk-request,
          "total", walk-at("full"), "metres", round(trace["distance"], 2))
    assert trace["field"]["worker"] and trace["avatarId"] == "lizard"
    assert len([key for ms, key in events if ms <= walk and key.startswith("attach:")]) == 11
    assert request <= click < arrival <= walk if name.startswith("new") else request < arrival <= click <= walk
