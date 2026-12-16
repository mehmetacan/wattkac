#!/usr/bin/env python3
"""Arama motorları için statik sayfalar üretir (yayın sırasında, Cloudflare'e yüklemeden hemen önce çalışır).

Ana uygulama (site/index.html) JavaScript ile çizildiği için Google'ın içeriği okuması zor. Bu betik aynı veriden
JavaScript gerektirmeyen düz HTML sayfalar yazar:

  site/kampanyalar/index.html          güncel banka kartı, şarj ağı ve uygulama kampanyaları
  site/sarj-agi/<ag>/index.html        her ağ için fiyat (TL/kWh), istasyon sayısı, geçerli kampanyalar
  site/sitemap.xml, site/robots.txt

Girdiler: data/kampanyalar.json, site/tarifeler.json, site/istasyonlar.json
Bu dosyalar depoya yazılmaz (.gitignore); her yayında yeniden üretilir. Statik dosya oldukları için worker isteği harcamaz.
"""
import datetime, html, json, pathlib, re, collections

SITE = pathlib.Path("site")
ALAN = "https://wattkac.com"
ALL = "Tüm şarj istasyonları"
AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
TRT = str.maketrans({"İ": "i", "I": "ı"})
e = lambda s: html.escape(str(s or ""), quote=True)


def fold(s):
    s = (s or "").translate(TRT).lower()
    for a, b in (("ı", "i"), ("ş", "s"), ("ğ", "g"), ("ü", "u"), ("ö", "o"), ("ç", "c"), ("â", "a"), ("î", "i")):
        s = s.replace(a, b)
    return s


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


def tarih(iso):
    try:
        y, m, d = iso.split("-")
        return f"{int(d)} {AY[int(m) - 1]} {y}"
    except Exception:  # noqa: BLE001
        return iso or ""


def tl(v):
    return f"{v:.2f}".replace(".", ",")


# Ağ adı → istasyon verisindeki marka adının sadeleştirilmiş başı
GUN_AD = {"pazartesi": "pazartesi", "sali": "salı", "carsamba": "çarşamba", "persembe": "perşembe", "cuma": "cuma",
          "cumartesi": "cumartesi", "pazar": "pazar"}
AG_ANAHTAR = {"Eşarj": "esarj", "ASTOR Şarj": "astor", "Trugo": "trugo", "ZES": "zes", "Voltrun": "voltrun", "Otopriz": "otopriz",
              "Ovolt": "ovolt", "Shell Recharge": "shell", "WAT Mobilite": "wat", "Voltla": "voltla"}

CSS = """@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-display:swap;font-weight:200 800;src:url(/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2) format("woff2-variations");unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20C0}
@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-display:swap;font-weight:200 800;src:url(/fonts/plus-jakarta-sans-latin-wght-normal.woff2) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+2000-206F,U+20AC}
/* Ana uygulamayla (site/index.html) aynı koyu lacivert tema; renkler belirteçten okunur (bkz. TASARIM.md) */
:root{color-scheme:light;--bg:#F7F5F0;--card:#FFFFFF;--card2:#F8F6F1;--line:#EEEAE0;--line2:#BDB6A4;--txt:#211E19;--txt2:#45403A;--mut:#77716A;--pri:#A86F00;--fill:#FFC72C;--on-fill:#211E19;--g:#047857;--brand-y:#F5B400}
*{box-sizing:border-box;margin:0;padding:0}body{background:var(--bg);color:var(--txt);font:16px/1.6 "Plus Jakarta Sans",system-ui,-apple-system,Segoe UI,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--pri)}.w{max-width:760px;margin:0 auto;padding:0 16px 48px}
header{display:flex;align-items:center;gap:10px;padding:14px 0}header a.logo{display:flex;align-items:center;gap:6px;text-decoration:none;color:var(--txt);font-weight:900;font-size:20px;letter-spacing:-.3px}
header a.logo b{color:var(--brand-y)}header .sp{flex:1}header a.cta{background:var(--fill);color:var(--on-fill);text-decoration:none;font-weight:800;border-radius:999px;padding:8px 14px;font-size:14px}
nav.bc{font-size:13px;color:var(--mut);margin:4px 0 10px}nav.bc a{color:var(--mut)}
h1{font-size:28px;line-height:1.2;letter-spacing:-.5px;margin:6px 0 8px}h2{font-size:19px;margin:26px 0 10px;letter-spacing:-.2px}
p.lead{color:var(--txt2);margin-bottom:14px}.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:10px}
.card h3{font-size:16px;margin-bottom:2px}.big{font-weight:800;color:var(--g)}.mut{color:var(--mut);font-size:14px}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left}th{font-size:13px;color:var(--mut);font-weight:700}td.n{font-weight:800;white-space:nowrap}
ul.ag{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}ul.ag a{display:block;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;text-decoration:none;color:var(--txt);font-weight:700}
ul.ag small{display:block;color:var(--mut);font-weight:500}footer{margin-top:28px;font-size:13px;color:var(--mut)}
.btn{display:inline-block;background:var(--fill);color:var(--on-fill);text-decoration:none;font-weight:800;border-radius:12px;padding:11px 16px;margin:6px 6px 0 0}
.btn.ikincil{background:var(--card2);color:var(--txt);border:1px solid var(--line2)}"""

