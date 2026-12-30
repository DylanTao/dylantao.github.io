"""Compare shaded glass with pre-transparency captures, keeping all repeat controls."""

from pathlib import Path
import sys, json, hashlib, base64
import numpy as np

# Reuse the checked study unchanged up through its predictions. Never execute
# the parent scorer or read a native image during generation of the candidate.
root = Path(sys.argv[1])
archive = Path(sys.argv[2])
here = Path(__file__).resolve().parent
study = archive / "2026-12-30-glass-rear/study.py"
source = study.read_text()
assert (
    hashlib.sha256(source.encode()).hexdigest()
    == "6130c31ea8ab8220b27ed4946fa1d43d514adacc23bb2b1ba06eae04cb791ff6"
)
state = {"__file__": str(study)}
sys.argv[2] = str(archive / "2026-12-30-glass-wide")
exec(compile(source.split("# Open all native colors")[0], str(study), "exec"), state)
glass = state["glass"]
f, u, view, proj = (state[k] for k in ("f", "u", "view", "proj"))
fields = state["front"].astype(float)
assert not fields[:, 32:].any()
point, normal = fields[:, 4:7], fields[:, 8:11]
ids = (640 * fields[:, 2] + fields[:, 1]).astype(int)
assert len(set(ids)) == len(ids) == 1718
materials = np.array(
    [next(d["id"] for d in f["draws"] if d["name"] == f["objects"][int(k)]["material"]) for k in fields[:, 0]]
)


# Test a bound on every possible normal bias direction instead of guessing
# winding on double sided material edges. Include every PCF tap and a guard.
def solar():
    shadow = f["surface"]["shadow"]
    texels = np.frombuffer(base64.b64decode(shadow["bytes"]), "<u4").reshape(shadow["height"], shadow["width"])
    matrix = np.array(u["directionalShadowMatrix[0]"]).reshape(4, 4)
    assert np.array_equal(matrix[:, 3], [0, 0, 0, 1])
    p = np.column_stack((point, np.ones(len(point)))) @ matrix
    margin = np.linalg.norm(matrix[:3, :3], axis=0) * abs(u["directionalLightShadows[0].shadowNormalBias"])
    size = np.array(u["directionalLightShadows[0].shadowMapSize"])
    x, y = (np.floor(p[:, :2] * size + 0.5).astype(int) - [shadow["x"], shadow["y"]]).T
    i, j = np.ceil(size * margin[:2]).astype(int) + 1
    assert x.min() >= i + 2 and x.max() + i + 1 < shadow["width"]
    assert y.min() >= j + 2 and y.max() + j + 1 < shadow["height"]
    high = np.zeros(len(point))
    for dx in range(-i - 2, i + 2):
        for dy in range(-j - 2, j + 2):
            high = np.maximum(high, texels[y + dy, x + dx] / 2**32)
    gap = (p[:, 2] + u["directionalLightShadows[0].shadowBias"] - margin[2] - high).min()
    assert gap > 1e-5
    return float(gap)


gap = solar()
# Supply the front geometry to exactly the same dielectric, fixture, probe
# and environment calculation as the previous back-face experiment.
state.update(
    point=point,
    worldN=normal,
    N=normal @ view[:3, :3],
    rough=fields[:, 11],
    material=materials,
    pcf=lambda: np.zeros(len(point)),
)
block = source[source.index("# Lambertian and") : source.index("def resolve(")]
exec(compile(block, str(study), "exec"), state)
fraction = state["trans"][:, None]
surface = (1 - fraction) * state["diff"] + state["spec"]


def predict(texture):
    transmitted = state["front_shader"](texture)
    rgb = surface + fraction * transmitted[:, :3]
    alpha = 1 + fraction * (transmitted[:, 3:] - 1)
    return np.hstack((rgb, alpha))


predictions = {}
no_back = {}
for key in ("off", "on"):
    opaque, tex, transmitted, _ = state[key]
    predictions[key] = predict(tex)
    assert np.array_equal(predictions[key], predict(tex))
    no_back[key] = predict(opaque)
    assert np.max(abs(predictions[key][:, :3] - state["evaluate"](tex))) < 1e-6
