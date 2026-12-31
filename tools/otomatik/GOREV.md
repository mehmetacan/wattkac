# Otomatik kampanya takibi: zamanlanmış görev talimatı

Bu dosya, kullanıcının 21 Aralık 2026'da kurduğu iki zamanlanmış Claude görevinin çalışma talimatıdır.
`CLAUDE.md`'deki bütün kurallar burada da geçerlidir; çelişirse `CLAUDE.md` esas alınır.

Görevler (22 Aralık 2026, kullanıcı kararı: iş bulutta yapılır, buluttan açılamayanlar bilgisayardan):

- **Günlük tarama (bulut):** her sabah, İstanbul saatiyle 07:05 civarı. Önce A, sonra B bölümü yapılır.
- **Instagram adayları (bulut):** 08:00–23:00 arası saatte bir. Yalnızca B bölümü yapılır. `data/ig_adaylar.json` içinde `"durum": "yeni"` aday yoksa hiçbir şey yapmadan biter.
- **Bilgisayardan kontrol (kullanıcının bilgisayarı):** bilgisayar açıkken saatte bir. Yalnızca E bölümü yapılır. `data/bekleyen_kontroller.json` içinde `"durum": "bekliyor"` kayıt yoksa hiçbir şey yapmadan biter.

Kullanıcı başında değildir: soru sorulmaz. Geri alınamayacak ya da iki yana da çekilebilecek bir karar varsa o kalem işlenmez, raporda yazılır.

## 0. Hazırlık

```bash
cd <depo> && git pull --rebase -q
```

**Bulut görevleri** sayfaları WebSearch ile bulup WebFetch ile okur. Bir resmi sayfa açılamazsa ya da okunamazsa `data/bekleyen_kontroller.json`'a kayıt eklenir (E bölümündeki biçimle); ilgili veri o gün değiştirilmez. Açılamama nedenleri: izin listesi reddi, robot/bot koruması, 403/429, boş ya da eski kopya.

**Bilgisayar görevi** sayfaları kullanıcının bilgisayarındaki Claude tarayıcısıyla açar (`mcp__remote-devices__Claude_Browser__*`). Daha önce izin verilmiş sitelerde doğrudan çalışır. İzni olmayan site için `request_access` çağrılmaz, çünkü kullanıcı başında değildir ve görev takılır: kayıt `acilamadi` yapılır, nedenine "site izni yok" yazılır. Siteye giriş yapılmaz, form gönderilmez, koruma sayfası aşılmaya çalışılmaz.

WebFetch'in kayıtlı kopyası eski olabilir. Fiyat ve tarih için kopyaya kesin gözüyle bakılmaz: sayfanın kendi tarihini içeren birebir alıntı aranır.

## A. Günlük tarama (yalnızca sabah görevi)

1. `data/kampanyalar.json` içindeki her kampanyanın resmi sayfası `CLAUDE.md` → "Günlük kontrol" kurallarına göre açılır.
   - Süresi dolanlar çıkarılır.
   - `kontrol: true` olanlar yeniden denenir.
   - Uzatılanlar `CLAUDE.md`'deki uzatma istisnasıyla işlenir.
   - **Uzatma takibi (A.1b; 1 Ocak 2027, kullanıcı kararı):** Süresi dolan kampanya `data/kampanyalar.json`'dan çıkarılırken tam kaydı `data/yenileme_takip.json`'a `"durum": "bekliyor"` ile eklenir. Listedeki her `bekliyor` kaydın resmi sayfası (`kayit.link`) ve kurumun kampanya listesi her sabah yeniden kontrol edilir; buluttan açılamayan sayfa E biçimiyle bilgisayardan kontrole bırakılır (`ilgili` aynen yazılır, `aranan`: "Yeni dönem (Ocak 2027) duyuruldu mu? Tarih ve oran birebir").
     - Yeni dönem doğrulanırsa kampanya yeni tarihleriyle (`bas`, `bit`, `eklendi`: bugün) veriye geri eklenir, banka ise ilgili ağların `banks` listesi de tamamlanır, gönderisi C bölümüne göre hazırlanır; kayıt `yenilendi` yapılır. Eski koşullar aynen kopyalanmaz, yeni sayfadan okunur.
     - Kurum bittiğini açıkça duyurduysa ya da bitişten sonra 21 gün geçtiyse kayıt `bitti` yapılır.
     - Her bakışta `son_bakis` (tarih) ve `sonuc` yazılır. Raporda kaç kaydın beklediği ve hangilerinin yenilendiği belirtilir.
