# SKYBUS — score, foley, ambience and narration → out/mix.wav
# Bright, uplifting electronic score (plucks, marimba, glass bells, e-piano, synth bass, four-on-the-floor) at 120 BPM,
# all synthesized here from the same timeline (events.json) that drives the picture.
import sys, os, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB', '/root/lemo-opuscar')
sys.path.insert(0, os.path.join(LIB, 'core/audio'))
from sfx import *
from scipy.signal import resample_poly

E = json.load(open(os.path.join(HERE, 'events.json'))); DUR = E['dur']; EV = E['ev']
N = int((DUR + .5) * SR); tt = np.arange(N) / SR
rng = np.random.default_rng(2075)
ev = lambda ty: [e for e in EV if e['type'] == ty]
cut = {e['shot']: e['t'] for e in ev('cut')}
def at1(ty): return ev(ty)[0]['t']
def seg(t, a, b): return np.clip((t - a) / (b - a), 0, 1)
def envw(a, b, fi=.3, fo=.3): return np.minimum(seg(tt, a, a + fi), 1 - seg(tt, b - fo, b))
music, amb, fx, vo = (np.zeros((N, 2)) for _ in range(4))
BEAT = .5; BAR = 2.0
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)

# —— instruments ——
def pluck(f, d=.45, v=1.):
    t = t_(d); x = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (4 + 3.2 * k)) for k in range(1, 9))
    return x * np.minimum(1, t / .003) * v * .5
def marimba(f, v=1.):
    t = t_(.7); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + .35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 22)) * np.minimum(1, t / .002) * v * .6
def glass(f, v=1., d=1.6):
    t = t_(d); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 2.2), (2.76, .45, 4.5), (5.4, .22, 8))) * np.minimum(1, t / .002) * v * .4
def epiano(f, d=1.8, v=1.):
    t = t_(d); return np.sin(2 * np.pi * f * t + 1.1 * np.exp(-t * 3) * np.sin(2 * np.pi * f * t)) * np.exp(-t * 1.4) * np.minimum(1, t / .004) * v * .35
def pad(fs, d, v=1.):
    t = t_(d); x = sum(sum(np.sin(2 * np.pi * f * k * (1 + dt) * t + rng.random() * 6) / k for k in range(1, 6)) for f in fs for dt in (-.004, .004))
    x = lp(x, 1800); return x * np.minimum(1, t / .6) * np.minimum(1, (d - t) / .6) * v * .05
def bass(f, d=.4, v=1.):
    t = t_(d); x = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .15 * np.sin(6 * np.pi * f * t)
    return x * np.exp(-t * 3) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .02) * v * .55
def kick(v=1.):
    t = t_(.4); f = 45 + 80 * np.exp(-t * 28); return np.sin(np.cumsum(2 * np.pi * f / SR)) * np.exp(-t * 7) * v
def clap(v=1.):
    x = np.zeros(int(.25 * SR))
    for o in (0, .011, .022): n = bp(noise(.2), 900, 3200) * env_exp(.2, .045); i = int(o * SR); x[i:i + len(n)] += n[:len(x) - i]
    return x * v * .35
def hat(v=1., d=.05): return hp(noise(d), 7000) * env_exp(d, .015) * v * .25

