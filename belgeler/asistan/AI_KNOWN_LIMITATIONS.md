# Bilinen sınırlar

- Canlı yapay zekâ yalnızca 11 cümleyle denendi; modeller aynı kümede karşılaştırılmadı.
- Yapay zekânın atladığı koşullar yerel motordan tamamlanır (`tamamla.js`). Yerel motorun da tanımadığı bir koşul yine fark edilmeden atlanabilir. Olumsuz cümlede atlanan koşul uygulanmaz, yalnızca söylenir.
- **Gerçek telefon, gerçek ses ve sürüş denenmedi.** Android sonuçları masaüstü Chrome'da telefon boyutuyla alındı.
- 312 cümlelik küme motoru geliştirirken kullanıldı; %100 sonuç gerçek kullanım başarısı değildir. Görülmemiş kümenin ilk sonucu daha gerçekçidir.
- `MODIFY_ROUTE` ve `OPTIMIZE_ROUTE` yok: durakların sırası yeniden hesaplatılamaz, rota sayfasında elle değiştirilir.
- "Geri al" tek adımdır. Bağlam sayfa kapanınca silinir.
- Acil şarjda uzaklık kuş uçuşu × 1,3'tür; gerçek yol, eğim ve trafik bilinmez.
- "Müsait olanlar" listenin ilk 40 istasyonunu sorar; çoğu ağın durumu hiç bilinmeyebilir.
- Soket uyumu yalnızca AC/DC düzeyindedir. Yakındaki yerin yürüme süresi yoktur.
- Kampanyada kullanıcının katılımı ve kalan sınırı bilinmez.
- Asistan çevrimdışı çalışmaz (yerel motor sunucudadır).
- Panelde ortalama ve p95 süre yerine süre aralıkları vardır (<100 ms, <1 sn, <3 sn, <8 sn).
- Tarayıcı paketi 260 kB sınırının çok az altındadır; yeni ekran özelliği eklemek için yer açmak gerekir.

## Google Haritalar'a geçiş

- "En yakın" kuş uçuşu uzaklığa göredir. "En ucuz istasyona git" haritada görünen yakın çevredeki istasyonlar arasından seçer.
- "Müsait istasyona git" denip hiçbirinin müsait olduğu bilinmiyorsa Google Haritalar açılmaz; istasyon ve uyarı haritada kalır.
- "Ankara yolundaki en ucuz istasyona git" yol üstü listesini açar, istasyonu kendisi seçip yola çıkarmaz.
- Tarayıcı yeni sekmeye izin vermezse Google Haritalar aynı sekmede açılır.
- Gerçek telefonda denenmedi; Google Haritalar'ın açılması testlerde adres yakalanarak doğrulandı.
