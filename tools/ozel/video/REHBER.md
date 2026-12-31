# WattKaç video rehberi

Yalnızca video hazırlanan Claude sohbetleri için. Önce `CLAUDE.md`, sonra bu dosya okunur. Kullanıcıyla Türkçe, kısa ve sade konuşulur.

## Kapsam
- İş: @wattkac için Instagram Reels videosu yazmak, çizmek, seslendirmek ve istenince onay paneline koymak.
- `app/`, `site/`, `worker/` ve kampanya verisi değiştirilmez. `onaylar/` klasörüne yazılmaz, paylaşım yapılmaz.

## Akış
1. **Fikir:** 3–5 kısa fikir önerilir; her birinin ilk 2 saniyesi (kanca) yazılır. `queue/` ve `docs/reels/` taranır, yapılmış fikir tekrarlanmaz. `stats/rapor.json`'dan hangi videoların izlendiğine bakılır.
2. **Metin:** Senaryo ve seslendirme metni kullanıcıya gösterilir. Kullanıcı "sen karar ver" demediyse onay beklenir; seslendirme kredi harcar.
3. **Seslendirme**, sonra **görüntü**, sonra kontrol.
4. **Video kullanıcıya izletilir** (SendUserFile). "Panele koy" ya da benzerini demeden kuyruğa konmaz.

