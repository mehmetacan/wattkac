# Çalışmadan önceki asistan (yayındaki sürüm, `d1abb7e`)

Cümle → `/api/asistan` → **her zaman** Cloudflare Workers AI → `{tur, varis, sarj, …}` → onay ekranı → rota ya da yol üstü.

| Bulgu | Etki |
|---|---|
| Her cümle yapay zekâya gidiyordu | "Sadece Trugo" bile günlük haktan harcıyordu; hak bitince asistan tümüyle duruyordu |
| Yalnızca iki iş vardı (rota, yol üstü) | Süzme, sıralama, kampanya, maliyet, acil şarj söylenemiyordu |
| Harcanan nöron ölçülmüyordu | 1.000 istek/gün sınırı, 10.000 nöronluk hakkın karşılayabileceğinin (yaklaşık 750) üstündeydi |
| Modelin yazdığı yer ve sayı cümleyle karşılaştırılmıyordu | Söylenmemiş bir yer ya da yüzde kabul edilebilirdi |
| Aynı cümle her seferinde yeniden soruluyordu; hizmet çökünce herkes zaman aşımını bekliyordu | Gereksiz tüketim ve bekleme |
| Pencere kapansa da geç gelen yanıt işleniyordu | Eski yanıt yeni ekranı değiştirebilirdi |

Korunanlar: onay ekranı, `{metin}` → `{istek}` sözleşmesi, konumun ve aracın gönderilmemesi, menzil hesabı.
