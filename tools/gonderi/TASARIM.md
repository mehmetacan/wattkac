# Kampanya gönderisi tasarım kılavuzu

Tasarım `uret.mjs` içinde kilitlidir. Yeni gönderi için **yalnızca girdi JSON'u** yazılır. Doğru sonucun örnekleri `referans/` klasöründedir.

## Görselin düzeni (yukarıdan aşağıya)

1. WattKaç yazısı (küçük, ortada)
2. **Kurum logosu:** büyük, ortada, beyaz kutuda. Köşeye konmaz.
3. `chip`: lacivert etiket, kampanyanın kapsamı
4. `baslik`: en büyük yazı, tek güçlü fayda
5. `vurgu`: sarı zeminde tarih ya da ikinci fiyat
6. `kutular`: üç kutu
7. `metin`: örnek hesap ve en önemli koşul
8. `kaynak_notu`: küçük kaynak satırı ("Kaynak:" ve reklam notu kendiliğinden eklenir)

| Öğe | Değer |
|---|---|
| Boyut | Gönderi 1080×1350, hikâye 1080×1920 |
| Tema | Açık: beyaz zemin, üstte hafif sarı ışık. Koyu tema kullanılmaz |
| Renkler | Lacivert `#0F1B3D`, sarı `#FFD400`, koyu sarı `#E5A800`, turkuaz `#0E7490`, çerçeve `#E3E8F0` |
| Yazı tipi | Plus Jakarta Sans (`site/fonts/`) |

## Girdi alanları

| Alan | Ne yazılır | Sınır |
|---|---|---|
| `grup` | `2026-12-26-otowatt` (gönderi günü + kurum) | küçük harf, Türkçe karaktersiz |
| `tur` | `banka`, `istasyon` ya da `uygulama` | |
| `kurum` | klasör adı, ör. `otowatt` | küçük harf ve rakam |
| `ad` | Kurumun görünen adı (logo yoksa görselde bu yazar) | 30 |
| `logo` | `tools/ozel/logolar/` içindeki dosya adı ya da `null` | |
| `logo_genislik` | 500–760 (geniş logo büyük, kare logo küçük) | |
| `chip` | "Tüm DC istasyonlarında" | 48 |
| `baslik` | "DC 10,99 TL/kWh", "%15 indirim", "75 TL bonus" | 22 |
| `vurgu` | "26 Aralık – 3 Ocak" | 34 |
| `kutular` | Tam 3 tane `["başlık", "açıklama"]` | 24 / 48 |
| `metin` | Örnek hesap; önemli yer `<b>` ile kalın | 210 |
| `kaynak_notu` | Resmi kaynak ve kontrol tarihi | 230 |
| `dogrulandi` | `true` / `false` (GEMINI.md → 2. bölüm tablosu) | |
| `kaynaklar` | `{"ad", "url", "tur": "resmi"}` listesi | en az 1 resmi |
| `instagram` | Resmi hesap adı ya da `null`; `data/izlenen_hesaplar.json`'da `tur: resmi` olanlardan | tahmin edilmez |
| `gonderi_zamani`, `hikaye_zamani` | `2026-12-26T10:00:00+03:00` | hikâye ≥ 1,5 saat sonra |
| `kuyruk_basligi` | Panelde görünen kısa ad | 90 |
| `alt` | Görme engelliler için görselin yazılı anlatımı | 600 |
| `aciklama` | Instagram açıklaması; hashtag ve reklam satırı **yazılmaz** | toplam 2200 |
| `hashtagler` | 4–10 tane, `wattkac` dahil | |

Karakter sınırı ve taşma denetlenir; aşılırsa kuyruğa yazılmaz. Uzun başlık kendiliğinden biraz küçülür.

## Metin kuralları

- Sayılar Türkçe yazılır: `10,99 TL/kWh`, `%20`, `00.00–23.59`, `26 Aralık – 3 Ocak`.
- İndirimli fiyat, resmi liste fiyatından hesaplanır ve liste fiyatı da yazılır: "13,99 yerine 10,99".
- Örnek hesap 50 kWh'lik şarjla yapılır: `50 × liste` ve `50 × indirimli`. Yaklaşık sonuçta `≈` ya da "yaklaşık" yazılır.
- Koşul gizlenmez: seçili istasyon, belli kart, uygulama, kod ve üst sınır görselde ya da açıklamada yer alır.
- Aynı görselde aynı bilgi iki kez yazılmaz.

**Açıklama sırası:** emoji ve en güçlü fayda → tarih, fiyat, geçerli yer → örnek hesap → koşullar → "Haritada gör: wattkac.com" → kaydet / arkadaşına gönder çağrısı.

## Logo

- Önce `tools/ozel/logolar/` içine bak.
- Yoksa kurumun **kendi sitesindeki** SVG/PNG dosyası aynı klasöre küçük harfli adla eklenir. Zemini saydam ya da beyaz olmalı.
- Bulunamazsa `"logo": null` yazılır, kurum adı büyük yazılır. Logo çizilmez, yapay zekâyla üretilmez, rengi değiştirilmez.