CH = {'D': [62, 66, 69], 'A': [61, 64, 69], 'Bm': [62, 66, 71], 'G': [62, 67, 71], 'Em': [64, 67, 71]}
ROOT = {'D': 38, 'A': 45, 'Bm': 47, 'G': 43, 'Em': 40}
PROG = ['D', 'A', 'Bm', 'G']; TENSE = ['Bm', 'G', 'Em', 'A']
def chord_at(t):
    lawsA, lawsB = cut['laws'], cut['bubble']
    i = int(t // BAR)
    return (TENSE if lawsA <= t < lawsB else PROG)[i % 4]

# —— arrangement: which voices play when ——
S = cut; tape = at1('tapestop'); lift = at1('lift')
def on(name, t):
    if t >= S['end'] + 0.0: return name in ('pad',)
    real = S['station'] <= t < S['liftoff']
    hush = S['liftoff'] <= t < lift
    laws = S['laws'] <= t < S['bubble']
    if hush: return False
    if t < S['rise']: return name in ('pulse',)
    if t < S['track']: return name in ('pulse', 'pluck', 'pad')
    if t < S['station']: return name in ('pulse', 'pluck', 'pad', 'marimba', 'kick', 'hat', 'bass')
    if real: return name in ('epiano', 'kalimba', 'pad')
    if laws: return name in ('pulse', 'pad', 'hat', 'bass')
    if S['lostseat'] <= t < S['final']: return name in ('pad', 'epiano', 'musicbox', 'hat', 'bass', 'pluck')
    return name in ('pulse', 'pluck', 'pad', 'marimba', 'kick', 'hat', 'bass', 'clap')

nb = int(DUR / BEAT) + 1
for b in range(nb):
    t = b * BEAT
    if t >= S['end'] + .01: break
    c = chord_at(t); notes = CH[c]; r = ROOT[c]; bi = b % 4
    for s16 in range(2):        # 8th-note grid
        tq = t + s16 * BEAT / 2
        if on('pulse', tq): add(music, lp(bass(mtof(r + 12), .22, .25), 900), tq, .5, 0)
        if on('pluck', tq):
            arp = notes + [notes[0] + 12]; n = arp[(b * 2 + s16) % 4] + 12
            add(music, pluck(mtof(n), .5, .7), tq, .32, -.35 + .7 * ((b * 2 + s16) % 4) / 3)
        if on('hat', tq) and s16 == 1: add(music, hat(1), tq, .5, .25)
    if on('kick', t): add(music, kick(1), t, .55, 0)
    if on('clap', t) and bi in (1, 3): add(music, clap(1), t, .45, .05)
    if on('bass', t): add(music, bass(mtof(r), .42, 1), t, .5, 0); add(music, bass(mtof(r), .2, .6), t + .375, .35, 0)
    if on('marimba', t) and bi in (0, 2, 3): add(music, marimba(mtof(notes[(b) % 3] + 12), .8), t + (.25 if bi == 3 else 0), .35, .3)
    if on('epiano', t) and bi == 0:
        for k, n in enumerate(notes): add(music, epiano(mtof(n), 1.9, .8), t + k * .02, .4, -.2 + .2 * k)
        add(music, epiano(mtof(r + 12), 1.9, .7), t, .35, 0)
    if on('kalimba', t) and bi in (1, 3): add(music, glass(mtof(notes[(b // 2) % 3] + 24), .5, 1.0), t + .25, .25, .4)
    if on('musicbox', t): add(music, glass(mtof([74, 78, 81, 78, 76, 74, 73, 76][b % 8] + 12), .45, 1.2), t, .3, -.2)
for bar in range(int(DUR / BAR) + 1):
    t = bar * BAR
    if on('pad', t + .1) or (S['end'] <= t): add(music, pad([mtof(n) for n in CH[chord_at(t)]], BAR + .6), t, 1, 0)
# laws: a tense filtered pulse in 16ths
L0, L1 = S['laws'], S['bubble']
for t in np.arange(L0, L1, BEAT / 4): add(music, lp(pluck(mtof(ROOT[chord_at(t)] + 24), .18, .6), 1400), t, .18, .3 * np.sin(t * 3))
# resolve chord when the bus is back in its lane; final chord on the card
for n in CH['D'] + [74, 78]: add(music, epiano(mtof(n), 3.0, .9), at1('resolve'), .35, 0)
fin = S['end']
for n in [50, 57, 62, 66, 69, 74, 78]: add(music, epiano(mtof(n), 4.5, 1), fin, .45, (n - 64) / 30); add(music, glass(mtof(n + 12), .5, 4), fin + .02, .2, (n - 64) / 30)
add(music, pad([mtof(n) for n in (50, 62, 66, 69, 74)], 4.2, 1.6), fin, 1, 0)
# cymbal swell into the card
sw = hp(noise(2.5), 5000) * np.linspace(0, 1, int(2.5 * SR)) ** 3 * .25; add(music, sw, fin - 2.5, 1, 0)
# title: glass arpeggio as the letters light
for k, n in enumerate([74, 78, 81, 86, 90]): add(music, glass(mtof(n), .7), at1('title') + k * .125, .35, -.4 + .2 * k)

# —— tape-stop into real time (varispeed down, then silence) ——
a, b = int(tape * SR), int(S['station'] * SR)
rate = np.linspace(1, .12, b - a) ** 1.4; pos = a + np.cumsum(rate)
for ch in range(2): music[a:b, ch] = np.interp(pos, np.arange(N), music[:, ch]) * np.linspace(1, 0, b - a) ** .6
music[b:int((S['station'] + .02) * SR)] = 0
# hush before lift-off
music *= (1 - envw(S['liftoff'] - .1, lift + .05, .25, .15) * .97)[:, None]
music *= (1 - seg(tt, fin + 3.5, fin + 4.9))[:, None]   # last chord rings out to silence

# —— ambience ——
def col(lo, hi): return bp(rng.standard_normal(N), lo, hi, 2)
wind = lp(np.cumsum(rng.standard_normal(N)) * .01, 500); wind = hp(wind, 40); wind /= np.abs(wind).max()
city = col(90, 900) * .5 + col(900, 3000) * .15
grain = col(700, 5500) * (.55 + .45 * np.sin(2 * np.pi * (11 + 3 * np.sin(tt * .7)) * tt) ** 2)
fast = np.zeros(N); real = np.zeros(N); cabin = np.zeros(N)
SH = [(e['shot'], e['t'], e.get('k', 1)) for e in ev('cut')]
for i, (sid, t0, k) in enumerate(SH):
    t1 = SH[i + 1][1] if i + 1 < len(SH) else DUR
    m = envw(t0, t1, .08, .08)
    if sid in ('prio', 'seat', 'cabin', 'lostseat'): cabin += m
    elif k >= 4: fast += m
    elif sid != 'end': real += m
horns = np.zeros(N)
for t in (0.6, 1.7, 3.1, 4.4, 5.6): add(fx, lp(sum(np.sin(2 * np.pi * f * t_(.35)) for f in (392, 466)) * env_exp(.35, .2), 1500) * .05, t, 1, rng.uniform(-.6, .6))
amb += (city * .06 * envw(0, S['rise'] + 1, .3, 1.5))[:, None]
amb += (grain * .035 * fast)[:, None]
amb += (wind * .08 * (fast * .6 + real))[:, None]
amb += (city * .025 * real)[:, None]
hum = lp(sum(np.sin(2 * np.pi * f * tt) for f in (110, 220.5, 331)) + col(60, 400) * .5, 500)
amb += (hum * .02 * cabin)[:, None]
def chirp(d, f0, f1):
    t = t_(d); return np.sin(np.cumsum(2 * np.pi * np.linspace(f0, f1, len(t)) / SR)) * np.sin(np.pi * t / d) ** 2
for sid in ('station', 'ramp', 'faceid', 'liftoff', 'lostback'):
    t0 = S[sid]
    for j in range(5):
        tc = t0 + .3 + rng.random() * 4
        for k in range(rng.integers(2, 4)): add(amb, chirp(.05 + rng.random() * .05, 3600 + rng.random() * 900, 5000 + rng.random() * 1200), tc + k * .08, .035, rng.uniform(-.7, .7))
# rain bed + sparkle
rain = hp(col(1500, 9000), 1200) * envw(at1('rain'), S['lostseat'], .5, .3)
amb += (rain * .07)[:, None]

# —— foley from events ——
def servo(d=1.2, f=320, v=1.):
    t = t_(d); x = np.sin(2 * np.pi * (f + 40 * np.sin(t * 9)) * t) + .4 * np.sin(2 * np.pi * 2.01 * f * t)
    return bp(x + .3 * noise(d), 200, 2400) * np.minimum(1, t / .08) * np.minimum(1, (d - t) / .1) * v * .25
def hiss(d=.5, v=1.): return hp(noise(d), 2500) * np.exp(-t_(d) * 5) * v * .4
def blip(f=1400, v=1.): t = t_(.12); return np.sin(2 * np.pi * f * t) * np.exp(-t * 30) * v * .5
def airswell(d=2.5, v=1.):
    t = t_(d); x = bp(noise(d), 300, 3000) * (np.sin(np.pi * t / d) ** 2); return x * v * .4
def rotor_pass(d=3.0, v=1.):
    t = t_(d); x = bp(noise(d), 120, 1200) * (1 + .5 * np.sin(2 * np.pi * 38 * t)); return x * np.minimum(1, t / d * 1.4) * np.minimum(1, (d - t) / .4) * v * .35
for e in EV:
    t, ty = e['t'], e['type']
    if ty == 'cut' and e.get('k', 1) >= 4 and t > 1: add(fx, whoosh(.45, .5), t - .2, .25, 0)
    elif ty == 'rise': add(fx, airswell(7.5, 1), t, .5, 0)
    elif ty == 'dock': add(fx, servo(1.4, 260, 1), t, .55, .2); add(fx, clack(.8, 1), t + 1.5, .5, .2); add(fx, thump(.8, 70), t + 1.55, .5, .2)
    elif ty == 'chime': add(fx, glass(mtof(81), .9, 1.6), t + .05, .4, -.3); add(fx, glass(mtof(76), .9, 1.8), t + .4, .4, -.3)
    elif ty == 'tick': add(fx, click(1.6, .5), t, .18, -.4)
    elif ty == 'busin': add(fx, rotor_pass(3.6, 1), t, .5, -.3)
    elif ty == 'dockbus': add(fx, thump(.6, 60), t, .4, 0); add(fx, hiss(.4, .6), t + .1, .25, 0)
    elif ty == 'door': add(fx, hiss(.6, 1), t, .3, .1); add(fx, servo(.5, 600, .6), t, .25, .1)
    elif ty == 'ramp': add(fx, servo(1.8, 300, 1), t, .5, .1)
    elif ty == 'clack': add(fx, clack(1.1, 1), t, .5, .1); add(fx, thump(.5, 90), t, .4, .1)
    elif ty == 'servo': add(fx, servo(1.2, 220, 1), t, .5, 0); add(fx, hiss(.5, .5), t + 1.1, .2, 0)
    elif ty == 'wheels': add(fx, lp(noise(1.6), 600) * np.sin(np.pi * t_(1.6) / 1.6) * .3, t, .5, .2)
    elif ty == 'ting': add(fx, glass(mtof(86), .7), t, .35, -.2); add(fx, glass(mtof(90), .6), t + .12, .3, -.2)
    elif ty == 'fold': add(fx, servo(.7, 400, .8), t, .35, -.2); add(fx, click(.9, .8), t + .7, .3, -.2)
    elif ty == 'scan': add(fx, blip(1800, 1), t - .25, .25, 0); add(fx, blip(2400, 1), t - .12, .25, 0); add(fx, glass(mtof(88), .9, 1.2), t, .4, 0)
    elif ty == 'greet': add(fx, glass(mtof([81, 85, 88][e['i']]), .8, 1.3), t, .4, -.3 + .3 * e['i'])
    elif ty == 'lift': add(fx, airswell(3.2, .8), t - .2, .45, -.1)
    elif ty == 'bank': add(fx, servo(2.4, 140, .5), t, .2, 0)
    elif ty == 'holo': add(fx, sum(glass(mtof(n), .4, 1.2) for n in (93, 97, 100)), t, .3, .3)
    elif ty == 'glint': add(fx, sum(glass(mtof(n), .35, 1.3) for n in (98, 102, 105)), t, .25, 0)
    elif ty == 'relay': add(fx, clack(1.4, .8), t, .35, .2); add(fx, lp(np.sin(2 * np.pi * 120 * t_(.5)) * env_exp(.5, .2), 500), t, .2, .2)
    elif ty == 'alarm':
        for k in range(4): add(fx, sum(np.sin(2 * np.pi * f * t_(.22)) for f in ((880,) if k % 2 == 0 else (660,))) * np.minimum(1, t_(.22) / .01) * np.minimum(1, (.22 - t_(.22)) / .03) * .3, t + k * .25, .4, .2)
    elif ty == 'resolve': add(fx, servo(1.2, 200, .6), t - 1.2, .25, 0)
    elif ty == 'bump': t2 = t_(.35); add(fx, np.sin(2 * np.pi * (300 + 500 * t2) * t2) * np.exp(-t2 * 9) * .5, t, .5, 0)
    elif ty == 'alert':
        for k in range(3): add(fx, glass(mtof(76), .7, .6), t + k * .3, .35, -.2)
    elif ty == 'landed': add(fx, thump(.7, 65), t, .5, 0); add(fx, glass(mtof(83), .8, 1.4), t + .1, .35, 0)
    elif ty == 'shield': add(fx, whoosh(.8, .8), t, .35, .1); add(fx, click(1.2, .6), t + .8, .3, .1)
    elif ty == 'bag': add(fx, glass(mtof(79), .7, .8), t, .35, 0); add(fx, glass(mtof(79), .6, .8), t + .25, .3, 0)
    elif ty == 'returned': add(fx, glass(mtof(86), .8, 1.4), t, .4, .2); add(fx, glass(mtof(91), .7, 1.4), t + .1, .35, .2)
    elif ty == 'untilt': add(fx, airswell(3.5, .9), t - 1, .4, 0)
# drone buzz in the lost-item return
d0, d1 = S['lostback'], S['final']
dr = bp(np.sin(2 * np.pi * 180 * tt) + .5 * np.sin(2 * np.pi * 361 * tt) + .2 * rng.standard_normal(N), 150, 2500) * envw(d0, d1, .2, .2) * .03
fx += dr[:, None]

# —— narration ——
for e in ev('vo'):
    x, sr = sf.read(os.path.join(HERE, 'voices', e['id'] + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr)
    x = compress(x / (np.abs(x).max() + 1e-9) * .9, thr=.3, ratio=3)
    add(vo, x, e['t'], 1, 0)
vo_env = np.convolve(np.abs(vo[:, 0]), np.ones(int(.25 * SR)) / int(.25 * SR), 'same')
duck = 1 - .6 * np.clip(vo_env / (vo_env.max() * .15 + 1e-9), 0, 1)

def rms(x): return np.sqrt(np.mean(x[np.abs(x).sum(1) > 1e-4] ** 2) + 1e-12)
music *= .32 / (np.abs(music).max() + 1e-9)
vo *= 1.0
out = vo + music * duck[:, None] + fx * .9 + amb * .8
print('rms dB  vo %.1f  music %.1f  fx %.1f  amb %.1f' % tuple(20 * np.log10(rms(x)) for x in (vo, music, fx, amb)))
out = out / (np.abs(out).max() + 1e-9) * .95; out = np.stack([limit(out[:, c], .95) for c in range(2)], 1)
out = out[:int(DUR * SR)]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), out.astype(np.float32), SR)
print('mix', len(out) / SR, 's')
