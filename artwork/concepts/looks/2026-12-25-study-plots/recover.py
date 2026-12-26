"""Recover the drawn profile, never observations, from 9 arXiv:2502.09867v2 plots.
Run from a directory with figN.png and the archived checksums in figures.json.
Requires numpy, Pillow, scipy. Coordinates are zero-based PNG pixel centers.
"""
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator

F = json.loads(Path("figures.json").read_text())
G = ["baseline", "designweaver"]
# Figure, display domain, x positions splitting panels, measured horizontal
# grid/tick positions y and values. Fig 17 has no grid so use the two endpoint
# centers of its printed 1..7 rating swarms with transverse spacing 74.16px.
V = {
    "words":   (7, [0,80], [258,645], [15,73,130,188,246,304,361,419,477], range(80,-1,-10)),
    "terms":   (9, [0,40], [258,645], [15,73,130,188,246,304,361,419,477], range(40,-1,-5)),
    "total":   (10,[0,80], [258,645], [15,73,130,188,246,304,361,419,477], range(80,-1,-10)),
    "beyond":  (11,[0,60], [291,742], [75,168,261,354,447,540], [50,40,30,20,10,0]),
    "common":  (12,[0,16], [291,742], [17,82,148,213,278,344,409,475,540], range(16,-1,-2)),
    "novelty": (17,[1,7],  [288,762],  [47,121,195,269,343,418,492],range(7,0,-1)),
    "brief":   (17,[1,7],  [1269,1743],[47,121,195,269,343,418,492],range(7,0,-1)),
}
# Colored line calibration from horizontal tick-label centers and printed zero.
K = {
    "image":  (14,[.75,1], [150.5,257,364,471,578,685.5,791.5,898.5],[.80,.82,.84,.86,.88,.90,.92,.94]),
    "prompt": (15,[.75,1], [169.5,366,562.5,759.5,956],[.80,.85,.90,.95,1]),
    "edit":   (16,[0,360], [177,302,427,551.5,676.5,803,928],[50,100,150,200,250,300,350]),
}

def png(n):
    name=f"fig{n}.png"
    assert sha256(Path(name).read_bytes()).hexdigest()==F[name]["sha256"]
    return np.array(Image.open(name).convert("RGB"),dtype=np.int16)

def half_width(a,center,idx):
    # Isolate a panel and find both *outer* edges of its contiguous colored fill.
    # Interior dots/boxes do not change them. Text, ticks, grid and frame are gray.
    panel=a[:,center-195:center+195]
    c=panel[:,:,2]-panel[:,:,0]
    fill=c>32 if idx==0 else c< -50
    rows=np.flatnonzero(fill.sum(axis=1)>8)
    assert np.diff(rows).max()==1
    left=fill[rows].argmax(axis=1)
    right=fill.shape[1]-1-fill[rows,::-1].argmax(axis=1)
    # Locate the midpoint of the dark gray stroke immediately outside each edge.
    # Gray plot line is RGB(115,115,115), the light grid is RGB(204,204,204).
    stroke=(panel.min(axis=-1)>=90)&(panel.max(axis=-1)<=158)
    edges=[]
    for s,x in [(-1,left),(1,right)]:
        search=x[:,None]+s*np.arange(1,8)
        # A dark dot beyond the edge can only affect rows near the end caps.
        search=np.clip(search,0,panel.shape[1]-1)
        keep=stroke[rows[:,None],search]
        assert keep.sum(axis=1).min()>=1
        edges.append((search*keep).sum(axis=1)/keep.sum(axis=1))
    centers=(edges[1]+edges[0])/2
    widths=(edges[1]-edges[0])/2
    # End caps are horizontal gray strokes. Use the two cap row centers for
    # the shown extent and the adjacent visible fill widths for their endpoints.
    cap=[]
    for y in [rows[0],rows[-1]]:
        neighborhood=np.arange(y-4,y+5)
        counts=stroke[neighborhood].sum(axis=1)
        keep=counts>counts.max()*.6
        assert np.count_nonzero(keep) in range(1,5)
        cap.append(np.mean(neighborhood[keep]))
    source=rows.astype(float)
    source[0],source[-1]=cap
    assert np.all(np.diff(source)>0)
    return source[::-1], widths[::-1], {
      "center_drift_max_px":float(np.max(abs(centers-np.median(centers)))),
      "cap_centers_y":cap, "detected_rows":len(rows),
    }

def colored_line(a,idx):
    target=[[31,119,180],[255,127,14]][idx]
    # Source colors are more saturated than the translucent bars. Only sample
    # near the opaque line, rejecting the legend, bars, labels and gray axes.
    dist=np.linalg.norm(a-target,axis=2)
    y,x=np.where(dist<63)
    xs=np.unique(x)
    gap=np.diff(xs)-1
    assert gap.max()<=2
    assert np.all((y>60)&(y<533))
    # Mean center of the high-chroma core of each vertical slice. Leave
    # occluded columns absent and bridge them only in the display path.
    ys=np.bincount(x,weights=y)[xs]/np.bincount(x)[xs]
    assert np.all(np.abs(np.diff(ys)/np.diff(xs))<6)
    return xs,533-ys,{"missing_columns_at_crossing":int(gap.sum()),"largest_gap_px":int(gap.max()),"source_zero_y":533}

