# SKYBUS (Mid-century Toon cut) — an original bright cool-jazz combo, foley, ambience and narration → out/mix.wav
# Vibraphone (charleston comping, step stingers), walking pizzicato bass, brushes, a flute that answers in the gaps
# between lines, celesta sparkles. 132 BPM, swung. Everything is synthesized from events.json (the film's own timeline).
import sys, os, json, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB', '/root/lemo-opuscar')
sys.path.insert(0, os.path.join(LIB, 'core/audio'))
from sfx import *
from scipy.signal import resample_poly

E = json.load(open(os.path.join(HERE, 'events.json'))); DUR = E['dur']; EV = E['ev']
N = int((DUR + .5) * SR); tt = np.arange(N) / SR
rng = np.random.default_rng(1950)
ev = lambda ty: [e for e in EV if e['type'] == ty]
scene = {e['id']: e['t'] for e in ev('scene')}
music, amb, fx, vo = (np.zeros((N, 2)) for _ in range(4))
BPM = 132; BEAT = 60 / BPM; BAR = 4 * BEAT; SW = BEAT * .62   # swung second eighth
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)

def pl(_preset, m, d=.4, v=.8):   # pizzicato upright bass: a plucked, quickly damped string with a woody thump
    t = t_(d + .25); f = mtof(m)
    x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (3.5 + 2.2 * k)) / k ** 1.3 for k in range(1, 7))
    x += lp(noise(d + .25), 220) * np.exp(-t / .02) * .4
    x *= np.minimum(1, t / .003) * np.where(t < d, 1, np.exp(-(t - d) / .06)); return x * .35 * v
def vibes(m, d=1.6, v=.5):
    t = t_(d); f = mtof(m)
    x = (np.sin(2 * np.pi * f * t) * np.exp(-t / .9) + .32 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / .18) + .1 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t / .05))
    x *= 1 + .28 * np.sin(2 * np.pi * 5.6 * t)              # the motor tremolo
    x *= np.minimum(1, t / .004); return x * v
def chord(ms, at, d=1.6, v=.22, pan=0., spread=0.):
    for i, m in enumerate(ms): add(music, vibes(m, d, v), at + i * spread, 1, pan)
def flute(m, d, v=.22):
    t = t_(d); f = mtof(m) * (1 + .006 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / .25))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + .18 * np.sin(2 * ph) + .06 * np.sin(3 * ph) + .05 * bp(noise(d), 1500, 6000)
    env = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .08); return x * env * v
def celesta(m, v=.16, d=1.0):
    t = t_(d); f = mtof(m); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / .08)) * np.exp(-t / .35) * v
def brush_tap(v=.1): d = .09; return hp(noise(d), 2500) * env_exp(d, .025) * v
def ride(v=.08): d = .6; t = t_(d); return (hp(noise(d), 5000) * .6 + sum(np.sin(2 * np.pi * f * t) for f in (3150, 4270, 5590)) * .08) * env_exp(d, .22) * v

