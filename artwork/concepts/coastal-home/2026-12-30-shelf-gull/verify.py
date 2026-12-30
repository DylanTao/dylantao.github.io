"""Offline consistency of the retained failure. Does not replay the GPU."""
from pathlib import Path
import json
root=Path(__file__).parent
r=json.loads((root/'normal.json').read_text())
s=r['checks']
assert r['slots']==640*360*4 and s['fifteen']['n']==811908 and s['fifteen']['failed']==0
assert s['raw']['n']==s['fifteen']['n']+sum(r['new'][k]['total'] for k in ['gull166','gull167'])
assert r['complete']==s['dark']['n']==s['lit']['n']==205592
assert all(s[k]['failed']==1 and s[k]['peak']>1/1024 for k in ('dark','lit','stored','raw'))
assert len(r['residual'])==1
v=r['residual'][0]
e=[max(abs(g-n) for g,n in zip(a,b)) for a,b in zip(v['gpu'],v['native'])]
assert e.index(max(e))==v['slot'] and max(e)==s['raw']['peak']
assert len(r['order'])==6 and r['order']['plain']['failed']==970
assert all(t['failed']==1 and t['peak']==max(e) for k,t in r['order'].items() if k!='plain')
g=json.loads((root/'preflight.json').read_text())['groups']
assert len(g)==17 and all(a['covered'] for a in g)
print('Recorded failure confirmed.')
