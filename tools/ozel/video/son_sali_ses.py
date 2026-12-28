# son_sali.mjs Reels'inin sesi: sentezlenmiş yumuşak akorlar ve ekrandaki hareketlere denk gelen kısa sesler.
# Kullanım: python3 tools/ozel/video/son_sali_ses.py <çıktı.wav>
import sys, wave
import numpy as np
SR = 48000; S = 13.0
x = np.zeros(int(SR * S))
def ekle(t, y):
    i = int(t * SR); n = min(len(y), len(x) - i); x[i:i + n] += y[:n]
def nota(f, sure, g, sonum):
    t = np.arange(int(SR * sure)) / SR
    return g * np.exp(-t * sonum) * np.minimum(t / .006, 1) * (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t))
AK = [(261.6, 329.6, 392.0), (220.0, 261.6, 329.6), (174.6, 220.0, 261.6), (196.0, 246.9, 293.7)]
for k in range(26):
    a = AK[(k // 4) % 4]
    ekle(k * .5, nota(a[0] / 2, .5, .10, 5))
    ekle(k * .5, nota(a[k % 3] * 2, .5, .07, 7)); ekle(k * .5 + .25, nota(a[(k + 1) % 3] * 2, .4, .05, 8))
def zil(t, n):  # çalar saat: kısa çift ton
    for i in range(n): ekle(t + i * .075, nota(1760 if i % 2 else 1396.9, .09, .09, 38))
zil(0.0, 9); zil(1.2, 9)
for T, son in ((2.7, 11), (6.9, 7)):  # yüzde sayacı
    for i in range(son): ekle(T + .3 + i * .05, nota(700 + i * 45, .05, .10, 70))
    ekle(T + .88, nota(1046.5, .5, .15, 8)); ekle(T + .88, nota(1568.0, .5, .10, 8))
for i in range(3): ekle(3.85 + i * .3, nota((784, 987.8, 1174.7)[i], .3, .15, 14))
zil(9.7, 5); zil(10.8, 9)
x[-int(SR * .6):] *= np.linspace(1, 0, int(SR * .6))
x = x / np.abs(x).max() * .75
w = wave.open(sys.argv[1], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.repeat(x[:, None], 2, 1) * 32767).astype("<i2").tobytes()); w.close()
