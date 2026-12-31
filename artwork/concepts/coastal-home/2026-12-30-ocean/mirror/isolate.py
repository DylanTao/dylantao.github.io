"""Native captureDome taps against the independent mirror, separately from final-frame checks."""
from score import Path, np, json, sys, inputs, pixels, stats, combine

def compare(stem, tag):
    site = Path(stem + "-ocean-gl")
    probe, native = site / "sky3", site / "native3"
    trial = Path(stem + "-ocean-mirror") / tag
    p, n, g = inputs(probe/"inputs.json"), inputs(native/"inputs.json"), inputs(trial/"run.json")
    assert p["browser"] == g["browser"] == n["browser"]
    assert g["lighting"]["externalMirrorBytesPerPose"] == 0
    rows = []
    for i in range(1, 7):
        r = p["frames"][i]["mirror"]
        assert r["w"] == 640 and r["h"] == 360
        assert {k:v for k,v in r.items() if k != "sky"} == n["frames"][i]["mirror"]
        assert r["sky"]["uniforms"]["atmoMirror"] == 1
        assert not r["sky"]["blend"] and r["sky"]["framebuffers"]
        for suffix in ["mirror-depth", "mirror-color", "gl-lit"]:
            assert n["assets"][f"{i}-{suffix}"] == p["assets"][f"{i}-{suffix}"]
        size = r["h"], r["w"]
        def load(suffix, depth=False, gpu=False):
            return pixels(trial if gpu else probe, g["hashes"] if gpu else p["assets"],
                          f"{i}-{suffix}", "<f4" if depth else "<f2", size if depth else (*size,4))
        z = load("mirror-depth", True)
        z2 = load("gpu-mirrorz", True, True)
        assert np.array_equal(z, np.rint(z.astype(float)*16777215).astype(np.float32) / np.float32(16777215))
        before, dome, after = (load(k) for k in ["probe-before", "probe-dome", "mirror-color"])
        assert np.array_equal(before[z<1],dome[z<1]), "Dome must not write over geometry"
        gpu = load("gpu-mirror", False, True)
        delta = lambda a,b: np.abs(a[...,:3].astype("f4") - b[...,:3].astype("f4")).max(-1)
        sky = z == 1
        shared = z == z2
        rocks = (gpu[...,3] <= 11) & shared
        sand = (gpu[...,3] >= 13) & (gpu[...,3] <= 14) & shared
        assert np.array_equal(shared, rocks | sand | (sky & shared))
        keys = {"sky": sky & shared, "rocks": rocks, "sand": sand}
        row = {}
        for stage, values in [("opaque",delta(dome,gpu)),("final",delta(after,gpu)),("overlay",delta(after,dome))]:
            for name, mask in keys.items():
                row[stage+"-"+name] = stats(values[mask])
        row["nonD24"] = int(np.sum(z2 != np.rint(z2.astype(float)*16777215).astype(np.float32) / np.float32(16777215)))
        rows.append(row)
    all5 = {k:combine([row[k] for row in rows[:5]]) for k in rows[0] if k != "nonD24"}
    all5["nonD24"] = sum(row["nonD24"] for row in rows[:5])
    print(json.dumps(all5,indent=2))
    (trial.parent/(tag+"-layers.json")).write_text(json.dumps(dict(distinct=all5,frames=rows),indent=2)+"\n")
if __name__ == "__main__":
    compare(*sys.argv[1:])
