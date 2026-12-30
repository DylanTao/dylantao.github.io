"""Colour-code the full probe population against the frozen linear tolerance."""
from pathlib import Path
import sys
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import Patch

root=Path(sys.argv[1])
def read(name,cols):
    return np.fromfile(root/f"0-{name}.bin","<f4").reshape(-1,cols)
f=read("fields",40)
id,x,y=f[:,0].astype(int),f[:,1],f[:,2]
wg=read("replayboth",12)[:,:4]
fig,ax=plt.subplots(1,2,figsize=(10,2.8))
fig.subplots_adjust(left=.018,right=.985,top=.78,bottom=.2,wspace=.06)
for panel,title,values in zip(ax,["Global probe","Probe limited to the main draw"],[read("pilot",4),f[:,32:36]]):
    error=np.abs(values-wg).max(axis=1)
    mask=error>1/1024
    panel.set_title(f"{title}    {mask.sum():,} misses",fontsize=11,loc="left",pad=9)
    panel.set_facecolor("#142734")
    panel.scatter(x,y,c=np.where(mask,"#ff985c","#9bdfc6"),s=1.8,lw=0,marker="s")
    panel.set_xlim(x.min()-14,x.max()+14)
    panel.set_ylim(y.min()-14,y.max()+14)
    panel.set_xticks([]);panel.set_yticks([])
    for spine in panel.spines.values():spine.set_visible(False)
legend=[Patch(color=c,label=t) for c,t in zip(["#9bdfc6","#ff985c"],["Within 1/1024","Above 1/1024"])]
fig.legend(handles=legend,ncol=2,frameon=False,loc="lower center",fontsize=10)
fig.savefig(root/"crop.png",dpi=145)
