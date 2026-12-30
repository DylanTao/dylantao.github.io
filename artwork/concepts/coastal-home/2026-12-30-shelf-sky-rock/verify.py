"""Check the two snapshots without rerendering."""
from pathlib import Path
import json
p=Path(__file__).parent
a,b=[json.loads((p/(name+'.json')).read_text()) for name in ('work','late')]
assert a['sources']==b['sources'] and a['slots']==b['slots']==921600
assert a['output']['shader-coverage.bin']==b['output']['shader-coverage.bin']
assert a['output']['shader-identity.bin']==b['output']['shader-identity.bin']
assert len(a['intensity'])==6 and set(a['intensity'].values())=={1}
for r in (a,b):
 c=r['checks']
 assert c['retained']['n']==660542 and c['retained']['failed']==0
 assert c['raw']['n']==c['stored']['n']==750743
 assert c['dark']['n']==c['lit']['n']==186392
 assert r['old_complete']==164072
 assert c['raw']['n']+r['partial_coverage']==r['full_input_upper_bound']['slots']
 assert r['output']['shader-dark.bin']==r['output']['shader-restore.bin']
 assert r['output']['shader-lit.bin']==r['output']['shader-repeat.bin']
 assert r['baseline']['failed']==83639
assert a['checks']['raw']['failed']==222 and a['checks']['dark']['failed']==61
assert all(c['peak']<=1/1024 and c['failed']==0 for c in b['checks'].values())
print('Original failures retained. Both candidates used the same slots. Delayed masking passes.')
