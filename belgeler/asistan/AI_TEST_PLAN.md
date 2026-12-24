# Test planı

| Katman | Dosya | Dış hizmet |
|---|---|---|
| Türkçe komut kümesi (312) ve görülmemiş cümleler (70) | `worker/test/veri/*.txt`, `asistan-komut.test.mjs` | yok |
| Sunucu ucu: kota, bütçe, devre kesici, önbellek, denetim, anahtarlar, eski sözleşme | `worker/test/asistan.test.mjs` | sahte yapay zekâ |
| Maliyet ve menzil hesabı | `maliyet.test.ts`, `asistan.test.ts` | yok |
| Uçtan uca: cümle → gerçek yerel motor → harita | `app/e2e/asistan-komut.spec.ts` | taklit |
| Kendiliğinden planlama, menzil, hata iletileri | `app/e2e/asistan.spec.ts` | taklit |

```powershell
cd app; npx vitest run asistan maliyet
```

Canlı yapay zekâ testi yayından sonra, en çok 10–15 cümleyle yapılmalıdır (yaklaşık 150 nöron).
