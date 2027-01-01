# WattKaç içerik kuralları

Bu depo @wattkac Instagram sayfasının kampanya verisini, görsellerini ve paylaşım kuyruğunu tutar. Günlük kampanya taraması da dahil, bu depoda çalışan her oturum aşağıdaki kurallara uyar.

## Kaynak
- Kampanya bilgisi yalnızca kampanya sahibinin kendi sitesi, uygulaması veya resmi sosyal medya hesabından alınır.
- Derleme siteleri (sarjkampanya, sarjharitasi, sarjevi, hangikredi vb.) yalnızca kampanyayı fark etmek için kullanılır, kaynak olarak gösterilmez.
- **Resmi Instagram duyurusu yeterlidir (30 Aralık 2026, kullanıcı kararı):** Kampanyayı kurumun kendi resmi Instagram hesabı duyurduysa ve duyuruda oran/fiyat ile geçerlilik tarihi açıkça okunuyorsa kampanya doğrulanmış sayılır; sitede ayrıca bulunması gerekmez ve `kontrol` eklenmez. `link` o gönderiye gider, `kosul`'a hesap adı ve duyuru tarihi yazılır. Duyuruda oran/fiyat ya da tarih yoksa veya anlaşılmıyorsa `"kontrol": true` eklenir. Site ile duyuru çelişirse sitedeki bilgi esas alınır. Derleme, haber ve kişisel hesapların gönderisi yine kaynak olamaz.
- Kampanya ne resmi sayfada ne resmi Instagram duyurusunda doğrulanabildiyse (ör. resmi sayfa açılamadı) teklife `"kontrol": true` eklenir. Panel bunu "RESMİ · KONTROL ET" olarak gösterir.
- Tarama raporu (26 Kasım 2026, kullanıcı kararı): Sayfaları ayrı bir tarama aracı açar; Claude raporu işler. Raporda kurumun kendi alan adındaki resmi sayfa bağlantısı ve o sayfadan birebir alıntı (tarih ve oran) varsa kampanya resmi sayfada doğrulanmış sayılır ve `kontrol` eklenmez. Kanıtı olmayan ya da derleme/haber sitesine dayanan kalem eklenmez. Rapor biçimi ve işleme adımları: proje belgesi `claude/rapor-isleme.md`.
- İstisna (30 Kasım 2026, kullanıcı kararı): Astor Şarj'ın "AC 8,99 / DC 10,90 TL/kWh" kampanyasının 31 Aralık 2026'ya uzatılması kullanıcı bildirimiyle doğrulanmış sayılır; tarama bu kayda `kontrol` eklemez.
- Salı fiyatı (30 Kasım 2026, kullanıcı kararı): Rotawatt salı %20 indirimi salı günleri haritadaki istasyon fiyatına doğrudan işlenir (`tools/ozel/sali_fiyat.py uygula` salı 00:01, `geri` çarşamba 00:01). İşlenen ağların `tarifeler.json` kaydında `uyg_dahil: "rotawatt"` ve `sali_liste` bulunur; site bu ağlarda uygulama indirimini ikinci kez uygulamaz. WAT'ın salı %10'u (`herkese: true`, `gunler: ["sali"]`) site tarafından kendiliğinden uygulanır, `tarifeler.json`'a işlenmez.
- İstisna (3 Aralık 2026, kullanıcı kararı): Trugo'nun Togg sahiplerine 1–31 Aralık DC %20 kampanyası Trugo/Togg resmi Instagram ortak duyurusu ve kullanıcının Trugo uygulamasındaki kontrolüyle doğrulanmış sayılır; tarama bu kayda `kontrol` eklemez.
- İstisna (14 Aralık 2026, kullanıcı kararı): Shell Recharge'ın Aralık 2026 gece tarifesi (22:00–04:59, istasyona göre DC 10,99–13,99 TL/kWh) kullanıcının Shell Recharge uygulamasındaki kontrolüyle doğrulanmış sayılır; tarama bu kayda `kontrol` eklemez. İstasyon bazlı gündüz/gece fiyatları `data/saatli_tarife.json` → `shell` → `istasyonlar[].saatli` (birleştirmede istasyona `ts` yazılır; site o istasyonda ağın saatli fiyatı yerine bunu kullanır).
- İstisna (24 Aralık 2026, kullanıcı kararı): GIO EV'in 24–31 Aralık 2026 "tüm DC istasyonlarında 10,99 TL/kWh" yılbaşı kampanyası kullanıcının GIO EV uygulamasındaki kontrolüyle doğrulanmış sayılır; tarama bu kayda `kontrol` eklemez.
- İstisna (29 Aralık 2026, kullanıcı kararı): Şu 8 kampanya ağın resmi Instagram duyurusuyla doğrulanmış sayılır; tarama bu kayıtlara `kontrol` eklemez: K-Şarj (28–31 Aralık DC 9,90 / AC 8,15), As Plus (%15, 27 Aralık – 3 Ocak), En Yakıt (850 kWh yeni yıl paketi), Ovolt (Ovolt27, 29 Aralık – 3 Ocak), Aksa Şarj (31 Aralık %25), Varr (31 Aralık – 1 Ocak tüm DC 9,90), Mercury Şarj (2 Bursa istasyonu 10,99, 31 Aralık'a kadar), AOS Technology (15–31 Aralık DC 11,90 / AC 9,50). ChargeSquare'in Zeplin Enerji istasyonlarında her pazar %25 indirimi de (31 Ocak 2027'ye kadar; kullanıcı kararı, 30 Aralık) `kontrol` almaz.
- İstisna (20 Kasım 2026, kullanıcı kararı): En Yakıt'ın 20–30 Kasım "seçili istasyonlarda DC 10,90 TL/kWh" kampanyası ağın resmi Instagram duyurusuyla doğrulanmış sayılır; tarama bu kayda `kontrol` eklemez. İstasyon listesi `data/secili_istasyonlar.json` → `enyakit` (elle girildi).

## İstasyon verisi (13 Kasım 2026)
- İstasyon listesi ve konumu için birinci kaynak şarj ağının kendi sitesi/uygulamasıdır; EPDK ikinci kaynaktır (güncel ve doğru olmayabiliyor). EPDK yalnızca ağın listesi olmayan ya da listesinde bulunmayan bilgiyi (soket, güç) tamamlamak için kullanılır.
- Ağın güncel bir istasyon listesi varsa haritada o liste gösterilir (`tools/ag_istasyonlari.py` + `istasyon_birlestir.py` RESMI); konum ağın kendi koordinatıdır.
- Ağın listesi eksik ya da eskiyse (ör. K-Şarj) EPDK kayıtları korunur, ama ağın listesinde karşılığı olan kayıtta konum ağın koordinatından alınır.
- Bot korumalı sitelerde koruma aşılmaz (tarayıcı taklidi, curl_cffi vb. yok); veri kullanıcının tarayıcısından alınan kopyayla güncellenir.
- ASTOR Şarj (10 Aralık 2026, kullanıcı kararı): istasyon listesi, fiyat, arızalı soketler ve anlık durum kendi sunucumuzdan (api.wattkac.com/api/astor, Oracle Cloud; Astor'un harita listesini aktarır; X-API-Key = EPDK_API_KEY) alınır: günlük liste `tools/astor_api.py` → `data/aglar/astor_ham.json` → `ag_istasyonlari.py astor`, anlık durum `worker/index.js` → `/api/durum/astor`. Sunucuya ulaşılamazsa yedek olarak harita sayfası (astorsarj.com.tr/harita/) iş akışında tarayıcıyla açılır ve sayfanın kendi liste yanıtı okunur (`tools/astor_liste.mjs`); başlık değiştirilmez, ek istek atılmaz. Bu istisna yalnızca ASTOR içindir.

## Araç verisi (13 Aralık 2026, kullanıcı kararı)
- Profildeki "Araçlarım" ve rota planlama `site/araclar.json`'u kullanır; dosya `tools/arac_uret.py` ile üretilir, elle düzenlenmez.
- Birinci kaynak üreticinin resmi sayfasıdır (Türkiye sitesi / resmi katalog): değerler `data/araclar_resmi.json`'a kaynak bağlantısı, `kontrol` tarihi ve sayfadan alıntıyla yazılır; aynı araçta resmi kayıt OpenEV kaydının önüne geçer.
- Resmi kaydı olmayan araçlar OpenEV Data'dan (github.com/open-ev-data/open-ev-data-dataset, CDLA-Permissive-2.0) tamamlanır; her kayıtta kaynak (`k`: "resmi"/"oed") ve bağlantı (`u`) bulunur, sitede kaynak gösterilir.
- Menzil WLTP (yoksa EPA) olur; yalnızca CLTC/NEDC değeri olan kayıt alınmaz. Tahminle değer yazılmaz.
- Bot korumalı üretici sitelerinde koruma aşılmaz (ör. Opel); veri kullanıcının tarayıcısından alınan kopyayla eklenir.
- İstisna (14 Aralık 2026, kullanıcı kararı): Resmi kaydı olmayan modellerde ve OpenEV'de benzer kaydı (±3 kWh, ±%5 menzil) olmayan sürümlerde üçüncü taraf derleme dolubatarya.com (Türkiye'de satılanlar listesi) kullanılır. Kayıtlar `data/araclar_dolubatarya.json`'da, yalnızca WLTP menzilli; kaynak `k: "db"`. Site bunları "üçüncü taraf derleme, resmi sayfada doğrulanmadı" diye gösterir. Aynı modelin resmi değeri bulununca `araclar_resmi.json`'a yazılır ve o esas alınır.

## Post kuralı (7 Kasım 2026)
- **Banka postu:** Kart kampanyası ve geçerli olduğu istasyonlar (`st` listesi) burada yazılır.
- **TokenFlex (24 Aralık 2026, kullanıcı kararı):** TokenFlex banka gibi işlenir (`bankalar` → `tokenflex`); WAT Mobilite %5 kod indirimi burada durur, WAT'ın `own` listesine ayrıca yazılmaz.
- **Banka listesi (25 Aralık 2026, kullanıcı kararı):** Profilde kampanyası olmayan bankalar da seçilebilir: `data/kampanyalar.json` → `banka_listesi` (`id`, `name`; kaynak BDDK banka listesi ve BDDK Kredi Kartı Bilgileri uygulamasındaki bankalar, bireysel müşteriye kapalı olanlar hariç). Bir bankanın ilk kampanyası `bankalar`'a eklenirken `id` ve `name` bu listedekiyle aynı yazılır; bildirim ve "Bana uyanlar" bu kimlikle eşleşir. Banka `banka_listesi`'nden kampanyası bittiği için çıkarılmaz (seçenlerin profili bozulur).
- **Diğer markalar (25 Aralık 2026, kullanıcı kararı):** Banka ya da şarj ağı olmayan bir markanın müşterisine verilen kampanyaya (`own` ya da `offers`) `"marka": "Vodafone"` yazılır; site bunları Kampanyalar → "Diğer" sekmesinde marka adıyla gösterir (ağın satırında da kalır, TokenFlex gibi `bankalar`'dakiler Bankalar sekmesinden çıkar). Araç markasına özel indirimde yazılmaz, `arac` kullanılır.
- **Şarj ağı postu:** Yalnızca ağın **kendi** indirimi varsa yapılır (`own` boş değilse).
  - Banka kampanyaları istasyon postunda tekrar edilmez. Kendi indirimi olmayan ağ için post üretilmez; `render.py` bunları otomatik atlar.
- **Uygulama postu:** Birçok ağda geçerli, bir şarj/ödeme uygulamasından (ör. Rotawatt) başlatılan şarjdaki kampanya (`uygulamalar`) için yapılır; yalnızca kart koşulu olmayan teklifler girer. `kart` alanı olan uygulama kampanyası o bankanın postunda yazılır, ayrı uygulama postu üretilmez (`render.py` otomatik ayırır).
- **Birleşik fiyat:** Ağın kendi indirimi bir banka kampanyasıyla birleşebiliyorsa, istasyonun `birlesik` alanına banka kartıyla birlikte net fiyat yazılır.
  - Format: `{"baslik", "satirlar": [[kart, sonuç]], "not"}`.
  - Kesin kWh fiyatı resmi değilse "100 TL'lik şarjda net maliyet" örneği kullanılır.
  - Her satır tek bir kartla hesaplanır.
  - "Başka indirimle birleşmez" yazan kart kampanyaları (ör. Paraf Doğal) birleşik hesaba katılmaz.

## Günlük kontrol (kampanya + fiyat)
Günlük tarama her çalıştığında, değişiklik olmasa bile:
- **Kampanyalar:** `data/kampanyalar.json` içindeki her kampanyanın resmi sayfası yeniden açılır.
  - Süresi dolan kampanya veriden çıkarılır.
  - `"kontrol": true` olanlar yeniden denenir; resmi sayfada ya da kurumun resmi Instagram duyurusunda doğrulanırsa `kontrol` alanı silinir. Site bu kampanyaları "Doğrulanıyor" etiketiyle gösterir.
  - Yeni eklenen kampanyaya `"eklendi": "YYYY-AA-GG"` yazılır (site 7 gün "Yeni" etiketi gösterir).
  - Kampanya yalnızca belli marka araçlara özelse `"arac": ["Togg"]`, yalnızca belli illerde geçerliyse `"iller": ["Ankara", "İzmir"]` yazılır (il adları sitedeki il listesindeki yazımla). Bu alanlar profil eşleşmesinde ve bildirimlerde kullanılır; herkese / her yerde geçerli kampanyada yazılmaz.
  - Şarj ağının kendi kampanyasına (`own`) `"kisa"` yazılır: 1–3 kelimelik koşul etiketi, yüzde yazılmaz (ör. "Seçili istasyonlarda", "Doğum gününde", "Togg'a", "Vodafone Red"). Site istasyon detayında bunu fiyatla yan yana gösterir.
  - Şarj ağının kendi kampanyasına (`own`) `"herkese"` yazılır: o ağda şarj eden herkese kendiliğinden uygulanıyorsa `true`; kod, üyelik, abonelik, sigorta, yeni üye, doğum günü gibi bir koşul varsa `false` (araca özelse `arac` yazılır, `herkese` yazılmaz). Site yalnızca `herkese: true` olanları haritada yeşil rozet ve indirimli fiyat olarak gösterir.
  - Yalnızca belli günlerde geçerli indirimde (ör. "her ayın son günü") `bas` ve `bit` o günün tarihi olur; site başlangıcı gelmemiş indirimi haritada uygulamaz.
  - Haftanın belli günlerinde tekrarlayan indirime (ör. "her salı") `"gunler": ["sali"]` yazılır (pazartesi, sali, carsamba, persembe, cuma, cumartesi, pazar); `bas`/`bit` kampanyanın süresidir. Site bugün listede olmayan günde indirimi haritada uygulamaz.
  - Her ayın son günü tekrarlayan indirime (ör. Otopriz Günü) `"ayin_son_gunu": true` yazılır; `bas`/`bit` kampanyanın genel süresidir (süresizse `bit` boş, `son` "Her ayın son günü"). Tarih her ay elle değiştirilmez; site ayın son günü olmayan günde indirimi haritada uygulamaz. `gunler` ile birlikte kullanılmaz.
  - Uygulama kampanyaları (birçok ağda geçerli, bir şarj/ödeme uygulamasıyla başlatılan şarj) `uygulamalar` altında tutulur; `st` geçerli ağlardır (haritadaki marka adı ya da `tarifeler.json` anahtarıyla). Bir bankanın kartıyla sınırlıysa `"kart": "<banka id>"` yazılır ve banka altında tekrar edilmez.
  - Sharz.net artık Ovolt'tur (2 Aralık 2026, kullanıcı kararı; sharz.net duyurusu). Resmi sayfada Sharz.net yazsa da `st`'ye, tabloya ve gönderilere yalnızca "Ovolt" yazılır; Sharz.net ayrı ağ olarak yazılmaz, bununla ilgili not da düşülmez.
  - `st`'ye yeni ağ adı yazılırken sitedeki eşleşme denetlenir (ad haritadaki markayla eşleşmezse kampanya o istasyonlarda görünmez); kısa ya da genel adlar için `app/src/motor/kampanya/eslestirme.ts` → `ALIAS`'a sözcük sınırlı desen yazılır.
  - `eklendi` tarihi bildirimleri tetikler (aboneye yalnızca abonelikten sonra eklenen kampanya bildirilir); bu yüzden yalnızca gerçekten yeni kampanyada yazılır, mevcut kampanyanın metni düzeltilirken değiştirilmez.
  - İstisna (1 Aralık 2026, kullanıcı kararı): Süresi yeni bir döneme uzatılan kampanya (ör. Otopriz %30 seçili istasyon, Aralık) yeniden bildirilir: `bas` yeni dönemin ilk günü, `eklendi` bugün yapılır. Bildirim anahtarı `kid|big|bas` olduğu için önceki dönemde bildirim almış aboneye de bir kez daha gider.
- **İzlenen kaynaklar:** `data/kaynaklar.json` okunur. `arastir` listesindeki konular her taramada resmi kaynakta aranır; doğrulanınca veriye işlenir ve listeden çıkarılır. `sosyal` listesindeki resmi hesaplar ve `kesif` listesindeki hesap/siteler son paylaşımları için kontrol edilir (açılamayan hesap raporda yazılır). Sosyal medyada görülen kampanya, kurumun resmi sayfasında ya da resmi Instagram hesabında doğrulanmadan eklenmez; resmi hesabın kendi duyurusu tek kaynaksa yukarıdaki "Resmi Instagram duyurusu yeterlidir" kuralı uygulanır ve bağlantı o gönderiye gider.
- **Yeni kampanya keşfi (23 Aralık 2026, kullanıcı kararı):** Sabah taraması `data/kesif.json`'u kullanır. `listeler`'deki banka ve ağ kampanya liste sayfaları her gün bilgisayardan kontrole bırakılır. `aramalar`'daki sorgular WebSearch ile yapılır; bulunan resmi sayfalar `tools/otomatik/bekleyen_ekle.py aday` ile bırakılır ve betik derleme/haber alanlarını reddeder. Ayrıntı: `tools/otomatik/GOREV.md` → A.2.
- **Fiyatlar:** `site/tarifeler.json` içindeki her ağın `kaynak` sayfası açılır.
  - Fiyat okunabildiyse `ac`/`dc` (min–max, TL/kWh, KDV dahil) ve `kontrol` tarihi güncellenir; sayfa geçerlilik tarihi veriyorsa `gecerlilik` yazılır.
  - Sayfa açılamadıysa fiyata ve `kontrol` tarihine dokunulmaz; tahminle fiyat yazılmaz. Fiyat yalnızca ağın kendi sayfasından alınır.
  - İstisna (15 Kasım 2026): Ağın kendi sitesinde fiyat yoksa, ağın anlaşmalı olduğu çok ağlı uygulamadaki (ör. Rotawatt) liste fiyatı kullanılabilir; bu uygulamalarda fiyatların ağın kendi tarifesiyle aynı olduğu doğrulandı. `not` alanına uygulamanın adı ve tarihi yazılır; ağın kendi sayfasında fiyat yayımlanırsa o esas alınır.
  - İstisna (19 Kasım 2026, kullanıcı kararı): Ağın ne kendi sitesinde ne de anlaşmalı uygulamada fiyatı bulunamıyorsa (`ac`/`dc` yoksa) üçüncü taraf derleme prizy-data'daki (github.com/AlperKonan/prizy-data → prices.json) fiyat yazılabilir; `kaynak` o dosya, `not` alanında "üçüncü taraf derleme, resmi sayfada doğrulanmadı" yazar. Fiyatı olan ağda prizy-data kullanılmaz; resmi fiyat bulununca o esas alınır.
  - En az bir fiyat değiştiyse dosyanın üstündeki `guncelleme` bugüne çekilir.
  - `ac`/`dc` değeri `null` olan ağlar henüz doğrulanmamıştır: sayfa açılıp fiyat okunursa doldurulur. Yeni ağ eklerken anahtar, ağın sitede görünen adı olur; EPDK kaydındaki farklı yazımlar `adlar` listesine yazılır.
- **Otomatik tarama (21 Aralık 2026, kullanıcı kararı; 3 Aralık'taki elle tarama kararının yerine):** Günlük tarama her sabah zamanlanmış Claude görevi olarak çalışır; doğrulanan kampanyayı siteye işler ve gönderisini onay paneline koyar (paylaşım yine yalnızca kullanıcının onayıyla). Instagram hesapları (`data/izlenen_hesaplar.json`, onay panelinde "Instagram hesapları" sekmesinden düzenlenir) saatte bir `ig-izle.yml` ile Instagram Graph API Business Discovery üzerinden okunur (yalnızca işletme hesapları, hikâyeler okunamaz); kampanya sözcüğü geçen yeni gönderiler `data/ig_adaylar.json`'a düşer ve saatlik Claude görevi bunları araştırır. `tur: kesif` hesapların gönderisi asla kaynak gösterilmez. İş bulutta yapılır; buluttan açılamayan (izin listesi, robot koruması) resmi sayfalar `data/bekleyen_kontroller.json`'a yazılır ve kullanıcının bilgisayarına bağlı görev, bilgisayar açıkken bunları kullanıcının Claude tarayıcısıyla açıp işler (22 Aralık 2026, kullanıcı kararı). Talimat: `tools/otomatik/GOREV.md`. Kullanıcı ayrıca tarama sonucu gönderirse aynı kurallarla işlenir.
- **Tarama Gemini'de (1 Ocak 2027 15:20, kullanıcı kararı):** Claude'un zamanlanmış taramaları durduruldu; günlük tarama, Instagram adayları ve sayfa kontrolleri yeniden Gemini tarafından yapılır. Son durum: `tools/otomatik/DEVIR_2027-01-01.md`. Süresi biten kampanya doğrudan silinmez: yayından kaldırılıp `data/yenileme_takip.json`'a alınır ve uzatılıp uzatılmadığı her sabah kontrol edilir (`tools/otomatik/GOREV.md` → A.1b).
- **Tarih alanları:** `data/kampanyalar.json` → `son_kontrol` her taramada bugün yapılır (site "Bugün kontrol edildi" yazar). `guncelleme` yalnızca kampanya verisi gerçekten değiştiğinde değişir.
- **Denetim:** Commit'ten önce `python3 tools/veri_kontrol.py` çalıştırılır; hata varsa düzeltilmeden push edilmez. Aynı denetim GitHub Actions'ta her gün 09:10'da çalışır ve tarama 2 günden fazla aksarsa kırmızı olur.
- `docs/kampanyalar/` elle kopyalanmaz; `pages-kopya.yml` iş akışı main'e her push'ta kendisi eşitler.

## Görsel tema (19 Kasım 2026)
- Instagram gönderileri, hikâyeler ve videolar açık (beyaz/açık gri) temayla hazırlanır; koyu lacivert tema kullanılmaz. Örnek: geri bildirim teşekkür videosu (açık zemin, koyu lacivert yazı kartları, sarı ve turkuaz marka renkleri, Plus Jakarta Sans).
- Logo (1 Aralık 2026, kullanıcı kararı): Kampanya sahibinin logosu kapakta büyük ve sayfanın ortasında olur; köşeye konmaz (köşedeki logo Instagram profil ızgarasında görünmüyor). Örnek: `tools/ozel/aralik_2026_12_otopriz.mjs`.
- Reels ve özel gönderiler (28 Aralık 2026, kullanıcı kararı): Claude aboneliği sona erdiği için günlük tarama, Instagram aday takibi, tekil gönderi, toplu liste/tablo ve Reels video üretiminin tamamı Gemini/Antigravity tarafından yürütülür. Reels videoları `tools/gonderi/reels_uret.mjs` (`tools/gonderi/reels_ses.py` + `ffmpeg` + Playwright) ile açık temada 1080×1920 30 fps H.264/AAC MP4 olarak `docs/reels/` altına üretilir ve `queue/` içine `"durum": "bekliyor"` ile bırakılır.
- Video dosyaları (31 Aralık 2026, kullanıcı kararı): Yeni Reels videosu GitHub'a değil Cloudflare deposuna (`https://medya.wattkac.com/reels/…`) konur; kuyrukta `gorseller`'e bu tam adres yazılır. Yükleme `tools/medya_yukle.py` ile yapılır, anahtar (`MEDYA_KEY`) hiçbir dosyaya yazılmaz. Yüklenemezse `docs/reels/` yedektir.
- Video sohbeti (30 Aralık 2026, kullanıcı kararı): Kullanıcı ayrı bir Claude sohbetinde de Reels videosu ürettirir; o sohbet `tools/ozel/video/REHBER.md`'ye uyar.

## Açıklama metni
- Her gönderi ve Reels açıklamasında hashtag'lerden önce şu satır bulunur: "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."

## Hesap etiketi (1 Aralık 2026)
- Gönderide bir hesabı fotoğrafa etiketlemek için kuyruk öğesine `"etiketler": [{"kullanici": "astorsarj", "x": 0.64, "y": 0.3}]` yazılır (x/y görselde 0–1 konum; karuselde ilk görsele konur). `scripts/publish.py` bunu Instagram `user_tags` olarak gönderir; reddedilirse etiketsiz paylaşır. Hikâyede API etiket desteklemez; açıklamada @hesap yazılır.

## Web uygulaması: React'e geçiş (16 Aralık 2026, kullanıcı kararı)
- Site React + shadcn/ui ile yazılır (`app/`); her bölüm kendi adresindedir (`/harita/`, `/kampanya/`, `/rota/`, `/profil/`, `/geri/`) ve bölümler tek sayfa olarak açılır: geçişte sayfa yenilenmez (ayrıntı `app/KURALLAR.md` → Tek sayfa). `site/index.html` yalnızca SEO başlığı ve eski `#g=…` bağlantılarının yönlendirmesidir.
- Arayüz/CSS/istemci JS yazmadan önce modern-web-guidance kılavuzu okunur ve uygulanır; ayrıntılar ve bilinçli sapmalar `app/KURALLAR.md`'de (pencereler yerli `<dialog>`; sayfa yakınlaştırması harita dışında kapalı kalır).
- Test: E2E (Playwright) masaüstü Chrome/Firefox/Safari, Android, iPhone, iPad ve PWA; motor (kampanya/fiyat, rota planlayıcı) için birim test `app/src/**/*.test.ts` (Vitest).
- Kalite kapısı (17 Aralık 2026, kullanıcı kararı): web sitesi kodu (`app/`, `site/`, `worker/`) değişince push'tan önce `node kalite/kapi.mjs --derle` geçer (`.githooks/pre-push` zorlar, `kalite.yml` CI'da tekrarlar). Kural ihlali susturulmaz, eşik gevşetilmez; `kalite/`, `.githooks/`, `.claude/settings*.json`, `app/tsconfig*.json` ve test ayarlarını ajan değiştirmez, gerekirse kullanıcıya önerir. Ayrıntı: `app/KURALLAR.md` → Kalite kapısı. Kampanya görselleri/videoları ve Instagram araçları kapsam dışıdır.
- Test sıklığı (17 Aralık 2026, kullanıcı kararı): Her işten sonra kapsamlı test çalıştırılmaz. `app/` ya da `site/` değişikliği push edilmeden önce `cd app && npm run build` geçer ve yalnızca değişikliğe ait küçük testler (ilgili spec dosyası / `-g` ile) çalıştırılır. Kapsamlı test (`e2e.yml`, tüm tarayıcı ve cihazlar) o gün `app/` ya da `site/` değiştiyse gün sonunda (23:41) GitHub Actions'ta bir kez çalışır; kırmızıysa ertesi gün ilk iş düzeltilir.

## Bildirimler
- Site, profiline uyan yeni kampanyada aboneye web push bildirimi gönderir (`worker/index.js` → "Bildirimler"): kampanya başına bir kez, kişi başına günde en fazla bir, yalnızca doğrulanmış ve abonelikten sonra eklenmiş kampanyalar.
- Bildirim gönderimi tümüyle otomatiktir; tarama oturumu bildirim göndermez, yalnızca veriyi doğru doldurur (`eklendi`, `arac`, `iller`, `kontrol`).

## Güvenlik
- `onaylar/` klasörüne yazılmaz.
- Paylaşım yapılmaz ve `YAYIN_AKTIF` değiştirilmez. Onay ve paylaşım yalnızca kullanıcının panelinden olur.
- Anahtar veya token sohbete yazılmaz, istenmez.
- Kişisel bilgi içeren ekran görüntüleri (ad, telefon, plaka, adres, kart) kullanılmaz.
