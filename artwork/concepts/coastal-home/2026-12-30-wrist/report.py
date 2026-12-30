from pathlib import Path
from statistics import mean
import csv,json
times=[(0,'catch'),(.2375,'early'),(.475,'middle'),(.7125,'late'),(.95,'finish'),(1.7,'return')]
data={k:json.loads(Path('rows-'+k+'.json').read_text()) for k in ('before','after')}
with Path('wrist.csv').open('w',newline='') as f:
 w=csv.writer(f)
 w.writerow(['avatar','hand','t_sec','drive','phase']+[f'{field}_{k}' for field in ('forearm_pitch_deg','hand_pitch_deg','wrist_pitch_error_deg','3d_bend_deg','lateral_bend_deg','contact_error_mm') for k in data])
 seen=set()
 for a,b in zip(*data.values()):
  assert (a['id'],a['s'],a['t'])==(b['id'],b['s'],b['t'])
  key=(a['id'],a['s'],a['t'])
  if key in seen: continue
  seen.add(key)
  w.writerow([a['id'],a['s'],a['t'],a['d'],dict(times).get(a['t'],'drive' if a['t']<.95 else 'recovery')]+[round(r[field],6) for field in ('pitch','hand','dev','bend','lateral','err') for r in (a,b)])
print('figure / phase                    pitch (old/new)   3D bend (old/new)')
for avatar in dict.fromkeys(r['id'] for r in data['before']):
 rows=[[r for r in v if r['id']==avatar and r['s']=='L'] for v in data.values()]
 for t,phase in times:
  both=[next(r for r in group if r['t']==t) for group in rows]
  fmt=lambda f:'  '.join('%5.1f'%r[f] for r in both)
  print('%-19s%-14s %s        %s'%(avatar,phase,fmt('dev'),fmt('bend')))
 print('3D Max, pitch max, 3D mean (48Hz, inclusive), max target error (mm)')
 for group in rows:
  stroke=group[len(times):]
  assert len(stroke)==121
  print('  '.join('%6.3f'%v for v in [max(r['bend'] for r in group),max(r['dev'] for r in group),mean(r['bend'] for r in stroke),max(r['err'] for r in group)]))
 print()
