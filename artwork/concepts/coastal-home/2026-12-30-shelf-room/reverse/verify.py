"""Check published counts and diagnostic relationships without raw geometry or a GPU."""
import json,sys
from pathlib import Path
study=json.loads(Path(__file__).with_name('result.json').read_text())
ids=study['ids']
for name,o in ids.items():
 assert o['total']==640*360*4 and o['changed']==o['old_misses_remaining']+o['new_errors']
 assert sum(r['samples'] for r in o['groups'])==o['changed']
assert ids['forward']['hash']==ids['float']['hash']==study['input']['0-identity.bin']
assert ids['forward']['changed']==2 and ids['forward']['old_misses_remaining']==2
assert ids['reverse']['old_misses_remaining']==ids['direct']['old_misses_remaining']==0
assert ids['reverse']['new_errors']==930 and ids['direct']['new_errors']==921
s=study['shading']['reverse']
for k in ('samples','stored'):
 assert s[k]['slots']==618891 and s[k]['failed']==2291 and s[k]['max']>1/1024
assert s['old_misses']['slots']==2 and s['old_misses']['max']<=1/1024
for k in ('dark','lit'):assert s[k]['slots']==153905 and s[k]['failed']==2023
f=study['faces']
assert f['changed']==f['same_draw']+ids['forward']['changed']+ids['reverse']['changed']
assert s['samples']['failed']==f['failed_same_draw']+ids['reverse']['supported_changed']==sum(f['by_group'].values())
assert f['unexplained']==0
print('Evidence internally consistent. Reversed float depth fails the original comparison.')
if '--strict' in sys.argv and ids['reverse']['changed']:raise SystemExit('Reversed depth rejected')
