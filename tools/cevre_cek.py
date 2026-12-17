#!/usr/bin/env python3
"""İstasyonların çevresindeki tesisleri ve restoran/kafe zincirlerini (ZINCIRLER) (market, WC, restoran, kafe, akaryakıt, AVM, mescit, yol kenarı hizmet alanı) OpenStreetMap'ten (Overpass) çeker.

Çıktı: data/osm/cevre.json → {"guncelleme", "kaynak", "lisans", "noktalar": {tür: [[enlem, boylam], ...]}}
Yalnızca bir şarj istasyonunun (site/istasyonlar.json) YAKIN_M metre yakınındaki noktalar tutulur; dosya küçük kalır.
Her tür ayrı sorguyla çekilir; bir tür alınamazsa o türün önceki verisi korunur (dosya hiçbir zaman boşaltılmaz).
istasyon_birlestir.py bu noktalardan her istasyona "y" (tür bit maskesi, bkz. TURLER) yazar.

Kullanım: python3 tools/cevre_cek.py [--zorla] [--tur=restoran,kafe,tesis]
Tesisler sık değişmediği ve Overpass ortak bir hizmet olduğu için veri 7 günden yeniyse çekilmez (--zorla ile her durumda çekilir).
"""
import json, math, pathlib, re, sys, time, datetime, urllib.parse, urllib.request

KOK = pathlib.Path(__file__).resolve().parent.parent
CIKTI = KOK / "data" / "osm" / "cevre.json"
IST = KOK / "site" / "istasyonlar.json"
SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
# tür → Overpass seçicileri (Türkiye alanında, nwr). Sıra ve bitler app/src/lib/cevre.ts → CEVRE ile aynı olmalı.
TURLER = {
    "market": ['["shop"~"^(supermarket|convenience|grocery)$"]'],
    "wc": ['["amenity"="toilets"]', '["toilets"="yes"]'],
    "restoran": ['["amenity"~"^(restaurant|fast_food|food_court)$"]'],
    "kafe": ['["amenity"="cafe"]'],
    "akaryakit": ['["amenity"="fuel"]'],
    "avm": ['["shop"="mall"]'],
    "mescit": ['["amenity"="place_of_worship"]["religion"="muslim"]'],
    # yol kenarı hizmet alanı (dinlenme tesisi): birleştirmede market + restoran + WC sayılır
    "tesis": ['["highway"="services"]'],
}
EN_AZ = {"market": 2000, "wc": 300, "restoran": 3000, "kafe": 1000, "akaryakit": 3000, "avm": 100, "mescit": 3000, "tesis": 100}  # altı "eksik sonuç"
YAKIN_M = 500   # istasyona bu kadar yakın noktalar saklanır (birleştirmede kullanılan yarıçaptan büyük)
HUCRE = 0.01    # ~1,1 km ızgara
# Restoran / kafe zincirleri: restoran ve kafe sorgularındaki "name" / "brand" etiketinden tanınır (ek sorgu yok).
# Kimlikler app/src/lib/cevre.ts → ZINCIR ile aynı. Zincirin kendi listesi olanlar (Starbucks) ayrıca zincir_cek.py'den gelir.
ZINCIRLER = {
    "starbucks": r"starbucks", "kofteciyusuf": r"kofteci yusuf", "burgerking": r"burger ?king", "mcdonalds": r"mc ?donald",
    "kahvedunyasi": r"kahve dunyasi", "kfc": r"\bkfc\b", "popeyes": r"popeyes", "simitsarayi": r"simit sarayi",
    "tavukdunyasi": r"tavuk dunyasi", "espressolab": r"espresso ?lab", "gloriajeans": r"gloria jean", "caribou": r"caribou",
    "mado": r"^mado\b|\bmado$", "bigchefs": r"big ?chefs", "dominos": r"domino'?s", "pizzahut": r"pizza ?hut",
    "littlecaesars": r"little caesar", "subway": r"^subway\b", "arbys": r"arby'?s", "sbarro": r"sbarro", "komagene": r"komagene",
    "baydoner": r"bay ?doner", "ustadonerci": r"usta donerci", "hdiskender": r"\bhd iskender", "dunkin": r"dunkin",
    "coffy": r"^coffy\b", "bereketdoner": r"bereket doner", "tchibo": r"tchibo", "midpoint": r"^midpoint\b",
}
_ZRE = {z: re.compile(d) for z, d in ZINCIRLER.items()}
_KATLA = str.maketrans("çğıöşüâîûÇĞİÖŞÜ", "cgiosuaiucgiosu")


def zincir_bul(tags):
    for k in ("brand", "name", "name:tr", "brand:tr"):
        v = (tags.get(k) or "").translate(_KATLA).lower().replace("’", "'").strip()
        if not v:
            continue
        for z, r in _ZRE.items():
            if r.search(v):
                return z
    return None


def sorgu(secici):
    govde = "".join(f"nwr{s}(area.a);" for s in secici)
    return f'[out:json][timeout:300];area["ISO3166-1"="TR"][admin_level=2]->.a;({govde});out center tags qt;'


