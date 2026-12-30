"""CPU-only ANGLE diagnosis for the shared coastal sky fragment.
Run from the site root with Python 3.10+, NumPy, Node and an installed Windows
Playwright Chromium ANGLE directory. Prints JSON and never modifies the site.
"""
from pathlib import Path
import ctypes as C
import json
import os
import re
import subprocess
import numpy as np
root = Path(__file__).resolve().parent
default = Path(os.environ['LOCALAPPDATA']) / 'ms-playwright/chromium-1223/chrome-win64'
src = Path(os.environ.get('ANGLE_DIR', default))
current = subprocess.check_output(['node', str(root / 'sky.cjs')], text=True)
# Each replacement is local to the two target functions. Allow a checkout with
# either convention, then generate the two controls from the same expanded GLSL.
far = [
    ("float farSurface(vec2 xz) {", "float farSurface(vec2 xz) {\n  float result = 0.0;"),
    ("    return edge < 0.015 ?", "    result = edge < 0.015 ?"),
    ("  }\n  return farRegionalSurface(xz);", "  } else {\n    result = farRegionalSurface(xz);\n  }\n  return result;"),
]
sky = [
    ("  hazeLength = atmoHaze.z;", "  bool hitLand = false;\n  vec3 color = vec3(0.0);\n  hazeLength = atmoHaze.z;"),
    ("      return farLandRadiance(eye, d, t);", "      hitLand = true;\n      color = farLandRadiance(eye, d, t);"),
    ("  vec3 color;\n  if (sky > 0.5) {", "  if (sky > 0.5) {"),
    ("  } else {\n    float distanceM", "  } else if (!hitLand) {\n    float distanceM"),
]

def change(text, pairs, reverse=False):
    for old, new in pairs:
        if reverse:
            old, new = (new, old)
        assert text.count(old) == 1, old
        text = text.replace(old, new)
    return text
original = current
if 'return farRegionalSurface(xz);' not in original:
    original = change(original, far, True)
if 'return farLandRadiance(eye, d, t);' not in original:
    original = change(original, sky, True)
minimal = change(change(original, far), sky)
assert current in (original, minimal)
warnings = {}

# Explicit D3D_DRIVER_TYPE_WARP (5), never choose a default hardware device.
if not __debug__:
    raise RuntimeError('Run without -O to retain the verification checks')
libdir = os.add_dll_directory(str(src))
P = C.c_void_p
I = C.c_int32
S = C.c_char_p
A = C.POINTER(I)

def ints(*a):
    return (I * len(a))(*a)

def func(d, n, r, *args):
    f = getattr(d, n)
    f.argtypes = args
    f.restype = r
    return f
dev = P()
feature = I()
new = func(C.WinDLL('d3d11.dll'), 'D3D11CreateDevice', I, P, I, P, I, A, I, I, C.POINTER(P), A, C.POINTER(P))
assert new(None, 5, None, 32, None, 0, 7, C.byref(dev), C.byref(feature), None) == 0
assert dev
es = C.WinDLL(str(src / 'libGLESv2.dll'))
egl = C.WinDLL(str(src / 'libEGL.dll'))
proc = func(egl, 'eglGetProcAddress', P, S)
err = func(egl, 'eglGetError', I)

def ext(n, r, *a):
    p = proc(n.encode())
    assert p, n
    return C.WINFUNCTYPE(r, *a)(p)
device = ext('eglCreateDeviceANGLE', P, I, P, P)(13217, dev, None)
assert device, hex(err())
display = ext('eglGetPlatformDisplayEXT', P, I, P, A)(12607, device, None)
assert display, hex(err())
assert func(egl, 'eglInitialize', I, P, A, A)(display, None, None), hex(err())
cfg = P()
n = I()
choose = func(egl, 'eglChooseConfig', I, P, A, C.POINTER(P), I, A)
assert choose(display, ints(0x3033, 1, 0x3040, 64, 0x3038), C.byref(cfg), 1, C.byref(n)) and n.value == 1, hex(err())
ctx = func(egl, 'eglCreateContext', P, P, P, P, A)(display, cfg, None, ints(12440, 3, 12344))
assert ctx, hex(err())
assert func(egl, 'eglMakeCurrent', I, P, P, P, P)(display, None, None, ctx), hex(err())
renderer = func(es, 'glGetString', S, I)(7937).decode()
assert 'Basic Render' in renderer or 'WARP' in renderer

def ge(n, r, *args):
    return func(es, 'gl' + n, r, *args)

def shader(typ, name, source):
    v = ge('CreateShader', I, I)(typ)
    b = S(source.encode('utf8'))
    ge('ShaderSource', None, I, I, C.POINTER(S), A)(v, 1, C.byref(b), None)
    ge('CompileShader', None, I)(v)
    ok = I()
    ge('GetShaderiv', None, I, I, A)(v, 35713, C.byref(ok))
    info = C.create_string_buffer(500000)
    ge('GetShaderInfoLog', None, I, I, A, S)(v, len(info), None, info)
    assert ok.value, info.value.decode()[:400]
    return v

