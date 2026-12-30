"""Compare only the unobscured part of the real dome. All arrays are raw bottom up."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def visible(root,n,label):
    d=Path(root+"-visible-check")/(label+str(n))
    mask=Path(root+f"-shore-fill/native{n}")
    native=Path(root+f"-visible-gl/native{n}")
    run=read(d/"run.json")
    w,h=640*n,360*n
    assert run["w"]==w and run["h"]==h
    frames=[]
    for i in range(1,7):
        def raw(s,k,t,c):
            name=f"{i}-{k}"
            p=s/name
            if s==d:assert sha(p)==run["hashes"][name]
            return np.fromfile(p,t).reshape(h,w,c)
        before=raw(mask,"gl-id","u1",1)[:,:,0]
        ids=raw(d,"gpu-id","u1",1)[:,:,0]
        assert sha(mask/f"{i}-gl-depth")==sha(d/f"{i}-gpu-depth")==run["hashes"][f"{i}-gpu-depth"]
        area=before==0
        ref=raw(native,"gl-sky","<f4",4)
        got=raw(d,"gpu-light","<f4",4)
        assert np.isfinite(got).all() and np.isfinite(ref).all()
        assert np.array_equal(got[:,:,3],ids) and (ref[:,:,3]==1).all()
        count=int(np.sum(area))
        assert (count==0)==(i==4)
        errors=np.max(np.abs(got[:,:,:3]-ref[:,:,:3]),axis=2)
        errors[~area]=0.
        wrong=int((ids!=np.where(area,15,before)).sum())
        row=dict(i=i,count=count,wrong=wrong,over=int(np.sum(errors>1/1024)),peak=float(errors.max()),
                 mean=float(errors.sum(dtype='f8')/max(1,count)),sky=sha(native/f"{i}-gl-sky"),
                 color=sha(d/f"{i}-gpu-light"),depth=sha(d/f"{i}-gpu-depth"),mask=sha(mask/f"{i}-gl-id"))
        if row["over"]:row['where']=[int(v)for v in np.unravel_index(np.argmax(errors),errors.shape)][::-1]
        if i==6:
            for k in ["sky","color","depth","mask"]:assert row[k]==frames[0][k]
        frames.append(row)
    print(w,label,"samples",sum(r["count"] for r in frames),"over",sum(r["over"] for r in frames),"peak",max(r["peak"] for r in frames))
    return dict(frames=frames,info=run["info"],adapter=run["browser"])

def review(j):
    for n in (2,3):
        item=j[str(n)]
        old,new=item["trial"],item["final"]
        assert sum(r["over"] for r in old["frames"])==(20 if n==2 else 48)
        assert sum(r["count"] for r in old['frames'])==(290990 if n==2 else 654676)
        if n==2:assert sum(r["over"] for r in item["point"]["frames"])==1
        for variant in item.values():
            frames = variant["frames"]
            assert [r["i"] for r in frames] == [1,2,3,4,5,6]
            assert variant["adapter"] == old["adapter"]
            for a,b in zip(old["frames"], frames, strict=True):
                assert all(a[k]==b[k] for k in ["mask","count","sky","depth"])
                assert b["wrong"]==0
            assert all(frames[0][k]==frames[-1][k] for k in ["sky","color","depth","mask"])
        for b in new["frames"]:
            assert b["over"]==0 and b["peak"]<=1/1024
        print(n*640,"sky errors",sum(r["over"]for r in old["frames"]),"to 0")
def plate(root,tag):
    # Paired upper image strips. The matte excludes all opaque surfaces.
    d=Path(root+"-visible-check")
    board=Image.new("RGB",(1444,480),"#E6DDCC")
    for y,i in enumerate([1,2,3,5]):
        ref=np.fromfile(Path(root+f'-visible-gl/native3/{i}-gl-sky'),'<f4').reshape(1080,1920,4)
        raw=np.fromfile(d/(tag+'3')/f'{i}-gpu-light','<f4').reshape(1080,1920,4)
        mask=raw[:,:,3]==15
        for col,arr in enumerate([ref,raw]):
            linear=arr[::-1,:1920,:3][:312]
            pix=np.clip(np.where(linear<.0031308,12.92*linear,1.055*np.maximum(linear,0)**(1/2.4)-.055),0,1)
            frame=np.where(mask[::-1,:,None][:312],np.rint(pix*255),[36,57,67]).astype('uint8')
            board.paste(Image.fromarray(frame).resize((720,117),Image.Resampling.LANCZOS),(col*724,y*121))
    board.save(d/'horizon.webp',lossless=True)
if __name__=='__main__':
    if len(sys.argv)==1:review(read(Path(__file__).with_name('results.json')))
    else:
        root,label=sys.argv[1:3]
        if len(sys.argv)>3:
            result=visible(root,int(sys.argv[3]),label)
            print([v.get('where') for v in result['frames']])
        else:
            j={str(n):{k:visible(root,n,t) for k,t in [('trial','trial'),('final',label)]}for n in (2,3)}
            j["2"]["point"]=visible(root,2,"point")
            review(j)
            plate(root,label)
            (Path(root+"-visible-check")/'results.json').write_text(json.dumps(j,indent=2)+'\n')
