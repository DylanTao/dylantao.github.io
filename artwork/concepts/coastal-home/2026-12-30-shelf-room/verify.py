"""Check saved metrics and retain the two unresolved silhouette misses."""
import sys,csv,json
from pathlib import Path
base=Path(__file__).parent
get=lambda p:json.loads((base/p).read_text())
f=get('coverage.json')
with (base/'scores.csv').open() as stream:r={d['test']:d for d in csv.DictReader(stream)}
assert f['all_samples']==921600 and f['all_pixels']==230400
assert f['supported']==618889 and f['complete']==153905 and f['eligible']==151989
assert len(get('sources.json'))==6
assert [g['group'] for g in get('preflight.json')['groups'] if not g['covered']]==['deck']
for row in r.values():
    if row['required']=='1':
        assert int(row['over_1_1024'])==0 and float(row['peak'])<=1/1024
assert sum(int(row['count']) for k,row in r.items() if k.startswith('material_'))==f['supported']
assert int(r['base_samples']['over_1_1024'])==63
assert int(r['expanded_samples']['over_1_1024'])==13798
assert int(r['owner_native']['over_1_1024'])==len(f['missing'])==2
assert all(m['gpu']==166 and m['native']==10 for m in f['missing'])
assert int(r['native_change']['over_1_1024'])==205 and int(r['no_rear']['over_1_1024'])==113
print("All emitted sample colors pass. Two omitted handrail samples keep the visibility gate open.")
if '--strict' in sys.argv and f['missing']:raise SystemExit(1)
