#!/usr/bin/env python3
"""Gönderi dosyasını Cloudflare R2 deposuna yükler (worker/medya.js) ve herkese açık adresini yazar.

Kullanım: python3 tools/medya_yukle.py <dosya> <reels|gonderi|aday>/<ad>.<mp4|jpg|png>
          python3 tools/medya_yukle.py --sil <yol>
Anahtar: MEDYA_KEY ortam değişkeni (GitHub Actions, bilgisayar). Bulut oturumunda anahtar güvenli formla kaydedilir ve isteğe
ağ vekili ekler; değişken gerekmez. Anahtar hiçbir dosyaya ya da günlüğe yazılmaz."""
import json
import os
import sys
import time
import urllib.error
import urllib.request

UC, ADRES = "https://wattkac.com/api/medya/", "https://medya.wattkac.com/"
TUR = {"mp4": "video/mp4", "jpg": "image/jpeg", "png": "image/png"}


def istek(yontem, yol, veri=None):
    bas = {"User-Agent": "wattkac-medya/1"}
    if os.environ.get("MEDYA_KEY"):
        bas["x-medya-key"] = os.environ["MEDYA_KEY"]
    if veri is not None:
        bas["Content-Type"] = TUR[yol.rsplit(".", 1)[-1]]
    try:
        with urllib.request.urlopen(urllib.request.Request(UC + yol, data=veri, headers=bas, method=yontem), timeout=300) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode(errors='replace')[:200]}") from None


def yukle(dosya, yol):
    """Yükler, dosyanın dışarıdan aynı boyda ve doğru türde açıldığını denetler; adresini döndürür."""
    with open(dosya, "rb") as f:
        veri = f.read()
    istek("PUT", yol, veri)
    son = None
    for _ in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(ADRES + yol, method="HEAD", headers={"User-Agent": "wattkac-medya/1"}), timeout=60) as r:
                son = (int(r.headers.get("content-length") or 0), r.headers.get("content-type"))
            if son == (len(veri), TUR[yol.rsplit(".", 1)[-1]]):
                return ADRES + yol
        except urllib.error.URLError as e:
            son = e
        time.sleep(3)
    raise RuntimeError(f"Yüklendi ama dışarıdan doğru açılmıyor: {son}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    print(istek("DELETE", sys.argv[2]) if sys.argv[1] == "--sil" else yukle(sys.argv[1], sys.argv[2]))