# harmony: (time from, chords as [root, quality]) — F major home, a tenser turn for the laws, up a step for the payoff
Q = {'M7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'M9': [0, 4, 7, 11, 14]}
HOME = [(53, 'M7'), (50, 'm7'), (55, 'm7'), (48, '7')]          # F  Dm  Gm  C7
TENSE = [(46, 'M7'), (45, '7'), (50, 'm7'), (43, '7')]          # Bb A7  Dm  G7 (resolves to C on the next turn)
UP = [(55, 'M7'), (52, 'm7'), (57, 'm7'), (50, '7')]            # G  Em  Am  D7
def prog_at(t):
    if t >= scene['laws'] and t < scene['plan']: return TENSE
    if t >= scene['plan'] and t < scene['end']: return UP
    return HOME
bar_t = lambda b: b * BAR
nb = int(DUR / BAR) + 1
quiet = [(17.72, 18.12), (54.9, 55.25)]      # silence before the ramp unfolds; room tone only before the end card
def is_quiet(t): return any(a <= t < b for a, b in quiet)
for b in range(nb):
    t0 = bar_t(b)
    if t0 >= scene['end']: break
    P = prog_at(t0); root, q = P[b % 4]; ms = [root + 12 + i for i in Q[q]]
    dbl = scene['plan'] <= t0 < scene['end']
    # vibes: charleston (beat 1, the "and" of 2)
    for at in (t0, t0 + BEAT + SW):
        if not is_quiet(at): chord(ms, at, 1.3, .16, -.25)
    # walking bass: root, third/fifth, fifth, chromatic approach to next root
    nroot = P[(b + 1) % 4][0]
    walk = [root - 12, root - 12 + Q[q][1], root - 12 + 7, nroot - 12 + (1 if nroot < root else -1)]
    for i, m in enumerate(walk):
        at = t0 + i * BEAT
        if not is_quiet(at): add(music, pl('upright_bass_pizz', m - 12 + 12, BEAT * .95, .78), at, 1.4, .1)
    # brushes: taps on 2 and 4 (+ swung ghost notes), a ride on the payoff
    for i in range(4):
        at = t0 + i * BEAT
        if is_quiet(at): continue
        if i % 2: add(music, brush_tap(.12), at, 1, .3)
        add(music, brush_tap(.04), at + SW, 1, .35)
        if dbl: add(music, ride(.07), at, 1, -.4); add(music, ride(.04), at + SW, 1, -.4)
# the brush swirl: a soft, continuous swish that breathes on the beat
sw = bp(rng.standard_normal(N), 3000, 9000) * (.5 + .5 * np.sin(2 * np.pi * tt / (2 * BEAT)) ** 2) * .012
for a, b in quiet + [(scene['end'] + .6, DUR + 1)]: sw[int(a * SR):int(b * SR)] = 0
music += sw[:, None]
# flute answers in the gaps between narration lines
vo_ev = ev('vo'); D = json.load(open(os.path.join(HERE, 'voices', 'dur.json')))
gaps = [(vo_ev[i]['t'] + D[vo_ev[i]['id']] + .1, vo_ev[i + 1]['t'] - .1) for i in range(len(vo_ev) - 1)]
LICKS = [[0, 4, 7, 9], [7, 9, 12, 14], [12, 9, 7, 4], [4, 7, 11, 12]]
for i, (a, b) in enumerate(gaps):
    if b - a < .7: continue
    P = prog_at(a); root = P[int(a / BAR) % 4][0] + 24; L = LICKS[i % len(LICKS)]
    n = min(len(L), int((b - a) / (BEAT * .5)))
    for k in range(n): add(music, flute(root + L[k], BEAT * .55, .2), a + k * BEAT * .5 + (k % 2) * (SW - BEAT * .5), 1, .25)
# step stingers: a vibraphone glissando into each step chord
for t in (scene['ramp'], scene['face']):
    for k in range(8): add(music, vibes(65 + k * 2, .6, .1), t - .45 + k * .05, 1, .2)
    chord([65, 69, 72, 76], t, 2.2, .2, 0)
# the end: a held F major 9 with a celesta arpeggio
fin = [e['t'] for e in ev('final')][0]
chord([41 + 12, 53, 57, 60, 64, 67], fin - .1, 4.0, .2, 0, .06)
for k, m in enumerate([77, 81, 84, 88, 91]): add(music, celesta(m, .12), fin + .3 + k * BEAT * .5, 1, .3)
add(music, pl('upright_bass_pizz', 29, 3.0, .9), fin - .1, 1.4)

# —— foley ——
def honk():
    d = .16; t = t_(d); x = np.sign(np.sin(2 * np.pi * 420 * t)) * .5 + np.sign(np.sin(2 * np.pi * 528 * t)) * .5
    return bp(x, 300, 2500) * np.minimum(1, t / .005) * np.minimum(1, (d - t) / .02)
def glide(f0, f1, d, v=.3):
    t = t_(d); f = np.geomspace(f0, f1, len(t)) * (1 + .02 * np.sin(2 * np.pi * 6 * t)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** .5 * v
def pip(f=1400, d=.09): t = t_(d); return np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / d) * .35
def scratch(d=.5): t = t_(d); return bp(noise(d), 2000, 6000) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 9 * t))) * np.sin(np.pi * t / d) * .25
for e in EV:
    t, ty = e['t'], e['type']
    if ty == 'honk': add(fx, honk(), t, .25, -.3); add(fx, honk(), t + .22, .25, -.3)
    elif ty == 'swish': add(fx, whoosh(.4), t, .35)
    elif ty == 'pen': add(fx, scratch(.9), t, .5, .2)
    elif ty == 'stamp': add(fx, thump(.8, 95), t, .55); add(fx, click(1.3, .5), t, .35)
    elif ty == 'iris': add(fx, hp(noise(.2), 3000) * env_exp(.2, .06), t, .18)
    elif ty == 'thunk': add(fx, thump(.8, 70), t, .5)
    elif ty == 'unfold': add(fx, clack(1.0, .7), t + .05, .4); add(fx, clack(1.2, .6), t + .6, .4); add(fx, creak(.5), t + .1, .15)
    elif ty == 'slide': add(fx, glide(500, 900, .4, .25), t, .6); add(fx, ding(.5), t + .4, .3)
    elif ty == 'roll': add(fx, rumble(2.0, .5), t, .35)
    elif ty == 'chime': add(fx, ding(.6), t, .35); add(music, celesta(84, .12), t + .1, 1, .3)
    elif ty == 'strike': add(fx, scratch(.18), t + .25, .8)
    elif ty == 'pip': add(fx, pip(1300), t, .7); add(fx, pip(1800), t + .12, .7)
    elif ty == 'lift': add(fx, lp(noise(2.6), 600) * np.sin(np.pi * t_(2.6) / 2.6) * .25, t, .6)
    elif ty == 'blink': [add(fx, click(1.6, .4), t + k * .18, .25) for k in range(3)]
    elif ty == 'whistleUp': add(fx, glide(520, 1500, .9), t, .7)
    elif ty == 'alarm': [add(fx, pip(f, .2), t + k * .25, .9) for k, f in enumerate([880, 660, 880, 660])]
    elif ty == 'whistleDown': add(fx, glide(1500, 600, 1.2), t, .7)
    elif ty == 'hum': d = 7.6; add(fx, (np.sin(2 * np.pi * 110 * t_(d)) * .3 + lp(noise(d), 400) * .4) * np.sin(np.pi * t_(d) / d) * .25, t, .5)
