#!/usr/bin/env python3
"""kapida.cjs videosunun sesi: Kaya (güvenlik) + Özge (WattKaç) cümleleri, burada üretilen müzik ve efektler.
Kullanım: kapida_ses.py <klasör>  (kaya.mp3, ozge.mp3) → ses.wav + agiz.json (30 fps ağız açıklığı)"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

R, T, FPS = 48000, 20.5, 30
K = Path(sys.argv[1])
# ses, kayıttaki baş, son, videodaki saniye
CUMLE = [("kaya", 0, 1.1, .3), ("kaya", 1.2, 1.9, 1.4), ("ozge", 0, 1.2, 2.05), ("ozge", 1.24, 3.5, 3.28), ("kaya", 2.36, 5.0, 5.55), ("ozge", 3.74, 4.6, 8.2),
         ("ozge", 4.66, 6.0, 9.1), ("ozge", 6.12, 8.68, 10.6), ("ozge", 8.82, 10.45, 13.05), ("kaya", 6.02, 7.65, 16.35), ("ozge", 10.52, 11.3, 18.15)]
N = int(R * T)
rng = np.random.default_rng(3)


def oku(ad):
    ham = subprocess.run(["ffmpeg", "-v", "error", "-i", str(K / f"{ad}.mp3"), "-af", "loudnorm=I=-15:TP=-2", "-ac", "1", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(ham, np.float32)


kayit = {a: oku(a) for a in ("kaya", "ozge")}
iz = {a: np.zeros(N) for a in kayit}
for ad, b, s, t in CUMLE:
    p = kayit[ad][int(b * R):int(s * R)].astype(float).copy()
    f = int(.015 * R)
    p[:f] *= np.linspace(0, 1, f)
    p[-f:] *= np.linspace(1, 0, f)
    i = int(t * R)
    iz[ad][i:i + len(p)] += p


def zarf(x):
    adim = R // FPS
    e = np.array([np.sqrt(np.mean(x[i:i + adim] ** 2)) for i in range(0, N - adim + 1, adim)])
    return [round(float(v), 3) for v in np.clip(e / (np.percentile(e[e > .01], 90) + 1e-9), 0, 1)]


(K / "agiz.json").write_text(json.dumps({a: zarf(x) for a, x in iz.items()}))
muz, efk = np.zeros(N + R * 3), np.zeros(N + R * 3)


def ekle(h, t, y):
    i = int(t * R)
    h[i:i + len(y)] += y[:max(0, len(h) - i)]


def nota(h, t, m, s, d, har=.3):
    a = np.arange(int(R * d)) / R
    f = 440 * 2 ** ((m - 69) / 12)
    ekle(h, t, s * (np.sin(2 * np.pi * f * a) + har * np.sin(2 * np.pi * f * 2 * a) * np.exp(-a * 9)) * np.exp(-a * 5 / d) * np.minimum(1, a / .004))


def kay(t, f0, f1, d, s):
    a = np.arange(int(R * d)) / R
    ekle(efk, t, s * np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * a / d) / R) * np.exp(-a * 3 / d) * np.minimum(1, a / .004))


v = 60 / 126
sinsi = [(45, [57, 60, 64]), (45, [57, 60, 64]), (41, [57, 60, 65]), (40, [56, 59, 64])]  # merak: La minör
nese = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]  # sevinç: Do majör
t, k = 0., 0
while t < T - 1:
    bas, ak = (sinsi if t < 14.2 else nese)[k % 4]
    for i in range(4):
        nota(muz, t + i * v, bas - (0 if i % 2 == 0 else 5), .3, .35, .5)
        nota(muz, t + (i + .5) * v, ak[i % 3] + 12, .13, .22)
        if t > 14.2:
            nota(muz, t + i * v, ak[(i + 1) % 3] + 24, .09, .3)
        z = rng.standard_normal(1500) * np.exp(-np.arange(1500) / 220) * (.05 if t > 14.2 else .025)
        ekle(muz, t + (i + .5) * v, z)
    t += 4 * v
    k += 1
kay(.18, 700, 180, .16, .5)  # el önüne iner
kay(.42, 260, 90, .22, .6)
for q in (8.0, 14.5):
    kay(q, 420, 900, .12, .25)
for i in range(12):  # test ekibi düşer
    kay(14.72 + i * .11, 300 + i * 45, 620 + i * 60, .09, .42)
n = int(R * .9)  # kapı açılır
ekle(efk, 16.05, np.convolve(rng.standard_normal(n), np.ones(24) / 24, "same") * np.sin(np.linspace(0, np.pi, n)) * .5)
for i, m in enumerate((72, 76, 79, 84, 88)):
    nota(efk, 18.05 + i * .07, m, .28, .9)
kon = iz["kaya"] + iz["ozge"]
g = np.convolve(np.abs(kon), np.ones(R // 5) / (R // 5), "same")
x = kon + muz[:N] * .42 / np.abs(muz).max() * (1 - .62 * np.clip(g * 12, 0, 1)) + efk[:N] * .55
x[-R // 2:] *= np.linspace(1, 0, R // 2)
x = np.tanh(x * 1.05) * .82
with wave.open(str(K / "ses.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(R)
    w.writeframes((x * 32767).astype("<i2").tobytes())
