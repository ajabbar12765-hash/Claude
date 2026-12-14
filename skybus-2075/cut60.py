# Cut the 108.5 s mix down to the 1-minute edit: the same shot ranges the picture keeps, joined with short crossfades.
import numpy as np, soundfile as sf, os
HERE = os.path.dirname(os.path.abspath(__file__))
KEEP = [(0, 6.5), (11.5, 19), (32.5, 48.5), (52, 57.5), (67, 80.5), (96.5, 108.5)]   # seconds of the full timeline
d, sr = sf.read(os.path.join(HERE, 'out', 'mix.wav'))
X = int(.06 * sr)                       # 60 ms equal-power crossfade at each cut
out = None
for a, b in KEEP:
    seg = d[int(round(a * sr)):int(round(b * sr))].copy()
    if out is None: out = seg; continue
    t = np.linspace(0, np.pi / 2, X)[:, None]
    tail = out[-X:] * np.cos(t); head = seg[:X] * np.sin(t)
    # keep the total length exact: overlap X samples, then pad X samples of silence back at the very end
    out = np.concatenate([out[:-X], tail + head, seg[X:]])
want = int(round(sum(b - a for a, b in KEEP) * sr))
out = np.concatenate([out, np.zeros((want - len(out), out.shape[1]))])[:want]
sf.write(os.path.join(HERE, 'out', 'mix60.wav'), out, sr, subtype='PCM_24')
print('mix60', len(out) / sr, 's')
