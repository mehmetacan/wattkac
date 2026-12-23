#!/usr/bin/env python3
"""Bilgisayardan kontrol listesine (data/bekleyen_kontroller.json) kayıt ekler.

Kullanım:
  python3 tools/otomatik/bekleyen_ekle.py liste
      data/kesif.json → listeler: bugün için "yeni kampanya ara" kayıtları.
  python3 tools/otomatik/bekleyen_ekle.py aday --url URL --kurum "Axess" --ilgili banka:akbank \
      --aranan "..." [--bulan "WebSearch: <sorgu>"]
      Aramada bulunan, veride olmayan resmi kampanya sayfası. Alan adı resmi değilse
      (derleme/haber sitesi) eklenmez.
  python3 tools/otomatik/bekleyen_ekle.py temizle
      7 günden eski tamam/acilamadi kayıtlarını siler.

Aynı url için bekliyor kayıt varsa yenisi eklenmez. 'aday' ayrıca url veride
(kampanyalar.json) ya da son 7 günde zaten kontrol edildiyse eklemez.
"""
import argparse, datetime as dt, json, re, sys
from pathlib import Path
from urllib.parse import urlparse

KOK = Path(__file__).resolve().parents[2]
BEK = KOK / "data/bekleyen_kontroller.json"
KES = KOK / "data/kesif.json"
KAMP = KOK / "data/kampanyalar.json"
KAY = KOK / "data/kaynaklar.json"
TAR = KOK / "site/tarifeler.json"
TZ = dt.timezone(dt.timedelta(hours=3))


def yukle(p):
    return json.loads(p.read_text(encoding="utf-8"))


def kaydet(d):
    BEK.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def alan(u):
    h = (urlparse(u).hostname or "").lower()
    return h[4:] if h.startswith("www.") else h


def norm(u):
    return u.strip().rstrip("/").replace("://www.", "://").split("#")[0]


def slug(s):
    tr = str.maketrans("şçğıöüİŞÇĞÖÜ", "scgiouiscgou")
    return re.sub(r"[^a-z0-9]+", "-", s.translate(tr).lower()).strip("-")[:40]


def kampanya_linkleri():
    k = yukle(KAMP)
    out = []
    for g in ("bankalar", "uygulamalar"):
        for b in k.get(g, []):
            out += [o.get("link", "") for o in b.get("offers", [])]
    for b in k.get("istasyonlar", []):
        out += [o.get("link", "") for o in b.get("own", [])]
    return [x for x in out if x]


def resmi_alanlar():
    s = set()
    kes = yukle(KES)
    s |= {alan(x["url"]) for x in kes["listeler"]}
    for a in kes["aramalar"]:
        if not a.get("genel"):
            s |= {x.lower().removeprefix("www.") for x in a["alanlar"]}
    s |= {x.lower().removeprefix("www.") for x in kes.get("ek_resmi_alanlar", [])}
    for r in yukle(KAY).get("resmi_alanlar", []):
        s |= {x.lower().removeprefix("www.") for x in r["alanlar"]}
    for v in yukle(TAR).get("aglar", {}).values():
        if isinstance(v, dict) and str(v.get("kaynak", "")).startswith("http") and "github" not in v["kaynak"]:
            s.add(alan(v["kaynak"]))
    s |= {alan(u) for u in kampanya_linkleri()}
    s.discard("instagram.com")
    s.discard("")
    return s


def resmi_mi(u, alanlar):
    h = alan(u)
    return any(h == a or h.endswith("." + a) for a in alanlar)


def simdi():
    return dt.datetime.now(TZ).replace(microsecond=0)


def kayit(id_, url, amac, kurum, ilgili, aranan):
    return {"id": id_, "url": url, "amac": amac, "kurum": kurum, "ilgili": ilgili,
            "aranan": aranan, "eklendi": simdi().isoformat(), "ekleyen": "gunluk",
            "durum": "bekliyor", "sonuc": None, "isleme": None}


def benzersiz(d, id_):
    var = {x["id"] for x in d["kontroller"]}
    i, yeni = 2, id_
    while yeni in var:
        yeni, i = f"{id_}-{i}", i + 1
    return yeni


def cmd_liste(_):
    d = yukle(BEK)
    bek = {norm(x["url"]) for x in d["kontroller"] if x["durum"] == "bekliyor"}
    bugun = simdi().date().isoformat()
    n = 0
    for x in yukle(KES)["listeler"]:
        if norm(x["url"]) in bek:
            continue
        d["kontroller"].append(kayit(
            benzersiz(d, f"{bugun}-liste-{slug(x['kurum'])}"), x["url"], "yeni_kampanya",
            x["kurum"], x["ilgili"],
            "Kampanya listesinde elektrikli araç şarjıyla ilgili, data/kampanyalar.json'da OLMAYAN "
            "güncel kampanya var mı? Varsa her biri için başlık, bağlantı, tarih ve oran (birebir alıntı); "
            "veride olanlar için yalnızca 'veride' yaz."))
        bek.add(norm(x["url"]))
        n += 1
    kaydet(d)
    print(f"liste: {n} kayıt eklendi")


def cmd_aday(a):
    if not resmi_mi(a.url, resmi_alanlar()):
        print(f"EKLENMEDİ: {alan(a.url)} resmi alan listesinde yok (derleme/haber sitesi kaynak olamaz; "
              "kampanya sahibinin kendi alanında arayın ya da alan gerçekten resmiyse data/kesif.json → "
              "ek_resmi_alanlar'a yazın)")
        sys.exit(2)
    u = norm(a.url)
    if u in {norm(x) for x in kampanya_linkleri()}:
        print("EKLENMEDİ: bu sayfa zaten veride")
        return
    d = yukle(BEK)
    for x in d["kontroller"]:
        if norm(x["url"]) == u:
            print(f"EKLENMEDİ: bu sayfa zaten listede ({x['id']}, {x['durum']})")
            return
    bugun = simdi().date().isoformat()
    aranan = a.aranan
    if a.bulan:
        aranan += f" (bulunduğu yer: {a.bulan})"
    d["kontroller"].append(kayit(benzersiz(d, f"{bugun}-kesif-{slug(a.kurum)}"), a.url,
                                 "yeni_kampanya", a.kurum, a.ilgili, aranan))
    kaydet(d)
    print("eklendi:", a.url)


def cmd_temizle(_):
    d = yukle(BEK)
    sinir = simdi() - dt.timedelta(days=7)
    once = len(d["kontroller"])
    d["kontroller"] = [x for x in d["kontroller"] if x["durum"] == "bekliyor"
                       or dt.datetime.fromisoformat(x["eklendi"]) >= sinir]
    kaydet(d)
    print(f"temizle: {once - len(d['kontroller'])} eski kayıt silindi")


def main():
    p = argparse.ArgumentParser()
    s = p.add_subparsers(dest="k", required=True)
    s.add_parser("liste")
    s.add_parser("temizle")
    a = s.add_parser("aday")
    a.add_argument("--url", required=True)
    a.add_argument("--kurum", required=True)
    a.add_argument("--ilgili", required=True)
    a.add_argument("--aranan", required=True)
    a.add_argument("--bulan")
    args = p.parse_args()
    {"liste": cmd_liste, "aday": cmd_aday, "temizle": cmd_temizle}[args.k](args)


if __name__ == "__main__":
    main()
