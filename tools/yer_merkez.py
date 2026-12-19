#!/usr/bin/env python3
"""İl / ilçe yer noktalarını şehir merkezine taşır: data/yer_merkez.json + site/yerler.json

yerler_uret.py il ve ilçe noktasını sınırın ağırlık merkezinden alıyordu; bu nokta çoğu zaman şehrin
dışına düşer (Burdur → Kemer yakınında bir köy, Isparta → Eğirdir Gölü kıyısı, İstanbul → Arnavutköy).
Rota ve aramada "Burdur" seçilince şehir merkezine gidilmeli. Bu betik her il ve ilçe için OpenStreetMap'teki
yerleşim noktasını (place=city/town/village, aynı ad, ilin/ilçenin sınır kutusu içinde) Photon'dan
(photon.komoot.io, OSM verisi, ODbL) bulur.

Çıktı: data/yer_merkez.json  {"iller": {ad: [lat, lon]}, "ilceler": {"il|ilçe": [lat, lon]}}
yerler_uret.py bu dosya varsa noktaları buradan alır; bu betik ayrıca site/yerler.json'u yerinde günceller.
Bulunamayanlarda ağırlık merkezi kalır (çıktıda listelenir). "Merkez" ilçeler ilin merkezini alır.

Kullanım: python3 tools/yer_merkez.py
"""
import json, os, sys, time, unicodedata, urllib.parse, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YER = os.path.join(KOK, "site", "yerler.json")
CIKTI = os.path.join(KOK, "data", "yer_merkez.json")
PHOTON = "https://photon.komoot.io/api/?"


def fold(s):
    s = (s or "").replace("İ", "i").replace("I", "ı").lower().replace("ı", "i")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").strip()


# Photon'un place=city/town/village olarak bulamadığı ilçeler: OSM'deki yerleşim / iskele noktası (Photon'da elle bakıldı)
ELLE = {"Balıkesir|Marmara": [40.5862, 27.5568],      # Marmara ilçe merkezi (OSM place=town)
        "İstanbul|Adalar": [40.875, 29.131],          # Büyükada iskelesi
        "İstanbul|Bahçelievler": [41.003, 28.866],    # place=suburb
        "Çanakkale|Gökçeada": [40.2, 25.908], "Kırıkkale|Karakeçili": [39.593, 33.378]}


def ara(ad, kutu, turler):
    g, b, k, d = kutu   # güney, batı, kuzey, doğu
    p = [("q", ad), ("limit", "8"), ("lang", "default"), ("bbox", f"{b - .02},{g - .02},{d + .02},{k + .02}")] + [("osm_tag", "place:" + t) for t in turler]
    req = urllib.request.Request(PHOTON + urllib.parse.urlencode(p), headers={"User-Agent": "wattkac-yer-merkez/1.0"})
    for deneme in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8")).get("features", [])
        except Exception:
            time.sleep(2 + deneme * 3)
    return None


def sec(fs, ad, turler):
    """Aynı adlı yerleşim; birden çoksa daha büyük tür (city > town > village)"""
    f0 = fold(ad)
    l = [f for f in fs if fold(f["properties"].get("name")) == f0]
    if not l:
        return None
    l.sort(key=lambda f: turler.index(f["properties"].get("osm_value")) if f["properties"].get("osm_value") in turler else 9)
    c = l[0]["geometry"]["coordinates"]
    return [round(c[1], 4), round(c[0], 4)]


def main():
    d = json.load(open(YER, encoding="utf-8"))
    eski = json.load(open(CIKTI, encoding="utf-8")) if os.path.exists(CIKTI) else {"iller": {}, "ilceler": {}}
    out = {"kaynak": "OpenStreetMap yerleşim noktaları (place=city/town/village), Photon ile; ODbL 1.0", "iller": {}, "ilceler": {}}
    yok = []
    for il in d["iller"]:
        ad, kutu = il[0], il[3:7]
        m = eski["iller"].get(ad)
        if not m:
            m = sec(ara(ad, kutu, ["city", "town"]) or [], ad, ["city", "town"])
            time.sleep(.3)
        if m:
            out["iller"][ad] = m
        else:
            yok.append(ad)
    for ilce in d["ilceler"]:
        ad, ili, kutu = ilce[0], d["iller"][ilce[1]][0], ilce[4:8]
        k = ili + "|" + ad
        if ad == "Merkez":
            if ili in out["iller"]:
                out["ilceler"][k] = out["iller"][ili]
            continue
        m = ELLE.get(k) or eski["ilceler"].get(k)
        if not m:
            T = ["city", "town", "village"]
            m = sec(ara(ad, kutu, T) or [], ad, T)
            time.sleep(.3)
        if m:
            out["ilceler"][k] = m
        else:
            yok.append(k)
    json.dump(out, open(CIKTI, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    uygula(d, out)
    json.dump(d, open(YER, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"il {len(out['iller'])}/{len(d['iller'])}, ilçe {len(out['ilceler'])}/{len(d['ilceler'])}; bulunamayan {len(yok)}: {', '.join(yok)}")


def uygula(d, m):
    """yerler.json'daki noktaları merkezle değiştirir (yerler_uret.py de kullanır)"""
    for il in d["iller"]:
        if il[0] in m["iller"]:
            il[1], il[2] = m["iller"][il[0]]
    for ilce in d["ilceler"]:
        k = d["iller"][ilce[1]][0] + "|" + ilce[0]
        if k in m["ilceler"]:
            ilce[2], ilce[3] = m["ilceler"][k]


if __name__ == "__main__":
    main()
