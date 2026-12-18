#!/usr/bin/env python3
"""Akaryakıt şirketlerinin resmi istasyon listelerinden istasyon hizmetlerini (market, WC, kafe, mescit) çeker.

Şarj istasyonlarının çoğu akaryakıt istasyonunda; OpenStreetMap'te bu tesislerin WC / market bilgisi çoğu zaman eksik.
Şirketin kendi sitesinde yayımladığı liste resmi kaynaktır (CLAUDE.md → İstasyon verisi). istasyon_birlestir.py bu noktaları
çevre bilgisine ("y") ekler: şarj istasyonuna AKARYAKIT_M metreden yakın akaryakıt istasyonunun hizmetleri.

Kaynaklar (sayfanın içinde gömülü liste; giriş ya da bot koruması yok):
  po      petrolofisi.com.tr/istasyon-nerede : "Services" dizisi, sıra = sayfadaki hizmet süzgecinin data-id'si
  aytemiz aytemiz.com.tr/haritalar/en-yakin-aytemiz : "market", "illykahve" alanları ("VAR"/"YOK")
Çıktı: data/akaryakit/hizmetler.json → {"guncelleme", "kaynaklar": {ag: {sayfa, cekildi, sayi}}, "istasyonlar": [[enlem, boylam, bit, ag], ...]}
Bir kaynak alınamazsa o kaynağın önceki kayıtları korunur.
"""
import json, pathlib, re, sys, datetime, urllib.request

KOK = pathlib.Path(__file__).resolve().parent.parent
CIKTI = KOK / "data" / "akaryakit" / "hizmetler.json"
UA = "Mozilla/5.0 (compatible; WattKac/1.0; +https://wattkac.com)"
# Bitler istasyon_birlestir.py → CEVRE_BIT ve app/src/lib/cevre.ts → CEVRE ile aynı
MARKET, WC, KAFE, AKARYAKIT, MESCIT = 1, 2, 8, 16, 64

PO_SAYFA = "https://www.petrolofisi.com.tr/istasyon-nerede"
# Petrol Ofisi hizmet süzgeci (sayfadaki filter_Service data-id → bizim bit). 14 Market, 15 Market Plus, 17 Migros Jet,
# 0 Engelli WC, 9 Çocuk WC, 25 Tchibo Kahve, 21 İbadethane. (6 Sıcak fırın ürünleri kafe sayılmaz.)
PO_HIZMET = {14: MARKET, 15: MARKET, 17: MARKET, 0: WC, 9: WC, 25: KAFE, 21: MESCIT}
AYT_SAYFA = "https://www.aytemiz.com.tr/haritalar/en-yakin-aytemiz"
AYT_HIZMET = {"market": MARKET, "illykahve": KAFE}


def getir(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR"}), timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def nesneler(html, anahtar):
    """Sayfaya gömülü JSON nesneleri (içinde iç içe nesne olmayan, `anahtar` alanını taşıyanlar)."""
    out = []
    for m in re.finditer(r"\{[^{}]*\"%s\"[^{}]*\}" % re.escape(anahtar), html):
        try:
            out.append(json.loads(m.group(0)))
        except ValueError:
            pass
    return out


def po():
    html = getir(PO_SAYFA)
    # Süzgecin data-id → ad eşleşmesi değişmiş mi? (sıra değişirse yanlış hizmet yazılmasın)
    adlar = {int(i): re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)).strip()
             for i, t in re.findall(r'class="form-check-input filter_Service"[^>]*data-id="(\d+)"[^>]*>(.{0,300})', html, re.S)}
    bekle = {14: "Market", 0: "Engelli WC", 9: "Çocuk WC", 21: "İbadethane", 25: "Tchibo"}
    for i, ad in bekle.items():
        if ad.lower() not in adlar.get(i, "").lower():
            raise RuntimeError(f"Petrol Ofisi hizmet süzgeci değişmiş: {i} → {adlar.get(i)!r} (beklenen {ad})")
    out, gor = [], set()
    for s in nesneler(html, "Services"):
        if s.get("Id") in gor or s.get("Latitude") is None:
            continue
        gor.add(s.get("Id"))
        hz, bit = str(s.get("Services") or ""), AKARYAKIT
        for i, b in PO_HIZMET.items():
            if len(hz) > i and hz[i] == "1":
                bit |= b
        out.append([round(float(s["Latitude"]), 6), round(float(s["Longitude"]), 6), bit, "po"])
    if len(out) < 1000:
        raise RuntimeError(f"Petrol Ofisi: yalnızca {len(out)} istasyon")
    return out


def aytemiz():
    out = []
    for s in nesneler(getir(AYT_SAYFA), "Lat"):
        try:
            a, o = float(s["Lat"]), float(s["Lon"])
        except (KeyError, TypeError, ValueError):
            continue
        bit = AKARYAKIT
        for k, b in AYT_HIZMET.items():
            if str(s.get(k, "")).upper() == "VAR":
                bit |= b
        out.append([round(a, 6), round(o, 6), bit, "aytemiz"])
    if len(out) < 400:
        raise RuntimeError(f"Aytemiz: yalnızca {len(out)} istasyon")
    return out


KAYNAKLAR = {"po": (PO_SAYFA, po), "aytemiz": (AYT_SAYFA, aytemiz)}


def main():
    eski = json.loads(CIKTI.read_text(encoding="utf-8")) if CIKTI.exists() else {"kaynaklar": {}, "istasyonlar": []}
    bugun = datetime.date.today().isoformat()
    kaynaklar, liste = {}, []
    for ag, (sayfa, f) in KAYNAKLAR.items():
        try:
            l = f()
            kaynaklar[ag] = {"sayfa": sayfa, "cekildi": bugun, "sayi": len(l)}
            print(f"{ag}: {len(l)} istasyon; " + ", ".join(f"{ad} {sum(1 for x in l if x[2] & b)}" for ad, b in
                                                          (("market", MARKET), ("wc", WC), ("kafe", KAFE), ("mescit", MESCIT))))
        except Exception as e:  # noqa: BLE001
            print(f"UYARI: {ag} alınamadı ({type(e).__name__}: {str(e)[:150]}); önceki kayıtlar korunur", file=sys.stderr)
            l = [x for x in eski.get("istasyonlar", []) if x[3] == ag]
            if ag in eski.get("kaynaklar", {}):
                kaynaklar[ag] = eski["kaynaklar"][ag]
        liste += l
    CIKTI.parent.mkdir(parents=True, exist_ok=True)
    CIKTI.write_text(json.dumps({"guncelleme": bugun, "kaynaklar": kaynaklar, "istasyonlar": sorted(liste)},
                                ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Kaydedildi: {CIKTI} ({len(liste)} istasyon)")


if __name__ == "__main__":
    main()
