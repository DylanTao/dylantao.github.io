"""Validate all archived records without raw image data or GPU access."""
import csv
from pathlib import Path
import sys

path=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('samples.csv')
with path.open(newline='') as f:
    data={(r['area'],r['test']):r for r in csv.DictReader(f)}
assert len(data)==20
for area in ['dry','tideline','glass']:
    for test in ['albedo','normal_roughness','linear']:
        r=data[area,test]
        assert int(r['samples'])>0 and int(r['over_1_1024'])==0 and float(r['peak'])<=1/1024
    if area!='glass':
        assert int(data[area,'dielectric']['any'])==0
for area,test in [('glass','linear'),('seated','glass')]:
    r=data[area,test]
    assert int(r['samples'])>10000 and int(r['over_1_1024'])==0 and float(r['peak'])<=1/1024
    assert int(data[area,'dielectric']['over_1_1024'])==int(r['samples'])
assert int(data['original','glass']['samples'])==0
assert int(data['full','reseat']['samples'])==384*384
print('Glass replay, full-scene exposure and sensitivity checks passed.')
