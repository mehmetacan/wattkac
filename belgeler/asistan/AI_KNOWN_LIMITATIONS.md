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

## Karta göre en uygun istasyon

- Fiyat, profildeki kart ve uygulamalarla hesaplanır; cümlede söylenen banka profilde yoksa kartlı fiyat gösterilmez, bu söylenir.
- Bonus veren kampanyada (ör. Shell Recharge + Garanti) gösterilen fiyat etkin maliyettir: kasada liste fiyatı ödenir. En az harcama, katılım ve kalan sınır kişi için bilinmez.
- "En ucuz / en uygun tek istasyon" önce 10 km'de, yoksa 30 ve 100 km'de aranır; her km uzaklık fiyata 0,15 TL/kWh ekler (30 kWh'lik şarjda gidiş dönüşün yaklaşık bedeli, varsayım).
- Bir banka söylenince süzgeç, bankanın oranı en yüksek kampanyasıdır; öbür kampanyaları sayıyla belirtilir.

## DC ve güç

- "DC" elektrik türüdür: haritadaki DC (120 kW altı) ve DC+ (120 kW ve üzeri) düğmeleri, söylenen güç sınırının düştüğü sınıflara göre seçilir; sayısal sınır ayrıca uygulanır.
- Sınırsız söylenen güç ("50 kW DC") en az sayılır ve kendi sınıfında kalır: 50–119 kW. "150 kW DC": 150 kW ve üzeri.
- Rota planında da duraklar DC ya da DC+ sınıfından seçilir. Plan tercihindeki "istasyonun en düşük gücü" (varsayılan 100 kW) söylenen koşula uyanları eleyecekse yalnızca o plan için iner; kayıtlı tercih değişmez.
- Planda "Önerilen duraklara dön" denince asistanla söylenen ağ, güç ve sınıf koşulları da kalkar. AC istasyonlarda duran plan yapılmaz, bu söylenir.
