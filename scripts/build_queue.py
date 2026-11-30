"""render.py çıktısından paylaşım kuyruğu (queue/<etiket>.json) üretir.

Takvim: ilk gün 2 özet + 2 post, sonraki günler 3 post (09:30, 13:00, 19:30, İstanbul saati).
Her banka/istasyon/uygulama postundan 1 saat sonra aynı kurumun hikayesi paylaşılır.
Bitiş tarihi geçmiş kampanyalar kuyruğa alınmaz.
Kullanım: python scripts/build_queue.py --etiket 2026-11 --baslangic 2026-11-07
"""
import argparse, datetime as dt, glob, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TZ = dt.timezone(dt.timedelta(hours=3))  # Europe/Istanbul (yaz saati uygulaması yok)
SAATLER = [(9, 30), (13, 0), (19, 30)]
ILK_GUN = [(9, 30), (10, 0), (13, 0), (19, 30)]
REKLAM_YOK = "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."
HASHTAG = "#elektrikliaraç #elektriklioto #şarj #şarjistasyonu #kampanya #kredikartı #wattkac"
SITE = "🔎 Tüm şarj kampanyaları ve geçerli istasyonlar: wattkac.com/kampanyalar"
HASHTAG_UYG = "#elektrikliaraç #elektriklioto #şarj #şarjistasyonu #kampanya #wattkac"  # uygulama postu: kart koşulu yok


def tag(s):
    return "#" + "".join(ch for ch in s.lower().replace(" ", "") if ch.isalnum())


GUN_AD = {"pazartesi": "pazartesi", "sali": "salı", "carsamba": "çarşamba", "persembe": "perşembe", "cuma": "cuma",
          "cumartesi": "cumartesi", "pazar": "pazar"}


def gun_txt(o):
    if o.get("ayin_son_gunu") is True:
        return "Her ayın son günü"
    g = [GUN_AD[x] for x in GUN_AD if x in (o.get("gunler") or [])]
    if not g or len(g) == 7:
        return ""
    return "Her " + (", ".join(g[:-1]) + " ve " + g[-1] if len(g) > 1 else g[0])


def banka_teklifleri(d, b):
    """render.py ile aynı: bankanın teklifleri + o bankanın kartıyla geçerli uygulama kampanyaları ("kart": banka id)."""
    return [o for u in d.get("uygulamalar", []) for o in u.get("offers", []) if o.get("kart") == b["id"]] + list(b["offers"])


def uygulama_teklifleri(u):
    return [o for o in u.get("offers", []) if not o.get("kart")]


def tl(v):
    return f"{v:.2f}".replace(".", ",")


def kadar(son):
    """render.py ile aynı: '31 Aralık' → "31 Aralık'a kadar"."""
    if not son[:1].isdigit():
        return son
    return f"{son}'{'e' if son.split()[-1] in ('Eylül', 'Ekim') else 'a'} kadar"


def uygulama_fiyat_caption(u, o):
    """Teklifte 'fiyatlar' tablosu varsa (render.py fiyat tablolu düzen): en ucuz fiyatlar önde, kısa ve fiyat odaklı."""
    f = o["fiyatlar"]
    rows = f["satirlar"]
    dc = sorted((r for r in rows if r.get("dc")), key=lambda r: (r["dc"][1], r["ag"]))[:5]
    ac = sorted((r for r in rows if r.get("ac")), key=lambda r: (r["ac"][1], r["ag"]))[:3]
    gt = gun_txt(o)
    bas = f"⚡ {u['name']} şarj kampanyası ve fiyatları: {gt + ' ' if gt else ''}uygulamayla şarjda {o['big']}!"
    satir = [bas, "", f"🔋 {(gt.replace('Her ', '').capitalize() + ' günü') if gt else 'Kampanyada'} en ucuz DC (TL/kWh):"]
    satir += [f"• {r['ag']}: {tl(r['dc'][0])} → {tl(r['dc'][1])}" for r in dc]
    if ac:
        satir.append("🔌 AC'de en ucuz: " + " · ".join(f"{r['ag']} {tl(r['ac'][1])}" for r in ac))
    satir += ["", f"📅 {' · '.join(x for x in (gt, kadar(o['son'])) if x)}",
              f"📲 {f.get('not') or o['det']}.",
              f"📍 {len(o['st'])} ağ: {', '.join(o['st'])}",
              "", f"👉 {len(rows)} ağın tüm fiyatları için kaydır. wattkac.com'da istasyon detayında “Hangi uygulamayla? → {u['name']}” seç.",
              "", "Koşullar değişebilir; şarj etmeden önce uygulamadan kontrol edin.",
              "", SITE, "", REKLAM_YOK, "", f"{HASHTAG_UYG} {tag(u['name'])} #şarjfiyatları"]
    return "\n".join(satir)


