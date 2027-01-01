#!/usr/bin/env python3
"""Rotawatt salı %20 indirimini haritadaki istasyon fiyatına işler ve geri alır (kullanıcı kararı, 30 Kasım 2026).

    python3 tools/ozel/sali_fiyat.py uygula   # salı 00:01: Rotawatt anlaşmalı ağların fiyatı salı fiyatı olur
    python3 tools/ozel/sali_fiyat.py geri     # çarşamba 00:01: liste fiyatlarına döner

Salı fiyatları data/kampanyalar.json → uygulamalar → rotawatt → fiyatlar.satirlar listesinden alınır
([liste, salı] çiftleri; kullanıcının Rotawatt uygulamasından verdiği liste). Liste fiyatı tarifeler.json'daki
fiyatla aynı değilse o ağ atlanır ve uyarı yazılır. Özgün kayıtlar tools/ozel/sali_yedek.json'a yedeklenir;
"geri" yalnızca salı fiyatı duran alanları eski hâline
döndürür; gün içinde güncellenen fiyat korunur. İşlenen ağlara "uyg_dahil": "rotawatt" eklenir; site bu ağlarda Rotawatt
indirimini ikinci kez uygulamaz (app/src/motor/kampanya/teklif.ts → appPrice).
WAT'ın salı %10'u buraya girmez: site onu kampanya verisinden (gunler: sali, herkese: true) kendisi uygular.
"""
import json
import sys
from datetime import date
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
TAR = KOK / "site/tarifeler.json"
KAMP = KOK / "data/kampanyalar.json"
YEDEK = KOK / "tools/ozel/sali_yedek.json"
ALANLAR = ("ac", "dc", "uyg_dahil", "sali_liste")


def yaz(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def uygula():
    if YEDEK.exists():
        sys.exit("Yedek zaten var: salı fiyatları işlenmiş görünüyor. Önce 'geri' çalıştırın.")
    t = json.loads(TAR.read_text(encoding="utf-8"))
    ag = t["aglar"]
    d = json.loads(KAMP.read_text(encoding="utf-8"))
    o = next((k for x in d["uygulamalar"] if x["id"] == "rotawatt" for k in x["offers"] if k.get("fiyatlar")), None)
    gun = date.today().isoformat()
    if not o or gun < (o.get("bas") or gun) or gun > (o.get("bit") or gun):
        sys.exit("Rotawatt salı kampanyası bugün geçerli değil: fiyatlar değiştirilmedi.")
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
        eski = {a: json.loads(json.dumps(x[a])) for a in ALANLAR if a in x}
        for tur, sali in degis.items():
            p = x[tur]
            p["min"] = p["max"] = sali
            for z in p.get("saatli") or []:
                z["v"] = round(z["v"] * oran + 1e-9, 2)
        x["uyg_dahil"] = "rotawatt"
        x["sali_liste"] = "Salı fiyatı: Rotawatt uygulamasından başlatılan şarjda %20 indirimli. Çarşamba liste fiyatına döner."
        yeni = {a: json.loads(json.dumps(x[a])) for a in ALANLAR if a in x}
        yedek[k] = {"eski": eski, "yeni": yeni}
        islenen.append(k)
    YEDEK.write_text(json.dumps(yedek, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    yaz(TAR, t)
    print(f"Salı fiyatı işlendi: {len(islenen)} ağ:", ", ".join(islenen))


def geri():
    if not YEDEK.exists():
        sys.exit("Yedek yok: geri alınacak salı fiyatı bulunmuyor.")
    t = json.loads(TAR.read_text(encoding="utf-8"))
    yedek = json.loads(YEDEK.read_text(encoding="utf-8"))
    for k, y in yedek.items():
        x = t["aglar"].get(k)
        if x is None:
            print("UYARI: tarifeler.json'da artık yok:", k); continue
        for a in ALANLAR:
            # Salı günü güncellenen fiyat yenidir: eskisiyle ezilmez
            if a in ("ac", "dc") and x.get(a) != y["yeni"].get(a):
                print(f"{k} {a}: gün içinde güncellenmiş, korundu"); continue
            x.pop(a, None)
            if a in y["eski"]:
                x[a] = y["eski"][a]
    yaz(TAR, t)
    YEDEK.unlink()
    print(f"Liste fiyatlarına dönüldü: {len(yedek)} ağ")


if __name__ == "__main__":
    {"uygula": uygula, "geri": geri}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()
