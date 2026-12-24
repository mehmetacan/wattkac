# Komut şeması (`worker/asistan/sema.js`)

Aralık dışı ya da tanınmayan değer kırpılmaz, atılır.

| Alan | Değer |
|---|---|
| `niyet` | 21 değerden biri (`NIYETLER`); tanınmazsa komut çalışmaz |
| `baslangic`, `varis`, `yer` | metin, en çok 80 karakter |
| `sarj`, `varisSarj` / `hedefSarj` | 0–100 / 1–100 |
| `menzilKm` · `kwh` | 1–1500 · 1–250 |
| `guc` | `{enAz, enCok}` 3–1000 kW; `dahil:false` "üzeri", `true` "ve üzeri" |
| `akim` | `ac`, `dc`, `hpc` |
| `ag`, `agHaric`, `agTercih` | tarifesi bilinen ağlar: yalnızca / hariç / mümkünse |
| `agEkle`, `musait`, `kampanya` | doğru / yanlış |
| `yakinKm` · `sapmaKm` · `sapmaDk` | 1–300 · 1–50 · 1–120 |
| `cevre`, `birDurakta`, `herDurakta` | bilinen yer ve zincirler |
| `banka` · `sira` · `tercih` | bilinen değerler |
| `siraNo` | 1–40 ("ikinciyi" → 2) |
| `eksik` · `yapilamayan` | sorulacak alan · karşılanamayan istekler (en çok 4) |

Kesin koşul ile tercih ayrıdır: "Trugo olsun" `ag`, "mümkünse Trugo" `agTercih`. "Yaklaşık 50 km" 60 km'ye genişletilir, "en fazla 50 km" genişletilmez.

Yanıt: `{ok, komut, kaynak, soru?, yazi?}` ya da `{ok:false, hata, ileti}`. `kaynak`: `yerel`, `yz`, `onbellek`, `yedek`.
Eski istemci `{metin}` gönderir ve önceki `{ok, istek}` biçimini alır.

## Yapılacak iş (`git`, `tek`)

- `git: true` — sonuç bulununca Google Haritalar açılır. Yalnızca yerel motor cümleden okur (`worker/asistan/eylem.js`); yapay zekânın yanıtından alınmaz. Adres tarayıcıda gerçek istasyonun ya da planın koordinatlarından kurulur.
- `tek: true` — liste değil, en uygun tek istasyon haritada açılır ("en yakın istasyonu göster").