def num(x):
    return f"{x:.1f}".rstrip("0").rstrip(".")

def point(x,y):
    return f"{num(x)} {num(y)}"

def svg(src,amp,domain,transform):
    data=np.polyval(transform,src)
    vx=(data-domain[0])*400/(domain[1]-domain[0])
    assert vx.min()>-1 and vx.max()<401
    vx=np.clip(vx,0,400)
    vy=60*(1-amp/np.max(amp))
    # Actual samples, including the peak. Piecewise monotone cubic interpolation
    # only joins existing profile points. It cannot create additional peaks.
    # Add a sample where the current curve is furthest from the source.
    # Keep the actual peak. Fewer control points reduce the inline SVG cost.
    index=np.unique([0, int(vy.argmin()), len(src)-1])
    while True:
        errors = np.abs(PchipInterpolator(vx[index],vy[index])(vx)-vy)
        if errors.max() < .70:
            break
        index = np.sort(np.append(index, np.argmax(errors)))
    xx,yy=vx[index],vy[index]
    curve=PchipInterpolator(xx,yy)
    slope=curve.derivative()(xx)
    d=f"M{point(xx[0],60)}L{point(xx[0],yy[0])}"
    for i,h in enumerate(np.diff(xx)/3):
        c1=point(xx[i]+h,yy[i]+slope[i]*h)
        c2=point(xx[i+1]-h,yy[i+1]-slope[i+1]*h)
        d+=f"C{c1} {c2} {point(xx[i+1],yy[i+1])}"
    d+=f"L{point(xx[-1],60)}Z"
    # Check the written path, including rounding to 0.1 SVG units. The x
    # parameters on each segment increase monotonically.
    from re import findall
    xy = np.array([float(n) for n in findall(r"-?\d+(?:\.\d+)?", d)]).reshape(-1,2)[1:-1]
    t = np.linspace(0, 1, 1025)
    b = np.stack([(1-t)**3, 3*t*(1-t)**2, 3*t**2*(1-t), t**3], axis=1)
    drawn = np.vstack([b @ xy[i:i+4] for i in range(0, len(xy)-1, 3)])
    assert np.diff(drawn[:,0]).min() >= 0
    residual = np.abs(np.interp(vx,drawn[:,0],drawn[:,1])-vy)
    assert residual.max() < 1.0
    check={"data_extent_approx":[float(data[0]),float(data[-1])],"peak_at_approx":float(data[vy.argmin()]),
      "peak_source_px":float(amp.max()),"retained_samples":len(index),"max_abs_y_residual_viewbox":float(residual.max()),
      "rms_y_residual_viewbox":float(np.mean(residual**2)**.5)}
    # Full fidelity numbers from the rendered artwork, including pre-normalization amplitude.
    full=np.stack([src,data,amp,vx,vy],axis=1).round(6).tolist()
    return d,full,check

def recover():
    paths,report,profile={},{},{}
    for key in list(V)+list(K):
        if key in V:
            n,domain,centers,ticks,values=V[key]
            kind="violin half-width"
        else:
            n,domain,ticks,values=K[key]
            kind="colored density line"
        a=png(n)
        transform=np.polyfit(ticks,list(values),1)
        calibration_error=float(max(abs((np.polyval(transform,ticks)-list(values))/transform[0])))
        paths[key]={"figure":n,"domain":domain}
        profile[key]={"profile":kind,"columns":["source_axis_px","value_approx","amplitude_px","svg_x","svg_y"]}
        report[key]={"source":F[f"fig{n}.png"]["requested"],"sha256":F[f"fig{n}.png"]["sha256"],
          "axis_px":ticks,"axis_values":list(values),"axis_slope":float(transform[0]),"axis_intercept":float(transform[1]),
          "axis_fit_max_residual_px":calibration_error,
          "nominal_axis_resolution_2px":abs(float(transform[0]))*2}
        for i,group in enumerate(G):
            if key in V:
                src,amp,check=half_width(a,centers[i],i)
            else:
                src,amp,check=colored_line(a,i)
            path,full,stats=svg(src,amp,domain,transform)
            paths[key][group]=path
            profile[key][group]=full
            report[key][group]={**check,**stats}
            print(key,group,check,"extents",np.round(stats["data_extent_approx"],4),"max error",round(stats["max_abs_y_residual_viewbox"],3))
    for name,data in [("shapes",paths),("quality",report),("profiles",profile)]:
        Path(name+".json").write_text(json.dumps(data,indent=2 if name!="profiles" else None))
if __name__=="__main__":
    recover()
