"""Verify internal consistency of the archived scores without GPU or raw frame buffers."""
from pathlib import Path
import json
data=json.loads(Path(__file__).with_name('result.json').read_text())
owners=data['ownership']
assert data['slots']==640*360*4
assert owners['standard']==owners['gl'] and owners['standard']['errors']==2
for k in ('difference','dot','fma','distributed'):assert owners[k]==owners['standard']
assert owners['row']['errors']==owners['fold']['errors']==1111
assert owners['divide']['errors']==846
assert not owners['animated']['errors'] and not owners['skin']['errors']
sig=data['output']
assert sig['animated.bin']==sig['rigged/shader-identity.bin']==sig['rigged/shader-check.bin']
assert sig['gl.bin']==sig['standard.bin']
for v in data['poses']['stats']:
 if v['visible']:assert v['source']==v['rebuilt'] and v['different']==0
assert sum(v['n'] for v in data['poses']['stats'] if v['visible'])==9372
assert len(data['materials'])==12
checks=data['checks']
assert sum(v['n'] for v in data['materials'].values())==checks['raw']['n']==checks['stored']['n']==635716
assert checks['recovered']['n']==2 and checks['dark']['n']==checks['lit']['n']==157871
assert all(v['peak']<=1/1024 and v['failed']==0 for section in ('materials','checks') for v in data[section].values())
print('Archived counts, ownership hashes and bounds agree.')
