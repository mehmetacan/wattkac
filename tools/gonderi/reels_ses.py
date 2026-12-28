"""WattKaç Reels ses sentezleyici (bağımlılıksız, yalnızca Python standart kütüphanesi).

Yumuşak elektrik piyano/marimba akorları ve sahne geçişlerinde hafif vurgu sesleri üretir.
Kullanım: python3 tools/gonderi/reels_ses.py <cikti.wav> <sure_sn> [gecisler_virgullu]
Örnek:    python3 tools/gonderi/reels_ses.py /tmp/ses.wav 11.5 0,2.8,7.0,9.5
"""
import array
import math
import sys
import wave

SR = 48000


def ekle(buf, t_sec, samples):
    start = int(t_sec * SR)
    if start < 0 or start >= len(buf):
        return
    n = min(len(samples), len(buf) - start)
    for i in range(n):
        buf[start + i] += samples[i]


def nota(freq, sure, gain, decay):
    n = int(SR * sure)
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    attack = max(1, int(0.006 * SR))
    for i in range(n):
        t = i / SR
        env = math.exp(-t * decay) * (i / attack if i < attack else 1.0)
        out[i] = gain * env * (math.sin(w * i) + 0.28 * math.sin(2.0 * w * i))
    return out


def main():
    if len(sys.argv) < 3:
        print("Kullanım: reels_ses.py <cikti.wav> <sure_sn> [gecisler]", file=sys.stderr)
        sys.exit(1)

    cikti = sys.argv[1]
    sure = max(2.0, float(sys.argv[2]))
    gecisler = []
    if len(sys.argv) >= 4 and sys.argv[3].strip():
        gecisler = [float(x) for x in sys.argv[3].split(",") if x.strip()]

    total = int(SR * sure)
    buf = [0.0] * total

    # Sıcak ve sakin 4 akorluk döngü (C - Am - F - G)
    akorlar = [
        (261.63, 329.63, 392.00),
        (220.00, 261.63, 329.63),
        (174.61, 220.00, 261.63),
        (196.00, 246.94, 293.66),
    ]
    adim = int(sure / 0.5)
    for k in range(adim):
        a = akorlar[(k // 4) % 4]
        ekle(buf, k * 0.5, nota(a[0] / 2.0, 0.5, 0.10, 5.0))
        ekle(buf, k * 0.5, nota(a[k % 3] * 2.0, 0.45, 0.065, 7.0))
        if k * 0.5 + 0.25 < sure:
            ekle(buf, k * 0.5 + 0.25, nota(a[(k + 1) % 3] * 2.0, 0.35, 0.045, 8.0))

    # Sahne geçişlerinde hafif vurgu (ilk sahne hariç)
    for idx, t in enumerate(gecisler):
        if idx == 0:
            ekle(buf, 0.05, nota(523.25, 0.28, 0.10, 12.0))
            ekle(buf, 0.16, nota(659.25, 0.30, 0.10, 12.0))
        elif 0.1 < t < sure - 0.3:
            ekle(buf, t, nota(880.0, 0.22, 0.11, 16.0))
            ekle(buf, t + 0.08, nota(1046.5, 0.35, 0.12, 10.0))

    # Sonda 0.6 sn yumuşak sönümleme
    fade = min(total, int(SR * 0.6))
    for i in range(fade):
        buf[total - fade + i] *= (fade - i) / fade

    peak = max((abs(v) for v in buf), default=1.0)
    scale = 0.72 / peak if peak > 1e-6 else 1.0

    pcm = array.array("h")
    for v in buf:
        s = max(-32767, min(32767, int(v * scale * 32767)))
        pcm.append(s)
        pcm.append(s)

    with wave.open(cikti, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    main()
