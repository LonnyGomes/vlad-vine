"""Makes the click of the "Shake the globe" button: a mechanical key going down and springing back.

Everything is computed here. It uses no recordings, so the sound carries no one else's license.
Needs Python 3 with NumPy and SciPy, and gives the same file every time:

    python3 scripts/press-sound.py
"""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

FS = 44100
R = FS * 4
N = round(.150 * FS)
T = np.arange(N*4)/R

def strike(speed, stiffness, loss):
    # Unilateral viscoelastic contact, penetration in arbitrary units.
    x, v = 0., speed
    force = []
    for _ in range(500):
        f = stiffness * max(x,0)**1.5 * max(0., 1 + loss*v)
        force.append(f)
        v -= f/R
        x += v/R
        if x < 0: break
    return np.array(force)/R

def chassis(rng, scale):
    # Coupled cap, four guides, plate and case. Solve the mass-spring
    # network once per key for all force locations, at 4x sample rate.
    nx, ny = 5, 4
    m = rng.uniform(.73,1.3,62)
    m[20:22] = [.72,1.22]
    K = np.diag(rng.uniform(160,525,62)**2)
    def link(i,j,hz):
        u = np.eye(62)[i]-np.eye(62)[j]
        K[:] += hz**2*np.outer(u,u)
    for i in range(nx*ny):
        if i%nx: link(i,i-1,rng.uniform(640,1020))
        if i>=nx: link(i,i-nx,rng.uniform(760,1210))
    for i in [6,8,11,13]: link(21,i,650)
    link(20,21,1270)
    # Flexible plate underneath, connected to a heavier case at its corners.
    for base,lo,hi in [(22,410,970),(42,120,465)]:
        for i in range(20):
            j = base+i
            if i%nx: link(j,j-1,rng.uniform(lo,hi))
            if i>=nx: link(j,j-nx,rng.uniform(lo,hi))
            if i in [0,4,15,19,7,12,6,13]:
                link(j,i if base==22 else j-20,rng.uniform(235,670))
    K[42:,42:] -= np.diag(np.full(20,125.**2))
    w,U = np.linalg.eigh(K / np.sqrt(np.outer(m,m)))
    U /= np.sqrt(m[:,None])
    hz = scale*np.sqrt(w)
    pickup = rng.normal(0,.35,62)
    pickup[[7,12,20,21]] = [.68,.51,.29,.54]
    # Velocity at the pickup following unit momentum at each contact.
    t = T[:round(.065*R),None]
    decay = (108 + hz*.068)*rng.uniform(.66,1.43,62)
    omega = 2*np.pi*hz
    phase = omega*t
    response = np.exp(-decay*t)*(np.cos(phase)-decay/omega*np.sin(phase))
    # Limit strongly coupled individual modes under finger loading.
    coupling = pickup@U
    coupling = .32*np.tanh(coupling/.32)
    coupling *= 1 + 1.85/(1+(hz/650)**4)
    return ((response * coupling) @ U.T).T

def render(seed, scale, hardness, gap):
    rng = np.random.default_rng(seed)
    ir = chassis(np.random.default_rng(412),scale)
    ms = np.arange(N)*1000/FS

    def filt(x,lo,hi):
        return signal.sosfilt(signal.butter(4,[lo,hi],fs=FS,btype='bandpass',output='sos'),x)
    def texture(lo,hi):
        # Random microcontacts, with fluctuating grain density.
        grains = rng.standard_normal(N)*rng.uniform(.1,1.6,N)
        x = filt(grains,lo*scale,hi*scale)
        return x/x.std()
    def pulse(start,rise,fall):
        t = np.maximum(ms-start,0)
        env = -np.expm1(-t/rise)*np.exp(-t/fall)
        return env/env.max()
    def contact(start, nodes, speed):
        x = np.zeros_like(T)
        for node in nodes:
            i = round((start+rng.exponential(.45))*R/1000)
            f = strike(speed*rng.uniform(.3,1), 4.5e9*hardness,1.4)
            h = signal.fftconvolve(f,ir[node])
            x[i:i+len(h[:len(x)-i])] += h[:len(x)-i]
        x = signal.resample_poly(x,1,4)
        return x/abs(x).max()

    # Seat impact and rough shear across the skirt as it compresses.
    seat = contact(2.35,[20,21,7,8,12,13],1)
    y = .155*seat + .013*texture(900,9500)*pulse(0,.12,.95)
    y += .32*texture(1570,3530)*pulse(2.1,1.65,8.5)
    y += .088*texture(4600,11500)*pulse(2.25,1.25,7.5)
    y += .05*texture(310,1530)*pulse(4,2.4,9)
    y += .009*texture(680,2200)*pulse(8,10,64)
    y = np.tanh(y*1.48)
    y /= max(abs(y))
    # Compliant feet take the load after the key bottoms out.
    t = np.maximum(ms-2.8,0)
    phase = 2*np.pi*(.078*t + .14*(1-np.exp(-t/12)))
    y += (.195*pulse(2.8,19,19)+.055*pulse(5,25,73))*np.sin(phase)
    # Lifting fingertip, guides sliding, then two sides of the upper stop.
    y += .012*texture(6100,12100)*pulse(gap-52,75,200)*np.exp(-np.maximum(ms-gap,0)/6)
    y += .019*texture(270,2600)*pulse(gap-13,5,15)
    y += .044*texture(3600,11700)*pulse(gap-3,7,5.7)
    y += .042*texture(1480,3270)*pulse(gap,3.3,5)
    y += .22*contact(gap+8,[11,13,21,20],.45)
    y += .093*texture(510,2290)*pulse(gap+7,2.2,8.7)
    # The plate flexes against the feet on both impacts.
    y += texture(155,535)*(.048*pulse(3,9,11)+.006*pulse(12,20,69)+.017*pulse(gap-12,14,16))
    y += .045*texture(1550,2300)*pulse(6,4,12)
    # Keep the upper stop lighter even when successive contacts coincide.
    lift = np.clip((ms-gap+1)/7,0,1)
    y *= 1 + lift*(.31*max(abs(y))/max(abs(y[ms>gap+6]))-1)
    fade = np.ones(N)
    fade[:8] = np.linspace(0,1,8)
    fade[-882:] = np.linspace(1,0,882)**2
    y = fade*(y-np.average(y,weights=fade))
    return np.rint(y*(32768*10**(-9/20)/abs(y).max())).astype('<i2')

if __name__ == '__main__':
    out = Path(__file__).resolve().parent.parent / 'public/assets/sounds/press.wav'
    wavfile.write(out, FS, render(seed=873, scale=1.02, hardness=1.1, gap=100))
