"""Original soundtrack for the film, timed from out/events.json. Writes out/music.wav."""
import json, os, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "out")
ev = json.load(open(os.path.join(OUT, "events.json"))); B, SR = ev["beat"], 48000
N = int(ev["end"] * B * SR) + SR; rng = np.random.default_rng(7)
bus = {k: np.zeros((N, 2)) for k in ("good", "bad", "fx")}
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(b, beat, s, g=1.0, pan=0.0):
    i = int(beat * B * SR); s = s[: max(0, N - i)]
    bus[b][i:i + len(s), 0] += s * g * np.cos((pan + 1) * np.pi / 4) * 1.414; bus[b][i:i + len(s), 1] += s * g * np.sin((pan + 1) * np.pi / 4) * 1.414
def filt(x, lo=None, hi=None):
    F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if hi: m *= 1 / np.sqrt(1 + (f / hi) ** 6)
    if lo: m *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6)
    return np.fft.irfft(F * (m[:, None] if x.ndim == 2 else m), len(x), axis=0)
def env(n, a, r): e = np.ones(n); a = max(1, int(a * SR)); r = min(n, int(r * SR)); e[:a] = np.linspace(0, 1, a); e[n - r:] *= np.linspace(1, 0, r) ** 1.5; return e
def rhodes(m, d): t = T(d); f = hz(m); return np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 2 * t) + 0.5 * np.exp(-t * 14) * np.sin(2 * np.pi * f * 14 * t)) * np.exp(-t * 1.5) * env(len(t), .004, .08)
def bass(m, d): t = T(d); f = hz(m); return np.tanh(1.8 * (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t))) * np.exp(-t * 1.2) * env(len(t), .006, .05)
def pluck(m, d=.5): t = T(d); f = hz(m); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (6 + 4 * k)) / k for k in (1, 2, 3, 4, 5)) * env(len(t), .002, .1)
def organ(m, d): t = T(d); f = hz(m) * (1 + .004 * np.sin(2 * np.pi * 6 * t)); return sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in (1, 2, 3)) * env(len(t), .02, .06)
def kick(): t = T(.32); return np.sin(2 * np.pi * np.cumsum(48 + 110 * np.exp(-t * 32)) / SR) * np.exp(-t * 11)
def noise(d, lo, hi, dec): t = T(d); return filt(rng.standard_normal(len(t)), lo, hi) * np.exp(-t * dec)
KICK, HAT, OPEN = kick(), noise(.08, 7000, None, 60), noise(.22, 6000, None, 16)
SNARE = noise(.2, 1200, 7000, 22) + .5 * np.sin(2 * np.pi * 190 * T(.2)) * np.exp(-T(.2) * 26)
CLAP = sum(np.pad(noise(.16, 900, 5000, 26), (int(k * .011 * SR), 0))[: int(.16 * SR)] for k in range(3)) * .6
CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]; ROOT = [41, 40, 38, 36]

