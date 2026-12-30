"""Rebuild Three PMREM filtering and packed SOFT-PCF using independently captured input textures."""
import base64
import csv
import sys
from pathlib import Path

import numpy as np

probe = Path(sys.argv[4])
verify=(probe / "verify.py").read_text().split("rows = []")[0]
support_code=(Path(sys.argv[2]) / "support.py").read_text()
face=4*np.fromfile(Path(sys.argv[1])/"0-face.bin","<f4").reshape(-1,4)
if "--faces" in sys.argv:
    support_code=support_code.replace("    center = ray(.5, .5)", """    ids = face[visible]
    flipped = ids > 4
    orientation = ids-10*flipped
    axis = np.abs(orientation).astype(int)-1
    normal = np.sign(orientation)[:,None]*np.eye(3)[axis]
    center = ray(.5, .5)""").replace("    points = origin + center", """    back = np.maximum((lo-origin)/center,(hi-origin)/center)[np.arange(len(axis)),axis]
    t = np.where(flipped,back,t)
    points = origin + center""")
    verify=verify.replace("support = (root / 'support.py').read_text()", "support = support_code")
if "--precise" in sys.argv:
    verify=verify.replace("lit = direct.copy()", """term = vec("coarse")+vec("fine")
scale = np.array(u["installLineColor[0]"][17])*u["diffuse"]/np.pi
direct = term[:,:,None]*scale+secondary
lit = direct.copy()""")
exec(verify)

def texture(image, dtype):
    a = np.frombuffer(base64.b64decode(image['bytes']), dtype=dtype).reshape(image['height'],image['width'],4)
    assert np.isfinite(a).all()
    return a