def caption(item, d):
    if item["tur"] == "ozet":
        if item["id"] == "ozet_bankalar":
            body = "\n".join(f"• {b['name']}: {' / '.join(o['big'] for o in banka_teklifleri(d, b))}" for b in d["bankalar"])
            head = f"⚡ Banka kartıyla şarj kampanyaları ({d['donem']}): hangi banka ne veriyor?"
        else:
            body = "\n".join(f"• {s['name']}: {s['cover']['big']} ({s['cover']['sub']})" for s in d["istasyonlar"])
            head = f"⚡ Şarj ağı kampanyaları ({d['donem']}): hangi ağda ne indirim var?"
        return f"{head}\n\n{body}\n\nHer kurumun detayı ayrı postta. Kaydedin, şarj etmeden önce bakın.\n\nKoşullar değişebilir; katılmadan önce resmi kanallardan kontrol edin.\n\n{SITE}\n\n{REKLAM_YOK}\n\n{HASHTAG}"
    if item["tur"] == "banka":
        b = item["_src"]
        lines = []
        for o in banka_teklifleri(d, b):
            st = ", ".join(o["st"])
            lines.append(f"✅ {o['big']}: {o['det']}\n📍 {st}\n📝 Katılım: {o['join']}\n⏱ Son gün: {o['son']}")
        return (f"⚡ {b['name']} şarj kampanyası ({d['donem']}): {b['cover']['big']}!\n\n" + "\n\n".join(lines) +
                f"\n\nKoşullar değişebilir; katılmadan önce bankanın resmi kanallarından kontrol edin."
                f"\n\n{SITE}\n\n{REKLAM_YOK}\n\n{HASHTAG} {tag(b['name'])}")
    if item["tur"] == "uygulama":
        u = item["_src"]
        o0 = uygulama_teklifleri(u)[0]
        if o0.get("fiyatlar"):
            return uygulama_fiyat_caption(u, o0)
        lines = []
        for o in uygulama_teklifleri(u):
            gt = gun_txt(o)
            lines.append(f"✅ {o['big']}: {o['det']}" + (f"\n📅 {gt}" if gt else "") +
                         f"\n📍 Geçerli ağlar: {', '.join(o['st'])}" + (f"\n📝 Katılım: {o['join']}" if o.get("join") else "") +
                         f"\n⏱ Son gün: {o['son']}")
        big = uygulama_teklifleri(u)[0]["big"]
        return (f"⚡ {u['name']} şarj kampanyası ({d['donem']}): uygulamayla şarjda {big}!\n\n" + "\n\n".join(lines) +
                f"\n\nİndirim, şarjı {u['name']} uygulamasından başlatıp ödeyince geçerli."
                f"\n\nKoşullar değişebilir; katılmadan önce resmi kanallardan kontrol edin."
                f"\n\n{SITE}\n\n{REKLAM_YOK}\n\n{HASHTAG_UYG} {tag(u['name'])}")
    s = item["_src"]
    lines = [f"✅ {o['big']}: {o['det']} (son gün {o['son']})" for o in s["own"]]
    bl = s.get("birlesik")
    if bl:
        lines.append(f"\n💳 Banka kartıyla birleşince ({bl['baslik']}):")
        lines += [f"• {k}: {v}" for k, v in bl["satirlar"]]
        lines.append(bl.get("not", ""))
    lines.append("\nKart kampanyalarının tamamı ve geçerli istasyonlar banka postlarımızda.")
    return (f"⚡ {s['name']} şarj kampanyası ({d['donem']}): {s['cover']['big']}!\n\n" + "\n".join(lines) +
            f"\n\nKoşullar değişebilir; katılmadan önce resmi kanallardan kontrol edin.\n\n{SITE}\n\n{REKLAM_YOK}\n\n{HASHTAG} {tag(s['name'])}")


