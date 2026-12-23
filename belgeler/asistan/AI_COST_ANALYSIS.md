# Maliyet ve kapasite

Fiyat ve sınırlar 23.12.2026'da Cloudflare'in resmî belgelerinden okundu:

- Workers AI: günde 10.000 nöron ücretsiz, 00.00 UTC'de yenilenir. Ücretsiz planda hak bitince istek **hata verir, ücret yazılmaz**.
- Gemma 4 26B: milyon belirteçte 9.091 (giriş) / 27.273 (çıkış) nöron. Llama 3.3 70B: 26.668 / 204.805.
- Workers: günde 100.000 istek, istek başına 10 ms işlemci. D1: günde 100.000 satır yazma, 5 milyon satır okuma.

## Bir yapay zekâ komutu (tahmin, ölçüm değil)

Talimat ve cümle yaklaşık 650–880 belirteç, yanıt yaklaşık 80 belirteç: **8–10 nöron**. Hesaplarda 12 alındı.
Yedek model kullanılırsa yaklaşık 40 nöron eklenir. 9.000 nöronluk bütçeyle **günde yaklaşık 750** yapay zekâ komutu.

## Senaryolar

Varsayım: kişi başına 5 komut, komut başına 12 nöron, önbellek ve yedek model hesaba katılmadı.
Hücre: yapay zekâya giden komut · nöron · bütçe durumu.

| Kullanıcı/gün | Komut/gün | Yerel %50 | Yerel %70 | Yerel %90 |
|---|---|---|---|---|
| 100 | 500 | 250 · 3.000 · yeter | 150 · 1.800 · yeter | 50 · 600 · yeter |
| 500 | 2.500 | 1.250 · 15.000 · %60 karşılanır | 750 · 9.000 · yeter | 250 · 3.000 · yeter |
| 1.000 | 5.000 | 2.500 · 30.000 · %30 karşılanır | 1.500 · 18.000 · %50 karşılanır | 500 · 6.000 · yeter |
| 5.000 | 25.000 | 12.500 · 150.000 · %6 karşılanır | 7.500 · 90.000 · %10 karşılanır | 2.500 · 30.000 · %30 karşılanır |
| 10.000 | 50.000 | 25.000 · 300.000 · %3 karşılanır | 15.000 · 180.000 · %5 karşılanır | 5.000 · 60.000 · %15 karşılanır |

Ek ücret her senaryoda 0 TL'dir; bütçe dolunca yapay zekâ o gün durur, yerel komutlar sürer.

**Ücretsiz kapasitenin aşıldığı yerler:** yerel oran %50 iken yaklaşık 300, %70 iken 500, %90 iken 1.500 günlük kullanıcıdan sonra yapay zekâ gerektiren cümlelerin bir bölümü yanıtlanamaz.

**Öbür sınırlar:** 10.000 kullanıcıda asistan tek başına 50.000 Worker isteği eder; sitenin öbür istekleriyle 100.000 sınırına yaklaşılır.
Her komut D1'e yaklaşık 4 satır yazar. Sayaçların günlük 30.000 satır tavanı vardır: günde yaklaşık 7.500 komuttan sonra o günün istatistikleri eksik kalır, asistan çalışmayı sürdürür.
