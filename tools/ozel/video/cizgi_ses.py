#!/usr/bin/env python3
"""pazar.cjs ve mola.cjs videolarının sesi: kayıtları cümle cümle dizer, müzik ve efekt üretir, sahne saatlerini sese göre kurar.

Kullanım: python cizgi_ses.py <klasör> <pazar|mola>   (numpy gerekir; klasörde kişi başına bir mp3: p1, p2, p3, k, faz / e, ist, k, faz)
Çıktı: ses.wav, agiz.json (30 fps ağız açıklığı), zaman.json (Z, replik saatleri, toplam süre; .cjs bunu okur)"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

R, FPS = 48000, 30
K, AD = Path(sys.argv[1]), sys.argv[2]
# (kişi, kayıttaki baş, son, önceki repliğin bitişinden sonra boşluk, bu repliğe bağlı sahne saatleri: ad → "b" (başlangıç) ya da "s" (bitiş) + fark)
PLAN = {
    "pazar": dict(hiz=1.07, bas=.12, kuyruk=2.6, replik=[
        ("p1", 0, 1.08, 0, {}), ("p1", 1.15, 3.04, .06, {"p2": ("s", .1)}),
        ("p2", 0, 1.25, .2, {}), ("p2", 1.44, 4.0, .06, {"p3": ("s", .1)}),
        ("p3", 0, 1.58, .28, {}), ("p3", 1.68, 3.5, .06, {"dur": ("s", .1)}),
        ("k", 0, 1.83, .25, {}), ("k", 1.94, 3.25, .06, {"faz": ("b", .25)}),
        ("faz", 0, .82, .1, {}), ("faz", .94, 2.7, .05, {"tel": ("s", -.1)}),
        ("k", 3.8, 5.4, .22, {"yanit": ("s", .05)}), ("faz", 2.8, 5.28, .15, {}), ("faz", 5.42, 7.2, .08, {"shell": ("b", -.15), "poset": ("s", .2)}),
        ("p1", 3.65, 4.73, .3, {"son": ("s", .15)})]),
    "mola": dict(hiz=1.08, bas=.1, kuyruk=2.6, replik=[
        ("e", 0, 2.36, 0, {}), ("e", 2.6, 4.05, .15, {"gur": ("b", 0), "cay": ("s", .15)}),
        ("ist", .18, 2.8, .25, {"yol": ("s", .1)}), ("k", 0, 3.48, .22, {"nasil": ("s", .08)}),
        ("e", 5.57, 6.92, .16, {"faz": ("s", .06)}), ("k", 3.74, 4.62, .16, {"tel": ("s", .5)}),
        ("k", 4.7, 6.72, .65, {"ek1": ("s", .05)}), ("faz", 0, 2.92, .15, {}), ("faz", 3.1, 4.7, .1, {"ek2": ("b", -.1), "kiy": ("s", .25)}),
        ("k", 7.26, 8.9, .42, {"ac": ("s", .5)}), ("e", 7.46, 9.6, .62, {"son": ("s", .15)})]),
}[AD]
rng = np.random.default_rng(3)


def oku(ad):
    ham = subprocess.run(["ffmpeg", "-v", "error", "-i", str(K / f"{ad}.mp3"), "-af", "loudnorm=I=-15:TP=-2", "-ac", "1", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(ham, np.float32)


def hizla(p):
    c = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", "-af", f"atempo={PLAN['hiz']}", "-f", "f32le", "-"], input=p.astype("<f4").tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(c, np.float32).astype(float).copy()


kayit = {r[0]: oku(r[0]) for r in PLAN["replik"]}
Z, saat, parca, t = {}, [], [], PLAN["bas"]
for ad, b, s, bosluk, bag in PLAN["replik"]:
    p = hizla(kayit[ad][int(b * R):int(s * R)])
    f = int(.015 * R)
    p[:f] *= np.linspace(0, 1, f)
    p[-f:] *= np.linspace(1, 0, f)
    t += bosluk
    son = t + len(p) / R
    saat.append([round(t, 2), round(son, 2)])
    parca.append((ad, t, p))
    for z, (yer, fark) in bag.items():
        Z[z] = round((t if yer == "b" else son) + fark, 2)
    t = son
T = round(np.ceil((Z["son"] + PLAN["kuyruk"]) * FPS) / FPS, 3)
N = int(T * R)
iz = {a: np.zeros(N) for a in kayit}
for ad, b, p in parca:
    i = int(b * R)
    iz[ad][i:i + len(p)] += p[:N - i]


def zarf(x):
    adim = R // FPS
    e = np.array([np.sqrt(np.mean(x[i:i + adim] ** 2)) for i in range(0, N - adim + 1, adim)])
    return [round(float(v), 3) for v in np.clip(e / (np.percentile(e[e > .01], 90) + 1e-9), 0, 1)]


(K / "agiz.json").write_text(json.dumps({a: zarf(x) for a, x in iz.items()}))
(K / "zaman.json").write_text(json.dumps({"Z": Z, "KON": saat, "TOPLAM": T}))
muz, efk = np.zeros(N + R * 3), np.zeros(N + R * 3)


def ekle(h, t, y):
    i = int(t * R)
    h[i:i + len(y)] += y[:max(0, len(h) - i)]


def nota(h, t, m, s, d, har=.3):
    a = np.arange(int(R * d)) / R
    f = 440 * 2 ** ((m - 69) / 12)
    ekle(h, t, s * (np.sin(2 * np.pi * f * a) + har * np.sin(4 * np.pi * f * a) * np.exp(-a * 9) + har * .4 * np.sin(6 * np.pi * f * a) * np.exp(-a * 14)) * np.exp(-a * 5 / d) * np.minimum(1, a / .004))


def kay(t, f0, f1, d, s, h=efk):
    a = np.arange(int(R * d)) / R
    ekle(h, t, s * np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * a / d) / R) * np.exp(-a * 3 / d) * np.minimum(1, a / .004))


def tek(t, s):
    ekle(muz, t, np.diff(rng.standard_normal(2401)) * np.exp(-np.arange(2400) / 260) * s)


def hop(t, s=.3):
    kay(t, 380, 860, .12, s)


def ruzgar(t, d=.4, s=.4):
    n = int(R * d)
    ekle(efk, t, np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same") * np.sin(np.linspace(0, np.pi, n)) ** 2 * s * 2)


def zil(t, l=(72, 76, 79, 84), s=.28):
    for i, m in enumerate(l):
        nota(efk, t + i * .07, m, s, .9)


def oyun_havasi(b, s, v=60 / 132):  # darbuka (düm tek) + hicaz ezgi
    ezgi = [62, 63, 66, 67, 69, 67, 66, 63, 62, 66, 67, 69, 70, 69, 67, 66]
    t, k = b, 0
    while t < s - .3:
        if k % 8 in (0, 3):
            kay(t, 130, 58, .2, .55, muz)
        elif k % 8 in (2, 4, 6):
            tek(t, .11)
        else:
            tek(t, .045)
        if k % 2 == 0:
            nota(muz, t, ezgi[(k // 2) % 16] + 12, .13, .28, .5)
        if k % 8 == 0:
            nota(muz, t, 38 if (k // 8) % 4 < 3 else 43, .3, .5, .5)
        t += v / 2
        k += 1


def tinga(b, s, akor, v, parlak):
    t, k = b, 0
    while t < s - .2:
        bas, ak = akor[(k // 4) % 4]
        nota(muz, t, bas - (0 if k % 2 == 0 else 5), .28, .35, .5)
        if parlak or k % 2:
            nota(muz, t + v / 2, ak[k % 3] + 12, .13, .24)
        if parlak:
            nota(muz, t, ak[(k + 1) % 3] + 24, .08, .3)
            tek(t + v / 2, .05)
        t += v
        k += 1


NESE = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]
SIKINTI = [(45, [57, 60, 64]), (44, [56, 60, 63]), (43, [55, 59, 62]), (40, [56, 59, 64])]
if AD == "pazar":
    oyun_havasi(0, Z["tel"])
    tinga(Z["tel"], Z["poset"], NESE, 60 / 126, True)
    oyun_havasi(Z["son"], T)
    for z in ("p2", "p3"):
        ruzgar(Z[z] - .2)
        hop(Z[z] + 1.1)
    hop(1.1)
    kay(Z["dur"], 240, 80, .25, .6)
    kay(Z["faz"] + .4, 1200, 300, .32, .25)
    kay(Z["faz"] + .72, 200, 70, .2, .55)
    for z in ("yanit", "shell"):
        hop(Z[z] - .12, .3)
    zil(Z["shell"] + .32)
    zil(Z["son"] + .1, (72, 76, 79, 84, 88))
else:
    tinga(0, Z["yol"], SIKINTI, 60 / 84, False)
    tinga(Z["yol"], Z["nasil"], NESE, 60 / 126, True)
    tinga(Z["faz"], Z["ac"], NESE, 60 / 126, True)
    tinga(Z["ac"], Z["son"], SIKINTI, 60 / 84, False)
    tinga(Z["son"], T, NESE, 60 / 126, True)
    for i in range(int(Z["yol"] / .5)):  # saat tıkırtısı
        kay(.25 + i * .5, 2100 if i % 2 else 1700, 1500, .03, .16)
    a = np.arange(int(R * .9)) / R  # karın gurultusu
    ekle(efk, Z["gur"] - .1, .5 * np.sin(2 * np.pi * np.cumsum(75 + 22 * np.sin(2 * np.pi * 7 * a)) / R) * (.6 + .4 * np.sin(2 * np.pi * 19 * a)) * np.sin(np.pi * a / .9))
    for z in ("yol", "nasil", "ac"):
        ruzgar(Z[z] - .18)
    kay(Z["faz"] + .3, 1200, 300, .32, .25)
    kay(Z["faz"] + .62, 200, 70, .2, .55)
    for z in ("ek1", "ek2"):
        hop(Z[z] - .12, .3)
    hop(Z["kiy"] + .4)
    hop(Z["kiy"] + .8)
    zil(Z["kiy"] + 1.2)
    zil(Z["son"] + .1, (72, 76, 79, 84, 88))
kon = sum(iz.values())
g = np.convolve(np.abs(kon), np.ones(R // 5) / (R // 5), "same")
x = kon + muz[:N] * .4 / np.abs(muz).max() * (1 - .62 * np.clip(g * 12, 0, 1)) + efk[:N] * .5
x[-R // 2:] *= np.linspace(1, 0, R // 2)
ham = K / "ses_ham.wav"
with wave.open(str(ham), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(R)
    w.writeframes((np.tanh(x) * .8 * 32767).astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(ham), "-af", "loudnorm=I=-15:TP=-2:LRA=9", "-ar", str(R), str(K / "ses.wav")], check=True)
print(AD, T, "sn", json.dumps(Z))