def alt_metin(aciklama, baslik, n):
    """Instagram alternatif metni (görme engelliler ve arama motorları): kapakta açıklamanın ilk satırı, diğerlerinde sayfa adı."""
    ilk = aciklama.split("\n", 1)[0].lstrip("⚡💳 ").strip()
    return [f"WattKaç: {ilk}"] + [f"{baslik} şarj kampanyası ayrıntıları, {i + 2}. görsel" for i in range(n - 1)]


def resmi_mi(url):
    return not any(x in url for x in ["sarjharitasi", "sarjevi", "hangikredi", "sarjkampanya", "arabamsarj", "donanimhaber"])


def kaynaklar(item, d):
    out, seen = [], set()

    def add(ad, url, o=None):
        if url and url not in seen:
            seen.add(url)
            k = {"ad": ad, "url": url, "tur": "resmi" if resmi_mi(url) else "derleme"}
            if o and o.get("kontrol"):
                k["tur"], k["not"] = "kontrol", "Resmi sayfayı otomatik açamadım; tarih ve oranı linkten kontrol et."
            out.append(k)

    src = item.get("_src")
    if item["tur"] == "banka":
        for o in banka_teklifleri(d, src):
            add(f"{src['name']}: {o['big']} ({', '.join(o['st'])})", o["link"], o)
    elif item["tur"] == "uygulama":
        for o in uygulama_teklifleri(src):
            fy = o.get("fiyatlar")
            add(f"{src['name']}: {o['big']}" + (f" ({gun_txt(o)})" if gun_txt(o) else "")
                + (f" · fiyatlar: {fy['kaynak']}, {fy['tarih']}" if fy else ""), o["link"], o)
    elif item["tur"] == "istasyon":
        for o in src["own"]:
            add(f"{src['name']}: {o['big']}", o["link"], o)
        metin = " ".join(k for k, _ in (src.get("birlesik") or {}).get("satirlar", []))
        for b in d["bankalar"]:
            for o in b["offers"]:
                kisa = b["name"].split()[0]
                if (src["name"] in o["st"] or o["st"] == ["Tüm şarj istasyonları"]) and (kisa in metin or b["id"] == "on" and "ON " in metin):
                    add(f"{b['name']}: {o['big']}", o["link"], o)
    else:
        for b in d["bankalar"] if item["id"] == "ozet_bankalar" else []:
            for o in b["offers"]:
                add(f"{b['name']}: {o['big']}", o["link"])
        for s in d["istasyonlar"] if item["id"] == "ozet_istasyonlar" else []:
            for o in s["own"]:
                add(f"{s['name']}: {o['big']}", o["link"])
    return out


def bitis(item):
    src = item.get("_src")
    if not src:
        return "2099-12-31"
    tarihler = [o["bit"] or "2099-12-31" for o in src.get("offers", [])] + [o["bit"] or "2099-12-31" for o in src.get("own", [])]
    return max(tarihler) if tarihler else "2099-12-31"


def used_times(skip_path):
    t = set()
    for f in glob.glob(os.path.join(ROOT, "queue", "*.json")):
        if os.path.abspath(f) == os.path.abspath(skip_path):
            continue
        t |= {q["zaman"] for q in json.load(open(f, encoding="utf-8")) if q.get("durum") != "iptal"}
    return t


