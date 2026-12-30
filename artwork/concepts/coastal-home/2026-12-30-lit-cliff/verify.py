"""Recheck published receipts, or rebuild them from the external linear RGB buffers.

python verify.py
python verify.py --measure <1280-run> <1920-run> <1280-empty-pilot> <external-result.json> [failed-repeat-run]
"""
from pathlib import Path
import hashlib
import json
import sys

HERE = Path(__file__).resolve().parent
LIMIT = 1 / 1024
SHADOW = "directionalShadowMap[0]"
digest = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def measure(root, control=None):
    import numpy as np

    source, replay = load(root / "inputs.json"), load(root / "render.json")
    for key, meta in source["assets"].items():
        assert digest(root / (key + ".bin")) == meta["hash"]
    if control:
        empty = load(control / "inputs.json")
        assert source["assets"] == empty["assets"]
    rows = []
    for i, f in enumerate(source["frames"]):
        w, h = f["w"], f["h"]
        assert len(f["draws"]) == 8
        for d in f["draws"]:
            u = d["uniforms"]
            assert u["receiveShadow"] and u["slfReady"] == 1 and not u["contactEnabled"]
        for k, m in f["maps"].items():
            assert digest(root / f"{i}-{m['file']}.bin") == m["hash"]
        shadow = f["maps"][SHADOW]
        packed = np.fromfile(root / f"{i}-{shadow['file']}.bin", "<u4")
        assert packed.size == shadow["w"] * shadow["h"]
        written = int((packed != 0xFFFFFFFF).sum())
        assert 0 < written < packed.size
        row = dict(pose=i,browser=source["browser"],source=source["source"], width=w, height=h, draws=len(f["draws"]), triangles=replay["results"][i]["count"],
                   renderer=replay["results"][i]["gpu"], shadowTexels=int(packed.size), shadowWritten=written,
                   shadowHash=shadow["hash"], shader=replay["shader"])
        for field in ["gl-lit", "gpu-lit", "gpu-control"]:
            row[field] = digest(root / f"{i}-{field}")

        def image(folder, name):
            return np.fromfile(folder / f"{i}-{name}", "<f4").reshape(h, w, 4)
        gl, gpu, base = [image(root, name) for name in ("gl-lit", "gpu-lit", "gpu-control")]
        assert np.array_equal(gl[:, :, 3], gpu[:, :, 3]) and np.array_equal(gl[:, :, 3], base[:, :, 3])
        visible = gl[:, :, 3] != 0
        err = np.abs(gl[:, :, :3].astype("float64") - gpu[:, :, :3])
        control_err = np.abs(gl[:, :, :3].astype("float64") - base[:, :, :3])
        assert np.isfinite(err).all()
        row.update(visible=int(visible.sum()), mae=float(err[visible].mean()), peak=float(err.max()),
                   over=int((err.max(2) > LIMIT).sum()), unweatheredOver=int((control_err.max(2) > LIMIT).sum()),
                   objects=[dict(id=d["id"], material=d["key"], pixels=int((gl[:, :, 3] == d["id"]).sum())) for d in f["draws"]])
        ref = load(root / "score.json")["reports"][i]
        assert not ref["idMismatch"] and not ref["skyMismatch"]
        for field, orig in (("visible","n"),("peak","peak"),("over","over"),("unweatheredOver","controlOver")):
            assert row[field] == ref["total"][orig]
        if control and i == 0:
            cf = empty["frames"][0]
            for key in ["w","h","view","proj","eye","draws"]:
                assert f[key] == cf[key], key
            for key in f["maps"]:
                if key != SHADOW:
                    assert f["maps"][key] == cf["maps"][key], key
            for key in ["gl-depth","gl-albedo","gl-surface"]:
                assert digest(root / f"0-{key}") == digest(control / f"0-{key}"), key
            white = np.fromfile(control / ("0-" + cf["maps"][SHADOW]["file"] + ".bin"), "<u4")
            assert white.size == packed.size and np.all(white == 0xFFFFFFFF)
            plain = image(control, "gl-lit")
            assert np.array_equal(plain[:, :, 3], gl[:, :, 3])
            changed = (np.abs(plain[:, :, :3] - gl[:, :, :3]).max(2) > LIMIT)
            row.update(noShadowOver=int(changed.sum()), emptyMapHash=cf["maps"][SHADOW]["hash"])
        rows.append(row)
    return rows


