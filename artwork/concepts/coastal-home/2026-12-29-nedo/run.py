"""Run inside an isolated CUDA environment with the official NeDO source on PYTHONPATH.
Usage: python run.py OUTPUT NEDO_SOURCE sphere  or  python run.py OUTPUT NEDO_SOURCE cuff
The sphere mode uses only the upstream procedural example. Cuff expects extract.mjs output.
"""

from pathlib import Path
import sys

out = Path(sys.argv[1]).resolve()
assert out.is_dir()
source = Path(sys.argv[2]).resolve()
mode = sys.argv[3]
assert mode in ("sphere", "cuff")

if mode == "sphere":
    import time, json, hashlib
    from pathlib import Path
    import torch, numpy as np, warp, triton, trimesh

    print(
        "Runtime",
        torch.__version__,
        torch.version.cuda,
        warp.__version__,
        triton.__version__,
        np.__version__,
        trimesh.__version__,
    )
    print("Device", torch.cuda.get_device_name(0), torch.cuda.get_device_capability(0), torch.cuda.mem_get_info())
    from infer import run_rollout

    weights = source / "checkpoints/2026-12-05.pt"
    assert (
        hashlib.sha256(weights.read_bytes()).hexdigest()
        == "2be06733c735120e89ad008b1a79e216290a3026db9b83d5cb6389e06b3c498f"
    )
    assert torch.serialization.get_unsafe_globals_in_checkpoint(weights) == []
    plan = out / "sphere.yaml"
    plan.write_text(
        (source / "examples/configs/sphere.yaml")
        .read_text()
        .replace("../../config.yaml", str(source / "config.yaml"))
        + "\nsteps: 60\n"
    )
    out = out / "sphere"
    torch.cuda.reset_peak_memory_stats()
    t0 = time.monotonic()
    run_rollout(plan, weights, out)
    torch.cuda.synchronize()
    print(
        "duration",
        time.monotonic() - t0,
        "peak CUDA torch allocated / reserved",
        torch.cuda.max_memory_allocated(),
        torch.cuda.max_memory_reserved(),
    )
    with np.load(out / "rollout.npz", allow_pickle=False) as z:
        q = z["positions"]
        assert q.shape == (7, 13005, 3) and np.isfinite(q).all()
        assert z["saved_steps"].tolist() == [0, 10, 20, 30, 40, 50, 60]
        print("geometry", q.shape, z["faces"].shape, "body", z["body_positions"].shape)
        print(
            "min radial gap mm each frame",
            np.round(1000 * (np.linalg.norm(q - [0, 0.2, 0], axis=-1).min(axis=1) - 0.2), 4),
        )
        print("drop y envelope mm", np.round(1000 * (q[0, :, 1] - q[-1, :, 1])[[0, 1300, 2600, 3901]], 4))
    sys.exit(0)

import json, numpy as np, trimesh
from pathlib import Path

root = out
data = json.loads((root / "mesh.json").read_text())
S = data["S"]
B = data["B"]
cloth = np.fromfile(root / "cloth.bin", np.float32).reshape(-1, len(S["ids"]), 3)
skin = np.fromfile(root / "skin.bin", np.float32).reshape(-1, len(B["ids"]), 3)
sf = np.array(S["faces"])
bf = np.array(B["faces"])
sr = np.array(S["rest"])
br = np.array(B["rest"])

