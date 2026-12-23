# Uygulama planı

1. Şema ve yerel motor (`worker/asistan/`) — bitti
2. Yapay zekâ katmanı, denetim, kota koruması — bitti
3. Komutların sitedeki işlevlere bağlanması, bağlam — bitti
4. Acil şarj, kampanya, maliyet — bitti
5. Test kümesi ve regresyon — bitti
6. Yayın — **onay bekliyor**
7. Yayından sonra: gerçek nöron tüketimi ve yerel çözüm oranını panelden okuyup bütçeyi ayarlamak

Karar: yerel motor tarayıcıda değil Worker'dadır. Tarayıcı paketinin 260 kB sınırında yalnızca 3,6 kB yer vardı.
Bedeli: asistan çevrimdışı çalışmaz ve her komut bir Worker isteği harcar.
