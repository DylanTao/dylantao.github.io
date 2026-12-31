"""Double-precision check for the measured daylight wind and 12 ripple components."""
import math as m
import numpy as np

def h(x):
    x &= 0xffffffff
    x = ((x ^ (x>>16)) * 0x7feb352d) & 0xffffffff
    x = ((x ^ (x>>15)) * 0x846ca68b) & 0xffffffff
    return (x ^ (x>>16)) / (1<<32)

def smooth(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)

def mix(t, a, b):
    return a+t*(b-a)

def noise(x, y):
    i,j = m.floor(x), m.floor(y)
    def layer(d):
        def corner(k):
            return h((i+65536+k)*0x8da6b343 ^ (j+65536+d)*0xd8163841)
        return mix(smooth(x-i),corner(0),corner(1))
    return mix(smooth(y-j),layer(0),layer(1))

def wind(u, x, z):
    dx,dz,speed,front = u['coastWindState']
    x += u['oceanWindOrigin'][0]
    z += u['oceanWindOrigin'][1]
    psi = u['coastWindClock']-(x*dx+z*dz)/max(.5,front)-.4
    xi = z*dx-x*dz
    cell = m.floor(psi/8)
    total = 0.
    for n in (cell,cell-1):
        base = (n+65536)*3
        t = psi-(n+.8*h(base+2))*8
        shape = smooth(t/1.2)*m.exp(-max(0,t-1.2)/3.5)*(1-smooth((t-7.2)/2.4))
        r = h(base+1)
        strength = .35+.65*smooth((r-.2)/.8) if r >= .2 else 0.
        total += strength*(.65+.35*m.cos(m.tau*(xi/70+h(base+3))))*shape
    return max(0.,speed*(.871977881868102+.8*total))

def wave(u, coords):
    x,z,footprint,_=map(float,coords)
    speed=wind(u,x,z)
    gain=m.sqrt((.003+.00512*speed)/.01836)*(.35+.65*smooth((speed-.3)/1.5))
    gain=max(.2,min(gain,1.3))
    first=(x/.9,z/.9)
    second=((.8*x-.6*z)/.648+41,(.6*x+.8*z)/.648+41)
    t1,t2=noise(*first)*7.8,noise(*second)*7.8
    c,s=u['oceanWindTurn']
    sx=sz=variance=0.
    for k in range(u['oceanRippleCount']):
        dx,dz,wave_number,amplitude=u[f'oceanRippleA[{k}]']
        frequency,phase,wx,wz=u[f'oceanRippleB[{k}]']
        dx,dz=dx*c+dz*s,dz*c-dx*s
        w=m.exp(-.5*(wave_number*footprint)**2)
        if w>.002:
            phi=wave_number*(dx*x+dz*z)-frequency*u['pacificTime']+phase+t1*wx+t2*wz
            scale=amplitude*gain*wave_number*w*m.cos(phi)
            sx+=scale*dx
            sz+=scale*dz
        variance+=.5*(amplitude*gain*wave_number)**2*(1-w*w)
    return np.array([sx,sz,variance]), second

def assess(u, native, trial, coords):
    delta=np.abs(native[:,:3]-trial[:,:3]).max(1)
    failures=[]
    for j in np.flatnonzero(delta>1/1024):
        val,second=wave(u,coords[j])
        failures.append(dict(grid=second,glError=float(max(abs(val-native[j,:3]))),gpuError=float(max(abs(val-trial[j,:3])))))
    return failures
