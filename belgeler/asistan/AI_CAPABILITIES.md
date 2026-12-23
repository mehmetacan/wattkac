# Yetenekler ve durumları

| Özellik | Durum | Yer |
|---|---|---|
| Yakındaki / bir yerdeki istasyonlar | Mevcut ve çalışıyor | `calistir.ts` → `yakin`, `yerde` |
| Akım, güç (≥, >, ≤), ağ, istenmeyen ağ, uzaklık, yakındaki yer süzgeci | Mevcut ve çalışıyor | `komutSuz.ts` → `suz`; `cekirdek/ek.ts` |
| Müsait olanlar | Mevcut ve çalışıyor; bilinmeyen durum müsait sayılmaz, listenin ilk 40'ı sorulur | `komutSuz.ts` → `musaitSuz` |
| Sıralama, karşılaştırma, detay | Mevcut ve çalışıyor | `calistir.ts` |
| Rota planı, yolda bir kez / her durakta yer | Mevcut ve çalışıyor | `taslak.ts` → `taslakKur`, `rota/usePlan.ts` |
| Rotada istenmeyen ağ ve güç | Mevcut ve çalışıyor | `komutSuz.ts` → `rotaDisi` |
| Yol üstü, gerçek sapma km / dk | Mevcut ve çalışıyor | `yolUstu.ts`, `cekirdek/sapma.ts` |
| Durak ekleme ve son ekleneni kaldırma | Mevcut ve çalışıyor (yol üstü açıkken) | `calistir.ts` → `durakEkle`, `durakSil` |
| Kampanya ve maliyet | Mevcut ve çalışıyor; katılım ve kalan sınır bilinmez, koşullu yazılır | `calistir.ts` → `kampanya`; `maliyet.ts` |
| Menzil | Mevcut ve çalışıyor; tahmindir | `menzil.ts` |
| Şarj bitiyor | Mevcut ancak geliştirilmesi gerekiyor: uzaklık kuş uçuşu × 1,3 | `calistir.ts` → `acil` |
| Geri al, temizle, yolu kapat | Mevcut ve çalışıyor (tek adım geri) | `calistir.ts` |
| Rotayı sesle değiştirme, durakları yeniden sıralama (`MODIFY_ROUTE`, `OPTIMIZE_ROUTE`) | Mevcut değil | Rota sayfasında elle yapılır |
| Bir yere yürüme süresi | Veri kaynağı yetersiz: "yakında" bilgisi var, yürüme yolu yok | — |
| Soket türü uyumu (ör. CHAdeMO) | Veri kaynağı yetersiz: yalnızca AC/DC ayrımı kullanılır | — |
| Yapay zekâ yanıtlarının canlı doğruluğu | Doğrulanamadı: canlı hizmet çağrılmadı | `AI_TEST_RESULTS.md` |