# Select the connected outward sheet at the bend. Retain original edges and bind lengths.
mesh = trimesh.Trimesh(sr, sf, process=False)
cover = np.linalg.norm(sr - [-0.38, 1.09, 0], axis=1) < 0.08
subset = sf[cover[sf].all(1) & (mesh.face_normals[:, 0] < -0.15)]
candidate = trimesh.Trimesh(sr, subset, process=False)
group = max(trimesh.graph.connected_components(candidate.face_adjacency, min_len=10), key=len)
ids, local = np.unique(subset[group], return_inverse=True)
faces = local.reshape((-1, 3))
rest = sr[ids]
posed = cloth[:, ids].copy()
patch = trimesh.Trimesh(rest, faces, process=False)
assert patch.euler_number == 1 and patch.is_winding_consistent
boundary = patch.edges_unique[np.bincount(patch.edges_unique_inverse) == 1]
pins = np.zeros(len(rest), bool)
pins[boundary] = True
assert (len(rest), len(faces), int(pins.sum())) == (322, 574, 68)
seam = np.unique(
    np.concatenate([np.where(np.isin(sf, ids).sum(1) == 1)[0], np.where(np.isin(sf, ids).sum(1) == 2)[0]])
)
assert not np.isin(ids[~pins], sf[seam]).any()
print(
    "vertices, triangles, constrained, free, arm triangles",
    len(rest),
    len(faces),
    pins.sum(),
    (~pins).sum(),
    len(bf),
)

import torch, time, hashlib
from nedo.config import load_config, load_checkpoint, inference_weights
from nedo.nn.network import LearnedOptimizer
from nedo.model import ModelBuilder
from nedo.solver.solver import Solver
from nedo.state import State, Control

checkpoint = source / "checkpoints/2026-12-05.pt"
assert (
    hashlib.sha256(checkpoint.read_bytes()).hexdigest()
    == "2be06733c735120e89ad008b1a79e216290a3026db9b83d5cb6389e06b3c498f"
)
assert torch.serialization.get_unsafe_globals_in_checkpoint(checkpoint) == []
config = load_config(source / "config.yaml")
assert abs(90 * config.physics.dt - data["duration"]) < 1e-8 and len(cloth) == 91
weights = inference_weights(load_checkpoint(checkpoint))
network = LearnedOptimizer(**weights["config"]["network"]).cuda().eval()
network.load_state_dict(weights["network"])


def device(values, dtype=torch.float32):
    return torch.as_tensor(values, dtype=dtype, device="cuda").contiguous()


body = device(skin)
pose = device(posed)
pin = device(pins, torch.bool)
model = ModelBuilder(device(rest), device(faces, torch.long), pinned=pin).build(
    config.material, config.physics, filter_rings=config.solver.filter_rings
)
solver = Solver(model, network, device(bf, torch.long), config=config.solver, prescribe_pins=True)
state = State(pose[0].clone(), (pose[1] - pose[0]) / config.physics.dt)
result = [state.positions.clone()]
torch.cuda.synchronize()
start = time.monotonic()
for i in range(1, len(pose)):
    control = Control(body[i - 1], body[i], pose[i, pin])
    energy = solver.step(state, control, compute_energy=i == len(pose) - 1)
    result.append(state.positions.clone())
    if i == 1:
        torch.cuda.synchronize()
        cold = time.monotonic() - start
q = torch.stack(result).cpu().numpy()
print(
    "final step",
    state.frame,
    "cold seconds",
    cold,
    "later mean ms",
    1000 * (time.monotonic() - start - cold) / (len(pose) - 2),
)
assert np.isfinite(q).all() and state.frame == 90
print("CUDA allocated / reserved", torch.cuda.max_memory_allocated(), torch.cuda.max_memory_reserved())
print("energy", energy)
D = 1000 * np.linalg.norm(q - posed, axis=2)
print(
    "constraint error mm",
    D[:, pins].max(),
    "displacement mm q50,95,max",
    np.quantile(D[:, ~pins], [0.5, 0.95, 1]),
)
edges = patch.edges_unique
for desc, t in [("skin", posed), ("NeDO", q)]:
    strain = np.linalg.norm(t[:, edges[:, 1]] - t[:, edges[:, 0]], axis=2) / patch.edges_unique_length
    print(desc, "strain quantiles", np.quantile(strain, [0, 0.01, 0.5, 0.99, 1]))
np.savez(
    out / "cuff.npz",
    sim=q,
    base=posed,
    rest=rest,
    faces=faces,
    edges=edges,
    pins=pins,
    ids=np.array(S["ids"])[ids],
    skin=skin,
    arm=bf,
)
