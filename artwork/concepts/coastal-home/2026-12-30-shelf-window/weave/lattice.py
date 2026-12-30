import sys, hashlib, base64, numpy as np, json
from pathlib import Path

data = np.fromfile(Path(sys.argv[1]) / "noise.bin", "<f4").reshape(32, 32, 4)
assert (data[:, :, 3] == 1).all()
assert np.array_equal((data[:, :, 2] * np.float32(43758.5453)) % 1, data[:, :, 0])
row = dict(
    algorithm="fract(sin(dot(vec2(i,j),vec2(127.1,311.7)))*43758.5453)",
    dimensions=[32, 32],
    sha256=hashlib.sha256(data.tobytes()).hexdigest(),
    f32=base64.b64encode(data[:, :, 0].tobytes()).decode(),
)
f = Path(__file__).with_name("hash.json")
if "--record" in sys.argv:
    f.write_text(json.dumps(row, indent=2) + "\n")
else:
    assert json.loads(f.read_text()) == row
