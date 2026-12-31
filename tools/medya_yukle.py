#!/usr/bin/env python3
"""Gönderi dosyasını Cloudflare R2 deposuna yükler (worker/medya.js) ve herkese açık adresini yazar.

Kullanım: python3 tools/medya_yukle.py <dosya> <reels|gonderi|aday>/<ad>.<mp4|jpg|png>
          python3 tools/medya_yukle.py --tasi docs/reels/<ad>.mp4   (depoya koyar, yereldekini siler, kuyruğa yazılacak adresi yazar;
                                                                     yüklenemezse dosya yerinde kalır ve docs/reels yolu yazılır)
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
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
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


def tasi(rel):
    """docs/reels'teki yeni videoyu depoya taşır; olmazsa eski yol (GitHub Pages) kullanılır, paylaşım aksamaz."""
    yerel = os.path.join(KOK, rel)
    try:
        adres = yukle(yerel, f"reels/{os.path.basename(rel)}")
    except Exception as e:
        print(f"Uyarı: Cloudflare'e yüklenemedi ({e}); video {rel} olarak GitHub'da kalıyor.", file=sys.stderr)
        return rel
    os.remove(yerel)
    return adres


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    secim, ikinci = sys.argv[1:]
    print(istek("DELETE", ikinci) if secim == "--sil" else tasi(ikinci) if secim == "--tasi" else yukle(secim, ikinci))