projected = np.column_stack((point, np.ones(len(point)))) @ view @ proj
depth = (1 + projected[:, 2] / projected[:, 3]) * 0.5
address = np.floor((projected[:, :2] / projected[:, 3:] + 1) * [320, 180]).astype(int)
assert np.array_equal(address, fields[:, 1:3])

if "--dump" in sys.argv:
    dest = Path(sys.argv[sys.argv.index("--dump") + 1])
    dest.mkdir(parents=True, exist_ok=False)
    for label, data in predictions.items():
        data.astype("<f4").tofile(dest / (label + ".bin"))
    ids.astype("<u4").tofile(dest / "ids.bin")


def score(folder, clean):
    path = folder / "captures"
    doc = json.loads((path / "frames.json").read_bytes())
    assert not doc["errors"]
    (frame,) = doc["data"]
    sig = glass.signatures(path, frame)
    assert sorted(sig) == sorted(state["ff"]) and sig[-6:] == state["ff"][-6:]
    for k in ("projCam", "matrix", "eye", "fog", "seconds", "lamps", "crop"):
        assert frame[k] == f[k], k
    for m, old in zip(frame["objects"], f["objects"]):
        assert all(m[k] == old[k] for k in m)
    assert len(frame["frontPass"]) == 7
    old = state["fw"]["surface"]
    for k in ("pmrem", "slfMoments", "slfPositions", "slfCoefficients", "shadow"):
        assert old[k] == frame["surface"][k]
    # Only a room outside the support of the glass changed from opal.
    coefficients = lambda x: np.frombuffer(base64.b64decode(x["slfCoefficients"]), "<f4")
    changed = np.where(coefficients(old) != coefficients(f["surface"]))[0]
    assert set(changed // 128) == {7} and len(changed) == 12
    assert "region = 10" in source
    assert old["pmrem"] == f["surface"]["pmrem"]
    a, b = old["shadow"], f["surface"]["shadow"]
    depths = lambda s: np.frombuffer(base64.b64decode(s["bytes"]), "<u4").reshape(s["height"], s["width"])
    assert a["y"] == b["y"] and np.array_equal(depths(a)[:, b["x"] - a["x"] :], depths(b))
    shelf = frame["surface"]["values"]
    assert u.get("ashChannel", 0) == shelf.get("ashChannel", 0) == 0
    assert {**shelf, "ashChannel": 0} == {**u, "ashChannel": 0}
    assert frame["frontPass"]["full"]["seen"] == [
        m["material"] for m in frame["objects"] for _ in range(2 if m["transparent"] and m["side"] == 2 else 1)
    ]
    for k in sorted(set(materials)):
        draw = f["draws"][k]
        bindings = frame["frontState"][draw["name"]]["values"]
        allowed = {"diffuse", "emissive", "roughness", "directionalShadowMap[0]"}
        assert all(bindings[key] == u[key] for key in set(u) & set(bindings) - allowed)
        assert bindings["opacity"] == 1 and bindings["emissive"] == [0, 0, 0]
        assert bindings["transmission"] == np.float32(draw["transmission"])
        assert bindings["transmissionSamplerSize"] == [640, 360]
        if clean:
            assert "labPass" not in bindings
        for k in (
            "color",
            "roughness",
            "specularColor",
            "specularIntensity",
            "ior",
            "thickness",
            "attenuationColor",
        ):
            assert np.array_equal(
                np.array(draw["optics"][k], dtype="f4"), bindings["diffuse" if k == "color" else k]
            )

    def read(k):
        return glass.read(path / ("0-" + k + ".bin"))

    failures = {}
    for name, passinfo in frame["frontPass"].items():
        assert passinfo["taken"] and not passinfo.get("lateDrift")
        assert passinfo["seen"] == frame["frontPass"]["full"]["seen"]
        assert passinfo["later"] == frame["frontPass"]["full"]["later"]
        if passinfo["unequal"]:
            failures["tap_" + name] = passinfo["unequal"]
    for i, j in [
        ("full", "both"),
        ("full", "return"),
        ("full", "after"),
        ("full", "restored"),
        ("dark", "blackAgain"),
        ("fullZ", "darkZ"),
    ]:
        for suffix in ["", "Z"] if i != "fullZ" else [""]:
            x, y = read(i + suffix), read(j + suffix)
            different = int((x.view("u4") != y.view("u4")).sum())
            if different:
                failures[i + suffix + " vs " + j + suffix] = different
    for i, j in [("both", "return"), ("black", "blackAgain")]:
        for stem in ["Mip", "OpaqueMip"]:
            for level in range(10):
                assert np.array_equal(read(i + stem + str(level)), read(j + stem + str(level)))
    result = dict(exact_failures=failures, tests={}, controls={}, late=[], hashes={})
    tests, controls = result["tests"], result["controls"]
    taps = {}
    late = frame["frontPass"]["both"]["later"]
    if clean:
        assert frame["mainAddresses"] == ids.tolist()
    for label, shot, post, texture in [("off", "Dark", "dark", "black"), ("on", "Lit", "full", "both")]:
        target = read("front" + shot)[ids]
        taps[label] = target
        result["hashes"][label] = glass.sha(target.tobytes())
        tests["before_" + label] = glass.compare(state[label][1], read(texture + "Mip0"))
        tests["glass_" + label] = glass.compare(predictions[label], target)
        for k in sorted(set(materials)):
            sel = materials == k
            tests[f"draw_{k}_{label}"] = glass.compare(predictions[label][sel], target[sel])
        controls["no_back_" + label] = glass.compare(no_back[label], target)
        controls["no_specular_" + label] = glass.compare(predictions[label][:, :3] - state["spec"], target[:, :3])
        controls["no_diffuse_" + label] = glass.compare(
            predictions[label][:, :3] - (1 - fraction) * state["diff"], target[:, :3]
        )
        controls["after_transparent_" + label] = glass.compare(target, read(post)[ids])
        if clean:
            last = target
            for i, (obj, name, *_) in enumerate(late):
                current = read("late" + shot + str(i))
                if label == "off":
                    result["late"].append(dict(index=i, object=obj, material=name))
                result["late"][i][label] = glass.compare(current, last)
                last = current
            assert np.array_equal(last, read(post)[ids])
    assert len(late) == 21
    result["late_count"] = len(late)
    result["late"] = [rec for rec in result["late"] if rec["on"]["changed"] or rec["off"]["changed"]]
    if clean:
        assert {str(rec["index"]) for rec in result["late"]} == set(frame["lateInputs"])
    for name in ("fullZ", "darkZ"):
        assert (path / ("0-" + name + ".bin")).read_bytes() == (state["cap"] / ("0-" + name + ".bin")).read_bytes()
    tests["response"] = glass.compare(predictions["on"] - predictions["off"], taps["on"] - taps["off"])
    controls["native_change"] = glass.compare(taps["on"], taps["off"])
    tests["projected_depth"] = glass.compare(depth[:, None], read("fullZ").reshape(-1)[ids, None])
    assert controls["native_change"]["failed"] >= 100
    assert all(controls[k]["failed"] > 0 for k in ["no_back_on", "no_specular_on", "no_diffuse_on"])
    result["accepted"] = not failures and all(m["failed"] == 0 for m in tests.values())
    return result


out = {
    "n": len(ids),
    "margin": gap,
    "probe": score(Path(sys.argv[3]), False),
    "clean": score(Path(sys.argv[4]), True),
}
out["predicted_f32"] = {k: glass.sha(v.astype("<f4").tobytes()) for k, v in predictions.items()}
out["between_runs"] = {}
for key in ("full", "dark", "frontLit", "frontDark", "bothMip0", "blackMip0"):
    x, y = (glass.read(Path(path) / "captures" / ("0-" + key + ".bin")) for path in sys.argv[3:5])
    out["between_runs"][key] = dict(channels=int((x != y).sum()), peak=float(np.max(abs(x - y))))
print(json.dumps(out, indent=2))
if "--check" in sys.argv:
    assert out == json.loads((here / "comparison.json").read_bytes())
if "--record" in sys.argv:
    Path("comparison.json").write_text(json.dumps(out, indent=2) + "\n")
if not out["clean"]["accepted"]:
    raise SystemExit("Clean comparison failed")
if "--all" in sys.argv and not out["probe"]["accepted"]:
    raise SystemExit("Injected probe still fails")