def link(tag, frag):
    ps = shader(35632, tag, frag)
    p = ge('CreateProgram', I)()
    for s in (vs, ps):
        ge('AttachShader', None, I, I)(p, s)
    ge('LinkProgram', None, I)(p)
    ok = I()
    ge('GetProgramiv', None, I, I, A)(p, 35714, C.byref(ok))
    info = C.create_string_buffer(500000)
    ge('GetProgramInfoLog', None, I, I, A, S)(p, len(info), None, info)
    warnings[tag] = re.findall('X4000[^\\n]*?\\((\\w+)\\)', info.value.decode())
    assert ok.value, info.value.decode()[:400]
    if 'X4000' in info.value.decode():
        assert warnings[tag]
    return p

vs = shader(0x8B31, None, """#version 300 es
out vec3 atmoDirection;
void main() {
    vec2 p = vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;
    atmoDirection=vec3(p.x,p.y*.55,-1.);
    gl_Position=vec4(p,0.,1.);
}""")
pA = link('baseline', original)
link('initializer_only', original.replace('float len, sky;', 'float len=0., sky=0.;').replace('vec3 color;', 'vec3 color=vec3(0.);'))
link('single_surface', change(original, far))
link('single_background', change(original, sky))
pB = link('single_both', minimal)
assert warnings['single_both'] == [], warnings
F = C.c_float
W, H = (112, 64)

def check():
    e = ge('GetError', I)()
    assert not e, hex(e)

def make(name):
    i = I()
    ge('Gen' + name, None, I, A)(1, C.byref(i))
    return i.value

def texture(index, w, h, data):
    tid = make('Textures')
    ge('ActiveTexture', None, I)(33984 + index)
    ge('BindTexture', None, I, I)(3553, tid)
    for param, val in ((10240, 9728), (10241, 9728), (10242, 33071), (10243, 33071)):
        ge('TexParameteri', None, I, I, I)(3553, param, val)
    if data is not None:
        data = np.ascontiguousarray(data, dtype=np.float32)
    ge('TexImage2D', None, I, I, I, I, I, I, I, I, P)(3553, 0, 34836, w, h, 0, 6408, 5126, data.ctypes.data if data is not None else None)
    check()
    return tid
target = texture(6, W, H, None)
ge('BindFramebuffer', None, I, I)(36160, make('Framebuffers'))
ge('FramebufferTexture2D', None, I, I, I, I, I)(36160, 36064, 3553, target, 0)
status = ge('CheckFramebufferStatus', I, I)(36160)
assert status == 36053, hex(status)
ge('Viewport', None, I, I, I, I)(0, 0, W, H)
y, x = np.mgrid[0:64, 0:64].astype(np.float32) / 64.0
full = np.ones_like(x)
mask = (np.floor(x * 12) + np.floor(y * 4)) % 3 > 0

# Synthetic layers deliberately exercise partial coverage and seams.
textures = {
    'farNear': [-5 + 26 * np.sin(x * 10) * np.sin(y * 8), x + y * 0.25, full, mask],
    'farCanopy': [x, full, x * y, x],
    'farMap': [-12 + 70 * np.sin(x * 21) * np.cos(y * 9), x, 1 - y, x * y],
    'atmoTransmittance': [0.45 + x * 0.24, 0.42 + y * 0.33, 0.71 + x * y * 0.14, full],
    'atmoSkyView': [0.1 + x * x, 0.03 + y * 0.5, 0.51 + x * y, 0.31 + 0.65 * x],
}
for k, channels in enumerate(textures.values()):
    texture(k, 64, 64, np.stack(channels, -1))

def normalized(x):
    v = np.array(x, dtype=float)
    return tuple(v / np.linalg.norm(v))

def scalar(prog, k, *args):
    place = ge('GetUniformLocation', I, I, S)(prog, k.encode())
    if len(args) == 16:
        ge('UniformMatrix4fv', None, I, I, I, C.POINTER(F))(place, 1, 0, (F * 16)(*args))
    else:
        ge('Uniform' + str(len(args)) + 'f', None, I, *[F] * len(args))(place, *args)

