#!/usr/bin/env python3
"""Bot korumalı zincir sitelerinin şube listesini kullanıcının tarayıcısından kaydedilmiş sayfadan okur (CLAUDE.md → İstasyon verisi:
koruma aşılmaz, veri kullanıcının tarayıcı kopyasıyla güncellenir).

  python3 tools/zincir_kopya.py kofteciyusuf "<kaydedilen sayfa>.html"

kofteciyusuf  kofteciyusuf.com/subelerimiz : her şube kartında <h3> ad ve Google Maps "destination=enlem,boylam" bağlantısı.
Çıktı: data/zincir/<zincir>.json → {"kaynak", "kopya", "sayi", "subeler": [[enlem, boylam, ad], ...]}
zincir_cek.py bu dosyayı magazalar.json'a katar; istasyon_birlestir.py zincirin resmi listesini OSM'dekinin yerine kullanır.
"""
import datetime, html, json, pathlib, re, sys

KOK = pathlib.Path(__file__).resolve().parent.parent
SAYFA = {"kofteciyusuf": "https://kofteciyusuf.com/subelerimiz/"}


def kofteciyusuf(s):
    out = []
    for p in re.split(r"<h3 class=\"text-base font-semibold", s)[1:]:
        ad = re.search(r">([^<]*)</h3>", p)
        m = re.search(r"destination=(-?[\d.]+),(-?[\d.]+)", p.split("<h3")[0])
        if ad and m:
            a, o = float(m.group(1)), float(m.group(2))
            if 35.5 <= a <= 42.5 and 25.5 <= o <= 45:
                out.append([round(a, 6), round(o, 6), html.unescape(ad.group(1)).strip()])
    toplam = re.search(r"(\d+)\s*(?:<[^>]*>\s*)*Toplam Şube", s)
    if toplam and abs(int(toplam.group(1)) - len(out)) > 5:
        raise SystemExit(f"Sayfada {toplam.group(1)} şube yazıyor, {len(out)} konum okundu; sayfa yapısı değişmiş olabilir")
    return out


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in SAYFA:
        raise SystemExit(__doc__)
    z, f = sys.argv[1], pathlib.Path(sys.argv[2])
    l = globals()[z](f.read_text(encoding="utf-8", errors="replace"))
    if len(l) < 100:
        raise SystemExit(f"{z}: yalnızca {len(l)} şube okundu; dosya yazılmadı")
    cikti = KOK / "data" / "zincir" / f"{z}.json"
    cikti.write_text(json.dumps({"kaynak": SAYFA[z] + " (kullanıcının tarayıcı kopyası)", "kopya": datetime.date.today().isoformat(),
                                 "sayi": len(l), "subeler": l}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{z}: {len(l)} şube → {cikti}")


if __name__ == "__main__":
    main()
