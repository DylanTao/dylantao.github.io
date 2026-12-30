"""Hold displacement, camera and material inputs fixed while disabling the swash on sand."""
from pathlib import Path
import json
import sys
import numpy as np
from score import digest, read, measure, LIMIT, SURFACES


def trial(stem, tag, alternate):
    root = Path(stem + '-beach-check')
    active, disabled = [root / (label + '2') for label in [tag, alternate]]
    run = read(active / 'run.json')
    other = read(disabled / 'run.json')
    for k in ['w','h','browser','beachFiles','shader','material','sky','info','inputs']:
        assert run[k] == other[k], k
    assert run['beachReceipt']['swash'] and not other['beachReceipt']['swash']
    diffs = {k for k,v in run['hashes'].items() if v != other['hashes'][k]}
    assert set(run['hashes']) == set(other['hashes'])
    assert 'beach-state' in diffs
    assert {k for k in diffs if not k.endswith('-gpu-light')} == {'beach-state'}
    rows = measure(stem, 2, alternate)['frames']
    for i, row in enumerate(rows,1):
        assert row['outside'] == 0
        ids = np.fromfile(active/f'{i}-gpu-id','u1')
        def rgb(folder):
            name = f'{i}-gpu-light'
            assert digest(folder/name) == (run if folder == active else other)['hashes'][name]
            return np.fromfile(folder/name,'<f4').reshape(-1,4)[:, :3]
        d = np.abs(rgb(active)-rgb(disabled)).max(axis=1)
        assert np.all(d[(ids!=13)&(ids!=14)] == 0)
        for k, tag in SURFACES.items():
            row[tag]['affected'] = int(np.sum(d[ids==k] > LIMIT))
    return dict(rows=rows, varied=sorted(diffs))


def check(data):
    rows = data['rows']
    assert len(rows)==6 and rows[0]==rows[5]
    assert set(data['varied']) == {'beach-state'} | {f'{i}-gpu-light' for i in range(1,7)}
    for row in rows:
        assert row['outside']==0
        for tag in SURFACES.values():
            r = row[tag]
            assert 0 <= r['affected'] <= r['samples']
    for tag in SURFACES.values():
        affected = sum(r[tag]['affected'] for r in rows[:5])
        misses = sum(r[tag]['over'] for r in rows[:5])
        print(tag, 'change above threshold', affected, 'outside reference tolerance', misses)
        assert affected > 0 and misses > 0


if __name__=='__main__':
    if len(sys.argv)==1:
        check(read(Path(__file__).with_name('control.json')))
    else:
        data = trial(*sys.argv[1:])
        check(data)
        (Path(sys.argv[1]+'-beach-check')/'control.json').write_text(json.dumps(data,indent=2)+'\n')
