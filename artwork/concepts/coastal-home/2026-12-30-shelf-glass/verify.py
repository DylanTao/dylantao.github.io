"""Check the saved optical comparison, preserving its rejected first control."""
from pathlib import Path
import csv,json
p=Path(__file__).parent
get=lambda name:json.loads((p/name).read_text())
one,two=get('first.json'),get('second.json')
assert one['capture']=='trial/measurement' and two['capture']=='opal'
for k in ('inputs','controls','output','eye','crop','cache'):
    assert one[k]==two[k]
assert one['checks']==two['checks']==104
for key,(count,peak) in one['controls_exact'].items():
    assert count==(15 if key in ('full_both','full_return') else 0)
    if count:assert peak==2**-26
assert not any(n or peak for n,peak in two['controls_exact'].values())
records=get('pair.json')
assert len(records)==6 and sum(d['slots'] for d in records)==1036
assert two['inputs']['dark']==two['inputs']['restore']
assert two['inputs']['lit']==two['inputs']['repeat']
with (p/'scores.csv').open() as f:
    rows={r['test']:r for r in csv.DictReader(f)}
assert int(rows['native_change']['over_1_1024'])==205
assert int(rows['no_rear']['over_1_1024'])==113
assert sum(int(rows['glass_'+str(i)]['samples']) for i in (3,4,5))==1718
for name,row in rows.items():
    if name in ('native_change','no_rear'):continue
    assert int(row['over_1_1024'])==0 and float(row['peak'])<=1/1024
    if name in ['glass_on','glass_off','response']:assert int(row['samples'])==1718
    if name.startswith('strip_'):assert int(row['samples'])==259 and int(row['different'])==0
    if name.startswith(('map_','uploaded_')):assert int(row['samples'])==230400
print("First exact image check failed. Second passes all controls and 1,718 optical measurements.")