def draw(p, eye, capture, mirror, land, marine, sun, night):
    ge('UseProgram', None, I)(p)
    for i, k in enumerate(textures):
        loc = ge('GetUniformLocation', I, I, S)(p, k.encode())
        ge('Uniform1i', None, I, I)(loc, i)
    scalar(p, 'cameraPosition', *eye)
    scalar(p, 'viewMatrix', *np.identity(4).flatten())
    scalar(p, 'atmoCapture', capture)
    scalar(p, 'atmoMirror', mirror)
    scalar(p, 'atmoRasterFar', 300.0)
    scalar(p, 'atmoSunSquash', 0.92)
    scalar(p, 'atmoAmbient', 0.1, 0.2, 0.23)
    scalar(p, 'atmoNightHorizon', 0.08, 0.06, 0.05)
    scalar(p, 'atmoNightZenith', 0.02, 0.03, 0.09)
    scalar(p, 'atmoHaze', 0.0001, 64.0, 3450.0, 0.8)
    scalar(p, 'atmoMarine', marine, 13.0, marine, 0.5)
    scalar(p, 'atmoHazeAway', 0.6, 0.5, 0.4)
    scalar(p, 'atmoScale', 1.0, 1.0, 1.0)
    scalar(p, 'atmoSeaSlope', 0.024)
    scalar(p, 'atmoSkyViewScale', 1.0)
    for k in ('atmoSun', 'atmoSunCentre', 'atmoMoonSun'):
        scalar(p, k, *normalized(sun))
    scalar(p, 'atmoSunDisc', 14.0, 12.0, 7.0, 0.01)
    scalar(p, 'atmoMoon', *normalized((0.2, 0.3, -0.9)))
    scalar(p, 'atmoMoonDisc', 0.01, 0.2, 0.0, 0.4)
    scalar(p, 'atmoSunLight', *((0.0, 0.0, 0.0) if night else (3.8, 2.8, 2.1)))
    scalar(p, 'atmoMoonLight', 0.02, 0.02, 0.03)
    scalar(p, 'farNearBounds', -680.0, 700.0, 1.0 / 1420.0, 1.0 / 1030.0)
    scalar(p, 'farParams', 32000.0, float(land >= 0), max(0.0, land), 0.16)
    scalar(p, 'farSteps', 128.0)
    check()
    ge('DrawArrays', None, I, I, I)(4, 0, 3)
    img = np.zeros((H, W, 4), np.float32)
    ge('ReadPixels', None, I, I, I, I, I, I, P)(0, 0, W, H, 6408, 5126, img.ctypes.data)
    check()
    assert np.isfinite(img).all()
    assert img[:, :, :3].std() > 0.0001
    return img
cases = []
for label, eye, capture, mirror, land, marine in [
    ('sea', (5.8, -5.8, -36.7), 0, 0, -1, 0),
    ('mirror', (5.8, -8.9, -36.7), 0, 1, 2, 0),
    ('region', (5.8, -5.8, -36.7), 0, 0, 0, 0),
    ('near', (5.8, -5.8, -36.7), 0, 0, 1, 0),
    ('full', (5.8, -5.8, -36.7), 0, 0, 2, 0),
    ('east-edge', (733.0, 32.0, 235.0), 0, 0, 2, 0.6),
    ('west-edge', (-670.0, 19.0, 0.0), 0, 0, 1, 0),
    ('far', (-3000.0, 92.0, 390.0), 0, 0, 1, 0.6),
    ('capture', (1.0, 2.0, -7.0), 1, 0, 2, 0.35),
    ('fog', (10.0, 85.0, -310.0), 0, 0, 2, 0.95),
]:
    for night in (0, 1):
        sun = (0.2, -0.25, -1.0) if night else (0.35, 0.11, -1.0)
        args = (eye, capture, mirror, land, marine, sun, night)
        a = draw(pA, *args)
        b = draw(pB, *args)
        d = np.abs(a - b)
        cases.append(dict(pose=label, night=night, pixels=W * H, changed=int(np.any(d > 0, axis=2).sum()), peak=float(d.max())))
assert len(cases) == 20 and (not any((c['changed'] for c in cases))), cases
controls = {}

# Five deliberately wrong shaders guard against vacuous matches.
variants = {
    'land': minimal.replace('if (land) {', 'if (false) {'),
    'near': minimal.replace('if (farParams.z > 0.5 &&', 'if (false && farParams.z > 0.5 &&', 1),
    'marine': minimal.replace('if (atmoMarine.x > 0.0', 'if (false && atmoMarine.x > 0.0'),
    'sky': minimal.replace('color = atmoSkyRadiance(d);', 'color = vec3(0.0);'),
    'sea': minimal.replace('color = atmoFarSea(d, heightKm, distanceM);', 'color = vec3(0.0);'),
}
for name, variant in variants.items():
    assert variant != minimal
    program = link('disable_' + name, variant)
    changed = 0
    for eye, land, marine in [((5.8, -5.8, -36.7), 2, 0), ((10.0, 85.0, -310.0), -1, 0.95), ((733.0, 32.0, 235.0), 1, 0.6)]:
        args = (eye, 0, 0, land, marine, (0.35, 0.11, -1.0), 0)
        changed += int(np.any(np.abs(draw(pA, *args) - draw(program, *args)) > 1e-05, axis=2).sum())
    assert changed > 0
    controls[name] = changed
score = dict(
    renderer=renderer,
    angle=src.parent.name,
    diagnostics={k: v for k, v in warnings.items() if not k.startswith('disable_')},
    width=W,
    height=H,
    poses=[c['pose'] for c in cases if not c['night']],
    samples=W * H * len(cases),
    changed=sum(c['changed'] for c in cases),
    peak=max(c['peak'] for c in cases),
    control_changes=controls,
)
print(json.dumps(score, indent=2))
