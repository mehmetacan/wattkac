#!/usr/bin/env python3
"""Türkiye yükseklik ızgarası (rota planlamada eğim ve sıcaklık tahmini için).

Kaynak: AWS Open Data "Terrain Tiles" (Mapzen; SRTM, GMTED, ETOPO1 vb. birleşimi), Terrarium PNG, yakınlaştırma 8 (~500 m piksel).
https://registry.opendata.aws/terrain-tiles/  ·  yükseklik = R*256 + G + B/256 - 32768 (m). Deniz (eksi) 0 yazılır.

Çıktı: site/yukseklik/<enlem>_<boylam>.bin — 1°×1° kare, 0,01° aralıkla 100×100 Int16 (küçük sonlu, metre).
Satır i: enlem = taban + (i + 0,5) × 0,01 (güneyden kuzeye); sütun j: boylam = taban + (j + 0,5) × 0,01 (batıdan doğuya).
Tamamen denizde kalan kareler yazılmaz (site eksik kareyi 0 m sayar).

Kullanım: python3 tools/yukseklik_uret.py [önbellek_klasörü]
"""
import io, math, os, struct, sys, urllib.request
from PIL import Image

Z = 8
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
ENLEM = (35, 42)    # 35..42 (42,0–43,0 dahil)
BOYLAM = (25, 44)   # 25..44
ADIM = 0.01
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = os.path.join(KOK, "site", "yukseklik")


def karo_xy(enlem, boylam):
    n = 2 ** Z
    x = (boylam + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(enlem))) / math.pi) / 2 * n
    return x, y


class Karolar:
    def __init__(self, onbellek):
        self.onbellek = onbellek
        self.d = {}
        os.makedirs(onbellek, exist_ok=True)

    def al(self, x, y):
        k = (x, y)
        if k in self.d:
            return self.d[k]
        yol = os.path.join(self.onbellek, f"{Z}_{x}_{y}.png")
        if not os.path.exists(yol):
            with urllib.request.urlopen(URL.format(z=Z, x=x, y=y), timeout=60) as r:
                veri = r.read()
            with open(yol, "wb") as f:
                f.write(veri)
        im = Image.open(yol).convert("RGB")
        px = im.load()
        self.d[k] = (px, im.size[0])
        return self.d[k]

    def yukseklik(self, fx, fy):
        """Piksel uzayında çift doğrusal (karo sınırlarını aşabilir)."""
        n = 256
        gx, gy = fx * n - 0.5, fy * n - 0.5
        x0, y0 = math.floor(gx), math.floor(gy)
        tx, ty = gx - x0, gy - y0

        def p(px_, py_):
            kx, ky = px_ // n, py_ // n
            pix, _ = self.al(kx, ky)
            r, g, b = pix[px_ - kx * n, py_ - ky * n]
            return r * 256 + g + b / 256 - 32768

        v = (p(x0, y0) * (1 - tx) * (1 - ty) + p(x0 + 1, y0) * tx * (1 - ty)
             + p(x0, y0 + 1) * (1 - tx) * ty + p(x0 + 1, y0 + 1) * tx * ty)
        return v


def main():
    onbellek = sys.argv[1] if len(sys.argv) > 1 else os.path.join("/tmp", "wk_terrarium")
    K = Karolar(onbellek)
    os.makedirs(CIKTI, exist_ok=True)
    yazilan = 0
    for la in range(ENLEM[0], ENLEM[1] + 1):
        for lo in range(BOYLAM[0], BOYLAM[1] + 1):
            deger = []
            for i in range(100):
                for j in range(100):
                    x, y = karo_xy(la + (i + 0.5) * ADIM, lo + (j + 0.5) * ADIM)
                    deger.append(max(0, min(6000, round(K.yukseklik(x, y)))))
            ad = os.path.join(CIKTI, f"{la}_{lo}.bin")
            if max(deger) <= 0:
                if os.path.exists(ad):
                    os.remove(ad)
                continue
            with open(ad, "wb") as f:
                f.write(struct.pack("<10000h", *deger))
            yazilan += 1
        print(f"enlem {la}: tamam ({yazilan} kare)", flush=True)
    print(f"{yazilan} kare yazıldı → {CIKTI}")


if __name__ == "__main__":
    main()