BEACON = """<script>(function(){try{var r=document.referrer?new URL(document.referrer).hostname:"",ua=navigator.userAgent,k=/Instagram/i.test(ua)||/instagram/.test(r)?"instagram":/google\\./.test(r)?"google":/bing\\.|yandex\\.|duckduckgo/.test(r)?"diğer arama":!r||r===location.hostname?"doğrudan":r.replace(/^www\\./,"");
var b=JSON.stringify({e:[["seo_sayfa",location.pathname,1],["kaynak",k,1]]});if(location.protocol==="https:")navigator.sendBeacon?navigator.sendBeacon("/api/olay",b):fetch("/api/olay",{method:"POST",body:b,keepalive:true});}catch(x){}})();</script>"""


def sayfa(yol, baslik, aciklama, govde, jsonld=None, bc=None):
    url = ALAN + yol
    ld = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in (jsonld or []))
    bct = ""
    if bc:
        bct = '<nav class="bc" aria-label="Konum">' + " › ".join(f'<a href="{e(u)}">{e(t)}</a>' if u else e(t) for t, u in bc) + "</nav>"
    return f"""<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(baslik)}</title><meta name="description" content="{e(aciklama)}"><link rel="canonical" href="{e(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="WattKaç"><meta property="og:title" content="{e(baslik)}">
<meta property="og:description" content="{e(aciklama)}"><meta property="og:url" content="{e(url)}"><meta property="og:image" content="{ALAN}/og.png">
<meta property="og:locale" content="tr_TR"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/icons/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"><meta name="theme-color" content="#FFFFFF"><style>{CSS}</style>{ld}</head>
<body><div class="w"><header><a class="logo" href="/"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#FFC800" stroke="#E0A100" stroke-width="1" stroke-linejoin="round"/></svg><span>Watt<b>Kaç</b></span></a>
<span class="sp"></span><a class="cta" href="/">Haritayı aç</a></header>{bct}{govde}
<footer>Bilgiler bankaların ve şarj ağlarının resmi sayfalarından derlenir; koşullar değişebilir, katılmadan önce resmi sayfadan kontrol edin.
WattKaç hiçbir banka veya şarj ağıyla bağlantılı değildir; reklam veya iş birliği değildir. · <a href="/kampanyalar/">Tüm kampanyalar</a> · <a href="/sarj-agi/">Şarj ağları</a></footer>
</div>{BEACON}</body></html>"""


def aktif(o, bugun):
    return not o.get("bit") or o["bit"] >= bugun


