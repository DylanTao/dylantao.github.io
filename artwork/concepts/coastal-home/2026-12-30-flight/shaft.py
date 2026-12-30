"""Explain the pre-patch 720p misses. Readback diagnostics only. Requires NumPy."""
import json
from pathlib import Path
import sys

import numpy as np


def ray(pose, xy, positions, triangles, depth):
    """Determine pixel centre barycentrics and the closest depth in this draw."""
    view = np.array(pose["view"]).reshape(4,4).T
    proj = np.array(pose["proj"]).reshape(4,4).T
    q = np.c_[positions, np.ones(len(positions))] @ (proj @ view).T
    pixel = (q[:,:2] / q[:,3:] + 1) * np.array([pose["w"], pose["h"]]) / 2
    delta = pixel[triangles] - xy - 0.5
    mask = (delta.min(axis=1) <= 0).all(axis=1) & (delta.max(axis=1) >= 0).all(axis=1)
    hits = []
    for j in np.flatnonzero(mask):
        ids = triangles[j]
        try:
            bary = np.linalg.solve(np.c_[delta[j], np.ones(3)].T, [0, 0, 1])
        except np.linalg.LinAlgError:
            continue
        if bary.min() < 0:
            continue
        w = bary / q[ids,3]
        z = bary @ (q[ids,2] / q[ids,3]) * 0.5 + 0.5
        hits.append((float(abs(z-depth)), int(j), w / w.sum()))
    error, face, weights = min(hits)
    assert error < 2e-7
    return face, weights


def well(p, n, u):
    """Signed solid angle of the lower opening. No active pool patch in the anchor."""
    a = np.array(u["wellAperture"])
    assert np.all(p >= u["wellRegionMin"]) and np.all(p <= u["wellRegionMax"])
    assert p[1] <= a[1] - .02 and u["wellPatch"][3] == 0
    phi = np.arange(17)*.39269908
    loop = np.c_[np.cos(phi)/u["wellSquash"], np.zeros_like(phi), np.sin(phi)]*a[3] + a[:3] - p
    loop /= np.linalg.norm(loop, axis=1)[:, None]
    cross = np.cross(loop[:-1], loop[1:])
    arcs = np.arccos(np.clip(np.sum(loop[:-1]*loop[1:], axis=1), -1, 1))
    area = -.5 * np.dot(cross @ n / np.linalg.norm(cross, axis=1), arcs)
    return max(0, area) * np.array(u["wellExit"])


def diagnose(native, failed, layers):
    frames = json.loads((native/'inputs.json').read_text(encoding="utf-8-sig"))["frames"]
    sm = frames[0]["maps"]["directionalShadowMap[0]"]
    # Native depth is an oracle for distance to the nearest shadow comparison.
    # It is never an input to the predicted opening light.
    shadow = np.fromfile(native / ("0-" + sm["file"] + ".bin"), "<u4")
    shadow = shadow.reshape(sm["h"],sm["w"]).astype(float) / 2**32
    rows = []
    for i, f in enumerate(frames[1:],1):
        h, w = f["h"], f["w"]
        ref = np.fromfile(native/f"{i}-gl-lit", "<f4").reshape(h,w,4)
        gpu = np.fromfile(failed/f"{i}-gpu-lit", "<f4").reshape(h,w,4)
        misses = np.argwhere(np.max(abs(ref-gpu),axis=2) > 1/1024)
        if not len(misses):
            continue
        z = np.fromfile(failed/f"{i}-gpu-depth", "<f4").reshape(h,w)
        color = np.fromfile(layers/f"{i}-gpu-albedo", "<f2").reshape(h,w,4)
        normal = np.fromfile(layers/f"{i}-gpu-normals", "<f2").reshape(h,w,4)
        view = np.array(f["view"]).reshape(4,4).T
        for y,x in misses:
            k = int(gpu[y,x,3])
            u = frames[0]["draws"][k-1]["uniforms"]
            positions = np.fromfile(native/f"{k}-position.bin","<f4").reshape(-1,3).astype(float)
            triangles = np.fromfile(native/f"{k}-idx.bin","<u4").reshape(-1,3)
            normals = np.fromfile(native/f"{k}-normal.bin","<f4").reshape(-1,3).astype(float)
            face, weights = ray(f, [x,y], positions, triangles, z[y,x])
            ids = triangles[face]
            p = weights @ positions[ids]
            n = normal[y,x,:3] @ view[:3,:3]
            n /= np.linalg.norm(n)
            fog = np.clip((-(view @ np.r_[p,1])[2]-u["fogNear"])/(u["fogFar"]-u["fogNear"]),0,1)
            pred = well(p,n,u)*color[y,x,:3]/np.pi * (1.-fog*fog*(3.-2.*fog))
            bias = u["directionalLightShadows[0].shadowNormalBias"]
            key = np.array(u["directionalShadowMatrix[0]"]).reshape(4,4).T
            vertex_normals = normals[ids] / np.linalg.norm(normals[ids],axis=1)[:,None]
            coord = key @ np.r_[p + bias*(weights @ vertex_normals),1]
            sx,sy = np.floor(coord[:2]*[sm["w"],sm["h"]] + .5).astype(int)-1
            difference = shadow[sy-1:sy+3,sx-1:sx+3] - (coord[2] + u["directionalLightShadows[0].shadowBias"])
            observed = ref[y,x,:3]-gpu[y,x,:3]
            rows.append(dict(i=i, x=int(x), y=int(y), draw=k, face=face, world=p.tolist(), litTaps=int((difference>=0).sum()),
                             nearestThreshold=float(abs(difference).min()), observed=observed.tolist(), prediction=pred.tolist(),
                             residual=float(abs(observed-pred).max())))
    return rows


if __name__ == "__main__":
    r = diagnose(*(Path(p) for p in sys.argv[1:]))
    print(json.dumps(r, indent=2))
    assert len(r)==7 and max(v["residual"] for v in r)<1/1024