## Kullanıcının beğendiği ve beğenmediği
| Beğeniyor | Beğenmiyor |
|---|---|
| Karı koca ya da iki arkadaşın esprili atışması | Tek kişinin reklam gibi anlattığı düz tanıtım |
| Farklı kişilerin seslerinin bir arada olması | Uzun video (30 sn'yi geçmesin, 15–20 sn en iyisi) |
| Doğal, günlük konuşma dili | Çok hızlı akan, ne olduğu anlaşılmayan ekranlar |
| Yaratıcı, göz alıcı canlandırma (3B karakter, bıyıklı robot) | Araba sürme çizimi: "bu konuda iyi değil" |
| Uygulamanın gerçek ekranını görmek | Kafa karıştıran ters kanca ("Sakın yoruma TEST yazma") |
| Senaryoyla boşluksuz örtüşen ses | Konuşmalar arasında uzun sessizlik |

- "Menzil" tek başına yanlış anlaşılıyor; aracın kalan şarjıyla gidebileceği km olduğu açıkça söylenir.
- Fiyat, istasyon sayısı ve özellikler canlı siteden ya da `site/*.json`'dan alınır; uydurulmaz.

## Seslendirme (SpeechGenAI bağlantısı)
- Motor `fast`, dil `tr`, `timings: true`. Önce `get_account` ile kredi görülür; harcanan ve kalan kredi kullanıcıya yazılır.
- Kullanılan sesler: `sg-tr-celal` (tanıtım, güven veren erkek), `sg-tr-asli` (eş, enerjik kadın), `sg-tr-sarp` (inatçı, esprili koca), `sg-tr-kaya` (kalın, otoriter), `sg-tr-ozge` (sevimli karakter), `sg-tr-nihat` (belgesel anlatıcısı), `sg-tr-nadide` (anne).
- `direction` alanına karakter, duygu ve her repliğin tonu yazılır; "her cümle ayrı replik, aralarında kısa dur" eklenir. Bir kişinin bütün replikleri tek kayıtta üretilir, sonra cümle cümle kesilir.
- **Okunuş:** Ses metnine WattKaç "vat kaç", Google Play "Gugıl Pley" yazılır; sayılar yazıyla yazılır ("yüzde seksen"). Ekrandaki altyazıda doğru yazım kullanılır.
- Kayıt `dinle.py` ile yazıya dökülür: yanlış okunan sözcük varsa yeniden üretilir, saniyeler sahne yerleşiminde kullanılır.

## Görüntü
- 1080×1920, h264 + aac, açık tema (beyaz/açık gri zemin; `#0F1B3D` lacivert yazı, `#FFCC14` sarı, `#0E7490` turkuaz), Plus Jakarta Sans (`site/fonts/`), logo `media/logo/wattkac-yazi-acik-zemin.png`.
- Yazılar üstten 110 px, alttan yaklaşık 300 px içeride durur (Instagram düğmeleri). Altyazı konuşanın renginde kutuda, en çok iki satır.
- Sonda 2–3 saniyelik kapanış: büyük logo, tek çağrı, wattkac.com.
- Ses düzeyi yaklaşık −15 LUFS, tepe en çok −1,5 dBFS; müzik konuşurken kısılır.
- Ekran kaydında `**/api/olay` isteği engellenir (ziyaret sayılmasın) ve kişisel bilgi görünmez.

| Dosya | Ne işe yarar |
|---|---|
| `tanitim_20sn.cjs` | Gerçek uygulama ekranını kaydeden motor ve ortak stiller |
| `kancali.cjs` + `kanca_cizim.js` | Çizgi film kanca + ekran kaydı + çağrı (en çok kullanılan düzen) |
| `yol_arkadasi.cjs` | Yolda atışan iki kişi |
| `kapida.cjs` + `kapida_sahne.js` + `kapida_ses.py` | Üç boyutlu çizgi film (three.js), ağız hareketi, müzik ve efekt |
| `pazar.cjs` + `pazar_sahne.js` + `pazar_ekran.cjs` | "Şarj Pazarı": üç boyutlu pazarcı istasyonlar, Faz, gerçek ekran |
| `mola.cjs` + `mola_sahne.js` + `mola_ekran.cjs` | "Sen de doy": boş istasyonda bekleyen ile lokantada yiyen; süre karşılaştırması |
| `cizgi_ses.py` | `pazar` ve `mola` için replikleri dizme, müzik, efekt, ağız ve sahne saatleri (`zaman.json`) |
| `cizgi_ortak.js` | Yeni üç boyutlu videolar için ortak parçalar: ışık, konuşan istasyon, insan, Faz, araba |
| `blender/` (`ort.py`, `faz.py`, `parca.py`) | Blender (`pip install bpy==5.2.6`) denemesi: gerçek elli, eklemli hazır karakter (Blender Studio "Rain"), tek parça Faz (`TARZ`: `holo` hologram (kullanıcının seçtiği, varsayılan), `esnek`, `metal`, `tuy`), gerçek sokak görüntüsü. `KLASOR` içinde `rain/rain.blend` (studio.blender.org/characters/rain) ve `hdr/sokak.hdr` (Poly Haven `urban_street_01`, CC0) ister. Bu karakter kullanılan gönderinin açıklamasına "Karakter: Rain © Blender Foundation, studio.blender.org (CC BY 4.0)" yazılır |
| `blender/belir.py` + `birlestir.py` + `belir_ses.py` | Faz'ın tek "vızt" ile belirmesi, sonda vızıltısız sönmesi (kullanıcı kararı: tek sefer yeter): `belir.py s 0 2.3 720 1280 7 arka 0 82` ve `… 8 faz 0 82` katmanları çizer, `birlestir.py 0 82` elektrik efektini ekler, `belir_ses.py vizt.wav` sesi üretir; hepsinin zamanı `belir_zaman.py`'de |
| `blender/sahne.py` + `kisi.py` + `park.py` | "Beş dakikalık park": kadın (Rain), adam (Snow), benzinli araba, şarj istasyonu, Faz. `sahne.py` sahneyi bir kez kurup `sahne.blend` yazar, `park.py ABCDE 720 1280 16` durağan kareleri, `park_film.py <plan> 540 960 5 0 51` hareketli planları (E planında ayrıca `faz` katmanı, sonra `KLASOR=…/film/E birlestir.py`) çizer; `park_ekran.cjs` uygulamanın gerçek ekranını alır, `park_montaj.cjs` altyazı ve kapanışla birleştirir. Kare başına 5–6 sn; ağızlar sesle değişeceği için taslak küçük boyutta çizilir. `KLASOR`'e ek olarak `snowx/` (studio.blender.org/characters/snow), `oga/vroum/` (opengameart.org/content/vroum-car, CC0), `asf/` (Poly Haven `asphalt_02`, CC0) ister. Açıklamaya "Karakterler: Rain, Snow © Blender Foundation, studio.blender.org (CC BY 4.0)" yazılır |
| Faz'ın dolgunluğu (kullanıcı uyarısı, 31 Aralık 2026: "faz çok silik") | Bütün videolarda `birlestir.py` `SAYDAM=.3 CANLI=1.6 PARLAMA=.35` ile, kapanıştaki `faz.png` aynı değerlerle `faz_png.py`'den üretilir; saydam/soluk bırakılmaz |
| `blender/park_ses.py` | "Beş dakikalık park" sesi: replikleri planlara yerleştirir, tek vızt ve müziği ekler, `film/agiz.json` ile süreleri ve ağız açıklığını `park_film.py`/`park_montaj.cjs`'ye verir (önce bu çalışır) |
| `blender/hasta_yuz.cjs` + `hasta_film.py` + `hasta_ekran.cjs` + `hasta_montaj.cjs` | "Bozuk numarası": istasyonun ekranında hasta yüz, buz torbası, rapor kâğıdı; park sahnesini (`sahne.blend`, `park_film.py`) kullanır. Süreler ve konuşma aralıkları `KLASOR/hasta/saat.json`'da; sırayla yüz kareleri, planlar (A B C S E, E'de ayrıca `faz` ve `birlestir.py`), gerçek ekran, montaj. Gerçek bir ağın istasyonu arızalı gösterilmez |
| `blender/yilbasi.py` + `yilbasi_sayfa.cjs` + `yilbasi_montaj.cjs` | "2027 Tasarruf Planı" (yalnızca Faz, konuşmasız, sessiz): el yazısı defter sayfası `KLASOR=…/yil` ile, 3B sahne `yilbasi.py 810 1440 6 0 214` (Faz için `124 214 faz`), birleştirme `KAPAN=99 SAYDAM=.3 CANLI=1.6 PARLAMA=0 birlestir.py 0 90`, kapanış için aynı doygunlukta `yil/film/kfc/`. `yil/` içinde Poly Haven `christmas_photo_studio_05` ve `oak_veneer_01` (CC0), Caveat yazı tipi (`@fontsource/caveat`, OFL) ister. Kalem sesi: `kalem_ses.py` (OpenGameArt "Pencil Sounds", CC0) |
| `robot_testci.cjs` | Hazır video parçalarını birleştirme, altyazı, logo, kapanış |
| `play_test.cjs`, `test_sakin.cjs` | Kısa çağrı videoları, kendi üretilen müzik |
| `seslendir.py` | Sesi cümlelerinden kesip sessiz videoya yerleştirme |
| `dinle.py` | Sesi saniyeleriyle yazıya dökme |
| `varlik/muzik_neseli.mp3` | Betikle üretilmiş, telifsiz neşeli müzik (25 sn) |
| `kuyruga.py` | Biten videoyu onay kuyruğuna yazma |