def verify(rows):
    assert len(rows) == 4
    for i, row in enumerate(rows):
        assert row["pose"] == i and row["draws"] == 8 and row["triangles"] == 207766
        assert 0 < row["shadowWritten"] < row["shadowTexels"]
        assert sum(o["pixels"] for o in row["objects"]) == row["visible"]
        assert row["unweatheredOver"] > 0
        assert row["peak"] <= LIMIT and row["over"] == 0
    assert {k:v for k,v in rows[2].items() if k!="pose"} == {k:v for k,v in rows[3].items() if k!="pose"}
    assert len({r["gl-lit"] for r in rows}) == 3
    print(rows[0]["width"], max(r["peak"] for r in rows), [r["visible"] for r in rows])


def rejected_repeat(folder):
    """Explain why the unpinned shadow capture cannot support a comparison."""
    import numpy as np

    a, b = load(folder / "inputs.json")["frames"][-2:]
    assert a["draws"] == b["draws"] and a["view"] == b["view"] and a["proj"] == b["proj"]
    assert [key for key in a["maps"] if a["maps"][key] != b["maps"][key]] == [SHADOW]
    detail = []
    for i, f in enumerate([a,b], start=2):
        asset = folder / f"{i}-{f['maps'][SHADOW]['file']}.bin"
        shadow = np.fromfile(asset, "<u4")
        assert digest(asset) == f["maps"][SHADOW]["hash"]
        detail.append(dict(pose=i, written=int((shadow != 0xFFFFFFFF).sum()), shadow=digest(asset),
                           gl=digest(folder/f"{i}-gl-lit"), gpu=digest(folder/f"{i}-gpu-lit")))
    actual, repeat = [np.fromfile(folder/f"{i}-gpu-lit","<f4").reshape(-1,4) for i in [2,3]]
    ref = np.fromfile(folder/"3-gl-lit","<f4").reshape(-1,4)
    assert np.array_equal(actual[:,3], repeat[:,3])
    return dict(last=detail, changedRGB=int((actual!=repeat).sum()), changedPixels=int((actual!=repeat).any(1).sum()),
                overLimit=int((np.abs(ref-repeat).max(1)>LIMIT).sum()))


if __name__ == "__main__":
    if len(sys.argv) > 1:
        assert len(sys.argv) in (6,7) and sys.argv[1] == "--measure"
        small, large, empty, dest = map(Path, sys.argv[2:6])
        rows = [measure(small, empty), measure(large)]
        for data in rows:
            verify(data)
        payload = dict(small=rows[0], large=rows[1])
        if len(sys.argv) == 7:
            payload["rejected"] = rejected_repeat(Path(sys.argv[6]))
        with dest.open("x",encoding="utf-8") as f:
            json.dump(payload, f, indent=2)
            f.write("\n")
    else:
        payload = load(HERE / "lit.json")
    small, large = payload["small"], payload["large"]
    verify(small)
    verify(large)
    assert [small[0]["width"], large[0]["width"]] == [1280, 1920]
    assert len({r["shader"] for r in small + large}) == 1
    assert 0 < small[0]["noShadowOver"] <= small[0]["visible"]
    if "rejected" in payload or len(sys.argv) == 1:
        bad = payload["rejected"]
        a,b = bad["last"]
        assert a["written"] == 0 and b["written"] > 0 and a["shadow"] == small[0]["emptyMapHash"]
        assert a["gl"] == b["gl"] and a["gpu"] != b["gpu"] and 0 < bad["overLimit"] <= bad["changedPixels"]
        print("Rejected repeat",bad["changedPixels"])
    print("Changed without a shadow map", small[0]["noShadowOver"])
