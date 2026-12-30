"""CPU-only probe calculation with the prior controls and immutable raw capture."""
import json
import numpy as np
import sys
import csv
from pathlib import Path

root = Path(sys.argv[2])
snapshot = json.loads(Path(sys.argv[3]).read_text())
# Use prior controls, visibility, camera and illumination code without writing to prior data.
source = (root / 'score.py').read_text().replace('with (p / "materials.csv")', 'with Path("materials.csv")')
exec(source[:source.index('from support import')])
support = (root / 'support.py').read_text()
assert '    return result' in support
exec(support.replace('    return result', '    return result, points, normal, origin'))
secondary, pos, normal, eye = other_line(frame, lamp, read("xyz"+str(draw[lamp]["id"])).reshape(-1,3), visible)
u = frame['surface']['values']
assert u['slfReady'] == 1
low = np.array(u["slfRegionMin[0]"][10])
high = np.array(u["slfRegionMax[0]"][10])
f = np.clip(2*(pos-low)/(high-low)-.5,0.,1.)
assert np.all(f[:,1:] == 1)
assert np.all((pos >= low) & (pos <= high))

def moment(probe, direction):
    data = np.array(probe["moments"]).reshape(8,8,4)
    octa = direction / abs(direction).sum(1, keepdims=True)
    xy = octa[:,:2].copy()
    low = octa[:,2] < 0
    xy[low] = (1-abs(xy[low,::-1]))*np.where(xy[low]<0,-1.,1.)
    cell = (xy+1)*4-.5
    base = np.floor(cell).astype(int)
    frac = cell-base
    result = np.zeros((len(direction),2))
    for i in range(4):
        x,y = (base + [i&1,i>>1]).T.copy()
        for a,b in [(x,y),(y,x)]:
            off = (a<0)|(a>=8)
            a[off] = np.where(a[off]<0,-a[off]-1,15-a[off])
            b[off] = 7-b[off]
        weights = np.where(np.array([i&1,i>>1]),frac,1-frac).prod(1)
        result += weights[:,None]*data[y,x,:2]
    return result.T

# Rule out every standard local light at the same face centers.
world = np.linalg.inv(np.reshape(u["viewMatrix"],(4,4)).T)
for light in [f"pointLights[{k}]" for k in range(7)] + ["spotLights[0]"]:
    center = (world @ np.r_[u[light+".position"],1])[:3]
    margin = np.linalg.norm(pos-center,axis=1).min()-u[light+".distance"]
    assert margin > 0 and u[light+".distance"] > 0
    print(light, "minimum distance beyond cutoff", margin)
sun = (world @ np.r_[u["directionalLights[0].direction"],0])[:3]
print("front-facing sun samples before shadows",int(np.count_nonzero(normal @ sun > 0)))
weights = []
brightness = []
for probe in snapshot['probes']:
    point = np.array(probe['position'], dtype='f4')
    delta = pos + .035*normal - point
    distance = np.linalg.norm(delta,axis=1)
    direction = delta/distance[:,None]
    mean,m2 = moment(probe,direction)
    variance = np.maximum(.0001,m2-mean**2)
    vis = variance/(variance+np.maximum(0.,distance-mean)**2)
    facing = np.maximum(.05, .5*(1.-(normal*direction).sum(1)))
    coeff = np.array(probe['v']).reshape(4,3)
    e = np.maximum(0.,coeff[0] + normal@coeff[1:])
    w = (f[:,0] if probe['p']==87 else 1-f[:,0])*vis**3*facing**2
    weights.append(w)
    brightness.append(e)
raw = np.stack(weights)
blend = raw/np.maximum(1e-6,raw.sum(0))
irradiance = (blend[:,:,None]*np.stack(brightness)).sum(0)
print("weight floor", (raw.sum(0)<1e-6).sum())
for i,p0 in enumerate(snapshot['probes']):
    print("probe",p0["p"],"nonzero",np.count_nonzero(blend[i]),"share",blend[i].min(),blend[i].mean(),blend[i].max(),"held off",p0["zeros"])
# Three MeshStandard dielectric BRDF. Single-scattered environment radiance
# is independent of the diffuse probe and is intentionally still absent.
view = eye-pos
view /= np.linalg.norm(view,axis=1,keepdims=True)
ndotv = np.clip((normal*view).sum(1),0.,1.)
r = np.array([-1,-.0275,-.572,.022])*u["roughness"]+[1,.0425,1.04,-.04]
a = np.minimum(r[0]**2,2**(-9.28*ndotv))*r[0]+r[1]
fa,fb = -1.04*a+r[2],1.04*a+r[3]
single = .04*fa+fb
ems = 1.-fa-fb
favg = .04+.96*.047619
multi = single * favg * ems / (1.-ems*favg)
diffuse = np.array(u['diffuse'])*(1-single-multi)[:,None]
probe_energy = (diffuse+multi[:,None])*irradiance/np.pi
print("indirect ranges",probe_energy.min(0),probe_energy.max(0))
direct = 4*np.stack([vec("lineDirect"+str(i)) for i in range(3)],axis=-1)+secondary
lit = direct.copy()
lit[visible] += probe_energy
rows = []
def test(label,pred,expected):
    err = abs(pred-expected).max(-1)
    assert np.isfinite(err).all()
    rows.append([label,len(err),int((err>gate).sum()),float(err.mean()),float(err.max())])
    print(*rows[-1])
for name,pred in [('lines',direct),('lines_probes',lit)]:
    test(name+'_samples',pred[visible],dark[visible])
    full = visible.all(1)
    test(name+'_full_pixels',pred[full].mean(1),vec('blackOpaqueMip0')[full,:3])
    test(name+'_strip_only',pred[strip].mean(1),(dark*visible[:,:,None])[strip].mean(1))
with open('probe-errors.csv','w',newline='') as out:
    w = csv.writer(out,lineterminator='\n')
    w.writerow(['test','samples','over_1_1024','mean_rgb_max','peak_rgb_max'])
    w.writerows(rows)
if '--strict' in sys.argv and any(r[2] for r in rows[3:]):
    raise SystemExit('Still misses the 1/1024 bound.')
