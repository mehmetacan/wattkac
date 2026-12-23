# Geri dönüş

| Durum | Yapılacak |
|---|---|
| Yapay zekâ sorun çıkarıyor | `wrangler.jsonc` → `vars` içine `"ASISTAN_YZ": "0"`; yerel komutlar sürer |
| Yerel motor yanlış anlıyor | `"ASISTAN_YEREL": "0"`; her cümle yapay zekâya gider |
| Asistan tümüyle kapansın | `ai` bağlantısını kaldır; düğme görünmez |
| Önceki sürüme dönüş | Yayın commit'ini `git revert` ile geri al ve gönder |

Her biri yeni bir yayın gerektirir. Veri taşınmadığı için geri dönüşte kayıp olmaz; `asistan_*` sayaçları veritabanında zararsızca kalır.