def cek(tur):
    body = urllib.parse.urlencode({"data": sorgu(TURLER[tur])}).encode()
    son = None
    for deneme in range(3):
        for url in SERVERS:
            try:
                req = urllib.request.Request(url, data=body, headers={"User-Agent": "wattkac-cevre/1.0 (+https://wattkac.com)"})
                with urllib.request.urlopen(req, timeout=330) as r:
                    j = json.load(r)
                rem = str(j.get("remark", ""))
                if re.search(r"error|timed out|out of memory", rem, re.I):
                    raise RuntimeError("kısmi sonuç: " + rem[:120])
                el = j.get("elements")
                if isinstance(el, list) and len(el) >= EN_AZ[tur]:
                    out = []
                    for e in el:
                        lat = e.get("lat", (e.get("center") or {}).get("lat"))
                        lon = e.get("lon", (e.get("center") or {}).get("lon"))
                        if lat is not None and lon is not None:
                            out.append((float(lat), float(lon), zincir_bul(e.get("tags") or {})))
                    print(f"{tur}: {url} → {len(out)} nokta")
                    return out
                son = f"{url}: yetersiz kayıt ({len(el) if isinstance(el, list) else '-'})"
            except Exception as e:  # noqa: BLE001
                son = f"{url}: {type(e).__name__} {str(e)[:120]}"
            print(f"{tur} başarısız → {son}", file=sys.stderr)
            time.sleep(5)
        time.sleep(30 * (deneme + 1))
    print(f"UYARI: {tur} alınamadı ({son}); önceki veri korunur", file=sys.stderr)
    return None


def main():
    if CIKTI.exists() and "--zorla" not in sys.argv:
        g = json.loads(CIKTI.read_text(encoding="utf-8")).get("guncelleme", "")
        if g and (datetime.date.today() - datetime.date.fromisoformat(g)).days < 7:
            print(f"Çevre verisi yeni ({g}); çekilmedi.")
            return
    ist = json.loads(IST.read_text(encoding="utf-8"))["istasyonlar"]
    izgara = set()
    for s in ist:
        if "a" in s:
            ci, cj = int(s["a"] // HUCRE), int(s["o"] // HUCRE)
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    izgara.add((ci + di, cj + dj))
    hucre = {}
    for s in ist:
        if "a" in s:
            hucre.setdefault((int(s["a"] // HUCRE), int(s["o"] // HUCRE)), []).append((s["a"], s["o"]))

    def yakin(lat, lon):
        ci, cj = int(lat // HUCRE), int(lon // HUCRE)
        if (ci, cj) not in izgara:
            return False
        k = math.cos(math.radians(lat))
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for a, o in hucre.get((ci + di, cj + dj), ()):
                    if math.hypot(a - lat, (o - lon) * k) * 111_000 <= YAKIN_M:
                        return True
        return False

    eskij = json.loads(CIKTI.read_text(encoding="utf-8")) if CIKTI.exists() else {}
    eski = eskij.get("noktalar", {})
    noktalar, degisti, zincir, zturler = {}, False, {}, set()
    # --tur=restoran,kafe : yalnızca bu türler çekilir, ötekilerin önceki verisi korunur (tümü Overpass'te uzun sürebiliyor)
    sec = next((a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("--tur=")), None)
    for tur in TURLER:
        if sec and tur not in sec:
            noktalar[tur] = eski.get(tur, [])
            continue
        l = cek(tur)
        if l is None:
            noktalar[tur] = eski.get(tur, [])
            continue
        l = [x for x in l if yakin(x[0], x[1])]
        noktalar[tur] = [list(x) for x in sorted({(round(a, 5), round(o, 5)) for a, o, _ in l})]
        for a, o, z in l:
            if z:
                zincir.setdefault(z, set()).add((round(a, 5), round(o, 5)))
        if tur in ("restoran", "kafe"):
            zturler.add(tur)
        degisti = True
        print(f"{tur}: istasyon yakınında {len(noktalar[tur])} nokta")
    if not degisti:
        print("Hiçbir tür alınamadı; dosya değiştirilmedi.")
        return
    if zturler != {"restoran", "kafe"}:   # biri alınamadıysa önceki zincir noktaları da korunur
        for z, l in eskij.get("zincir", {}).items():
            zincir.setdefault(z, set()).update(tuple(x) for x in l)
    zincir = {z: [list(x) for x in sorted(v)] for z, v in sorted(zincir.items())}
    print("zincirler (istasyon yakınında):", {z: len(v) for z, v in zincir.items()})
    CIKTI.parent.mkdir(parents=True, exist_ok=True)
    CIKTI.write_text(json.dumps({"guncelleme": datetime.date.today().isoformat(), "kaynak": "© OpenStreetMap katkıda bulunanlar",
                                 "lisans": "ODbL 1.0", "yakin_m": YAKIN_M, "noktalar": noktalar, "zincir": zincir},
                                ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Kaydedildi: {CIKTI}")


if __name__ == "__main__":
    main()
