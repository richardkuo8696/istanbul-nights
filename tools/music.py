"""配樂：用希賈茲調式（D E♭ F♯ G A B♭ C）自己譜、自己合成。執行：python3 tools/music.py，需要 numpy 和 ffmpeg。"""
import numpy as np, subprocess, os, sys
SR = 44100
rng = np.random.default_rng(1453)
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'music')
SC = [0, 1, 4, 5, 7, 8, 10]
def deg(d, root=50): return root + 12 * (d // 7) + SC[d % 7]
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(f, d, bright=.5, v=1.):
    """撥弦（Karplus–Strong）"""
    n = int(SR * d); p = int(SR / f)
    x = rng.uniform(-1, 1, p); k = max(1, int((1 - bright) * 9)); x = np.convolve(np.r_[x, x], np.ones(k) / k)[k:k + p]
    out = np.empty(n); buf = x - x.mean(); decay = .996 if f > 200 else .9975
    i = 0
    while i < n:
        m = min(p, n - i); out[i:i + m] = buf[:m]; buf = decay * .5 * (buf + np.roll(buf, 1)); i += p
    out *= np.exp(-np.arange(n) / SR * 1.4); out[-400:] *= np.linspace(1, 0, 400)
    return out / (np.abs(out).max() + 1e-9) * v
def ney(f, d, v=1.):
    n = int(SR * d); t = np.arange(n) / SR
    vib = 1 + .006 * np.sin(2 * np.pi * 5.1 * t) * np.clip(t / .5 - .4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    s = np.sin(ph) + .28 * np.sin(2 * ph) + .1 * np.sin(3 * ph)
    b = rng.normal(0, 1, n); b = np.convolve(b, np.ones(14) / 14, 'same') * .16
    e = np.clip(t / .12, 0, 1) * np.clip((d - t) / .22, 0, 1)
    return (s + b) * e * v * .5
def pad(f, d, v=1.):
    n = int(SR * d); t = np.arange(n) / SR; s = 0
    for det in (-.004, 0, .005):
        for h, a in ((1, 1), (2, .35), (3, .16), (4, .06)): s = s + a * np.sin(2 * np.pi * f * (1 + det) * h * t + rng.uniform(0, 6))
    return s / 3 * np.clip(t / 1.6, 0, 1) * np.clip((d - t) / 1.6, 0, 1) * v * .4
def dum(v=1.): t = np.arange(int(SR * .42)) / SR; return (np.sin(2 * np.pi * (58 * t + 34 * (1 - np.exp(-t * 26)) / 26 * 2)) * np.exp(-t * 9) + .1 * rng.normal(0, 1, len(t)) * np.exp(-t * 90)) * v
def tek(v=1.): t = np.arange(int(SR * .13)) / SR; w = rng.normal(0, 1, len(t)); w = w - np.convolve(w, np.ones(7) / 7, 'same'); return (w * np.exp(-t * 62) * .5 + np.sin(2 * np.pi * 640 * t) * np.exp(-t * 48) * .5) * v
def shaker(v=1.): t = np.arange(int(SR * .07)) / SR; w = rng.normal(0, 1, len(t)); return (w - np.convolve(w, np.ones(4) / 4, 'same')) * np.sin(np.pi * t / .07) * v * .3
class Song:
    def __init__(s, sec): s.n = int(sec * SR); s.b = np.zeros((2, s.n))
    def put(s, x, t, pan=0., v=1.):
        i = np.arange(len(x)) + int(t * SR); i %= s.n  # 尾音繞回開頭，循環時聽不出接縫
        a = (pan + 1) * np.pi / 4
        np.add.at(s.b[0], i, x * v * np.cos(a)); np.add.at(s.b[1], i, x * v * np.sin(a))
    def save(s, name, rate='96k'):
        x = np.concatenate([s.b, s.b[:, :SR // 2]], 1)  # 多存半秒，循環點不會碰到編碼的空白
        x = x / np.abs(s.b).max() * .82; x = np.tanh(x * 1.15) / np.tanh(1.15)
        raw = (x.T * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis' if name.endswith('ogg') else 'aac', '-b:a', rate, os.path.join(OUT, name)], input=raw, check=True)
def oud(s, d, t, dur=1.8, v=.6, root=50, pan=-.15, bright=.45): s.put(pluck(hz(deg(d, root)), dur, bright, v), t, pan)

def night():
    b = 60 / 72; bars = 12; s = Song(bars * 4 * b)
    roots = [0, 0, 3, 0, -1, -1, 3, 4, 0, 0, 1, 0]
    arp = [[0, 4, 7, 4, 8, 7, 4, 2], [0, 4, 7, 9, 8, 7, 4, 1]]
    for i in range(bars):
        r = roots[i]; t0 = i * 4 * b
        s.put(pad(hz(deg(r, 38)), 4 * b + 1.6, .5), t0, -.3); s.put(pad(hz(deg(r + 4, 50)), 4 * b + 1.6, .22), t0, .35)
        for j, a in enumerate(arp[i % 2]):
            if rng.random() < .86: oud(s, r + a, t0 + j * b / 2 + rng.uniform(0, .012), 2.2, .30 + .12 * (j == 0) + rng.uniform(-.04, .04))
        s.put(dum(.42), t0); s.put(tek(.10), t0 + 2.5 * b, .3); s.put(tek(.07), t0 + 3.5 * b, .3)
    mel = [(4, 7, 3), (7, 8, 1), (8, 7, 2.5), (16, 11, 2), (18, 10, 1), (19, 9, 1), (20, 8, 1.5), (21.5, 7, 2.5), (30, 7, 1), (31, 8, 1), (32, 9, 2), (34, 8, 1), (35, 7, 1), (36, 6, 1), (37, 7, 4), (42, 5, 1), (43, 4, 3)]
    for at, d, l in mel: s.put(ney(hz(deg(d, 62)), l * b + .15, .34), at * b, .12)
    s.save('night.m4a')
def plaza():
    b = 60 / 108; bars = 16; s = Song(bars * 4 * b)
    prog = [0, 0, 3, 3, 1, 1, 0, 0, 3, 3, 4, 4, 1, 1, 0, 0]
    A = [(0, 7, .5), (.5, 8, .5), (1, 9, .75), (1.75, 8, .25), (2, 7, .5), (2.5, 6, .5), (3, 7, 1)]
    B = [(0, 4, .5), (.5, 5, .5), (1, 6, .5), (1.5, 7, .5), (2, 8, .5), (2.5, 7, .25), (2.75, 6, .25), (3, 5, .5), (3.5, 4, .5)]
    C = [(0, 11, 1), (1, 10, .5), (1.5, 9, .5), (2, 10, .5), (2.5, 9, .25), (2.75, 8, .25), (3, 9, 1)]
    D = [(0, 8, .5), (.5, 9, .25), (.75, 8, .25), (1, 7, .5), (1.5, 6, .5), (2, 5, .5), (2.5, 4, .5), (3, 7, 1)]
    tune = [A, B, A, D, B, D, A, D, C, C, B, A, C, D, B, D]
    for i in range(bars):
        t0 = i * 4 * b; r = prog[i]
        for at, k, v in [(0, dum, .62), (.5, tek, .3), (1.5, tek, .34), (2, dum, .52), (3, tek, .36), (3.5, tek, .16)]: s.put(k(v), t0 + at * b, .05 if k is dum else .28)
        for j in range(8): s.put(shaker(.22 if j % 2 else .12), t0 + j * b / 2, -.4)
        for at, d in [(0, 0), (1.5, 4), (2, 7), (3, 4)]: s.put(pluck(hz(deg(r + d, 38)), 1.1, .25, .5), t0 + at * b, 0)
        for at, d, l in tune[i]:
            oud(s, d, t0 + at * b, 1.0 + l * .4, .46, 62, -.2, .62)
            if l >= .75: oud(s, d, t0 + (at + l / 2) * b, .8, .2, 62, -.2, .55)
            if i >= 8: s.put(ney(hz(deg(d, 62)), l * b + .06, .2), t0 + at * b, .3)
        s.put(pad(hz(deg(r, 50)), 4 * b + 1.6, .2), t0, .2)
    s.save('plaza.m4a')
def vote():
    b = 60 / 92; bars = 8; s = Song(bars * 4 * b)
    for i in range(bars):
        t0 = i * 4 * b; r = [0, 0, 1, 1, 0, 0, 4, 1][i]
        for at, v in [(0, .85), (.5, .5), (2, .8), (2.5, .45)]: s.put(dum(v), t0 + at * b)
        for j in range(16):
            if rng.random() < .8: s.put(tek(.05 + .1 * (j % 4 == 2)), t0 + j * b / 4, .35 * (-1) ** j)
        for j in range(8): s.put(pluck(hz(deg(r + (7 if j % 4 == 3 else 0), 38)), .5, .35, .42), t0 + j * b / 2, -.1)
        s.put(pad(hz(deg(r, 38)), 4 * b + 1.6, .5), t0, -.2); s.put(pad(hz(deg(r + 1, 62)), 4 * b + 1.6, .1), t0, .4)
        if i % 2: 
            for j, d in enumerate([8, 7, 6, 7]): oud(s, d, t0 + (2 + j * .5) * b, .9, .3, 62, .2, .6)
    s.save('vote.m4a')
for f in (night, plaza, vote): f()
