# test_yaz.mjs Reels'inin sesi: sentezlenmiş yumuşak akorlar ve ekrandaki hareketlere denk gelen kısa sesler.
# Kullanım: python3 tools/ozel/video/test_yaz_ses.py <çıktı.wav>
import sys, wave
import numpy as np
SR = 48000; S = 10.0
x = np.zeros(int(SR * S))
def ekle(t, y):
    i = int(t * SR); n = min(len(y), len(x) - i); x[i:i + n] += y[:n]
def nota(f, sure, g, sonum):
    t = np.arange(int(SR * sure)) / SR
    return g * np.exp(-t * sonum) * np.minimum(t / .006, 1) * (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t))
AK = [(261.6, 329.6, 392.0), (220.0, 261.6, 329.6), (174.6, 220.0, 261.6), (196.0, 246.9, 293.7)]
for k in range(20):
    a = AK[(k // 4) % 4]
    ekle(k * .5, nota(a[0] / 2, .5, .10, 5))
    ekle(k * .5, nota(a[k % 3] * 2, .5, .07, 7)); ekle(k * .5 + .25, nota(a[(k + 1) % 3] * 2, .4, .05, 8))
for i in range(11): ekle(3.15 + i * .13, nota(520 * 2 ** (i / 12), .15, .16, 26))
for f in (1046.5, 1318.5, 1568.0): ekle(4.75, nota(f, .7, .10, 6))
for i in range(4): ekle(6.6 + i * .22, nota(1500, .05, .16, 90))
ekle(7.8, nota(784, .5, .16, 9)); ekle(7.9, nota(1174.7, .7, .16, 7))
x[-int(SR * .6):] *= np.linspace(1, 0, int(SR * .6))
x = x / np.abs(x).max() * .75
w = wave.open(sys.argv[1], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.repeat(x[:, None], 2, 1) * 32767).astype("<i2").tobytes()); w.close()
