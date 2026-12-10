#!/usr/bin/env python3
"""ASTOR Şarj istasyon listesini kendi sunucumuzdan (api.wattkac.com/api/astor/stations) alır → data/aglar/astor_ham.json.

api.wattkac.com Oracle Cloud'daki sunucumuzdur; Astor'un harita listesini (eChargo) aktarır. Kimlik: X-API-Key = EPDK_API_KEY
(ortam değişkeni; GitHub Actions secret'ı). Çıktı, tools/astor_liste.mjs'in (tarayıcıyla harita sayfası, yedek yöntem) yazdığı
biçimle aynıdır; tools/ag_istasyonlari.py astor bu dosyayı okur.

Tek istek atılır. Anahtar yoksa, istek başarısızsa ya da liste beklenenden kısaysa dosyaya dokunulmaz ve çıkış kodu 1 olur
(iş akışı o zaman yedek yöntemi çalıştırır).
"""
import datetime, json, os, pathlib, sys, urllib.request

URL = "https://api.wattkac.com/api/astor/stations"
OUT = pathlib.Path("data/aglar/astor_ham.json")
SAYFA = "https://astorsarj.com.tr/harita/"
EN_AZ = 200  # ünite (cihaz) sayısı; 10 Aralık 2026'da 554
DURUM = {"broked": 1, "busy": 2, "available": 3}
TUR = {"AC": 1, "DC": 2}


def sayi(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def donustur(liste):
    out = []
    for s in liste:
        out.append({"id": s.get("id"), "locationId": s.get("location_id"), "locationName": s.get("location_name") or "",
                    "displayName": s.get("name") or "", "address": s.get("address") or "",
                    "latitude": sayi(s.get("lat")), "longitude": sayi(s.get("lng")), "isPublic": s.get("is_public"),
                    "connectors": [{"type": TUR.get(str(c.get("type") or "").upper()), "power": sayi(c.get("power_kw")),
                                    "energyPrice": sayi(c.get("price_kwh")), "durum": DURUM.get(c.get("state")),
                                    "bakim": bool(c.get("maintenance"))} for c in s.get("connectors") or []]})
    return out


def main():
    anahtar = os.environ.get("EPDK_API_KEY")
    if not anahtar:
        sys.exit("astor_api: EPDK_API_KEY yok")
    try:
        req = urllib.request.Request(URL, headers={"X-API-Key": anahtar, "Accept": "application/json",
                                                   "User-Agent": "WattKac/1.0 (+https://wattkac.com; gunluk istasyon listesi)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            j = json.load(r)
    except Exception as e:  # noqa: BLE001
        sys.exit(f"astor_api: alınamadı ({type(e).__name__}: {getattr(e, 'code', '')}); önceki kopya korunuyor")
    liste = j if isinstance(j, list) else next((j.get(k) for k in ("stations", "items", "data") if isinstance(j.get(k), list)), None)
    if not liste or len(liste) < EN_AZ:
        sys.exit(f"astor_api: liste eksik ({len(liste or [])} kayıt; beklenen ≥{EN_AZ}); önceki kopya korunuyor")
    items = donustur(liste)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"kaynak": SAYFA, "aracilik": URL, "cekildi": datetime.date.today().isoformat(), "sayi": len(items),
                               "items": items}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"astor_api: {len(items)} ünite → {OUT}")


if __name__ == "__main__":
    main()
