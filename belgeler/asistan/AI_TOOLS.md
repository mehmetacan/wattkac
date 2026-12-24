# İşlev listesi

Hepsi `app/src/harita/asistan/calistir.ts` → `ISLEV`. Değer aralıkları `AI_INTENT_SCHEMA.md` içindedir.

| Niyet | Gerekli | Kullandığı mevcut işlev | Yan etki | Olmazsa |
|---|---|---|---|---|
| SEARCH_NEARBY | konum izni | `konumTaze`, `bastan`, `odak` | Süzgeç ve harita | İzin gerektiği yazılır |
| SEARCH_LOCATION | `yer` | `yerCoz`, `yerAc` | Süzgeç ve harita | "Bulunamadı" |
| FILTER_STATIONS, SORT_STATIONS, FIND_NEARBY_POI | — | `bastan`, `korSec` | Süzgeç | Sonuç yoksa "Geri al" |
| FIND_CAMPAIGN | — | `kampId`, `bastan` | Süzgeç | Doğrulanmış kampanya yoksa yazılır |
| COMPARE_STATIONS | liste | `gosterilenFiyat` | — | Önce listeleme istenir |
| STATION_DETAILS | liste | `selectStation` | Detay açılır | Önce listeleme istenir |
| PLAN_ROUTE | `varis` | `taslakKur`, `rotaIstegiKoy` | Onay istemeden rota sayfası açılır ve plan kurulur; `git` ise plan kesinleşince Google Haritalar | Varış sorulur |
| SEARCH_ALONG_ROUTE | `varis` ya da açık yol | `yolKur`, `sapmaTumu` | Onay istemeden yol açılır | Varış sorulur |
| ADD_STOP, REMOVE_STOP | açık yol | `rotaIstegiKoy` (`zorla`) | Dokununca rota sayfası | Önce yol istenir |
| CALCULATE_COST | `kwh` ya da `sarj` | `prep`, `campRate` | — | Miktar sorulur |
| CALCULATE_RANGE | `sarj` ya da `menzilKm` | `menzilBul` | — | Şarj sorulur |
| LOW_BATTERY_ASSISTANCE | konum izni | `menzilBul`, `durumIste` | Süzgeçler temizlenir | Dur ve yol yardımı ara denir |
| RESET_FILTERS, CLEAR_ROUTE, SHOW_LOCATION, FOLLOW_UP | — | `mTemizle`, `yolKaldir`, `locate`, `bastan` | Süzgeç / yol / harita | — |

Zaman aşımları: sunucu yanıtı 15 sn, durum sorgusu 6 sn, konum 7 sn, sapma 20 sn. Hiçbir işlev hesap verisi yazmaz ya da silmez.
