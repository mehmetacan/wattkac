#!/usr/bin/env python3
"""Rotawatt salı %20 indirimini haritadaki istasyon fiyatına işler ve geri alır (kullanıcı kararı, 30 Kasım 2026).

    python3 tools/ozel/sali_fiyat.py uygula   # salı 00:01: Rotawatt anlaşmalı ağların fiyatı salı fiyatı olur
    python3 tools/ozel/sali_fiyat.py geri     # çarşamba 00:01: liste fiyatlarına döner

Salı fiyatları data/kampanyalar.json → uygulamalar → rotawatt → fiyatlar.satirlar listesinden alınır
([liste, salı] çiftleri; kullanıcının Rotawatt uygulamasından verdiği liste). Liste fiyatı tarifeler.json'daki
fiyatla aynı değilse o ağ atlanır ve uyarı yazılır. Özgün kayıtlar tools/ozel/sali_yedek.json'a yedeklenir;
"geri" bu yedeği aynen geri yazar. İşlenen ağlara "uyg_dahil": "rotawatt" eklenir; site bu ağlarda Rotawatt
indirimini ikinci kez uygulamaz (app/src/motor/kampanya/teklif.ts → appPrice).
WAT'ın salı %10'u buraya girmez: site onu kampanya verisinden (gunler: sali, herkese: true) kendisi uygular.
"""
import json
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
TAR = KOK / "site/tarifeler.json"
KAMP = KOK / "data/kampanyalar.json"
YEDEK = KOK / "tools/ozel/sali_yedek.json"


def yaz(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def uygula():
    if YEDEK.exists():
        sys.exit("Yedek zaten var: salı fiyatları işlenmiş görünüyor. Önce 'geri' çalıştırın.")
    t = json.loads(TAR.read_text(encoding="utf-8"))
    ag = t["aglar"]
    d = json.loads(KAMP.read_text(encoding="utf-8"))
    o = next(x for x in d["uygulamalar"] if x["id"] == "rotawatt")["offers"][0]
    oran = 0.8
    yedek, islenen = {}, []
    for r in o["fiyatlar"]["satirlar"]:
        k = r["ag"]
        if k not in ag:
            print("UYARI: tarifeler.json'da yok:", k); continue
        x = ag[k]
        degis = {}
        for tur in ("ac", "dc"):
            cift = r.get(tur)
            if not cift or not x.get(tur):
                continue
            liste, sali = cift
            if abs((x[tur].get("max") or 0) - liste) > 0.005:
                print(f"UYARI: {k} {tur} liste {liste}, tarifeler {x[tur].get('max')}: atlandı"); continue
            degis[tur] = sali
        if not degis:
            continue
        yedek[k] = json.loads(json.dumps(x))
        for tur, sali in degis.items():
            p = x[tur]
            p["min"] = p["max"] = sali
            for z in p.get("saatli") or []:
                z["v"] = round(z["v"] * oran + 1e-9, 2)
        x["uyg_dahil"] = "rotawatt"
        x["sali_liste"] = "Salı fiyatı: Rotawatt uygulamasından başlatılan şarjda %20 indirimli. Çarşamba liste fiyatına döner."
        islenen.append(k)
    YEDEK.write_text(json.dumps(yedek, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    yaz(TAR, t)
    print(f"Salı fiyatı işlendi: {len(islenen)} ağ:", ", ".join(islenen))


def geri():
    if not YEDEK.exists():
        sys.exit("Yedek yok: geri alınacak salı fiyatı bulunmuyor.")
    t = json.loads(TAR.read_text(encoding="utf-8"))
    yedek = json.loads(YEDEK.read_text(encoding="utf-8"))
    for k, x in yedek.items():
        t["aglar"][k] = x
    yaz(TAR, t)
    YEDEK.unlink()
    print(f"Liste fiyatlarına dönüldü: {len(yedek)} ağ")


if __name__ == "__main__":
    {"uygula": uygula, "geri": geri}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()
