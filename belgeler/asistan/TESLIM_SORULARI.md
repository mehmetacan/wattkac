# Teslim soruları

1. **Önceki sistem:** her cümle yapay zekâya gidiyor, rota ya da yol üstü açıyordu → `AI_CURRENT_STATE.md`.
2. **Sorunlar:** gereksiz kota harcaması, kota bitince tümüyle durma, yalnızca iki iş, denetlenmeyen model bilgisi.
3. **Giderilenler:** yukarıdakilerin hepsi; ayrıca geç gelen yanıt ve ilk istekte işlemci süresi.
4. **Yeniden kullanılanlar:** `AI_TOOLS.md` üçüncü sütun; `taslakKur`, `yolKur`, `menzilBul`, `durumIste`, `campRate`, `IstasyonSatiri`, onay ekranı.
5. **Yeni dosyalar:** `worker/asistan/` (9 dosya), `calistir.ts`, `komutSuz.ts`, `maliyet.ts`, `Yanit.tsx`, `cekirdek/ek.ts`, testler, bu klasör.
6. **Değişenler:** `git status` listesi `AI_PROGRESS.md` içinde.
7. **Bağımlılık:** eklenmedi.
8. **Model:** mevcut Gemma 4 26B korundu: ücretsiz planda açık, denenenler içinde yayında çalıştığı bilinen ve düşük tüketimli model. Yedeği Llama 3.3 70B. Canlı karşılaştırma yapılmadı.
9. **Yapay zekâsız çalışanlar:** yakındakiler, yer, süzgeç, sıralama, kampanya, maliyet, menzil, acil, rota, yol üstü, durak, geri al, temizle.
10. **Yapay zekâ gerekenler:** yerel motorun bir sözcüğünü bile anlamadığı dolaylı ya da karışık cümleler.
11. **Bir yapay zekâ komutu:** yaklaşık 8–10 nöron (tahmin).
12. **Ücretsiz kapasite:** günde yaklaşık 750 yapay zekâ komutu; yerel komutlar ayrıca.
13. **Kota dolunca:** yapay zekâ o gün çağrılmaz; yerel komutlar, harita ve rota sürer. Ücretli kullanıma geçilmez.
14. **Yapılan testler** ve 15. **kalanlar:** `AI_TEST_RESULTS.md`.
16. **Eksikler** ve 17. **ek veri gerekenler:** `AI_KNOWN_LIMITATIONS.md`, `AI_CAPABILITIES.md`.
18. **Geri dönüş:** `AI_ROLLBACK.md`.
19. **Web / Android farkı:** Android canlı siteyi açar; asistan aynıdır. Yalnızca ses tanıma Android'de yerli eklentiden, web'de tarayıcıdan gelir.
20. **Yayından önce:** sahibinin onayı. Yayından hemen sonra canlı yapay zekâyla 10–15 cümle ve gerçek telefonda deneme.