2. **Yeni kampanya keşfi** (23 Aralık 2026, kullanıcı kararı). Kaynaklar `data/kesif.json`'dadır; bu adım her sabah, sayfalar buluttan açılamasa da yapılır.
   1. `python3 tools/otomatik/bekleyen_ekle.py temizle` ve ardından `python3 tools/otomatik/bekleyen_ekle.py liste` çalıştırılır. İkincisi bankaların ve ağların kampanya liste sayfalarını (`listeler`) "yeni kampanya ara" diye bilgisayardan kontrole bırakır.
   2. `aramalar`'daki her sorgu WebSearch ile yapılır: `alanlar` doluysa `allowed_domains` olarak verilir, aramalar aynı turda toplu gönderilir. Sorgulara ay ve yıl eklenebilir (ör. "Aralık 2026").
   3. Sonuçlarda şarjla ilgili olan ve `data/kampanyalar.json`'da bulunmayan **resmi** sayfalar şöyle bırakılır: `python3 tools/otomatik/bekleyen_ekle.py aday --url … --kurum … --ilgili … --aranan … --bulan "WebSearch: <sorgu>"`.
      - Betik derleme/haber alanlarını reddeder.
      - Veride olan ya da son 7 günde zaten kontrol edilmiş sayfayı eklemez.
      - Başlığından eski olduğu belli olan sonuç (ör. "Ağustos 2025", `arsiv`, `biten-kampanyalar`) eklenmez.
   4. `genel: true` aramalarda derleme/haber sonuçları yalnızca fark etmek içindir. Kampanyanın sahibi belirlenir ve sahibin kendi alanında ayrıca aranır (`allowed_domains`). Resmi sayfası bulunursa 3. adımla bırakılır, bulunamazsa raporda "resmi sayfası bulunamadı" diye yazılır.
   5. WebFetch buluttan çalışıyorsa sayfa doğrudan okunup A/C kurallarıyla işlenebilir; çalışmıyorsa veriye yalnızca bilgisayardaki görev işler.
   6. Kampanya sahibinin kendi alanı olduğu doğrulanan yeni bir alan adı `data/kesif.json` → `ek_resmi_alanlar`'a, düzenli bakılacak yeni bir liste sayfası da `listeler`'e yazılabilir.
   - Raporda kaç liste sayfası ve kaç yeni ipucu bırakıldığı yazılır.
3. Fiyatlar `site/tarifeler.json` kurallarıyla kontrol edilir. En az öncelikli 15 ağ bakılır; vakit kalırsa diğerleri de.
4. `son_kontrol` bugün yapılır. `guncelleme` yalnızca veri değiştiyse değişir.

## B. Instagram adayları

`data/ig_adaylar.json` içindeki her `"durum": "yeni"` aday için:

1. **Adayı oku.**
   - `metin` alanını oku; `medya` altındaki görselleri Read ile aç.
   - Gerekirse `permalink` açılır, ama Instagram'a giriş yapılmaz ve bot koruması aşılmaz.
2. **Kampanya mı?**
   - Şarj kampanyası değilse `durum: "ilgisiz"` yapılır ve `sonuc`'a kısa neden yazılır. Örnekler: genel tanıtım, yeni istasyon açılışı, bitmiş kampanyanın hatırlatması.
   - Zaten veride olan bir kampanyaysa `durum: "mevcut"` yapılır. Gönderi yeni bir bilgi taşıyorsa (uzatma, yeni istasyon listesi) o bilgi işlenir.
3. **Kaynağı doğrula.**
   - `tur: "resmi"` (kurumun kendi hesabı):
     - Kurumun sitesinde aynı kampanya aranır. Bulunursa site bağlantısıyla, `kontrol` olmadan eklenir.
     - Bulunamazsa duyurunun kendisi yeterlidir (30 Aralık 2026, kullanıcı kararı): duyuruda tarih ve oran/fiyat açıkça yazıyorsa `kontrol` olmadan eklenir; eksik ya da belirsizse `"kontrol": true` eklenir. İki durumda da `link` gönderinin `permalink`'i olur.
   - `tur: "kesif"` (derleme hesabı): bu gönderi asla kaynak değildir.
     - Kampanyanın sahibinin (banka/ağ/uygulama) resmi sitesinde ya da resmi Instagram hesabında aynısı aranır.
     - Bulunamazsa veriye yazılmaz, `durum: "dogrulanamadi"` yapılır ve neden yazılır.
4. **İşle.**
   - Doğrulanan kampanya `data/kampanyalar.json`'a `CLAUDE.md` kurallarıyla yazılır: `eklendi`, `kisa`, `herkese`, `gunler`, `arac`, `iller`, `st` eşleşmesi.
   - Aday `durum: "islendi"` yapılır; `sonuc`'a ne yapıldığı yazılır.
5. Her adaya `isleme` alanı eklenir: işlendiği zaman (ISO).
6. İşlenen adayın görselleri sonraki saatlik izlemede kendiliğinden silinir (doğrulanamayanınki 3 gün sonra; kullanıcı kararı, 31 Aralık 2026). Görselde olup metinde olmayan önemli bilgi (tarih, oran, istasyon) bu yüzden `sonuc`'a yazılır; gerekirse `permalink` açılır.

## C. Gönderi hazırlama (kullanıcı kararı: siteye işle + gönderi hazırla)

Yeni eklenen ya da yeni döneme uzatılan her kampanya için gönderi hazırlanır. Kurallar:

1. **Betiği yaz.** Son benzer betik kopyalanarak `tools/ozel/<ay>_<kurum>.mjs` yazılır.
   - Tek kampanya: `aralik_2026_12_zes_gece.mjs` ya da `aralik_2026_12_chargesquare.mjs`.
   - Salı: `aralik_2026_12_sali_22.mjs`.
   - Kural: açık tema; kurum logosu büyük ve ortada; tek sayfa; post 1080×1350, hikâye 1080×1920.
   - Logo yoksa kurumun sitesindeki SVG/PNG kullanılır. Bulunamazsa logo yerine kurum adı yazılır; logo uydurulmaz.
2. **Fiyatı hesapla.** İndirimli kWh fiyatı yalnızca `site/tarifeler.json`'daki resmi liste fiyatından hesaplanır; hesap yöntemi görselde ve açıklamada yazılır.
3. **Görseli kontrol et.** Görseller Read ile açılır: taşan yazı, yanlış tarih ya da yanlış oran olmamalı.
4. **Kuyruğa koy.** `queue/<YYYY-AA-GG>-<kurum>.json` yazılır:
   - `durum: "bekliyor"`.
   - `kaynaklar` içinde en az bir `"tur": "resmi"`. Doğrulanmamışsa `"tur": "kontrol"` ile not.
   - Açıklamada hashtag'lerden önce ℹ️ satırı.
   - Resmi hesap biliniyorsa `etiketler` eklenir (`data/izlenen_hesaplar.json`).
   - `zaman` en erken 2 saat sonrası olur ve kampanya başlamadan önceki uygun saate konur. Aynı gün en fazla bir gönderi ve hikâyesi; doluysa ertesi gün.
   - Hikâye, gönderiden en az 1,5 saat sonra.
5. **Yasaklar:** `onaylar/` klasörüne yazılmaz, paylaşım yapılmaz, `YAYIN_AKTIF` değiştirilmez. Onay yalnızca kullanıcının panelinden olur.

## E. Bilgisayardan kontrol (yalnızca bilgisayar görevi)

`data/bekleyen_kontroller.json` → `kontroller[]` biçimi:

```json
{"id": "2026-12-22-zes-fiyat", "url": "https://…", "amac": "kampanya_dogrula | yeni_kampanya | fiyat | aday",
 "kurum": "ZES", "ilgili": "istasyon:zes | banka:garanti | uygulama:rotawatt | tarife:ZES | aday:<ig id>",
 "aranan": "neyin doğrulanacağı (ör. 'Aralık %20 kampanyası sürüyor mu, bitiş tarihi')",
 "eklendi": "2026-12-22T07:20:00+03:00", "ekleyen": "gunluk | ig", "durum": "bekliyor | tamam | acilamadi",
 "sonuc": null, "isleme": null}
```

- Bulut görevi aynı `url` için `bekliyor` kayıt varsa yenisini eklemez. 7 günden eski `tamam`/`acilamadi` kayıtlar silinir (`bekleyen_ekle.py temizle`).
- `amac: "yeni_kampanya"` kayıtlarında sayfa açılır. Şarjla ilgili ve veride olmayan güncel kampanya varsa A/C kurallarıyla eklenir, gönderisi hazırlanır. Kampanya bir liste sayfasındaysa kendi detay sayfası da açılır. Veride olanlar için `sonuc`'a yalnızca "veride" yazılır; eski ya da bitmişse "eski" yazılır.
- Bilgisayar görevi her `bekliyor` kaydı tarayıcıda açar ve `aranan`ı okur. Sonucu A, B ve C kurallarıyla veriye işler:
  - kampanyayı doğrular, `kontrol` alanını siler,
  - bitmişse çıkarır,
  - yeni kampanyayı ekleyip gönderisini hazırlar,
  - fiyatı günceller.
- İşlenen kayıt `tamam` yapılır; `sonuc` alanına kısa bir birebir alıntı ve ne yapıldığı yazılır. Tarayıcıda da açılamazsa kayıt `acilamadi` yapılır ve nedeni yazılır.

## D. Kaydet ve bildir

```bash
python3 tools/veri_kontrol.py    # "::error" varsa düzelt; düzelmiyorsa push etme, raporda yaz
git add data media queue tools/ozel site/tarifeler.json   # data/bekleyen_kontroller.json dahil
git commit -m "Otomatik tarama YYYY-AA-GG: <kısa özet>"
git pull --rebase -q && git push -q
```

`site/` altında kod değişikliği yapılmaz; yalnızca `site/tarifeler.json` verisi değişebilir.

**Rapor:** Kısa bir Türkçe özet `SendUserMessage` ile gönderilir.

- Değişiklik varsa yazılanlar:
  - Eklenen, çıkarılan ve `kontrol` ile eklenen kampanyalar.
  - Fiyat değişiklikleri.
  - Onay paneline düşen gönderiler, saatleriyle.
  - Doğrulanamayan adaylar, nedeniyle.
  - Okunamayan Instagram hesapları (`data/ig_izleme.json` → `durum: "hata"`).
- Saatlik görevde değişiklik yoksa mesaj gönderilmez.
- Sabah görevi her gün tek satırla da olsa rapor verir.
