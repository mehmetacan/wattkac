#!/usr/bin/env python3
"""Araç listesi (site/araclar.json): rota planlama ve "Araçlarım" için batarya, tüketim ve şarj gücü.

Kaynaklar (öncelik sırasıyla):
  1. data/araclar_resmi.json: üreticinin resmi (tercihen Türkiye) sayfasından elle girilen kayıtlar. Aynı marka + model +
     sürüm OpenEV'de de varsa resmi kayıt esas alınır. Her kayıtta kaynak URL'si ve kontrol tarihi bulunur.
  2. OpenEV Data (github.com/open-ev-data/open-ev-data-dataset, lisans CDLA-Permissive-2.0): topluluk veri seti; kayıtlar
     üretici kaynaklarına bağlı. Katmanlı JSON'dan (model base.json → yıl dosyası → sürüm farkı) derlenir.

Alanlar: id, marka, model, surum, yil [ilk, son], kwh (kullanılabilir/net batarya), wh (Wh/km: net batarya / WLTP menzil;
batarya tarafı tüketim, şarj kaybı hariç; brüt kapasiteyle hesaplansa da yüzde başına menzil doğru kalır), brut (kwh brüt),
menzil (WLTP km; "dongu": "EPA" ise ABD EPA ölçümü), wltp_tuketim (üreticinin WLTP karma tüketimi kWh/100 km, varsa), ac / dc (en yüksek şarj gücü kW), soket,
dk / dka (DC şarj süresi dk ve yüzde aralığı, ör. "20-80"; yalnızca resmi kayıtta), k (kaynak: "resmi" | "oed" | "db": dolubatarya.com üçüncü taraf derleme), u (kaynak URL'si).

Kullanım: python3 tools/arac_uret.py [OpenEV src klasörü]   (verilmezse depo geçici klasöre indirilir)
"""
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = os.path.join(KOK, "site", "araclar.json")
RESMI = os.path.join(KOK, "data", "araclar_resmi.json")
DOLU = os.path.join(KOK, "data", "araclar_dolubatarya.json")   # üçüncü taraf derleme (14 Aralık 2026 kullanıcı kararı)
OED_REPO = "https://github.com/open-ev-data/open-ev-data-dataset.git"
EN_ESKI_YIL = 2020   # daha eski model yılları listeye girmez (Türkiye'de ikinci elde de az)
# Türkiye / Avrupa'da satıldığı ad (OpenEV'de Çin pazarı adıyla duran modeller)
MODEL_AD = {("byd", "yuan_plus"): "Atto 3", ("byd", "yuan_up"): "Atto 2", ("byd", "dolphin_mini"): "Dolphin Surf", ("byd", "song_plus"): "Seal U"}
SOKET = {"ccs2": "CCS2", "type2": "Type 2", "chademo": "CHAdeMO", "gbt": "GB/T", "gb_t": "GB/T", "nacs": "NACS", "ccs1": "CCS1", "type1": "Type 1"}


def birlestir(a, b):
    """OpenEV birleştirme kuralı: nesneler derinlemesine, sayı/yazı ve diziler üstteki katmanla değişir."""
    if isinstance(a, dict) and isinstance(b, dict):
        o = dict(a)
        for k, v in b.items():
            o[k] = birlestir(a[k], v) if k in a else v
        return o
    return b