def build(etiket, baslangic, sadece=None):
    d = json.load(open(os.path.join(ROOT, "data", "kampanyalar.json"), encoding="utf-8"))
    manifest = json.load(open(os.path.join(ROOT, "media", etiket, "manifest.json"), encoding="utf-8"))
    src = ({f"banka_{b['id']}": b for b in d["bankalar"]} | {f"istasyon_{s['id']}": s for s in d["istasyonlar"]}
           | {f"uygulama_{u['id']}": u for u in d.get("uygulamalar", [])})
    for m in manifest:
        m["_src"] = src.get(m["id"])

    ozet = [m for m in manifest if m["tur"] == "ozet"]
    banka = [m for m in manifest if m["tur"] == "banka"]
    ist = [m for m in manifest if m["tur"] == "istasyon"]
    uyg = [m for m in manifest if m["tur"] == "uygulama"]
    # Banka, istasyon ve uygulama postlarını sırayla karıştır (profil çeşitli görünsün)
    karisik = []
    for i in range(max(len(banka), len(ist), len(uyg))):
        if i < len(banka): karisik.append(banka[i])
        if i < len(ist): karisik.append(ist[i])
        if i < len(uyg): karisik.append(uyg[i])
    sira = ozet + karisik

    if sadece:
        sira = [m for m in sira if m["id"] in sadece]
    path = os.path.join(ROOT, "queue", f"{etiket}.json")
    if os.path.exists(path) and any(q["durum"] != "bekliyor" for q in json.load(open(path, encoding="utf-8"))):
        raise SystemExit(f"{path} içinde paylaşılmış öğeler var; üzerine yazılmaz. Güncelleme için yeni bir --etiket kullanın.")
    dolu = used_times(path)
    ilk = not dolu
    slots, gun = [], dt.date.fromisoformat(baslangic)
    while len(slots) < len(sira):
        for h, mi in (ILK_GUN if ilk else SAATLER):
            t = dt.datetime(gun.year, gun.month, gun.day, h, mi, tzinfo=TZ)
            if t.isoformat() not in dolu and (t + dt.timedelta(hours=1)).isoformat() not in dolu:
                slots.append(t)
        ilk = False
        gun += dt.timedelta(days=1)

    queue = []
    for item, t in zip(sira, slots):
        son = bitis(item)
        if t.date().isoformat() > son:
            print(f"atlandı (kampanya bitmiş): {item['id']}")
            continue
        base = f"media/{etiket}/{item['id']}"
        grup = f"{etiket}__{item['id']}"
        ac = caption(item, d)
        gorseller = [f"{base}/{f}" for f in item["dosyalar"] if f != "hikaye.jpg"]
        queue.append({"id": f"{item['id']}_post", "grup": grup, "tip": "karusel", "zaman": t.isoformat(),
                      "baslik": item["baslik"], "tur": item["tur"], "kaynaklar": kaynaklar(item, d),
                      "gorseller": gorseller, "alt": alt_metin(ac, item["baslik"], len(gorseller)),
                      "aciklama": ac, "durum": "bekliyor", "deneme": 0, "ig_media_id": None, "hata": None})
        if "hikaye.jpg" in item["dosyalar"]:
            queue.append({"id": f"{item['id']}_hikaye", "grup": grup, "baslik": item["baslik"], "tur": item["tur"], "tip": "hikaye", "zaman": (t + dt.timedelta(hours=1)).isoformat(),
                          "gorseller": [f"{base}/hikaye.jpg"], "aciklama": "", "durum": "bekliyor", "deneme": 0,
                          "ig_media_id": None, "hata": None})
    queue.sort(key=lambda q: q["zaman"])
    json.dump(queue, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return queue


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--etiket", required=True)
    ap.add_argument("--baslangic", required=True, help="YYYY-MM-DD (İstanbul)")
    ap.add_argument("--sadece", default="", help="virgülle post id'leri (boş = hepsi)")
    a = ap.parse_args()
    q = build(a.etiket, a.baslangic, set(x for x in a.sadece.split(",") if x))
    print(f"{len(q)} paylaşım kuyruğa alındı: {q[0]['zaman']} → {q[-1]['zaman']}")
