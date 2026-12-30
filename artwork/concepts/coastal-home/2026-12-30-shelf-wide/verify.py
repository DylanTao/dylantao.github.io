"""Cross-check archived evidence, no GPU required."""
from pathlib import Path
import json
folder=Path(__file__).parent
def read(k):return json.loads((folder/(k+'.json')).read_text())
c=read('overlap');s=read('late');g=read('preflight')
assert c['earlier']==c['overlap'] and c['unordered_geometry']
assert c['draw_count']==253 and c['changed_surface_samples']==0
assert all(q['repeat']==0 and q['peak']<=1/1024 for q in c['native'].values())
assert len(g['groups'])==15 and all(t['covered'] for t in g['groups'])
assert g['minimum']==[1152,1280] and g['maximum']==[2047,1791]
assert s['slots']==640*360*4 and s['partial_coverage']==0
assert sum(x['n'] for x in s['materials'].values())==s['checks']['raw']['n']==s['checks']['stored']['n']==811908
assert s['checks']['dark']['n']==s['checks']['lit']['n']==201589
for group in ('materials','checks'):assert all(t['failed']==0 and t['peak']<=1/1024 for t in s[group].values())
for a,b in [('identity','check'),('coverage','again'),('dark','restore'),('lit','repeat')]:
 assert s['output']['shader-'+a+'.bin']==s['output']['shader-'+b+'.bin']
print('Verified geometry, shadow overlap, native repeats and 15-draw score summary.')