# ambience: warm room tone everywhere, a soft street murmur under the jam
amb += (lp(brown(DUR + .5), 300)[:N] * .02)[:, None]
st = bp(rng.standard_normal(N), 200, 900) * np.clip((scene['meet'] - tt) / 1.0, 0, 1) * .03
amb += st[:, None]

# —— narration ——
for e in vo_ev:
    x, sr = sf.read(os.path.join(HERE, 'voices', e['id'] + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr)
    x = compress(x / (np.abs(x).max() + 1e-9) * .9, thr=.3, ratio=3)
    add(vo, x, e['t'], 1, 0)
vo_env = np.convolve(np.abs(vo[:, 0]), np.ones(int(.25 * SR)) / int(.25 * SR), 'same')
duck = 1 - .6 * np.clip(vo_env / (vo_env.max() * .15 + 1e-9), 0, 1)
def rms(x): return np.sqrt(np.mean(x[np.abs(x).sum(1) > 1e-4] ** 2) + 1e-12)
music *= .34 / (np.abs(music).max() + 1e-9)
out = vo + music * duck[:, None] + fx * .9 + amb * .8
print('rms dB  vo %.1f  music %.1f  fx %.1f  amb %.1f' % tuple(20 * np.log10(rms(x)) for x in (vo, music, fx, amb)))
out = out / (np.abs(out).max() + 1e-9) * .95; out = np.stack([limit(out[:, c], .95) for c in range(2)], 1)
out = out[:int(DUR * SR)]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), out, SR, subtype='PCM_24')
print('mix', len(out) / SR, 's')
