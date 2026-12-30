"""Recompute the numeric checks from the saved 367 input slots on CPU."""
import json,math,subprocess,sys,tempfile
from pathlib import Path
root=Path(__file__).resolve().parent
last=root.parent/'2026-12-30-shelf-last'
if len(sys.argv)>1:last=Path(sys.argv[1])
def compare(a,b):
    if isinstance(a,dict):
        assert set(a)==set(b)
        for k in a:compare(a[k],b[k])
    elif isinstance(a,list):
        assert len(a)==len(b)
        for x,y in zip(a,b):compare(x,y)
    elif isinstance(a,float):
        assert math.isclose(a,b,rel_tol=1e-6,abs_tol=5e-14),(a,b)
    else:assert a==b,(a,b)
with tempfile.TemporaryDirectory() as temp:
    base=Path(temp)
    (base/'slots.json').write_bytes((root/'slots.json').read_bytes())
    (base/'wood.json').write_bytes((last/'wood.json').read_bytes())
    items=json.loads((base/'slots.json').read_text())
    control=json.loads((base/'wood.json').read_text())
    assert items['gl']==control['diagnostic_glsl'] and items['wg']==control['diagnostic_wgsl']
    for script,args in [('quadrature.py',[base/'slots.json',base/'reference.json']),('compare.py',[base])]:
        subprocess.run([sys.executable,root/script,*args],check=True,stdout=subprocess.DEVNULL)
    compare(json.loads((base/'comparison.json').read_text()),json.loads((root/'comparison.json').read_text()))
print("367 slots. Original GL and WG errors preserved. Float32 cross-product form passes the line contribution test.")
