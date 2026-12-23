# Ayarlar

| Ayar | Yer | Varsayılan | Etki |
|---|---|---|---|
| `ai` bağlantısı | `wrangler.jsonc` | var | Kaldırılırsa asistan düğmesi hiç görünmez |
| `ASISTAN_YEREL` | `vars` | açık | `"0"`: yerel motor kapalı |
| `ASISTAN_YZ` | `vars` | açık | `"0"`: yapay zekâ kapalı, yerel komutlar çalışır |
| `ASISTAN_NORON` | `vars` | 9000 | Günlük nöron bütçesi; 10.000'i aşamaz |
| `GUNLUK` | `worker/asistan/kota.js` | 1000 | Günlük yapay zekâ isteği |
| `ASISTAN_KISI` / `OLAY_KISI` | `ratelimits` | 6 / 30 dakikada | Kişi başına yapay zekâ / bütün komutlar |
| Devre kesici | `kota.js` | 3 hata → 60 sn | Yapay zekâ kısa süre çağrılmaz |
| Önbellek | `kota.js` | 6 saat | Aynı cümle yeniden sorulmaz |
| Modeller | `yz.js` → `MODELLER` | Gemma 4 26B, yedek Llama 3.3 70B | |

`vars` değişikliği yeni yayınla etkin olur. API anahtarı yoktur; sitede ve APK'da gizli bilgi bulunmaz.
Başka bir sağlayıcı eklemek için `anla(metin) → {komut, doldu, noron}` döndüren bir nesne yeterlidir.
