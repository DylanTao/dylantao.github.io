"""Reconstruct the six final low-iron glazing draws in the static bar crop."""

import argparse
import json
from pathlib import Path

import numpy as np
import panes


def difference(predicted, actual):
    error = abs(predicted - actual).max(axis=1)
    assert np.isfinite(error).all()
    return {"peak": float(error.max()), "over": int((error > panes.GATE).sum())}


def study(root, fields):
    frame, ids = panes.load(root)
    xyz = np.fromfile(fields, "<f4").reshape(-1, 40)
    assert np.array_equal(ids, xyz[:, 1] + 640 * xyz[:, 2])
    assert len(frame["frontPass"]) == 7
    for record in frame["frontPass"].values():
        assert record["taken"] and record["unequal"] == 0 and not record.get("lateDrift")
        assert record["later"] == frame["frontPass"]["full"]["later"]
    assert len(frame["frontPass"]["full"]["later"]) == 21
    assert sorted(map(int, frame["lateInputs"])) == [5, *panes.LAYERS]

    # Construct source RGB, transmission and coverage without prior or reference colors.
    layers = panes.prepare(root)
    unmirrored = panes.prepare(root, omit_mirror=True)
    result = {"threshold": panes.GATE, "pixels": len(ids), "layers": {}}
    for i, expected in zip(panes.LAYERS, (1718, 1718, 1296, 1296, 1656, 1656), strict=True):
        layer = layers[i]
        assert len(layer["sel"]) == expected
        draw = frame["lateInputs"][str(i)]
        view = panes.mat(draw["values"]["viewMatrix"])
        zfront = panes.affine(xyz[:, 4:7], view)[:, 2]
        assert (layer["depth"] > zfront[layer["sel"]]).all()
        result["layers"][str(i)] = {
            "object": draw["object"],
            "side": "back" if draw["side"] else "front",
            "hits": expected,
            "sourcePeak": float(layer["source"].max()),
        }

    def read(name):
        return np.fromfile(root / f"0-{name}.bin", "<f4").reshape(-1, 4).astype(float)

    for state, end, repeat in (("Lit", "both", "return"), ("Dark", "dark", "blackAgain")):
        # The only intermediate used for the six-draw prediction is the
        # full destination at draw 14. No measured RGB enters panes.prepare.
        before = read("late" + state + "14")
        assert np.array_equal(before, read("late" + state + "5"))
        predicted = panes.compose(layers, before)
        assert np.array_equal(predicted[20][:, :3], panes.compose(layers, before[:, :3])[20])
        trial = panes.compose(unmirrored, before)
        no_sky = panes.compose(layers, before, omit_sky=True)
        no_source = panes.compose(layers, before, omit_reflection=True)

        # Reference readbacks are for scoring only. The isolated readback
        # resets each step to its own measured input as a separate diagnostic.
        last = before
        initial = {}
        for i in panes.LAYERS:
            actual = read("late" + state + str(i))
            sel = layers[i]["sel"]
            assert np.array_equal(np.sort(sel), np.flatnonzero((last != actual).any(axis=1)))
            solo = last.copy()
            solo[sel, :3] *= layers[i]["rate"][:, None]
            solo[sel, :3] += layers[i]["source"]
            cumulative = difference(predicted[i], actual)
            isolated = difference(solo, actual)
            assert cumulative["over"] == isolated["over"] == 0
            result["layers"][str(i)][state] = {"cumulative": cumulative, "isolated": isolated}
            initial[str(i)] = difference(trial[i], actual)
            last = actual
        assert np.array_equal(read(end), read(repeat))
        assert np.array_equal(read(end)[ids], last)
        result[state] = {
            "final": difference(predicted[20], last),
            "noSky": difference(no_sky[20], last),
            "noReflections": difference(no_source[20], last),
            "initialMissedWindingFlip": initial,
        }
        assert initial["16"]["over"] == 0 and initial["17"]["over"] == 1296
        assert min(result[state][key]["over"] for key in ("noSky", "noReflections")) > 0
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path)
    parser.add_argument("fields", type=Path)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--record", action="store_true")
    parser.add_argument("--require-first", action="store_true")
    opts = parser.parse_args()
    out = study(opts.captures, opts.fields)
    report = json.dumps(out, indent=2) + "\n"
    if opts.check:
        assert out == json.loads(Path(__file__).with_suffix(".json").read_text())
    if opts.record:
        with Path("score.json").open("x") as handle:
            handle.write(report)
    print(report, end="")
    if opts.require_first:
        assert not any(out[s]["initialMissedWindingFlip"]["20"]["over"] for s in ("Lit", "Dark"))
