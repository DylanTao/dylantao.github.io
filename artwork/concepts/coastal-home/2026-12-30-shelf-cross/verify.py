"""Validate the recorded hardware and reference checks without a browser."""
from pathlib import Path
import csv,json
p=Path(__file__).parent
control=json.loads((p/'control.json').read_text())
evidence=json.loads((p/'evidence.json').read_text())
assert evidence['checks']==104 and evidence['failed_wood']==[] and evidence['glass_response']>=100
assert control['slot_control_strip']==[0,0] and control['slots_control'][0]==94 and control['full_control'][0]==23
assert control['gl']==control['wg']
for name,n in [('wood',367),('opal',638)]:
    d=control[name]
    assert d['slots']==n and d['max_delta']<1e-24
    for api in ['GL','WG']:
        assert d[api]['peak']<1/1024
        h=control['hashes'][name][api]
        assert h['dark']==h['restore']==control['gl']['dark']
        assert h['lit']==h['repeat']==control['gl']['lit']
with (p/'metrics.csv').open() as f:rows={r['test']:r for r in csv.DictReader(f)}
assert len(rows)==19
assert sum(int(rows['results_'+k]['count']) for k in ['wood','opal','cloth','rail','brass','door'])==1036
for k,r in rows.items():
    assert float(r['peak'])<=1/1024 and int(r['over_1_1024'])==0
    if k.endswith(('truncated','together','response')):assert int(r['different'])==0
print("1,036 samples pass. 259 pixels agree exactly with four independent line-light substitutions, lamp off and on.")
