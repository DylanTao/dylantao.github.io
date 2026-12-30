import csv,json,math,statistics
from pathlib import Path
def save(name,rows):
 with (target/name).open('w',newline='') as out:
  w=csv.writer(out,lineterminator='\n')
  w.writerows(rows)
def read(f):return json.loads(f.read_text())
def check(raw,target):
 exact=[['canvas','view','draws','draws_saved','triangles_saved','control_color','control_depth','color_pixels','depth_pixels']]
 for group,n in [('check',9),('angles',31)]:
  paths=list((raw/group).glob('cuts-*.json'))
  summary=read(raw/group/'report.json')
  assert len(paths)==n and not summary['errors'] and all('warning X4000:' in s and 'ERROR' not in s for s in summary['warnings']),(group,summary['errors'],summary['warnings'])
  for f in sorted(paths):
   a=read(f);new,control,repeat=a['results']; old=a['counts']
   assert new['limit']==1 and control['limit']>1 and repeat['limit']==0
   assert control['changed']>0 and control['depthPixels']>0
   assert not any(r[k] for r in [new,repeat] for k in ('changed','depthPixels'))
   exact.append([a['canvas'][0],f.stem[5:],old['draws'],old['draws']-new['draws'],old['triangles']-new['triangles'],control['changed'],control['depthPixels'],new['changed'],new['depthPixels']])
 save('pixels.csv',exact)
 timed=[['run','view','cpu_old','cpu_new','gpu_old','gpu_new','p95_old','p95_new','gpu_saved_per_block_median','blocks_won']]
 for g in ('cost1','cost2'):
  for v in ['outside','lagoon','shore']:
   j=read(raw/g/('pass-'+v+'.json'))
   s=j['samples'][16:]
   assert len(s)==128 and all(x['gpu']>0 for x in s)
   def series(key,b,group=s):return [x[key] for x in group if x['trim']==b]
   def pair(key,q):
    return [round(sorted(series(key,b))[q],3) for b in [False,True]]
   def delta(chunk):
    return statistics.mean(series('gpu',False,chunk))-statistics.mean(series('gpu',True,chunk))
   diffs=[delta(s[t:t+4]) for t in range(0,128,4)]
   timed.append([g,v,*pair('cpu',32),*pair('gpu',32),*pair('gpu',60),round(statistics.median(diffs),3),sum(d>0 for d in diffs)])
 save('time.csv',timed)
 print(*timed,sep='\n')

if __name__=="__main__":
 import sys
 target=Path(sys.argv[1])
 check(target,target)
