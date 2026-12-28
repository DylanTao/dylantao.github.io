"""Read one JSON trace per visit and compare the visitor's wait with room timing."""

import json
from os import environ
from pathlib import Path


def measure(trace):
    events = trace["events"]

    def when(prefix, default=None):
        return next((ms for ms, name in events if name.startswith(prefix)), default)

    details = [item for item in trace["timings"] if "queued" in item and "attached" in item]
    assert len(details) == 11 and all(item["attached"] >= item["queued"] for item in details)
    bar = next(item for item in details if item["file"] == "detail-listening-bar.glb")
    last_other = max(item["attached"] for item in details if item is not bar)
    after_attach = when("step") - when("warmup") - round(max(last_other, bar["attached"]) - bar["requested"])
    frames = trace["frameTiming"]
    gaps = [int(name.split(":")[1]) for _, name in events if name.startswith("gap:")]
    return (
        trace["ready"], trace["walk"], when("step") - when("full"), when("done:11", "-"),
        when("copied:88", "-"), bar["attached"] - bar["programs"], last_other - bar["programs"],
        after_attach, frames["p95FrameMs"], frames["maximumFrameMs"], max(gaps, default=0),
        trace["links"], trace["compiles"], round(trace["distance"], 2), trace["mirror"]["captures"],
    )


print("run, opening, walk, from full, arrival, bar upload, after batch, latest other, final delay,"
      " frame p95, frame max, raf max, links, compiles, distance, reflection")
for file in sorted(Path(environ["OUT"]).glob("*-*.json"), key=lambda path: path.stat().st_mtime):
    visit = json.loads(file.read_text(encoding="utf-8"))
    if "walk" in visit:
        print(file.stem, *measure(visit), sep=", ")
