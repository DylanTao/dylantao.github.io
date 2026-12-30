"""Which shader programs were unfinished when Walk was waiting?"""

import csv, json, os
from pathlib import Path
from collections import Counter

root = Path(os.environ["OUT"])
runs = sorted([*root.glob("current*.json"), *root.glob("outside*.json")])
assert runs


def show(v):
    return v["name"] if not v["materials"] else "; ".join(sorted(v["materials"]))


with (
    (root / "walks.csv").open("w", newline="") as index,
    (root / "owners.csv").open("w", encoding="utf8", newline="") as f,
    (root / "polls.csv").open("w", encoding="utf8", newline="") as log,
):
    u = csv.writer(index, lineterminator="\n")
    u.writerow(
        [
            "run",
            "standing_ms",
            "garden_submitted_ms",
            "garden_resolved_ms",
            "elapsed_ms",
            "empty_polls",
            "garden_waiting",
            "garden_alone",
            "worker_meshes",
            "worker_triangles",
            "mirror",
        ]
    )
    w = csv.writer(f, lineterminator="\n")
    q = csv.writer(log, lineterminator="\n")
    w.writerow(
        [
            "run",
            "program",
            "shader",
            "observed_materials",
            "polls_with_none_ready",
            "only_one_left",
            "ready_after_ms",
            "get_uniforms_and_attributes_ms",
        ]
    )
    q.writerow(["run", "poll", "ms", "remaining_ids", "delay_ms"])
    for p in runs:
        info = json.loads(p.read_bytes())
        assert info["errors"] == [] and info["duplicates"] == 0
        assert info["mirror"]["active"] and info["mirror"]["captures"] > 0
        assert (
            info["distance"] > 0 and info["field"]["ready"] and info["field"]["worker"]
        )
        timing = {label: ms for ms, label in info["events"]}
        assert timing["full"] < timing["walking"]
        turns = [
            t for t in info["turns"] if t["at"] <= timing["walking"] and t["count"] > 1
        ]
        empty = [t for t in turns if not t["ready"]]
        linked = {t["resolved"]: t for t in turns if t["ready"]}
        counts = Counter(pid for t in empty for pid in t["pending"])
        alone = Counter(t["pending"][0] for t in empty if len(t["pending"]) == 1)
        assert turns and empty
        for i, turn in enumerate(empty):
            assert (
                len(turn["pending"]) == turn["waiting"]
                and turn["waiting"] > turn["limit"]
            )
            q.writerow(
                [
                    p.stem,
                    i,
                    turn["at"],
                    " ".join(map(str, turn["pending"])),
                    round(turn.get("delay", 0), 2),
                ]
            )
        for pid in sorted(set(linked) | set(counts), key=lambda k: -counts[k]):
            owner = info["programs"][str(pid)]
            link = linked.get(pid)
            w.writerow(
                [
                    p.stem,
                    pid,
                    owner.get("name", ""),
                    show(owner),
                    counts[pid],
                    alone[pid],
                    round(link["at"] - owner["first"], 2) if link else "",
                    round(link["linked"], 2) if link else "",
                ]
            )
        garden = [
            (pid, info["programs"][str(pid)])
            for pid in linked
            if any(
                "Entry garden" in title and "sandstone" in title
                for title in info["programs"][str(pid)]["materials"]
            )
        ]
        assert len(garden) == 1
        pid, record = garden[0]
        assert ("light-well-v1" in record["key"]) == p.stem.startswith("current")
        u.writerow(
            [
                p.stem,
                timing["walking"] - timing["full"],
                round(record["first"]),
                linked[pid]["at"],
                round(linked[pid]["at"] - record["first"]),
                len(empty),
                counts[pid],
                alone[pid],
                info["field"]["meshes"],
                info["field"]["triangles"],
                str(info["mirror"]["width"]) + "x" + str(info["mirror"]["height"]),
            ]
        )
        print(
            p.stem,
            "standing",
            timing["walking"] - timing["full"],
            "links",
            len(linked),
            "empty",
            len(empty),
            "alone",
            sum(alone.values()),
            "simultaneous",
            max(t["waiting"] for t in empty),
            "mirror",
            info["mirror"]["width"],
            info["mirror"]["height"],
        )
        for pid, n in counts.most_common(4):
            print(pid, n, alone[pid], show(info["programs"][str(pid)])[:60])