def main():
    D = json.loads((pathlib.Path("data/kampanyalar.json")).read_text(encoding="utf-8"))
    T = json.loads((SITE / "tarifeler.json").read_text(encoding="utf-8"))["aglar"]
    J = json.loads((SITE / "istasyonlar.json").read_text(encoding="utf-8"))
    bugun = datetime.date.today().isoformat()
    guncel = D.get("guncelleme") or bugun
    donem = D.get("donem") or ""

    say = collections.Counter()
    for r in J["istasyonlar"]:
        b = fold(r.get("b") or "")
        for ag, k in AG_ANAHTAR.items():
            if b.startswith(k):
                say[ag] += 1
    toplam = len(J["istasyonlar"])

    # Kampanyaları ağ başına topla
    banka_teklif = []  # (banka, teklif)
    for b in D["bankalar"]:
        for o in b.get("offers", []):
            if aktif(o, bugun):
                banka_teklif.append((b, o))
    # Uygulama kampanyaları (birçok ağda, uygulamadan başlatılan şarjda; "kart" varsa o bankanın kartıyla)
    uyg_teklif = [(u, o) for u in D.get("uygulamalar", []) for o in u.get("offers", []) if aktif(o, bugun)]
    bankalar = {b["id"]: b["name"] for b in D["bankalar"]}

    def uyg_alt(o, aglar_yaz=False):
        gunler = [GUN_AD[g] for g in GUN_AD if g in (o.get("gunler") or [])]
        parca = ["Uygulama kampanyası"]
        if o.get("kart"):
            parca.append(f"{bankalar.get(o['kart'], o['kart'])} kartıyla")
        if o.get("ayin_son_gunu") is True:
            parca.append("Her ayın son günü")
        elif gunler and len(gunler) < 7:
            parca.append("Her " + " ve ".join(gunler))
        if aglar_yaz:
            parca.append("Geçerli ağlar: " + ", ".join(o.get("st", [])))
        return " · ".join(parca)
    ag_kayit = {x["name"]: x for x in D["istasyonlar"]}
    aglar = sorted(set(AG_ANAHTAR) | set(ag_kayit), key=lambda a: -say.get(a, 0))

    def ag_kampanyalari(ag):
        own = [o for o in ag_kayit.get(ag, {}).get("own", []) if aktif(o, bugun)]
        bank = [(b, o) for b, o in banka_teklif if ag in o.get("st", []) or ALL in o.get("st", [])]
        app = [(u, o) for u, o in uyg_teklif if ag in o.get("st", []) or ALL in o.get("st", [])]
        return own, bank, app

    yazilan = []

    def yaz(yol, icerik):
        p = SITE / yol.strip("/") / "index.html" if yol.endswith("/") else SITE / yol.lstrip("/")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(icerik, encoding="utf-8")
        yazilan.append(yol)

    # ---- Kampanya listesi (site/index.html → flatten + kampIdler ile aynı sıra ve kimlik: banka → ağ → uygulama)
    DERLEME = ("sarjharitasi", "sarjevi", "hangikredi", "sarjkampanya", "arabamsarj", "donanimhaber")
    jsslug = lambda x: re.sub(r"[^a-z0-9]+", "-", fold(x)).lstrip("-")[:40].rstrip("-")
    kamp = []
    for tip, liste, alan in (("banka", D["bankalar"], "offers"), ("ag", D["istasyonlar"], "own"), ("uygulama", D.get("uygulamalar", []), "offers")):
        for k in liste:
            for o in k.get(alan, []):
                if aktif(o, bugun) and o.get("link") and not any(h in o["link"] for h in DERLEME):
                    kamp.append({"tip": tip, "k": k, "o": o})
    n_id, n_url, sayfa_url = collections.Counter(), collections.Counter(), {}
    for c in kamp:
        o, k = c["o"], c["k"]
        b = o.get("id") or f"{k['id']}-{jsslug(o.get('kisa') or o['big'] if c['tip'] == 'ag' else o['big'])}"
        n_id[b] += 1
        c["kampId"] = b if n_id[b] == 1 else f"{b}-{n_id[b]}"
        st = [] if c["tip"] == "ag" else [x for x in o.get("st", []) if x != ALL]
        c["aglar"] = st
        # Başlıktaki kurum: kart koşullu uygulama kampanyasında banka ("Garanti BBVA Shell Recharge"), diğerlerinde kampanya sahibi
        c["kurum"] = bankalar.get(o["kart"], o["kart"]) if c["tip"] == "uygulama" and o.get("kart") else k["name"]
        if c["tip"] == "ag":   # ağın kendi kampanyasında koşul etiketi aranan ifadedir ("ZES Vodafone Red"); genel etiketler başlığa girmez
            kisa = o.get("kisa") or ""
            genel = re.match(r"(seçili|her |ayın|favori|doğum|güncel|dahil)", kisa, re.I)
            c["ag_bas"] = "" if genel or slug(kisa) in slug(o["big"]) else kisa
        elif c["tip"] == "uygulama" and o.get("kart"):
            c["ag_bas"] = k["name"]
        else:
            c["ag_bas"] = " ".join(st) if st and len(st) <= 2 and ALL not in o.get("st", []) else ""
        c["kok"] = slug(" ".join(x for x in (c["kurum"], c["ag_bas"], o["big"]) if x))[:80].strip("-")
        n_url[c["kok"]] += 1
    for c in kamp:   # aynı adı taşıyanlar açıklamanın ilk sözcükleriyle ayrılır (VakıfBank kredi kartı / Recycle Card)
        u = c["kok"] if n_url[c["kok"]] == 1 else f"{c['kok']}-{slug(' '.join((c['o'].get('det') or '').split()[:3]))}"[:100].strip("-")
        c["url"] = f"/kampanya/{u}/"
        sayfa_url[id(c["o"])] = c["url"]

    def teklif_kart(baslik, o, alt=""):
        tarihler = f"Son gün: {e(o.get('son'))}" if o.get("son") else ""
        dogrulama = ' <span class="mut">(doğrulanıyor: resmi sayfadan teyit edin)</span>' if o.get("kontrol") else ""
        return (f'<div class="card"><h3>{e(baslik)} · <span class="big">{e(o.get("big"))}</span>{dogrulama}</h3>'
                f'<div>{e(o.get("det"))}</div>{f"<div class=mut>{e(alt)}</div>" if alt else ""}'
                f'<div class="mut">{tarihler}{" · " if tarihler and o.get("join") else ""}{e(o.get("join"))}</div>'
                + (f'<div class="mut" style="margin-top:4px">{e(o.get("kosul"))}</div>' if o.get("kosul") else "")
                + (f'<a href="{sayfa_url[id(o)]}">Ayrıntılar ve istasyonlar</a> · ' if id(o) in sayfa_url else "")
                + (f'<a href="{e(o["link"])}" rel="nofollow noopener" target="_blank">Resmi kampanya sayfası ↗</a>' if o.get("link") else "")
                + "</div>")

    # ---- Ağ sayfaları
    ag_listesi = []
    for ag in aglar:
        s = slug(ag)
        tar = T.get(ag) or {}
        own, bank, app = ag_kampanyalari(ag)
        n = say.get(ag, 0)
        if not (tar.get("ac") or tar.get("dc") or own or bank or app):
            continue
        satir = []
        for tur in ("ac", "dc"):
            p = tar.get(tur)
            if not p:
                continue
            fiyat = tl(p["min"]) if p.get("min") == p.get("max") else f"{tl(p['min'])} – {tl(p['max'])}"
            ek = ""
            if p.get("saatli"):
                ek = "; " + ", ".join(f"{z['bas']}–{z.get('etiket', z['bit'])} {tl(z['v'])} TL" for z in p["saatli"])
                ek += " (yalnızca duyurulan istasyonlarda)" if p.get("saatli_liste") else ""
            satir.append(f'<tr><td>{tur.upper()}{" (hızlı)" if tur == "dc" else ""}</td><td class="n">{fiyat} TL/kWh</td><td class="mut">{e(ek.lstrip("; "))}</td></tr>')
        fiyat_html = ""
        if satir:
            fiyat_html = (f'<h2>{e(ag)} kWh fiyatı</h2><table><tr><th>Tür</th><th>Fiyat</th><th>Not</th></tr>{"".join(satir)}</table>'
                          f'<p class="mut" style="margin-top:6px">{e(tar.get("not"))}'
                          + (f' Son kontrol: {tarih(tar["kontrol"])}.' if tar.get("kontrol") else "")
                          + (f' <a href="{e(tar["kaynak"])}" rel="nofollow noopener" target="_blank">Resmi fiyat sayfası ↗</a>' if tar.get("kaynak") else "") + "</p>")
        kamp_html = ""
        if own:
            kamp_html += f"<h2>{e(ag)} kendi kampanyaları</h2>" + "".join(teklif_kart(ag, o) for o in own)
        if bank:
            kamp_html += f"<h2>{e(ag)} istasyonlarında geçerli kredi kartı kampanyaları</h2>" + "".join(
                teklif_kart(b["name"], o, b.get("sub", "")) for b, o in bank)
        if app:
            kamp_html += f"<h2>{e(ag)} istasyonlarında geçerli uygulama kampanyaları</h2>" + "".join(
                teklif_kart(u["name"], o, uyg_alt(o)) for u, o in app)
        if not kamp_html:
            kamp_html = f"<h2>Kampanyalar</h2><p>Şu an {e(ag)} için bildiğimiz geçerli bir kampanya yok.</p>"
        fiyat_ozet = ""
        if tar.get("dc"):
            fiyat_ozet = f"DC {tl(tar['dc']['max'])} TL/kWh"
        if tar.get("ac"):
            fiyat_ozet = (f"AC {tl(tar['ac']['max'])}" + (", " + fiyat_ozet if fiyat_ozet else " TL/kWh"))
        baslik = f"{ag} şarj fiyatı ve kampanyaları ({donem}) · WattKaç"
        aciklama = (f"{ag} elektrikli araç şarj fiyatı" + (f": {fiyat_ozet}" if fiyat_ozet else "") +
                    f". {ag} istasyonlarında geçerli {len(own) + len(bank) + len(app)} kampanya" + (f", Türkiye'de {n} istasyon" if n else "") + ". Resmi kaynaklardan, her gün güncellenir.")
        govde = (f"<h1>{e(ag)} şarj fiyatı ve kampanyaları</h1><p class='lead'>{e(donem)} itibarıyla {e(ag)} istasyonlarında kWh fiyatı ve kredi kartıyla "
                 f"kazanabileceğin indirimler." + (f" Haritamızda {n} {e(ag)} istasyonu var." if n else "") + "</p>"
                 f'<a class="btn" href="/">Yakınımdaki istasyonları gör</a><a class="btn ikincil" href="/kampanya/#ag={e(ag)}">Kampanyaları uygulamada aç</a>'
                 + fiyat_html + kamp_html + f'<p class="mut" style="margin-top:14px">Son güncelleme: {tarih(guncel)}</p>')
        ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "WattKaç", "item": ALAN + "/"},
            {"@type": "ListItem", "position": 2, "name": "Şarj ağları", "item": ALAN + "/sarj-agi/"},
            {"@type": "ListItem", "position": 3, "name": ag, "item": f"{ALAN}/sarj-agi/{s}/"}]}]
        yaz(f"/sarj-agi/{s}/", sayfa(f"/sarj-agi/{s}/", baslik, aciklama, govde, ld,
                                    [("WattKaç", "/"), ("Şarj ağları", "/sarj-agi/"), (ag, None)]))
        ag_listesi.append((ag, s, n, fiyat_ozet, len(own) + len(bank) + len(app)))

    # ---- Ağlar dizini
    li = "".join(f'<li><a href="/sarj-agi/{s}/">{e(a)}<small>{e(f) or "fiyat bilgisi yok"}{f" · {k} kampanya" if k else ""}</small></a></li>'
                 for a, s, n, f, k in ag_listesi)
    yaz("/sarj-agi/", sayfa("/sarj-agi/", f"Şarj ağları: kWh fiyatları ve kampanyalar ({donem}) · WattKaç",
                            "Trugo, ZES, Eşarj, Voltrun, Otopriz, Ovolt, Shell Recharge, WAT Mobilite ve diğer şarj ağlarının güncel kWh fiyatları ve kampanyaları.",
                            f"<h1>Şarj ağları</h1><p class='lead'>Türkiye'deki elektrikli araç şarj ağlarının güncel kWh fiyatları ve geçerli kampanyaları. "
                            f"Haritamızda toplam {toplam:,} istasyon var.</p>".replace(",", ".") + f'<ul class="ag">{li}</ul>',
                            None, [("WattKaç", "/"), ("Şarj ağları", None)]))

    # ---- Kampanya sayfaları: her geçerli kampanyaya bir sayfa ("Garanti BBVA Shell Recharge kampanyası" gibi aramalar için)
    secili = json.loads(pathlib.Path("data/secili_istasyonlar.json").read_text(encoding="utf-8")) if pathlib.Path("data/secili_istasyonlar.json").exists() else {}
    son_kontrol = D.get("son_kontrol") or guncel
    kadar = lambda s: s if not s[:1].isdigit() else f"{s}'{'e' if s.split()[-1] in ('Eylül', 'Ekim') else 'a'} kadar"
    llms = []
    for c in kamp:
        o, k, tip, url = c["o"], c["k"], c["tip"], c["url"]
        kurum, ag_bas = c["kurum"], c["ag_bas"]
        tum = ALL in o.get("st", [])
        if tip == "ag":
            nerede = f"{kurum} istasyonlarında" + (" (seçili istasyonlar)" if re.search("seçili", (o.get("kisa") or "") + (o.get("det") or ""), re.I) else "")
        elif tum:
            nerede = "tüm şarj istasyonlarında"
        else:
            nerede = ", ".join(c["aglar"]) + " istasyonlarında" if c["aglar"] else ""
        kart_kos = f"{bankalar.get(o['kart'], o['kart'])} kartıyla, {k['name']} uygulamasından başlatılan şarjda; " if tip == "uygulama" and o.get("kart") else ""
        baslik_kok = f"{kurum}{' ' + ag_bas if ag_bas else ''} şarj kampanyası"
        son = o.get("son") or ""
        baslik = f"{baslik_kok}: {o['big']}" + (f" ({kadar(son)})" if son and son != 'Süreli değil' else "") + " · WattKaç"
        gecerlilik = (f"{tarih(o['bas'])} – {tarih(o['bit'])}" if o.get("bas") and o.get("bit") else f"{tarih(o['bit'])} tarihine kadar" if o.get("bit") else "Süresi belirtilmemiş")
        gun = [GUN_AD[g] for g in GUN_AD if g in (o.get("gunler") or [])]
        gun_txt = ("Her " + " ve ".join(gun)) if gun and len(gun) < 7 else ""
        kisaca = (f"{kurum}{' ' + ag_bas if ag_bas else ''} kampanyası: {o['big']}{f" ({o['det']})" if o.get('det') else ''}. {kart_kos}{nerede[:1].upper() + nerede[1:] if nerede else ''} geçerli"
                  + (f", {gun_txt.lower()}" if gun_txt else "") + (f"; son gün {son}" if son and son != "Süreli değil" else "") + ".")
        katil = o.get("join") or (o.get("kosul") if tip == "ag" else "") or ""
        st_list = []
        if tip == "ag" and k["id"] in secili:
            st_list = [f"{x['ad']}" + (f" ({x['ilce']}/{x['il']})" if x.get("il") else "") for x in secili[k["id"]].get("istasyonlar", [])]
        satir = [("Kampanya", o["big"]), ("Kurum", kurum + (" (şarj ağının kendi kampanyası)" if tip == "ag" else f" · {k['name']} uygulaması" if tip == "uygulama" and kurum != k["name"] else " (uygulama kampanyası)" if tip == "uygulama" else "")),
                 ("Nerede geçerli", (kart_kos + nerede) or "—"), ("Geçerlilik", gecerlilik + (f" · {gun_txt}" if gun_txt else "")),
                 ("Katılım", katil or "Resmi sayfadaki koşullara bakın"), ("Son kontrol", tarih(son_kontrol))]
        tablo = "<table>" + "".join(f"<tr><th>{e(a)}</th><td>{e(b)}</td></tr>" for a, b in satir) + "</table>"
        dogrulama = ('<p class="mut" style="margin-top:8px">Bu kampanyanın resmi sayfası otomatik açılamadı; tarih ve oranı resmi kaynaktan teyit edin.</p>' if o.get("kontrol") else "")
        ilgili = [x for x in kamp if x is not c and (x["k"] is k or (c["aglar"] and set(c["aglar"]) & set(x["aglar"])) or (tip == "ag" and kurum in x["aglar"]))][:6]
        ilgili_html = ("<h2>İlgili kampanyalar</h2><ul>" + "".join(f'<li><a href="{x["url"]}">{e(x["kurum"])}{" " + e(x["ag_bas"]) if x["ag_bas"] else ""}: {e(x["o"]["big"])}</a></li>' for x in ilgili) + "</ul>") if ilgili else ""
        govde = (f"<h1>{e(baslik_kok)}: {e(o['big'])}</h1><p class='lead'><b>Kısaca:</b> {e(kisaca)}</p>"
                 f'<a class="btn" href="/#g=harita&amp;kamp={e(c["kampId"])}">Geçerli istasyonları haritada gör</a>'
                 f'<a class="btn ikincil" href="{e(o["link"])}" rel="nofollow noopener" target="_blank">Resmi kampanya sayfası ↗</a>'
                 f"<h2>Kampanya bilgileri</h2>{tablo}{dogrulama}"
                 + (f"<h2>Koşullar</h2><p>{e(o['kosul'])}</p>" if o.get("kosul") and o.get("kosul") != katil else "")
                 + (f"<h2>Kampanyalı istasyonlar ({len(st_list)})</h2><ul>" + "".join(f"<li>{e(x)}</li>" for x in st_list) + "</ul>" if st_list else "")
                 + ilgili_html
                 + f'<p class="mut" style="margin-top:14px">Bilgiler {e(kurum)} resmi kaynağından derlendi · son kontrol {tarih(son_kontrol)}. Kampanya bitince bu sayfa kaldırılır.</p>')
        sss = [(f"{baslik_kok} ne zaman bitiyor?", f"{gecerlilik}." + (f" {gun_txt} geçerli." if gun_txt else "")),
               (f"{baslik_kok} nedir?", kisaca)]
        if katil:
            sss.append((f"{baslik_kok}na nasıl katılırım?", katil))
        if st_list:
            sss.append((f"{baslik_kok} hangi istasyonlarda geçerli?", ", ".join(st_list)))
        elif nerede:
            sss.append((f"{baslik_kok} hangi istasyonlarda geçerli?", (kart_kos + nerede)[:1].upper() + (kart_kos + nerede)[1:] + "."))
        ld = [{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
                  {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in sss]},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "WattKaç", "item": ALAN + "/"},
                  {"@type": "ListItem", "position": 2, "name": "Kampanyalar", "item": ALAN + "/kampanyalar/"},
                  {"@type": "ListItem", "position": 3, "name": baslik_kok, "item": ALAN + url}]}]
        aciklama = kisaca[:155].rsplit(" ", 1)[0] + "…" if len(kisaca) > 158 else kisaca
        yaz(url, sayfa(url, baslik, aciklama, govde, ld, [("WattKaç", "/"), ("Kampanyalar", "/kampanyalar/"), (kurum, None)]))
        llms.append(f"- [{baslik_kok}: {o['big']}]({ALAN}{url}): {kisaca}")

    # ---- Kampanyalar sayfası
    kart = []
    for b in D["bankalar"]:
        tek = [o for o in b.get("offers", []) if aktif(o, bugun)]
        if not tek:
            continue
        kart.append(f"<h2>{e(b['name'])}</h2>" + "".join(
            teklif_kart(b["name"], o, "Geçerli ağlar: " + ", ".join(o.get("st", []))) for o in tek))
    for a in D["istasyonlar"]:
        own = [o for o in a.get("own", []) if aktif(o, bugun)]
        if own:
            kart.append(f"<h2>{e(a['name'])}</h2>" + "".join(teklif_kart(a["name"], o) for o in own))
    for u in D.get("uygulamalar", []):
        tek = [o for x, o in uyg_teklif if x is u]
        if tek:
            kart.append(f"<h2>{e(u['name'])} (uygulama)</h2>" + "".join(teklif_kart(u["name"], o, uyg_alt(o, True)) for o in tek))
    adet = sum(1 for b in D["bankalar"] for o in b.get("offers", []) if aktif(o, bugun)) + \
        sum(1 for a in D["istasyonlar"] for o in a.get("own", []) if aktif(o, bugun)) + len(uyg_teklif)
    yaz("/kampanyalar/", sayfa("/kampanyalar/", f"Elektrikli araç şarj kampanyaları ({donem}) · WattKaç",
                               f"{donem} geçerli {adet} elektrikli araç şarj kampanyası: kredi kartı bonus, iade ve indirimleri ile şarj ağlarının kendi kampanyaları. Resmi kaynaklardan, her gün güncellenir.",
                               f"<h1>Elektrikli araç şarj kampanyaları</h1><p class='lead'>{e(donem)} geçerli {adet} kampanya. Hangi kartla hangi şarj ağında ne kazanırsın? "
                               f"Her kampanya, kampanyayı yapan banka ya da şarj ağının resmi sayfasına bağlanır.</p>"
                               f'<a class="btn" href="/kampanya/">Kartıma uyanları uygulamada filtrele</a>' + "".join(kart)
                               + f'<p class="mut" style="margin-top:14px">Son güncelleme: {tarih(guncel)}</p>',
                               None, [("WattKaç", "/"), ("Kampanyalar", None)]))

    # ---- sitemap & robots
    urls = ["/"] + yazilan
    sm = "".join(f"<url><loc>{ALAN}{u}</loc><lastmod>{guncel}</lastmod><changefreq>daily</changefreq><priority>{'1.0' if u == '/' else '0.8' if u in ('/kampanyalar/', '/sarj-agi/') else '0.6'}</priority></url>" for u in urls)
    (SITE / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{sm}</urlset>', encoding="utf-8")
    # Yapay zekâ aramaları (Gemini, ChatGPT, Perplexity) için düz metin özet: https://llmstxt.org
    (SITE / "llms.txt").write_text(
        "# WattKaç\n\n> Türkiye'de elektrikli araç şarj kampanyaları (kredi kartı bonus/iade, şarj ağlarının kendi indirimleri, uygulama kampanyaları), "
        f"şarj ağlarının kWh fiyatları ve {str(f'{toplam:,}').replace(',', '.')} istasyonluk harita. " "Bilgiler bankaların ve şarj ağlarının resmi sayfalarından derlenir, her gün kontrol edilir. "
        "Reklam veya iş birliği değildir. Instagram: https://www.instagram.com/wattkac/\n\n"
        + f"Son kontrol: {tarih(son_kontrol)}\n\n## Sayfalar\n\n- [Tüm şarj kampanyaları]({ALAN}/kampanyalar/): güncel kampanyaların listesi\n"
        f"- [Şarj ağları ve kWh fiyatları]({ALAN}/sarj-agi/): ağ başına AC/DC fiyat ve kampanyalar\n- [Harita]({ALAN}/): istasyonlar, fiyatlar, anlık durum\n\n"
        "## Güncel kampanyalar\n\n" + "\n".join(llms) + "\n", encoding="utf-8")
    (SITE / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /panel\nDisallow: /api/\n\nSitemap: {ALAN}/sitemap.xml\n", encoding="utf-8")
    print(f"SEO: {len(yazilan)} statik sayfa, sitemap {len(urls)} adres")


if __name__ == "__main__":
    main()
