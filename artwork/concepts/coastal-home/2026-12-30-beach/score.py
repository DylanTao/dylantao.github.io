"""Compare linear sand shading before atmosphere and tone mapping. Y is measured from the bottom."""
from pathlib import Path
import hashlib
import json
import sys
import numpy as np

LIMIT = 1 / 1024
SURFACES = {13: 'dry', 14: 'wet'}


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def assess(original, trial, mask):
    # Compare RGB components in linear light, with no smoothing or colour remapping.
    delta = np.abs(original[:, :, :3] - trial[:, :, :3]).max(axis=2)
    d = delta[mask]
    assert d.size and np.isfinite(d).all()
    y, x = np.unravel_index(np.where(mask, delta, -1).argmax(), mask.shape)
    return dict(samples=int(d.size), over=int((d > LIMIT).sum()), peak=float(d.max()),
                mean=float(d.mean(dtype='f8')), p99=float(np.quantile(d, .99)),
                peakXY=[int(x), int(y)])


def measure(stem, n, name):
    source = Path(stem + f'-beach-gl/native{n}')
    before = Path(stem + f'-visible-check/travel{n}')
    geom = Path(stem + f'-shore-fill/native{n}')
    after = Path(stem + '-beach-check') / (name + str(n))
    run = read(after / 'run.json')
    anchor = read(before / 'run.json')
    for k in ['w', 'h', 'inputs', 'browser', 'shader', 'sky']:
        assert anchor[k] == run[k], k
    assert (run['w'], run['h']) == (640*n, 360*n)
    capture = read(source / 'inputs.json')
    assert capture['browser'] == anchor['browser']
    for key, sha in run['beachFiles'].items():
        assert 'gl-' not in key and 'gpu-' not in key
        assert digest(source / key) == sha
    assert run['material'] == run['beachReceipt']['shader']
    assert run['info']['sand'] == run['beachReceipt']['bytes']
    shape = (360*n, 640*n)
    frames = []
    for i in range(1, 7):
        def load(folder, kind, dtype, channels=1):
            arr = np.fromfile(folder / f'{i}-{kind}', dtype)
            return arr.reshape(shape if channels == 1 else (*shape, channels))

        def validated(folder, kind, receipt):
            key = f'{i}-gpu-{kind}'
            h = digest(folder / key)
            assert h == receipt['hashes'][key]
            return h

        proof = {}
        for kind in ['id', 'depth']:
            proof[kind] = validated(after, kind, run)
            assert proof[kind] == validated(before, kind, anchor)
            assert digest(source / f'{i}-gl-{kind}') == digest(geom / f'{i}-gl-{kind}')
        assert proof['depth'] == digest(source / f'{i}-gl-depth')
        ids = load(source, 'gl-id', 'u1')
        assert np.array_equal(np.where(ids == 0, 15, ids), load(after, 'gpu-id', 'u1'))
        sand = (ids == 13) | (ids == 14)
        proof['native'] = digest(source / f'{i}-gl-lit')
        assert proof['native'] == capture['assets'][f'{i}-gl-lit']['hash']
        proof['light'] = validated(after, 'light', run)
        proof['previous'] = validated(before, 'light', anchor)
        base = load(before, 'gpu-light', '<f4', 4)
        got = load(after, 'gpu-light', '<f4', 4)
        expected = load(source, 'gl-lit', '<f4', 4)
        assert np.isfinite(got).all() and np.isfinite(expected).all()
        assert np.array_equal(got[:, :, 3], base[:, :, 3])
        assert np.array_equal(expected[:, :, 3][sand], ids[sand])
        # Everything outside the beach should be unchanged, including the last bit.
        changed = np.any(base.view('u4') != got.view('u4'), axis=2)
        other = int(np.sum(changed & ~sand))
        print(n*640, i, 'changed outside beach', other)
        row = dict(hashes=proof, outside=other)
        for surface, tag in SURFACES.items():
            mask = ids == surface
            assert np.all(base[:, :, :3][mask] == 0)
            r = row[tag] = assess(expected, got, mask)
            assert np.any(expected[:, :, :3][mask] > 0)
            print(tag, r['samples'], 'over', r['over'], 'peak %.8g' % r['peak'], r['peakXY'])
        frames.append(row)
    assert frames[0] == frames[5]
    return dict(frames=frames, browser=run['browser'], info=run['info'], material=run['material'], swash=run['beachReceipt']['swash'])


def check(data):
    assert set(data) == {'2', '3'}
    for n, group in data.items():
        assert group['swash']
        assert group['material'] == data['2']['material']
        sand = group['info']['sand']
        assert sand['total'] == sand['meshBytes'] + sand['uniforms'] + sand['sharedWithOcean']
        assert sand['additionalLighting'] == 0 and sand['sharedWithOcean'] == 27956
        rows = group['frames']
        assert len(rows) == 6 and rows[0] == rows[5]
        assert all(row['outside'] == 0 for row in rows)
        for key in ['native', 'light', 'depth', 'id']:
            assert len({row['hashes'][key] for row in rows}) == 5
        unique = [sum(row[k]['samples'] for row in rows[:5]) for k in ['dry', 'wet']]
        assert unique == ([258220, 69481] if n=='2' else [581067, 156339])
        for tag in SURFACES.values():
            samples = [r[tag] for r in rows]
            assert all(q['samples'] > 0 and q['peak'] <= LIMIT and q['over'] == 0 for q in samples)
            print(int(n)*640, tag, 'excluding repeat', sum(q['samples'] for q in samples[:5]),
                  'peak', max(q['peak'] for q in samples))


if __name__ == '__main__':
    if len(sys.argv) == 1:
        check(read(Path(__file__).with_name('results.json')))
    elif len(sys.argv) == 4:
        measure(sys.argv[1], int(sys.argv[3]), sys.argv[2])
    else:
        stem, name = sys.argv[1:]
        data = {str(n): measure(stem, n, name) for n in (2, 3)}
        check(data)
        (Path(stem + '-beach-check') / 'results.json').write_text(json.dumps(data, indent=2) + '\n')
