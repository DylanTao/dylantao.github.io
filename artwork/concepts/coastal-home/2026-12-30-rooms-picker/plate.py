"""Check actual browser requests and keep both reopen states."""
from pathlib import Path
import json
import sys
from PIL import Image
def verify(d):
    first=d["old"]
    assert len(first["hidden"])==len(set(first["hidden"]))==7
    for key,r in d.items():
        assert not r["errors"] and r["expanded"]=="true"
        assert len(r["open"])==7 and set(r["open"])==set(first["hidden"])
        if key!="old":assert r['hidden']==['realistic.webp']
        print(key,r["mode"],len(r["hidden"]),len(r["open"]))
def collect(p):
    d={k:json.loads((p/k/'result.json').read_bytes())for k in ['old','new-escape','new-outside','new-summary']}
    verify(d)
    (p/'visits.json').write_text(json.dumps(d,indent=2)+'\n')
    out=Image.new('RGB',(1104,1124),'#d6d1c7')
    for i,k in enumerate(d):
        im=Image.open(p/k/'open.png').convert('RGB')
        assert im.size==(1360,900)
        out.paste(im.crop((720,244,1360,894)).resize((550,560),Image.Resampling.LANCZOS),(554*(i%2),564*(i//2)))
    out.save(p/'rooms.webp',quality=92)
if __name__=='__main__':
    if len(sys.argv)==2:collect(Path(sys.argv[1]))
    else: verify(json.loads(Path(__file__).with_name("visits.json").read_bytes()))
