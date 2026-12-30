"""Inspect issued result counts without the original browser captures."""
from pathlib import Path
import json,sys
p=Path(__file__).parent
r=json.loads((p/'result.json').read_text())
a=json.loads((p/'gap.json').read_text())
assert r['slots']==921600 and r['prior_slots']+a['missing_slots']==921600 and r['prior_pixels']+a['incomplete_pixels']==230400
extra=sum(v['sample']['n'] for v in r['new'].values())
assert extra+r['prior_slots']==r['checks']['raw']['n']==r['checks']['stored']['n']
assert sum(v['total'] for v in r['new'].values())==extra+r['partial_coverage']
assert all(v['sample']['n']==v['stored']['n'] for v in r['new'].values())
assert r['checks']['dark']['n']==r['checks']['lit']['n']>=r['prior_pixels']
assert r['missing_shadow_sentinels']>0
assert r['output']['shader-identity.bin']==r['output']['shader-check.bin']
assert r['output']['shader-coverage.bin']==r['output']['shader-again.bin']
assert r['output']['shader-dark.bin']==r['output']['shader-restore.bin']
assert r['output']['shader-lit.bin']==r['output']['shader-repeat.bin']
print('Consistent counts and repeats',extra,'additional assigned slots')
assert r['checks']['raw']['failed']==83639 and r['checks']['dark']['failed']==20722
c=json.loads((p/'confirmed.json').read_text())
assert c['output']['shader-identity.bin']==r['output']['shader-identity.bin']
assert c['new']['honed']==r['new']['honed']
assert c['partial_coverage']==0
assert c['checks']['raw']['n']==c['checks']['stored']['n']==c['prior_slots']+24826
assert c['checks']['dark']['n']==c['checks']['lit']['n']==c['prior_pixels']+6201
assert all(x['failed']==0 and x['peak']<=1/1024 for x in c['checks'].values())
print('13 complete draws pass. Two additional terrace materials fail.')
if '--strict' in sys.argv:assert not any(x['failed'] for x in r['checks'].values())