prefilter = texture(s['pmrem'],'<f4')
shadow = texture(s['shadow'],'u1')
assert prefilter.shape == (1024,768,4)
assert np.float32(u["roughness"]) == np.float32(.4)
assert np.allclose(np.array(u["envMapRotation"]).reshape(3,3),np.eye(3))
assert '#define SHADOWMAP_TYPE_PCF_SOFT' in max(s['shaders'],key=len)
# Packed 3x2 faces for the roughness-0.4 tile, mip level 2.
reflected = (2*ndotv[:,None]*normal-view)*(1-u['roughness']**2)+normal*u['roughness']**2
def environment(d):
    x,y,z = d.T
    ax,ay,az = abs(d).T
    axis = np.where(ax>az,np.where(ax>ay,0,1),np.where(az>ay,2,1))
    face = axis+3*(d[np.arange(len(d)),axis]<0)
    uv = np.stack((np.choose(face,[z,-x,-x,-z,-x,x]),np.choose(face,[y,-z,y,y,z,y])),axis=1)
    uv = .5*(uv/abs(d).max(axis=1,keepdims=True)+1.)
    cell = uv*14+1+np.stack([16*(face%3)+2*48,16*(face//3)+4*(256-16)],1)-.5
    base = np.floor(cell).astype(int)
    delta = cell-base
    color = np.zeros_like(d)
    for i in range(4):
        off = [i&1,i>>1]
        x,y = (base+off).T
        weight = np.where(off,delta,1-delta).prod(axis=1)
        color += weight[:,None]*prefilter[y,x,:3]
    print("faces",np.unique(face,return_counts=True))
    return color
env = environment(reflected)*single[:,None]*u["envMapIntensity"]
# Directional shadows. Evaluate the 4x4 kernel at the authored normal-biased position.
def visibility():
    bias = u["directionalLightShadows[0].shadowBias"]
    offset = u["directionalLightShadows[0].shadowNormalBias"]
    size = u["directionalLightShadows[0].shadowMapSize"]
    inv = np.reshape(u["directionalShadowMatrix[0]"],(4,4))
    q = np.column_stack((pos+offset*normal,np.ones(len(pos))))@inv
    cell = q[:,:2]/q[:,3:]*size+.5
    comp = q[:,2]/q[:,3]+bias
    base = np.floor(cell).astype(int)
    delta = cell-base
    weights = np.stack((1-delta,np.ones_like(delta),np.ones_like(delta),delta))
    result = np.zeros(len(pos))
    minimum = np.full(len(pos),np.inf)
    for i in range(4):
        for j in range(4):
            x,y = (base + [i-2-s['shadow']['x'],j-2-s['shadow']['y']]).T
            assert x.min()>=0 and y.min()>=0 and x.max()<shadow.shape[1] and y.max()<shadow.shape[0]
            z = shadow[y,x] @ np.array([256.**(-k) for k in (4,3,2,1)])
            minimum = np.minimum(minimum,abs(z-comp))
            result += weights[i,:,0]*weights[j,:,1]*(comp<=z)
    print("closest PCF comparison",minimum.min())
    return result/9.
vis = visibility()
sun /= np.linalg.norm(sun)
half = view+sun
half /= np.linalg.norm(half,axis=1,keepdims=True)
dot = lambda a,b: np.clip((a*b).sum(1),0.,1.)
nl,nh,vh = dot(normal,sun),dot(normal,half),dot(view,half)
F = .04+.96*np.exp2((-5.55473*vh-6.98316)*vh)
aa = u["roughness"]**4
lam = lambda cosine: np.sqrt(aa+(1-aa)*cosine**2)
V = .5/np.maximum(nl*lam(ndotv)+ndotv*lam(nl),1e-6)
D = aa / (np.pi*(1+nh**2*(aa-1))**2)
sunlight = (vis*nl)[:,None]*u["directionalLights[0].color"]*(np.array(u["diffuse"])/np.pi+(F*V*D)[:,None])
print("lit fraction, front and unshadowed",vis.min(),vis.max(),np.sum(vis*nl>0))
print("environment extent",env.min(0),env.max(0))
print("sun extent",sunlight.min(0),sunlight.max(0))
rows = []
def check(label,a,b):
    err = np.max(abs(a-b),axis=-1)
    assert np.isfinite(err).all()
    rows.append([label,err.size,int(np.sum(err>gate)),float(err.mean()),float(err.max())])
    print(*rows[-1])
for mode, extra in {"probes":0, "probes_env":env,"probes_env_sun":env+sunlight}.items():
    pred=lit.copy()
    pred[visible]+=extra
    check(mode+"_samples",pred[visible],dark[visible])
    full=visible.all(1)
    check(mode+"_full",pred[full].mean(1),vec("blackOpaqueMip0")[full,:3])
    check(mode+"_strip",pred[strip].mean(1),(dark*visible[:,:,None])[strip].mean(1))
    for i in range(3):
        mask=(normal[:,i]!=0)
        if mask.any():check(mode+"_axis"+str(i),pred[visible][mask],dark[visible][mask])
def truncate16(x):
    a=x.astype('f2')
    return np.where(a>x,np.nextafter(a,np.float16(-np.inf)),a).astype('f4')
def resolve(x):
    return x.mean(axis=1).astype('f2').astype('f4')
darkControl = vec("blackOpaqueMip0")[:,:3]
litControl = vec("bothOpaqueMip0")[:,:3]
check("prior_unlit_resolve_full",resolve(stored[full]),darkControl[full])
check("prior_unlit_resolve_everywhere",resolve(stored),darkControl)
check("candidate_store_samples",truncate16(pred[visible]),stored[visible])
check("candidate_unlit_full",resolve(truncate16(pred[full])),darkControl[full])
check("candidate_lit_full",resolve(truncate16(pred[full]+np.array(u["emissive"]))),litControl[full])
with open("sky.csv","w",newline="") as out:
    w=csv.writer(out,lineterminator="\n")
    w.writerow(["test","count","above_1_1024","mean","max"])
    w.writerows(rows)
# Save independent samples for a future real hardware 4x resolve.
np.save("candidate.npy",pred[visible].astype("<f4"))
if "--strict" in sys.argv and any(r[2] for r in rows if r[0].startswith(("probes_env_sun", "prior_unlit", "candidate_"))):
    raise SystemExit("Full independent result still above 1/1024.")
