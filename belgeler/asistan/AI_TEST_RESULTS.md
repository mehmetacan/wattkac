# Test sonuçları (23.12.2026)

Hepsi masaüstü bilgisayarda çalıştırıldı. "android-chrome" telefon boyutunda masaüstü Chrome'dur, gerçek telefon değildir.

| Test | Sonuç |
|---|---|
| Kalite kapısı (`kapi.mjs --derle`) | geçti; paket 259,8 kB / 260 kB |
| Birim testler | 543 / 543 |
| Uçtan uca tam tur | 345 geçti, 5 kaldı, 18 atlandı (o tarayıcıya uygun olmayanlar) |
| Kalanların düzeltmeden sonraki tekrarı | sürüm (2) ve yer arama (1) geçti: ilgili üç dosyada 32 / 32 |
| Hız testi (`performans.spec.ts`) | Kararsız: bilgisayar meşgulken iki test de kaldı. Boşta, `:71` son karşılaştırmada yeni ve eski kodda 9 / 9 geçti; daha önceki turlarda ikisinde de kalan oldu. `:87` tekrarında geçti |
| Worker paketi (`wrangler deploy --dry-run`) | derlendi, 73,6 kB gzip |

Tam tur, son paket düzenlemesinden önceki derlemeyle yapıldı; son derlemede ilgili testler ve kalite kapısı yinelendi, tam tur yinelenmedi.

## Hedefler

| Hedef | Sonuç | Açıklama |
|---|---|---|
| Yerel yanıt p95 < 100 ms | 0,5 ms | Ağ süresi hariç. İlk cümle ısınmadan önce yaklaşık 100 ms'ydi; şimdi 1 ms'nin altında |
| Basit komutların ≥ %90'ı yapay zekâsız | %97 (268 / 276) | Belirsiz ve karmaşık bölümler hariç; bütün kümede 285 / 312 |
| Niyet doğruluğu ≥ %95 | 312 / 312, **ama** motor bu kümeyle ayarlandı | Görülmemiş 70 cümlenin ilk sonucu: **61 / 70 (%87)**; 3'ü emin olup yanlıştı. Düzeltmeden sonra 70 / 70 |
| Karmaşık komutta en çok 1 yapay zekâ çağrısı | 1; ilk model yanıt vermezse 2 | |
| Bozuk JSON'un çalıştırılması | 0 | Sahte yanıtlarla |
| Uydurma istasyon, fiyat, kampanya | 0 | Şemada bu alanlar yok |
| Ek ücretli kullanım | 0 | Ücretsiz plan; canlı denemede 11 çağrı |

Görülmemiş kümenin ilk sonucu %95 hedefinin altındadır; gerçek kullanımda yanlış anlama beklenmelidir. Üç cümlenin beklentisi, motorun yorumu da doğru sayıldığı için değiştirildi.

## Testlerin bulduğu ve düzeltilen hatalar

- Kısa hazır komut, süzülen alanda istasyon yokken geri dönüş düğmesi göstermiyordu.
- Yanıttaki sayı haritadaki alanı, çip bütün Türkiye'yi yazıyordu.
- Eklenen durak, bağlantıya dokunulmasa da rota sayfasına taşınıyordu; söylenen şarj plana geçmiyordu.
- "1.000 TL'ye varan" gibi üst sınırlar kazanç sanılabiliyordu; yüzde ve en az tutar ayrı hesaplanıyor.

## Canlı deneme (23.12.2026, yayından sonra)

6 basit cümle yerel motorla doğru anlaşıldı. 11 zor cümle Workers AI'ye gitti (0,7–4,3 sn); konu dışı ikisi geri çevrildi, üçünde bir koşul haber verilmeden atlandı: banka, yavaş şarj ile otele yakınlık, saat.
Düzeltme: `worker/asistan/tamamla.js`. Canlı yanıtlar yerelde yeniden oynatıldı: üçü düzeldi, altısı değişmedi. Düzeltmenin kendisi canlıda denenmedi.

## Yol üstü ve yer araması düzeltmesi (24.12.2026)

Sahibinin bildirdiği iki hata ve taramada çıkan üçüncüsü:

- "Yol üstünde yemek yiyebileceğim istasyonlar" rota planına gidiyordu. Liste istekleri artık Yol üstü'nü açar, yemek yeri Restoran süzgeci olur (`worker/asistan/liste.js`). Mola ya da şarj söylenirse durak seçen plan kalır.
- "Isparta yolu üzerindeki istasyonlar" Isparta'nın içini listeliyordu.
- "Isparta'daki…" aramasında harita oraya varmadan süzüldüğü için bulunulan yerin istasyonları geliyordu.

Yanıt artık neye göre arandığını yazar; seçili yakın yerler haritada çip olarak görünür. Önceki testler yalnızca komutu ölçüyordu, ekrandaki sonucu değil.

## Denenmeyenler

Gerçek nöron tüketimi, model karşılaştırması, gerçek telefon, gerçek ses, iPhone, sürüş.
