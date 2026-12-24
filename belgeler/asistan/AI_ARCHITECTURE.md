# Hibrit asistan mimarisi

```
cümle ─► POST /api/asistan {metin, s:2, yol}
          1. kişi sınırı (30/dk)
          2. yerel motor (yerel.js) ── güven = 1 ─────────────► komut
          3. önbellek (6 saat, anahtar cümlenin özeti) ────────► komut
          4. devre kesici · kişi sınırı (6/dk) · günlük istek ve nöron bütçesi
          5. Workers AI: Gemma, olmazsa bir kez Llama ─ denetim ► komut
          6. olmadıysa yerel motorun güvenli bölümü ("yedek") ya da açıklama
komut ─► tarayıcı: calistir.ts (sabit işlev listesi) ─► harita / rota sayfası / Google Haritalar (onay ekranı yok)
```

- **Yerel motor**: cümle sadeleştirilir (`metin.js`), yerler, ağlar, sayılar ayrılır (`yer-adi.js`, `varlik.js`), niyet kuralla seçilir.
  Anlaşılmayan tek sözcük kalırsa güven 1 olmaz ve komut çalıştırılmaz.
- **Yapay zekâ** yalnızca cümleyi alanlara ayırır. İstasyon, fiyat, kampanya, koordinat ve müsaitlik alanı şemada yoktur.
- **Çalıştırma**: `calistir.ts` → `ISLEV` listesinde olmayan bir iş yapılamaz. Dinamik kod, SQL ya da modelden gelen adres yoktur.
- **Bağlam** tarayıcı belleğindedir (süzgeçler, son üç istasyon, eklenen duraklar) ve gönderilmez; sunucuya yalnızca "yol üstü açık mı" bilgisi gider.
- Pencere kapandıktan sonra gelen yanıt atılır.
- Isınma: düzenli ifadeler Worker açılırken derlenir; aksi hâlde ilk istek 10 ms'lik işlemci sınırını aşıyordu.
