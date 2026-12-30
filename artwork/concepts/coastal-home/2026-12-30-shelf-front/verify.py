"""Check geometric, optical and negative controls against the accepted source."""
from pathlib import Path
import csv,json,sys
p=Path(__file__).parent
glass=Path(sys.argv[1]) if len(sys.argv)>1 else p.parent/'2026-12-30-shelf-glass'
src=json.loads((glass/'second.json').read_text())
case=json.loads((p/'evidence.json').read_text())
assert all(v[0]==0 for v in src["controls_exact"].values())
for k,v in case['inputs'].items():assert src['output'][k+'Mip0.bin']==v
assert case['checks']==104 and len(case['objects'])==7
assert [m['records'] for m in case['objects']]==[0,0,0,305,244,1169,0]
assert all(m['records']==m['reference'] for m in case['objects'])
assert [m['material'] for m in case['objects'] if 'draw' not in m]==['infinity pool water']
with (p/'metrics.csv').open() as fh:
    rows={r['check']:r for r in csv.DictReader(fh)}
assert len(rows)==13
for k,r in rows.items():
    assert int(r['count'])==1718
    if k in ['native_change','no_rear','backs_position','backs_normal']:
        assert int(r['over_1_1024'])>=100
    else:
        assert int(r['over_1_1024'])==0 and float(r['peak'])<=1/1024
for k in ['address','position','roughness']:assert int(rows[k]['different'])==0
print("All 1,718 positions and roughnesses match exactly. Lit, dark and response pass.")
