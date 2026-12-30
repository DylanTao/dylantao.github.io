"""Geometric support check and secondary line-light control for a box diffuser."""
import numpy as np

def other_line(frame, lamp, vertices, visible):
    u = frame["surface"]["values"]
    assert np.array_equal(np.array(u["modelMatrix"]).reshape(4, 4), np.eye(4))
    lo, hi = vertices.min(0), vertices.max(0)
    regions = []
    for i, (origin, axis, lower, upper) in enumerate(zip(
        u["slfRegionFrame[0]"], u["slfRegionAxis[0]"], u["slfRegionMin[0]"], u["slfRegionMax[0]"]
    )):
        v = vertices
        if axis[2] > 0.5:
            d = vertices - origin[:3]
            t = d[:, [0, 2]] @ axis[:2] * axis[3]
            v = np.column_stack(((d[:, 0] * axis[1] - d[:, 2] * axis[0]) * axis[3], d[:, 1] - origin[3] * t, t))
        if (v.min(0) <= np.array(upper) + 0.25).all() and (v.max(0) >= np.array(lower) - 0.25).all():
            regions.append(i)
    print("supported probe regions", regions)
    region, = regions
    assert u["slfRegionAxis[0]"][region][2] < .5
    low = np.array(u["slfRegionMin[0]"][region])
    high = np.array(u["slfRegionMax[0]"][region])
    bounds = np.clip((np.stack((lo, hi)) - low) / (high - low) * 2 - .5, 0., 1.)
    print("cage coord bounds", bounds)
    corners = [8*region+k for k in range(8) if all(
        bounds[1,i] > 0 if k & (1 << i) else bounds[0,i] < 1 for i in range(3)
    )]
    print("candidates before visibility or relocation", corners)
    for family in ["Line", "Point"]:
        lamps = []
        for i, (color, lower, upper) in enumerate(zip(*[u[f"install{family}{field}[0]"] for field in ["Color", "Min", "Max"]])):
            if sum(color[:3]) > 0 and (lo <= np.array(upper) + .05001).all() and (hi >= np.array(lower[:3]) - .05001).all():
                lamps.append(i)
        print("supported", family, lamps)
        if family == "Line":
            lines = lamps
    assert len(lines) == 3
    secondary = [i for i in lines if abs(u["installLineA[0]"][i][1] - 4.205) > 0.001]

    w, h = frame["w"], frame["h"]
    view = np.array(frame["draws"][lamp]["view"]).reshape(4, 4).T
    proj = np.array(frame["projCam"]).reshape(4, 4).T
    origin = np.linalg.inv(view)[:3, 3]
    pixel, q = np.where(visible)

    def ray(dx, dy):
        x = (pixel % w + dx) * 2 / w - 1
        y = (pixel // w + dy) * 2 / h - 1
        p = np.column_stack((x, y, np.zeros_like(x), np.ones_like(x))) @ np.linalg.inv(proj @ view).T
        return p[:, :3] / p[:, 3:] - origin

    # Standard D3D 4x locations. Native GL readback orientation is already restored.
    d = ray(np.array([3, 7, 1, 5])[q] / 8, np.array([1, 3, 5, 7])[q] / 8)
    entry = np.minimum((lo - origin)/d, (hi - origin)/d)
    exits = np.maximum((lo - origin)/d, (hi - origin)/d)
    print("outside analytic sample box", (entry.max(1) > exits.min(1)).sum())
    axis = np.argmax(entry, 1)
    normal = -np.sign(d) * np.eye(3)[axis]
    center = ray(.5, .5)
    t = np.minimum((lo - origin)/center, (hi - origin)/center)[np.arange(len(axis)), axis]
    points = origin + center * t[:, None]
    extra_total = np.zeros_like(points)
    for i in secondary:
        assert u["installLineMin[0]"][i][3] == 0
        lower, upper = np.array(u["installLineMin[0]"][i][:3]), np.array(u["installLineMax[0]"][i])
        on = ((points >= lower - .05001) & (points <= upper + .05001)).all(1)
        a, b = np.array(u["installLineA[0]"][i]), np.array(u["installLineB[0]"][i])
        # Independent Gauss-Legendre integral of the clipped Lambert term.
        def integrate(count):
            samples, weights = np.polynomial.legendre.leggauss(count)
            total = np.zeros_like(t)
            for s, weight in zip(samples, weights):
                v = a + (b-a)*(.5*s+.5) - points
                total += weight * np.maximum(0.,(v*normal).sum(1)) / np.linalg.norm(v, axis=1)**3
            rgb = np.array(u["installLineColor[0]"][i]) * u["diffuse"] / np.pi
            return (total * on * np.linalg.norm(b-a)/2)[:, None] * rgb
        extra = integrate(128)
        print("secondary range and quadrature change", extra.min(axis=0), extra.max(axis=0), abs(extra-integrate(64)).max())
        extra_total += extra
    result = np.zeros((*visible.shape, 3))
    result[visible] = extra_total
    return result
