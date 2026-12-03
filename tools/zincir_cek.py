#!/usr/bin/env python3
"""Kahve / yemek zincirlerinin resmi mağaza listelerini çeker (şarj istasyonunun yakınında olduğunu göstermek için).

Kaynaklar (zincirin kendi sitesinde yayımlanan liste; giriş ya da bot koruması yok):
  starbucks  starbucks.com.tr/magazalar : sayfaya gömülü mağazalar ("location": {lon, lat}); "isCaptive" (havalimanı içi,
             kurum içi gibi herkese açık olmayan) mağazalar alınmaz.
Çıktı: data/zincir/magazalar.json → {"guncelleme", "kaynaklar": {zincir: {sayfa, cekildi, sayi}}, "magazalar": {zincir: [[enlem, boylam], ...]}}
istasyon_birlestir.py yakınındaki şarj istasyonuna zincirin bitini yazar (bkz. CEVRE_BIT). Alınamayan zincirin önceki verisi korunur.
"""
import json, pathlib, re, sys, datetime, urllib.request

KOK = pathlib.Path(__file__).resolve().parent.parent
CIKTI = KOK / "data" / "zincir" / "magazalar.json"
UA = "Mozilla/5.0 (compatible; WattKac/1.0; +https://wattkac.com)"
SB_SAYFA = "https://www.starbucks.com.tr/magazalar"


def getir(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR"}), timeout=90) as r:
        return r.read().decode("utf-8", "replace")


def starbucks():
    html = getir(SB_SAYFA).replace('\\"', '"')
    out = set()
    # her mağaza: ..."location":{"lon":..,"lat":..},"filters":{"isCaptive":false,...
    for m in re.finditer(r'"location":\{"lon":(-?[\d.]+),"lat":(-?[\d.]+)\},"filters":\{"isCaptive":(true|false)', html):
        if m.group(3) == "true":
            continue
        a, o = float(m.group(2)), float(m.group(1))
        if 35.5 <= a <= 42.5 and 25.5 <= o <= 45:
            out.add((round(a, 5), round(o, 5)))
    if len(out) < 300:
        raise RuntimeError(f"Starbucks: yalnızca {len(out)} mağaza")
    return sorted(list(x) for x in out)


def kopya(z):
    """Bot korumalı sitenin kullanıcının tarayıcısından kaydedilen kopyası (tools/zincir_kopya.py → data/zincir/<z>.json)."""
    def f():
        d = json.loads((CIKTI.parent / f"{z}.json").read_text(encoding="utf-8"))
        return sorted([x[0], x[1]] for x in d["subeler"])
    return f


ZINCIRLER = {"starbucks": (SB_SAYFA, starbucks),
             "kofteciyusuf": ("https://kofteciyusuf.com/subelerimiz/ (kullanıcının tarayıcı kopyası)", kopya("kofteciyusuf"))}


def main():
    eski = json.loads(CIKTI.read_text(encoding="utf-8")) if CIKTI.exists() else {"kaynaklar": {}, "magazalar": {}}
    bugun = datetime.date.today().isoformat()
    kaynaklar, magazalar = {}, {}
    for ad, (sayfa, f) in ZINCIRLER.items():
        try:
            l = f()
            kaynaklar[ad] = {"sayfa": sayfa, "cekildi": bugun, "sayi": len(l)}
            magazalar[ad] = l
            print(f"{ad}: {len(l)} mağaza")
        except Exception as e:  # noqa: BLE001
            print(f"UYARI: {ad} alınamadı ({type(e).__name__}: {str(e)[:150]}); önceki veri korunur", file=sys.stderr)
            if ad in eski.get("magazalar", {}):
                magazalar[ad] = eski["magazalar"][ad]
                kaynaklar[ad] = eski["kaynaklar"].get(ad, {})
    CIKTI.parent.mkdir(parents=True, exist_ok=True)
    CIKTI.write_text(json.dumps({"guncelleme": bugun, "kaynaklar": kaynaklar, "magazalar": magazalar},
                                ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Kaydedildi: {CIKTI}")


if __name__ == "__main__":
    main()
