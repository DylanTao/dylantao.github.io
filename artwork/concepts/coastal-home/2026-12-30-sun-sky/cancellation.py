"""Conditioning check, without an API, pixels or geometry as inputs."""
import numpy as np
# Ideal -Z camera through the centres of a 256 × 256 face. Test rays below
# y=-0.1 where the foreground sea is less than 74 m from the origin.
y, x = np.mgrid[0:256, 0:256].astype(np.float32)
x = (x + .5) / 128 - 1
y = (y + .5) / 128 - 1
d = y / np.sqrt(x*x + y*y + 1)
d = d[d < -.1]
z = np.float32(.001) * np.float32(7.35)
b = (np.float32(6360) + z) * d
c = z * (2 * np.float32(6360) + z)
def naive(b):
    return (-b - np.sqrt(b*b - c))*1000
def stable(b):
    return c/(-b + np.sqrt(b*b - c))*1000
def fused(b):
    # One rounding of b*b - c, same 32-bit inputs.
    return (-b - np.sqrt((b.astype(np.float64)**2-c).astype(np.float32)))*1000
for name, equation in [('naive',naive), ('stable',stable)]:
    orig = equation(b)
    eps = np.abs(equation(np.nextafter(b,np.float32(1))) - orig)
    print(name,len(orig),'rays, shifted by 1 ulp:',float(eps.max()),'m maximum,',int((eps>.05).sum()),'over 5 cm')
    if equation is naive:
        fma_delta = np.abs(fused(b)-orig)
        print('One rounding of the discriminant:',float(fma_delta.max()),'m maximum,',int((fma_delta>.05).sum()),'over 5 cm')
