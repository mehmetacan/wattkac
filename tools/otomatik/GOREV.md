# Otomatik kampanya takibi: zamanlanmış görev talimatı

Bu dosya, kullanıcının 21 Aralık 2026'da kurduğu iki zamanlanmış Claude görevinin çalışma talimatıdır.
`CLAUDE.md`'deki bütün kurallar burada da geçerlidir; çelişirse `CLAUDE.md` esas alınır.

- **Günlük tarama:** her sabah, İstanbul saatiyle 07:05 civarı. Önce A, sonra B bölümü yapılır.
- **Instagram adayları:** 08:00–23:00 arası saatte bir. Yalnızca B bölümü yapılır. `data/ig_adaylar.json` içinde `"durum": "yeni"` aday yoksa hiçbir şey yapmadan biter.

Kullanıcı başında değildir: soru sorulmaz. Geri alınamayacak ya da iki yana da çekilebilecek bir karar varsa o kalem işlenmez, raporda yazılır.

## 0. Hazırlık

```bash
cd <depo> && git pull --rebase -q
```

Görevler kullanıcının bilgisayarına bağlıdır (22 Aralık 2026, kullanıcı kararı); bilgisayar açıkken çalışır. Resmi sayfalar önce yerleşik tarayıcıyla açılır (`mcp__remote-devices__Claude_Browser__*`). Daha önce izin verilmiş sitelerde doğrudan çalışılır. İzni olmayan bir site için `request_access` çağrılmaz, çünkü kullanıcı başında değildir ve görev takılır; o sayfa WebSearch ile bulunup WebFetch ile okunur. Tarayıcıya ulaşılamıyorsa da aynı yol izlenir. Siteye giriş yapılmaz, form gönderilmez.
WebFetch'in kayıtlı kopyası eski olabilir. Fiyat ve tarih için kopyaya kesin gözüyle bakılmaz: sayfanın kendi tarihini içeren birebir alıntı aranır.

## A. Günlük tarama (yalnızca sabah görevi)

1. `data/kampanyalar.json` içindeki her kampanyanın resmi sayfası `CLAUDE.md` → "Günlük kontrol" kurallarına göre açılır.
   - Süresi dolanlar çıkarılır.
   - `kontrol: true` olanlar yeniden denenir.
   - Uzatılanlar `CLAUDE.md`'deki uzatma istisnasıyla işlenir.
2. Bankaların ve ağların kampanya listelerinde yeni şarj kampanyası aranır.
   - Bankalar: Garanti Bonus, Paraf, Bankkart, Maximum, Worldcard, Axess, DenizBank, QNB, VakıfBank, ON, Kuveyt Türk, Ziraat Katılım, Vakıf Katılım, N Kolay.
   - Ağlar: `site/tarifeler.json` → `kaynak`.
   - Derleme siteleri yalnızca fark etmek için kullanılır.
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
     - Bulunamazsa `CLAUDE.md` kuralıyla `"kontrol": true` eklenir; `link` gönderinin `permalink`'i olur.
   - `tur: "kesif"` (derleme hesabı): bu gönderi asla kaynak değildir.
     - Kampanyanın sahibinin (banka/ağ/uygulama) resmi sitesinde ya da resmi Instagram hesabında aynısı aranır.
     - Bulunamazsa veriye yazılmaz, `durum: "dogrulanamadi"` yapılır ve neden yazılır.
4. **İşle.**
   - Doğrulanan kampanya `data/kampanyalar.json`'a `CLAUDE.md` kurallarıyla yazılır: `eklendi`, `kisa`, `herkese`, `gunler`, `arac`, `iller`, `st` eşleşmesi.
   - Aday `durum: "islendi"` yapılır; `sonuc`'a ne yapıldığı yazılır.
5. Her adaya `isleme` alanı eklenir: işlendiği zaman (ISO).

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

## D. Kaydet ve bildir

```bash
python3 tools/veri_kontrol.py    # "::error" varsa düzelt; düzelmiyorsa push etme, raporda yaz
git add data media queue tools/ozel site/tarifeler.json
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
