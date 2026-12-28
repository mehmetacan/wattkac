"""Instagram hesap izleyici (SADECE OKUMA, hiçbir şey paylaşmaz).

data/izlenen_hesaplar.json içindeki aktif hesapların son gönderilerini Instagram Graph API'nin
Business Discovery uç noktasıyla okur (yalnızca işletme/içerik üretici hesapları; hikâyeler okunamaz).
Kampanya sözcüğü geçen yeni gönderileri data/ig_adaylar.json'a "yeni" olarak ekler ve görsellerini
media/ig_adaylar/ altına indirir. Hesap durumları data/ig_izleme.json'a yazılır. Token loglanmaz.
"""
import datetime as dt, json, os, re, urllib.error, urllib.parse, urllib.request

TOKEN = os.environ.get("IG_ACCESS_TOKEN", "")
UID = os.environ.get("IG_USER_ID", "")
BASE = os.environ.get("IG_API_BASE", "https://graph.facebook.com/v23.0")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = os.path.join(ROOT, "data/izlenen_hesaplar.json")
DURUM = os.path.join(ROOT, "data/ig_izleme.json")
ADAY = os.path.join(ROOT, "data/ig_adaylar.json")
MEDYA = os.path.join(ROOT, "media/ig_adaylar")
ANAHTAR = re.compile(
    r"indirim|kampanya|f[ıi]rsat|bonus|puan|iade|hediye|[üu]cretsiz|kupon|\bkod\b|tl\s*/\s*kwh|kwh|%\s?\d|\d\s?%|"
    r"tarife|fiyat|bedava|avantaj|y[ıi]lba[şs][ıi]|yeni\s*y[ıi]l|paket|nakit|\bmil\b|cashback|sabit|[öo]zel|\btl\b|₺",
    re.I,
)
SARJ_ANAHTAR = re.compile(
    r"[şs]arj|kwh|elektrikli|\bac\b|\bdc\b|zes|trugo|e[şs]arj|voltrun|ovolt|otopriz|\bwat\b|astor|en\s*yak[ıi]t|"
    r"rotawatt|shell\s*recharge|ultra[şs]arj",
    re.I,
)
ILK_GORUS_SAAT = 168  # hesap ilk kez okunduğunda son 7 günün gönderileri aday olur
SAKLA_GUN = 30  # işlenmiş aday ve görselleri bu kadar gün tutulur


def simdi():
    return dt.datetime.now(dt.timezone.utc)


def oku(p, varsayilan):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return varsayilan


def yaz(p, veri):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, indent=1)
        f.write("\n")


def kesif(kullanici):
    alan = (
        f"business_discovery.username({kullanici})"
        "{username,name,followers_count,media.limit(12)"
        "{id,caption,timestamp,permalink,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}}}"
    )
    q = urllib.parse.urlencode({"fields": alan, "access_token": TOKEN})
    try:
        with urllib.request.urlopen(f"{BASE}/{UID}?{q}", timeout=60) as r:
            return json.loads(r.read()).get("business_discovery"), None
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read()).get("error", {}).get("message", f"HTTP {e.code}")
        except Exception:
            msg = f"HTTP {e.code}"
        return None, msg[:200].replace(TOKEN, "***") if TOKEN else msg[:200]
    except Exception as e:
        return None, str(e)[:200]


def indir(url, hedef):
    try:
        with urllib.request.urlopen(url, timeout=60) as r, open(hedef, "wb") as f:
            f.write(r.read())
        return True
    except Exception:
        return False


def gorseller(m, mid):
    os.makedirs(MEDYA, exist_ok=True)
    kaynak = []
    if m.get("media_type") == "CAROUSEL_ALBUM":
        for c in (m.get("children") or {}).get("data", [])[:6]:
            kaynak.append(c.get("media_url") if c.get("media_type") == "IMAGE" else c.get("thumbnail_url"))
    else:
        kaynak.append(m.get("media_url") if m.get("media_type") == "IMAGE" else m.get("thumbnail_url"))
    yollar = []
    for i, u in enumerate([u for u in kaynak if u]):
        rel = f"media/ig_adaylar/{mid}_{i + 1}.jpg"
        if indir(u, os.path.join(ROOT, rel)):
            yollar.append(rel)
    return yollar


def temizle(adaylar):
    sinir = simdi() - dt.timedelta(days=SAKLA_GUN)
    kalan = []
    for a in adaylar:
        eski = dt.datetime.fromisoformat(a["eklendi"]) < sinir
        if eski and a.get("durum") != "yeni":
            for p in a.get("medya", []):
                try:
                    os.remove(os.path.join(ROOT, p))
                except FileNotFoundError:
                    pass
            continue
        kalan.append(a)
    return kalan


def main():
    if not TOKEN or not UID:
        print("IG_ACCESS_TOKEN veya IG_USER_ID yok; çıkılıyor.")
        return
    hesaplar = [h for h in oku(HESAP, {}).get("hesaplar", []) if h.get("aktif", True)]
    durum = oku(DURUM, {"hesaplar": {}})
    aday = oku(ADAY, {"adaylar": []})
    bilinen = {a["id"] for a in aday["adaylar"]}
    yeni_say = 0
    for h in hesaplar:
        k = h["kullanici"].strip().lstrip("@").lower()
        d = durum["hesaplar"].setdefault(k, {"goruldu": []})
        ilk = not d.get("goruldu")
        bd, hata = kesif(k)
        d["son_kontrol"] = simdi().astimezone(dt.timezone(dt.timedelta(hours=3))).date().isoformat()  # gün düzeyi: her saat commit olmasın
        if hata or not bd:
            d.update(durum="hata", hata=hata or "yanıt boş")
            print(f"✗ {k}: {d['hata']}")
            continue
        d.update(durum="ok", hata=None, ad=bd.get("name"), takipci=bd.get("followers_count"))
        for m in (bd.get("media") or {}).get("data", []):
            mid = m["id"]
            if mid in d["goruldu"] or mid in bilinen:
                continue
            d["goruldu"].append(mid)
            zaman = dt.datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z")
            if ilk and simdi() - zaman > dt.timedelta(hours=ILK_GORUS_SAAT):
                continue
            metin = m.get("caption") or ""
            filtre = h.get("filtre")
            if filtre == "sarj" and not SARJ_ANAHTAR.search(metin):
                continue
            if filtre == "anahtar" and not ANAHTAR.search(metin):
                continue
            aday["adaylar"].append(
                {
                    "id": mid,
                    "kullanici": k,
                    "kurum": h.get("kurum", ""),
                    "tur": h.get("tur", "resmi"),
                    "zaman": zaman.isoformat(),
                    "eklendi": simdi().isoformat(timespec="seconds"),
                    "permalink": m.get("permalink"),
                    "medya_turu": m.get("media_type"),
                    "metin": metin[:3000],
                    "medya": gorseller(m, mid),
                    "durum": "yeni",
                    "sonuc": None,
                }
            )
            yeni_say += 1
            print(f"+ {k}: {m.get('permalink')}")
        d["goruldu"] = d["goruldu"][-40:]
    durum["guncelleme"] = simdi().astimezone(dt.timezone(dt.timedelta(hours=3))).date().isoformat()
    aday["adaylar"] = temizle(aday["adaylar"])
    yaz(DURUM, durum)
    yaz(ADAY, aday)
    print(f"{len(hesaplar)} hesap, {yeni_say} yeni aday.")


if __name__ == "__main__":
    main()
