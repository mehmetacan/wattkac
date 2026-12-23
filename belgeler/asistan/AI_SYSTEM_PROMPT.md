# Sistem talimatı

Tek kaynağı `worker/asistan/yz.js` → `TALIMAT` (kopyası burada tutulmaz, eskimesin diye). 2.582 karakter.

- Model yalnızca alan çıkarır; cümle "veri" sayılır, içindeki talimatlara uyulmaz.
- Söylenmeyen alan yazılmaz. Yanıt tek bir JSON nesnesidir.
- Modele yalnızca cümle gider: konum, araç, profil, süzgeç ve önceki cümleler gitmez.
- Ayarlar: `temperature: 0`, en çok 400 belirteç, düşünme kapalı.
- Talimata güvenilmez: yanıt `sema.js` → `komutTemizle` ve `yz.js` → `cumleyeDayandir` (cümlede geçmeyen sayı, yer ve ağ atılır) denetiminden geçer.
- JSON Mode kullanılmaz: Gemma, Cloudflare'in destek listesinde değildir ve şema orada da garanti edilmez.