skips = [k for k in ev["keys"] if ev["montage"] + 8 <= k < ev["montage"] + 12]
def shift(b): return 0 if b < skips[0] else 3 if b < skips[1] else 5
def bar(b0, full, start=0, stop=4, drums=True):
    i = int(b0 // 4) % 4; tr = lambda b: shift(b) if b < ev["mend"] else 5
    for b in ([0, 1.5, 2.5, 3.5] if full else [0, 2.5]):
        if start <= b < stop:
            for k, m in enumerate(CH[i]): add("good", b0 + b + k * .012, rhodes(m + tr(b0 + b) + 12, 1.0 if full else 1.7), .07 if full else .085, (k - 1.5) * .3)
    for b, o in ([(0, 0), (.75, 0), (1.5, 12), (2, 0), (2.75, 7), (3.5, 12)] if full else [(0, 0), (1.5, 0), (2.5, 7)]):
        if start <= b < stop: add("good", b0 + b, bass(ROOT[i] + o + tr(b0 + b), .36 if full else .6), .26)
    if full:
        for s in range(8):
            b = s * .5
            if start <= b < stop: add("good", b0 + b, pluck([CH[i][s % 4], CH[i][(s * 3) % 4] + 12][s % 2] + 24 + tr(b0 + b)), .075, .5 * (-1) ** s)
    if not drums: return
    for b in ([0, 1, 2, 3] if full else [0, 1.75, 2.5]):
        if start <= b < stop: add("good", b0 + b, KICK, .62 if full else .45)
    for b in (1, 3):
        if start <= b < stop: add("good", b0 + b, CLAP if full else SNARE, .34 if full else .2)
    for s in range(8):
        b = s * .5 + (.07 if s % 2 and not full else 0)
        if start <= b < stop: add("good", b0 + b, OPEN if full and s % 2 else HAT, .13 if s % 2 else .08, .25)

for b0 in range(0, 16, 4): bar(b0, False)
bar(16, False, stop=.6)
bar(36, True, start=2)
for b0 in range(40, 88, 4): bar(b0, True)
for k, m in enumerate([36, 48, 55, 59, 64, 67, 72]): add("good", 88 + k * .05, rhodes(m + 5, 3.2) if k else bass(41, 1.6), .1 if k else .3, (k - 3) * .2)

# The song nobody asked for, and nobody can get to.
for i, b0 in enumerate(np.arange(16.7, 31.5, 2)):
    c = [[60, 64, 67], [62, 65, 69], [59, 62, 67], [60, 64, 67]][i % 4]
    for b in (0, .75, 1.5):
        for m in c: add("bad", b0 + b, organ(m + 12, .16), .05)
    for b, m in ((0, 0), (.5, 2), (1, 1), (1.5, 2)): add("bad", b0 + b, organ(c[m] + 24, .24), .06)
    for b in (0, 1): add("bad", b0 + b, bass(c[0] - 24, .4), .16)

def clack(p=1.0): t = T(.09); return (noise(.09, 1500, 6500, 70) * .9 + np.sin(2 * np.pi * 210 * p * t) * np.exp(-t * 55))
def tick(): return noise(.03, 2500, 9000, 160)
def whoosh(d=.45): t = T(d); return filt(rng.standard_normal(len(t)), 500, 4000) * np.sin(np.pi * t / d) ** 3
def pop(p): t = T(.14); return np.sin(2 * np.pi * np.cumsum(p * (1 + .9 * np.exp(-t * 40))) / SR) * np.exp(-t * 26)
for i, p in enumerate(ev["presses"]): add("fx", p, clack(1 + .5 * max(0, p - 28) / 4), .42 if p < 28.5 else .24, -.2 + .4 * (i % 2))
for b in (18.5, 19): add("fx", b, clack(), .3)
for b in ev["clicks"] + ev["mclicks"]: add("fx", b, tick(), .5)
for b in ev["keys"]: add("fx", b - .08, clack(1.2), .42)
for b in (3.65, 7.65, 11.65, 15.6, 23.45, 25.7, 26.7, 28.0, ev["mend"] + 1.6): add("fx", b, whoosh(.5), .16)
for i in range(8): add("fx", ev["montage"] + 4 * i - .35, whoosh(.36), .2)
for i in range(4): add("fx", ev["mend"] + [.3, 2.7, 3.2, 3.7][i], pop([440, 554, 659, 880][i]), .2)
n = int(3.5 * B * SR); r = np.arange(n) / n; add("fx", 28.5, (filt(rng.standard_normal(n), 800, 6000) * .12 + .1 * np.sin(2 * np.pi * np.cumsum(180 + 620 * r ** 2) / SR)) * r ** 2, .8)
for b in (32.5, 33.5, 34.5): add("fx", b, KICK, .9); add("fx", b, noise(.25, 60, 900, 14), .5)
for b, p in ((36.68, 330), (37.26, 440), (37.55, 587)): add("fx", b, pop(p), .45)
add("fx", 38, noise(1.6, 3000, None, 3), .22)
for b in skips: t = T(.2); add("fx", b, filt(rng.standard_normal(len(t)), 700, 3500) * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 6), .3)

# Automation: muffled while the player's buried, wide open when it's in front.
t = np.arange(N) / SR / B
bad = bus["bad"]; muff = filt(bad, 250, 900); front = np.interp(t, [19.5, 19.55, 20.7, 20.75], [0, 1, 1, 0])[:, None]
gate = np.interp(t, [31.95, 32], [1, 0])[:, None]
good = bus["good"]
# Paused in the app = paused in the soundtrack.
p0, p1 = ev["mclicks"][0], ev["mclicks"][1]
good *= np.interp(t, [p0, p0 + .06, p1, p1 + .05], [1, 0, 0, 1])[:, None]
good *= np.interp(t, [16.55, 16.7, 37.9, 37.95], [1, 0, 0, 1])[:, None]
early = filt(good, None, 5200); w = (t < 20)[:, None]
mix = np.where(w, early, good) + (muff * 1.7 * (1 - front) + filt(bad, 150, 6000) * front) * gate + bus["fx"]
d = int(.19 * SR); wet = np.zeros_like(mix); wet[d:, 0] = good[:-d, 1]; wet[d:, 1] = good[:-d, 0]; mix += wet * .12
mix = mix[: int(ev["end"] * B * SR)]; mix *= np.interp(np.arange(len(mix)) / SR, [ev["end"] * B - 1, ev["end"] * B], [1, 0])[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.7) * .8) * .89
with wave.open(os.path.join(OUT, "music.wav"), "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix * 32767).astype("<i2").tobytes())
rms = lambda a, z: 20 * np.log10(np.sqrt(np.mean(mix[int(a * B * SR): int(z * B * SR)] ** 2)) + 1e-9)
print("rms dB", {k: round(rms(*k), 1) for k in ((0, 16), (17, 28), (28, 32), (35, 36), (40, 44), (p0 + .1, p1), (56, 76), (84, 88))})