def oku(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def oed_kayitlar(src):
    """src/<marka>/<model>/base.json + <yıl>/<araç>.json (+ <araç>_<sürüm>.json farkı) → tam kayıtlar."""
    out = []
    for marka in sorted(os.listdir(src)):
        mk = os.path.join(src, marka)
        if not os.path.isdir(mk):
            continue
        for model in sorted(os.listdir(mk)):
            md = os.path.join(mk, model)
            if not os.path.isdir(md):
                continue
            taban = oku(os.path.join(md, "base.json")) if os.path.exists(os.path.join(md, "base.json")) else {}
            for yil in sorted(os.listdir(md)):
                yd = os.path.join(md, yil)
                if not (os.path.isdir(yd) and yil.isdigit()):
                    continue
                dosya = {f[:-5]: oku(os.path.join(yd, f)) for f in sorted(os.listdir(yd)) if f.endswith(".json")}
                kok = {k: v for k, v in dosya.items() if "variant" not in v}
                for ad, v in kok.items():
                    temel = birlestir(taban, v)
                    out.append(temel)
                    for fad, fv in dosya.items():
                        if "variant" in fv and fad.startswith(ad + "_"):
                            out.append(birlestir(temel, fv))
    return out


def sade(r):
    b, ch = r.get("battery") or {}, r.get("charging") or {}
    kwh = b.get("pack_capacity_kwh_net") or b.get("pack_capacity_kwh_gross")
    # Menzil: WLTP; yoksa ABD EPA (WLTP'den temkinli). Yalnız CLTC / NEDC olan (Çin pazarı, eski Avrupa ölçümü) çok iyimser: alınmaz
    olc = {x.get("cycle"): x.get("range_km") for x in (r.get("range") or {}).get("rated", []) if x.get("range_km")}
    dongu = "wltp" if olc.get("wltp") else "epa" if olc.get("epa") else None
    wltp = olc.get(dongu) if dongu else None
    yil = r.get("year")
    if not kwh or not wltp or not yil or int(yil) < EN_ESKI_YIL:
        return None
    if r.get("vehicle_type") not in (None, "passenger_car", "suv", "van"):
        return None
    wh = round(kwh * 1000 / wltp)
    if not 90 <= wh <= 400:   # bariz hatalı kayıt
        return None
    marka, model = (r.get("make") or {}).get("name"), (r.get("model") or {}).get("name")
    if not marka or not model:
        return None
    model = MODEL_AD.get(((r.get("make") or {}).get("slug"), (r.get("model") or {}).get("slug")), model)
    parca = []
    for x in [(r.get("trim") or {}).get("name"), (r.get("variant") or {}).get("name")]:
        if not x or x.lower() in ("base", "standard"):
            continue
        if parca and (x.lower() in parca[-1].lower() or parca[-1].lower() in x.lower()):   # "Long Range" + "Long Range AWD"
            parca[-1] = x if len(x) > len(parca[-1]) else parca[-1]
        else:
            parca.append(x)
    surum = " ".join(parca)
    soket = next((SOKET.get(p.get("connector"), p.get("connector")) for p in r.get("charge_ports", []) if p.get("kind") in ("combo", "dc")), None) \
        or next((SOKET.get(p.get("connector"), p.get("connector")) for p in r.get("charge_ports", [])), None)
    url = next((s.get("url") for s in r.get("sources", []) if s.get("type") == "oem" and s.get("url")), None) \
        or next((s.get("url") for s in r.get("sources", []) if s.get("url")), None)
    o = {"marka": marka, "model": model, "surum": surum, "yil": int(yil), "kwh": round(float(kwh), 1), "wh": wh, "menzil": int(wltp),
         "ac": (ch.get("ac") or {}).get("max_power_kw"), "dc": (ch.get("dc") or {}).get("max_power_kw"), "soket": soket, "k": "oed", "u": url,
         "brut": True if not b.get("pack_capacity_kwh_net") else None, "dongu": "EPA" if dongu == "epa" else None}
    return {k: v for k, v in o.items() if v not in (None, "")}


def kimlik(x):
    # sürüm adı aynı, bataryası farklı kayıtlar (ör. Megane "Base" 40 / 60 kWh) ayrı kalsın diye kWh de kimlikte
    t = f"{x['marka']} {x['model']} {x.get('surum', '')} {x.get('kwh', '')}".lower()
    for a, b in (("ı", "i"), ("ş", "s"), ("ğ", "g"), ("ü", "u"), ("ö", "o"), ("ç", "c")):
        t = t.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    gecici = None
    if not src:
        gecici = tempfile.mkdtemp()
        subprocess.run(["git", "clone", "-q", "--depth", "1", OED_REPO, gecici], check=True)
        src = os.path.join(gecici, "src")
    surum_oed = subprocess.run(["git", "-C", os.path.dirname(src.rstrip("/")), "log", "-1", "--format=%h %cs"], capture_output=True, text=True).stdout.strip()

    # Aynı marka + model + sürüm: en yeni model yılı; yıl aralığı yazılır
    araclar = {}
    for r in oed_kayitlar(src):
        x = sade(r)
        if not x:
            continue
        k = kimlik(x)
        o = araclar.get(k)
        if o:
            ilk = min(o["yil"][0], x["yil"])
            if x["yil"] >= o["yil"][1]:
                x["yil"] = [ilk, x["yil"]]; araclar[k] = x
            else:
                o["yil"][0] = ilk
        else:
            x["yil"] = [x["yil"], x["yil"]]; araclar[k] = x
    n_oed = len(araclar)

    resmi = oku(RESMI)["araclar"] if os.path.exists(RESMI) else []
    for x in resmi:
        y = {k: v for k, v in x.items() if k not in ("not", "kontrol", "alinti")}
        y.setdefault("wh", round(y["kwh"] * 1000 / y["menzil"]) if y.get("kwh") and y.get("menzil") else None)
        y["k"] = "resmi"
        if isinstance(y.get("yil"), int):
            y["yil"] = [y["yil"], y["yil"]]
        araclar[kimlik(y)] = {k: v for k, v in y.items() if v not in (None, "")}

    # dolubatarya.com: yalnızca resmi kaydı olmayan modelde ve OpenEV'de benzer (±3 kWh, ±%5 menzil) kaydı olmayan sürümde
    dolu = oku(DOLU)["araclar"] if os.path.exists(DOLU) else []
    n_dolu = 0
    for x in dolu:
        ayni = [a for a in araclar.values() if a["marka"] == x["marka"] and a["model"] == x["model"]]
        if any(a["k"] == "resmi" for a in ayni) or any(abs(a["kwh"] - x["kwh"]) <= 3 and abs(a["menzil"] - x["menzil"]) <= .05 * x["menzil"] for a in ayni):
            continue
        y = {k: v for k, v in x.items() if k not in ("kontrol", "alinti")}
        y["wh"] = round(y["kwh"] * 1000 / y["menzil"]); y["k"] = "db"; y["yil"] = [y["yil"], y["yil"]]
        araclar[kimlik(y)] = {k: v for k, v in y.items() if v not in (None, "")}; n_dolu += 1

    l = sorted(araclar.values(), key=lambda x: (x["marka"].lower(), x["model"].lower(), x.get("kwh", 0), x.get("surum", "")))
    for x in l:
        x["id"] = kimlik(x)
    cikti = {"guncelleme": datetime.date.today().isoformat(),
             "kaynak": {"resmi": "Üreticinin resmi sayfası (data/araclar_resmi.json)",
                        "db": "dolubatarya.com (üçüncü taraf derleme, resmi sayfada doğrulanmadı; data/araclar_dolubatarya.json)",
                        "oed": f"OpenEV Data ({OED_REPO.removesuffix('.git')}, {surum_oed}), lisans CDLA-Permissive-2.0"},
             "not": "wh: kullanılabilir batarya / WLTP menzil (Wh/km). WLTP gerçek kullanımdan iyimserdir; rota hesabı pay ekler.",
             "araclar": [{k: x[k] for k in ("id", "marka", "model", "surum", "yil", "kwh", "brut", "wh", "menzil", "dongu", "wltp_tuketim", "ac", "dc", "dk", "dka", "soket", "k", "u") if k in x} for x in l]}
    with open(CIKTI, "w", encoding="utf-8") as f:
        json.dump(cikti, f, ensure_ascii=False, separators=(",", ":"))
    print(f"araclar.json: {len(l)} araç ({n_oed} OpenEV, {len(resmi)} resmi, {n_dolu} dolubatarya), {os.path.getsize(CIKTI) // 1024} KB")


if __name__ == "__main__":
    main()