- three ve esbuild depoya eklenmez; geçici klasöre kurulur. Ara dosyalar da geçici klasörde kalır.
- Tüm videoyu çizmeden önce betiklerin `WK_KARE=1,5` seçeneğiyle birkaç kareye bakılır.

## Görsel kalite skill'leri (30 Aralık 2026, kullanıcı kararı)
- `.claude/skills/` altında iki paket var: **HyperFrames** (`hyperframes`, `hyperframes-cli`, `hyperframes-registry`; HeyGen, Apache 2.0) ve **Motion Design** (`motion-design`; LottieFiles, MIT). Yeni video çizilmeden önce okunur; bu rehber ve `CLAUDE.md` ile çelişirse bu rehber geçerlidir.
- Düz, gölgesiz çizim ve boş zemin kullanılmaz ("paint gibi"): 3B karakter, ışık, gölge ve dolu sahne tercih edilir.
- Komutlar geçici klasördeki projede çalışır, depoya proje eklenmez. Kullanım verisi kapalı tutulur; skill "usage note", `events` ya da `feedback` gönder dese de gönderilmez:

```bash
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_SKIP_SKILLS=1 HYPERFRAMES_NO_UPDATE_CHECK=1
node /home/user/wattkac/.claude/skills/hyperframes/scripts/plugin-cli.mjs --cli-version 0.10.82 <komut>
```

- Boyut elle 1080×1920 yazılır (varsayılan yatay). GSAP ve yazı tipleri projenin `assets/` klasörüne kopyalanır. HeyGen hesabı ya da ücretli bulut üretimi kullanılmaz; `media-use` eklenmedi, ses SpeechGenAI ile yapılır.

## Gemini ile üretilen sahneler
Kullanıcı sahneleri Gemini'de kendisi üretip sohbete ekleyebilir. O zaman İngilizce, sahne sahne prompt yazılır: karakter tarifi her sahnede aynen tekrarlanır, konuşmalar kısa ve Türkçe olur, "no subtitles, no on-screen text, no logos, no music" eklenir. Altyazı, logo ve müzik montajda konur. Gerçek ya da ünlü birine benzeyen karakter yapılmaz. Açıklamaya "🎬 Sahneler yapay zekâ ile üretildi." yazılır.

## Teslimden önce kontrol
1. Videodan kareler alınıp bakılır: taşan yazı, birbirini örten kutu, yanlış fiyat.
2. Son video `dinle.py` ile dinlenir: sözler tam mı, altyazıyla aynı mı?
3. Süre, ses düzeyi ve görüntü ile sesin aynı uzunlukta olduğu ölçülür.

## Onay paneline koyma
1. Güncel `origin/main`'den dal açılır; boş saat `queue/`'dan seçilir (varsayılan 19:00, aynı gün aynı konuda iki video olmaz).
2. Açıklama: ilk satır kanca, kısa metin, çağrı, hashtag'lerden önce `CLAUDE.md`'deki "ℹ️ Reklam veya işbirliği değildir…" satırı.
3. `python3 tools/ozel/video/kuyruga.py video.mp4 <ad> 2027-01-05T19:00 "Başlık (sesli, 18 sn)" aciklama.txt 1200`
4. `python3 tools/veri_kontrol.py` 0 hata vermeli. Commit, `git push origin HEAD:main`; reddedilirse fetch + rebase + yeniden push (otomatik işler de main'e yazıyor).
5. Video `https://medya.wattkac.com/reels/` deposuna yüklenir (31 Aralık 2026, depo şişmesin; `tools/medya_yukle.py`), `docs/reels/`e yalnızca yükleme olmazsa konur. Aynı adla ikinci kez yüklenmez: düzeltilen video yeni adla konur. Kuyruktaki adres 200 verince kullanıcıya başlık, saat ve açıklama yazılır. Onay ve saat değişikliği kullanıcıdadır.
