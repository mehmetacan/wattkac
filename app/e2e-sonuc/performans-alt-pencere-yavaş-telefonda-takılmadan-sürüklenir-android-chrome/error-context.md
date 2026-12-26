# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: performans.spec.ts >> alt pencere yavaş telefonda takılmadan sürüklenir
- Location: e2e\performans.spec.ts:71:1

# Error details

```
Error: expect(received).toBeLessThan(expected)

Expected: < 120
Received:   616.9000000953674
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - main [ref=e5]:
    - heading "Elektrikli araç şarj istasyonları haritası" [level=1] [ref=e6]
    - region "Harita" [ref=e7]:
      - application "Şarj istasyonları haritası" [ref=e8]:
        - generic:
          - generic:
            - generic "Otopriz · uygulama kampanyası · kart kampanyası" [ref=e9] [cursor=pointer]: Otopriz
            - generic "2 istasyon" [ref=e17] [cursor=pointer]: "2"
            - generic "ŞarjPlus" [ref=e21] [cursor=pointer]: Şarj+
            - generic "3 istasyon" [ref=e23] [cursor=pointer]: "3"
            - generic "ZES · kart kampanyası" [ref=e28] [cursor=pointer]: ZES
            - generic "Ovolt · kart kampanyası" [ref=e33] [cursor=pointer]: Ovolt
            - generic "2 istasyon" [ref=e38] [cursor=pointer]: "2"
            - generic "ŞarjPlus" [ref=e42] [cursor=pointer]: Şarj+
            - generic "Eşarj · kart kampanyası" [ref=e44] [cursor=pointer]: Eşarj
            - generic "2 istasyon" [ref=e49] [cursor=pointer]: "2"
            - generic "2 istasyon" [ref=e53] [cursor=pointer]: "2"
            - generic "2 istasyon" [ref=e57] [cursor=pointer]: "2"
            - generic "2 istasyon" [ref=e61] [cursor=pointer]: "2"
            - generic "Zeplin · uygulama kampanyası · kart kampanyası" [ref=e65] [cursor=pointer]: Zeplin
            - generic "2 istasyon" [ref=e73] [cursor=pointer]: "2"
            - generic "2 istasyon" [ref=e76] [cursor=pointer]: "2"
            - generic "BIG Station" [ref=e79] [cursor=pointer]: BIG
      - generic:
        - search [ref=e81]:
          - 'combobox "Yer ara: adres, işyeri, okul, hastane, il ya da ilçe" [ref=e84]'
          - button "Sesle ara" [ref=e85] [cursor=pointer]
        - link "Profilim" [ref=e88] [cursor=pointer]:
          - /url: /profil/
      - group "Hızlı filtreler" [ref=e92]:
        - button "Kart indirimi" [ref=e93] [cursor=pointer]
        - button "Uygulama indirimi" [ref=e96] [cursor=pointer]
        - 'button "Bana özel: profilinde seçtiğin ağlar" [ref=e99] [cursor=pointer]'
      - generic:
        - button "Konumuma git" [ref=e102] [cursor=pointer]
        - 'button "Yardım: bu ekranda ne var?" [ref=e105] [cursor=pointer]': "?"
        - group "Akım türü" [ref=e106]:
          - 'button "AC: normal şarj" [ref=e107] [cursor=pointer]':
            - generic [aria-hidden] [ref=e110]: AC
          - 'button "DC: hızlı şarj (120 kW altı)" [ref=e111] [cursor=pointer]':
            - generic [aria-hidden] [ref=e114]: DC
          - 'button "Çok hızlı DC: 120 kW ve üzeri" [ref=e115] [cursor=pointer]':
            - generic [aria-hidden] [ref=e118]: DC+
      - paragraph [ref=e119]:
        - text: ©
        - link "OpenStreetMap" [ref=e120] [cursor=pointer]:
          - /url: https://www.openstreetmap.org/copyright
        - text: ·
        - link "Open Charge Map" [ref=e121] [cursor=pointer]:
          - /url: https://openchargemap.org
        - text: · EPDK
      - generic [ref=e122]:
        - button "Listeyi aç veya kapat" [active] [ref=e123]:
          - generic [ref=e125]:
            - generic [ref=e126]: 18 istasyon · haritadaki alanda
            - generic [ref=e127]: Listele ↑
        - generic [ref=e128]:
          - generic [ref=e129]:
            - group "Akım türü" [ref=e130]:
              - 'button "AC: normal şarj" [ref=e131] [cursor=pointer]':
                - generic [aria-hidden] [ref=e132]: AC
              - 'button "DC: hızlı şarj (120 kW altı)" [ref=e133] [cursor=pointer]':
                - generic [aria-hidden] [ref=e134]: DC
              - 'button "Çok hızlı DC: 120 kW ve üzeri" [ref=e135] [cursor=pointer]':
                - generic [aria-hidden] [ref=e136]: DC+
            - group "Hızlı filtreler" [ref=e137]:
              - button "Kart indirimi" [ref=e138] [cursor=pointer]
              - button "Uygulama indirimi" [ref=e141] [cursor=pointer]
            - button "Uygulama seç" [ref=e144] [cursor=pointer]:
              - generic [ref=e145]: Uygulama
            - group "Yakınında" [ref=e146]:
              - 'button "Bana özel: profilinde seçtiğin ağlar" [ref=e147] [cursor=pointer]': Bana özel
              - button "Yakınında Market" [ref=e150] [cursor=pointer]: 🛒 Market
              - button "Yakınında Restoran" [ref=e151] [cursor=pointer]: 🍲 Restoran
              - button "Yakınında Kafe" [ref=e152] [cursor=pointer]: ☕ Kafe
              - button "Yakınında AVM" [ref=e153] [cursor=pointer]: 🏬 AVM
              - button "Yakınında Starbucks" [ref=e154] [cursor=pointer]: Starbucks
              - button "Yakınında Köfteci Yusuf" [ref=e156] [cursor=pointer]: Köfteci
              - button "Yakınında Akaryakıt istasyonu" [ref=e158] [cursor=pointer]: ⛽ Petrol
              - button "Yakınında Mescit" [ref=e159] [cursor=pointer]: 🕌 Mescit
              - button "Yakınında diğer restoran ve kafeler" [ref=e160] [cursor=pointer]: 🍽️ Diğer
            - button "18 istasyonu listele" [ref=e162] [cursor=pointer]
          - generic [ref=e163]:
            - option "En yakın" [selected]
            - option "En ucuz"
            - option "En güçlü"
            - option "En pahalı"
            - 'button "Anlık durum bilinmiyor Ovolt Kardeşler Petrol DC · 120 kW 6 banka kartı kampanyası 1 uygulama kampanyası Yakında: Akaryakıt istasyonu 1,3 km 14,49 TL/kWh" [ref=e164] [cursor=pointer]':
              - generic [ref=e165]:
                - generic [ref=e167]:
                  - img "Anlık durum bilinmiyor" [ref=e168]
                  - text: Ovolt
                - generic [ref=e169]: Kardeşler Petrol
                - generic [ref=e170]:
                  - generic [ref=e171]: DC · 120 kW
                  - generic "6 banka kartı kampanyası" [ref=e172]: "6"
                  - generic "1 uygulama kampanyası" [ref=e175]: "1"
                - 'img "Yakında: Akaryakıt istasyonu" [ref=e179]':
                  - generic [ref=e180]: ⛽
              - generic [ref=e181]:
                - generic [ref=e182]: 1,3 km
                - generic [ref=e184]:
                  - generic [ref=e185]: 14,49
                  - generic [ref=e186]: TL/kWh
            - button "Anlık durum bilinmiyor ZES Akça Volvo Antalya DC · 120 kW 5 banka kartı kampanyası 5 uygulama kampanyası 2,3 km 16,49 TL/kWh" [ref=e187] [cursor=pointer]:
              - generic [ref=e188]:
                - generic [ref=e190]:
                  - img "Anlık durum bilinmiyor" [ref=e191]
                  - text: ZES
                - generic [ref=e192]: Akça Volvo Antalya
                - generic [ref=e193]:
                  - generic [ref=e194]: DC · 120 kW
                  - generic "5 banka kartı kampanyası" [ref=e195]: "5"
                  - generic "5 uygulama kampanyası" [ref=e198]: "5"
              - generic [ref=e201]:
                - generic [ref=e202]: 2,3 km
                - generic [ref=e204]:
                  - generic [ref=e205]: 16,49
                  - generic [ref=e206]: TL/kWh
            - 'button "Anlık durum bilinmiyor Trugo Imecar Döşemealtı DC · 180 kW 7 banka kartı kampanyası 1 uygulama kampanyası Yakında: Kafe, Akaryakıt istasyonu 2,4 km 14,98 TL/kWh" [ref=e207] [cursor=pointer]':
              - generic [ref=e208]:
                - generic [ref=e210]:
                  - img "Anlık durum bilinmiyor" [ref=e211]
                  - text: Trugo
                - generic [ref=e212]: Imecar Döşemealtı
                - generic [ref=e213]:
                  - generic [ref=e214]: DC · 180 kW
                  - generic "7 banka kartı kampanyası" [ref=e215]: "7"
                  - generic "1 uygulama kampanyası" [ref=e218]: "1"
                - 'img "Yakında: Kafe, Akaryakıt istasyonu" [ref=e222]':
                  - generic [ref=e223]: ☕
                  - generic [ref=e224]: ⛽
              - generic [ref=e225]:
                - generic [ref=e226]: 2,4 km
                - generic [ref=e228]:
                  - generic [ref=e229]: 14,98
                  - generic [ref=e230]: TL/kWh
            - 'button "Anlık durum bilinmiyor CV Charging Go Petrol AC · 22 kW 3 banka kartı kampanyası Yakında: Akaryakıt istasyonu 2,4 km 9,99 TL/kWh" [ref=e231] [cursor=pointer]':
              - generic [ref=e232]:
                - generic [ref=e234]:
                  - img "Anlık durum bilinmiyor" [ref=e235]
                  - text: CV Charging
                - generic [ref=e236]: Go Petrol
                - generic [ref=e237]:
                  - generic [ref=e238]: AC · 22 kW
                  - generic "3 banka kartı kampanyası" [ref=e239]: "3"
                - 'img "Yakında: Akaryakıt istasyonu" [ref=e243]':
                  - generic [ref=e244]: ⛽
              - generic [ref=e245]:
                - generic [ref=e246]: 2,4 km
                - generic [ref=e248]:
                  - generic [ref=e249]: 9,99
                  - generic [ref=e250]: TL/kWh
            - 'button "Anlık durum bilinmiyor ŞarjPlus TR-07-008 Döşemealtı Otel AC · 22 kW 3 banka kartı kampanyası Yakında: Market, Mescit 2,7 km 9,90 TL/kWh" [ref=e251] [cursor=pointer]':
              - generic [ref=e252]:
                - generic [ref=e254]:
                  - img "Anlık durum bilinmiyor" [ref=e255]
                  - text: ŞarjPlus
                - generic [ref=e256]: TR-07-008 Döşemealtı Otel
                - generic [ref=e257]:
                  - generic [ref=e258]: AC · 22 kW
                  - generic "3 banka kartı kampanyası" [ref=e259]: "3"
                - 'img "Yakında: Market, Mescit" [ref=e263]':
                  - generic [ref=e264]: 🛒
                  - generic [ref=e265]: 🕌
              - generic [ref=e266]:
                - generic [ref=e267]: 2,7 km
                - generic [ref=e269]:
                  - generic [ref=e270]: 9,90
                  - generic [ref=e271]: TL/kWh
            - 'button "Anlık durum bilinmiyor WAT Mobilite Byln Elektronik Arçelik Bayi AC 8 banka kartı kampanyası 2 uygulama kampanyası Yakında: Market, Restoran, Kafe, Mescit 2,8 km 10,99 TL/kWh" [ref=e272] [cursor=pointer]':
              - generic [ref=e273]:
                - generic [ref=e275]:
                  - img "Anlık durum bilinmiyor" [ref=e276]
                  - text: WAT Mobilite
                - generic [ref=e277]: Byln Elektronik Arçelik Bayi
                - generic [ref=e278]:
                  - generic [ref=e279]: AC
                  - generic "8 banka kartı kampanyası" [ref=e280]: "8"
                  - generic "2 uygulama kampanyası" [ref=e283]: "2"
                - 'img "Yakında: Market, Restoran, Kafe, Mescit" [ref=e287]':
                  - generic [ref=e288]: 🛒
                  - generic [ref=e289]: 🍲
                  - generic [ref=e290]: ☕
                  - generic [ref=e291]: 🕌
              - generic [ref=e292]:
                - generic [ref=e293]: 2,8 km
                - generic [ref=e295]:
                  - generic [ref=e296]: 10,99
                  - generic [ref=e297]: TL/kWh
            - 'button "Anlık durum bilinmiyor ZES Döşemealtı Burger King&Popeyes DC · 60 kW 5 banka kartı kampanyası 5 uygulama kampanyası Yakında: Restoran, Kafe 3,3 km 16,49 TL/kWh" [ref=e298] [cursor=pointer]':
              - generic [ref=e299]:
                - generic [ref=e301]:
                  - img "Anlık durum bilinmiyor" [ref=e302]
                  - text: ZES
                - generic [ref=e303]: Döşemealtı Burger King&Popeyes
                - generic [ref=e304]:
                  - generic [ref=e305]: DC · 60 kW
                  - generic "5 banka kartı kampanyası" [ref=e306]: "5"
                  - generic "5 uygulama kampanyası" [ref=e309]: "5"
                - 'img "Yakında: Restoran, Kafe" [ref=e313]':
                  - generic [ref=e314]: 🍲
                  - generic [ref=e315]: ☕
              - generic [ref=e316]:
                - generic [ref=e317]: 3,3 km
                - generic [ref=e319]:
                  - generic [ref=e320]: 16,49
                  - generic [ref=e321]: TL/kWh
            - 'button "Anlık durum bilinmiyor Shell Recharge SHELL DÖŞEMEALTI DC · 180 kW 4 banka kartı kampanyası 1 uygulama kampanyası, saat bazlı Yakında: Market, Restoran, Kafe, Starbucks, Akaryakıt istasyonu 3,4 km 16,99 TL/kWh" [ref=e322] [cursor=pointer]':
              - generic [ref=e323]:
                - generic [ref=e325]:
                  - img "Anlık durum bilinmiyor" [ref=e326]
                  - text: Shell Recharge
                - generic [ref=e327]: SHELL DÖŞEMEALTI
                - generic [ref=e328]:
                  - generic [ref=e329]: DC · 180 kW
                  - generic "4 banka kartı kampanyası" [ref=e330]: "4"
                  - generic "1 uygulama kampanyası, saat bazlı" [ref=e333]: "1"
                - 'img "Yakında: Market, Restoran, Kafe, Starbucks, Akaryakıt istasyonu" [ref=e337]':
                  - generic [ref=e338]: 🛒
                  - generic [ref=e339]: 🍲
                  - generic [ref=e340]: ☕
                  - generic [ref=e342]: ⛽
              - generic [ref=e343]:
                - generic [ref=e344]: 3,4 km
                - generic [ref=e346]:
                  - generic [ref=e347]: 16,99
                  - generic [ref=e348]: TL/kWh
            - button "Anlık durum bilinmiyor Trugo Çersan Kuruyemiş DC · 120 kW 7 banka kartı kampanyası 1 uygulama kampanyası 3,5 km 14,98 TL/kWh" [ref=e349] [cursor=pointer]:
              - generic [ref=e350]:
                - generic [ref=e352]:
                  - img "Anlık durum bilinmiyor" [ref=e353]
                  - text: Trugo
                - generic [ref=e354]: Çersan Kuruyemiş
                - generic [ref=e355]:
                  - generic [ref=e356]: DC · 120 kW
                  - generic "7 banka kartı kampanyası" [ref=e357]: "7"
                  - generic "1 uygulama kampanyası" [ref=e360]: "1"
              - generic [ref=e363]:
                - generic [ref=e364]: 3,5 km
                - generic [ref=e366]:
                  - generic [ref=e367]: 14,98
                  - generic [ref=e368]: TL/kWh
            - 'button "Anlık durum bilinmiyor Trugo Shell Yeniköy DC · 180 kW 4 banka kartı kampanyası Yakında: Köfteci Yusuf, Akaryakıt istasyonu 3,7 km 14,98 TL/kWh" [ref=e369] [cursor=pointer]':
              - generic [ref=e370]:
                - generic [ref=e372]:
                  - img "Anlık durum bilinmiyor" [ref=e373]
                  - text: Trugo
                - generic [ref=e374]: Shell Yeniköy
                - generic [ref=e375]:
                  - generic [ref=e376]: DC · 180 kW
                  - generic "4 banka kartı kampanyası" [ref=e377]: "4"
                - 'img "Yakında: Köfteci Yusuf, Akaryakıt istasyonu" [ref=e381]':
                  - generic [ref=e383]: ⛽
              - generic [ref=e384]:
                - generic [ref=e385]: 3,7 km
                - generic [ref=e387]:
                  - generic [ref=e388]: 14,98
                  - generic [ref=e389]: TL/kWh
            - button "Anlık durum bilinmiyor CV Charging Hastalya Döşemealtı DC · 120 kW 3 banka kartı kampanyası 4,0 km 13,49 TL/kWh" [ref=e390] [cursor=pointer]:
              - generic [ref=e391]:
                - generic [ref=e393]:
                  - img "Anlık durum bilinmiyor" [ref=e394]
                  - text: CV Charging
                - generic [ref=e395]: Hastalya Döşemealtı
                - generic [ref=e396]:
                  - generic [ref=e397]: DC · 120 kW
                  - generic "3 banka kartı kampanyası" [ref=e398]: "3"
              - generic [ref=e401]:
                - generic [ref=e402]: 4,0 km
                - generic [ref=e404]:
                  - generic [ref=e405]: 13,49
                  - generic [ref=e406]: TL/kWh
            - button "Anlık durum bilinmiyor ZES Başaran Scania Döşemealtı Antalya AC · 22 kW 5 banka kartı kampanyası 5 uygulama kampanyası 4,2 km 10,99 TL/kWh" [ref=e407] [cursor=pointer]:
              - generic [ref=e408]:
                - generic [ref=e410]:
                  - img "Anlık durum bilinmiyor" [ref=e411]
                  - text: ZES
                - generic [ref=e412]: Başaran Scania Döşemealtı Antalya
                - generic [ref=e413]:
                  - generic [ref=e414]: AC · 22 kW
                  - generic "5 banka kartı kampanyası" [ref=e415]: "5"
                  - generic "5 uygulama kampanyası" [ref=e418]: "5"
              - generic [ref=e421]:
                - generic [ref=e422]: 4,2 km
                - generic [ref=e424]:
                  - generic [ref=e425]: 10,99
                  - generic [ref=e426]: TL/kWh
            - button "Anlık durum bilinmiyor ŞarjPlus TR-07-018 Aida Bilişim AC · 11 kW 3 banka kartı kampanyası 4,3 km 9,90 TL/kWh" [ref=e427] [cursor=pointer]:
              - generic [ref=e428]:
                - generic [ref=e430]:
                  - img "Anlık durum bilinmiyor" [ref=e431]
                  - text: ŞarjPlus
                - generic [ref=e432]: TR-07-018 Aida Bilişim
                - generic [ref=e433]:
                  - generic [ref=e434]: AC · 11 kW
                  - generic "3 banka kartı kampanyası" [ref=e435]: "3"
              - generic [ref=e438]:
                - generic [ref=e439]: 4,3 km
                - generic [ref=e441]:
                  - generic [ref=e442]: 9,90
                  - generic [ref=e443]: TL/kWh
            - button "Anlık durum bilinmiyor Eşarj Otopratik (Ekspres Lastik), Antalya AC/DC · 180 kW 7 banka kartı kampanyası 1 uygulama kampanyası 4,5 km 14,90 TL/kWh" [ref=e444] [cursor=pointer]:
              - generic [ref=e445]:
                - generic [ref=e447]:
                  - img "Anlık durum bilinmiyor" [ref=e448]
                  - text: Eşarj
                - generic [ref=e449]: Otopratik (Ekspres Lastik), Antalya
                - generic [ref=e450]:
                  - generic [ref=e451]: AC/DC · 180 kW
                  - generic "7 banka kartı kampanyası" [ref=e452]: "7"
                  - generic "1 uygulama kampanyası" [ref=e455]: "1"
              - generic [ref=e458]:
                - generic [ref=e459]: 4,5 km
                - generic [ref=e461]:
                  - generic [ref=e462]: 14,90
                  - generic [ref=e463]: TL/kWh
            - button "Anlık durum bilinmiyor Zeplin En ucuz Zeplin Antalya TJK İktisadi İşletme AC · 22 kW 6 banka kartı kampanyası 4,6 km 9,50 TL/kWh" [ref=e464] [cursor=pointer]:
              - generic [ref=e465]:
                - generic [ref=e467]:
                  - img "Anlık durum bilinmiyor" [ref=e468]
                  - text: Zeplin
                  - generic [ref=e469]: En ucuz
                - generic [ref=e470]: Zeplin Antalya TJK İktisadi İşletme
                - generic [ref=e471]:
                  - generic [ref=e472]: AC · 22 kW
                  - generic "6 banka kartı kampanyası" [ref=e473]: "6"
              - generic [ref=e476]:
                - generic [ref=e477]: 4,6 km
                - generic [ref=e479]:
                  - generic [ref=e480]: 9,50
                  - generic [ref=e481]: TL/kWh
            - button "Anlık durum bilinmiyor BIG Station AOSB Teknopark AC · 11 kW 3 banka kartı kampanyası 5,2 km 11,00 TL/kWh" [ref=e482] [cursor=pointer]:
              - generic [ref=e483]:
                - generic [ref=e485]:
                  - img "Anlık durum bilinmiyor" [ref=e486]
                  - text: BIG Station
                - generic [ref=e487]: AOSB Teknopark
                - generic [ref=e488]:
                  - generic [ref=e489]: AC · 11 kW
                  - generic "3 banka kartı kampanyası" [ref=e490]: "3"
              - generic [ref=e493]:
                - generic [ref=e494]: 5,2 km
                - generic [ref=e496]:
                  - generic [ref=e497]: 11,00
                  - generic [ref=e498]: TL/kWh
            - button "Anlık durum bilinmiyor CV Charging AOSB İdari Bina AC · 22 kW 3 banka kartı kampanyası 5,7 km 9,99 TL/kWh" [ref=e499] [cursor=pointer]:
              - generic [ref=e500]:
                - generic [ref=e502]:
                  - img "Anlık durum bilinmiyor" [ref=e503]
                  - text: CV Charging
                - generic [ref=e504]: AOSB İdari Bina
                - generic [ref=e505]:
                  - generic [ref=e506]: AC · 22 kW
                  - generic "3 banka kartı kampanyası" [ref=e507]: "3"
              - generic [ref=e510]:
                - generic [ref=e511]: 5,7 km
                - generic [ref=e513]:
                  - generic [ref=e514]: 9,99
                  - generic [ref=e515]: TL/kWh
            - button "Anlık durum bilinmiyor CV Charging AOSB VIB Hotel AC · 22 kW 3 banka kartı kampanyası 5,8 km 9,99 TL/kWh" [ref=e516] [cursor=pointer]:
              - generic [ref=e517]:
                - generic [ref=e519]:
                  - img "Anlık durum bilinmiyor" [ref=e520]
                  - text: CV Charging
                - generic [ref=e521]: AOSB VIB Hotel
                - generic [ref=e522]:
                  - generic [ref=e523]: AC · 22 kW
                  - generic "3 banka kartı kampanyası" [ref=e524]: "3"
              - generic [ref=e527]:
                - generic [ref=e528]: 5,8 km
                - generic [ref=e530]:
                  - generic [ref=e531]: 9,99
                  - generic [ref=e532]: TL/kWh
  - navigation "Bölümler" [ref=e533]:
    - link "Harita" [ref=e534] [cursor=pointer]:
      - /url: /harita/
    - link "Kampanyalar" [ref=e537] [cursor=pointer]:
      - /url: /kampanya/
```

# Test source

```ts
  1   | // Alt pencere performansı (harita ve rota planı): orta seviye bir telefonu taklit etmek için işlemci 4 kat yavaşlatılır,
  2   | // alt pencere tutamaktan defalarca sürüklenir ve uzun animasyon kareleri (Long Animation Frames) ölçülür.
  3   | import { expect, test, type Locator, type Page } from "@playwright/test"
  4   | import { yalnizcaBurada } from "./kosul"
  5   | import { plan, planla, profilliAc } from "./yardimci"
  6   | 
  7   | /** İşlemci yavaşlatma katı (Chrome DevTools'taki "4x slowdown"). */
  8   | const YAVASLATMA = 4
  9   | /** Sürükleme sırasında 50 ms'yi aşan karelerin en uzunu (yavaşlatılmış işlemcide). */
  10  | const EN_UZUN_KARE_MS = 120
  11  | /** Sürükleme sırasında 50 ms'yi aşan kare sayısı. */
  12  | const EN_COK_UZUN_KARE = 6
  13  | 
  14  | test.beforeEach(({ browserName, isMobile }) => {
  15  |   yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
  16  |   yalnizcaBurada(!isMobile, "yalnizcaTelefon")
  17  | })
  18  | 
  19  | const karoYok = (page: Page) => page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  20  | 
  21  | async function haritaAc(page: Page) {
  22  |   await karoYok(page)
  23  |   await page.addInitScript(() => {
  24  |     try {
  25  |       localStorage.setItem("wk.kurulum", "1")
  26  |     } catch {
  27  |       /* depolama kapalı */
  28  |     }
  29  |   })
  30  |   await page.goto("/harita/")
  31  |   await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  32  |   // Açılıştaki konum ve liste hesapları bitsin; ölçülen yalnızca sürükleme olsun
  33  |   await page.waitForTimeout(1500)
  34  | }
  35  | 
  36  | /** Ölçümü başlatır: bundan sonraki uzun animasyon karelerinin süreleri window.__kareler'e yazılır. */
  37  | const olcumBaslat = (page: Page) =>
  38  |   page.evaluate(() => {
  39  |     const l: number[] = []
  40  |     window.__kareler = l
  41  |     new PerformanceObserver(g => {
  42  |       for (const e of g.getEntries()) l.push(e.duration)
  43  |     }).observe({ type: "long-animation-frame" })
  44  |   })
  45  | const kareler = (page: Page) => page.evaluate(() => window.__kareler ?? [])
  46  | 
  47  | /** Tutamağı tutup verilen yüksekliğe sürükler (adım adım, parmak hareketi gibi). */
  48  | async function surukle(page: Page, hedefY: number, tutamak: Locator = page.locator("#handle")) {
  49  |   const b = await tutamak.boundingBox()
  50  |   if (!b) throw new Error("tutamak yok")
  51  |   await page.mouse.move(b.x + b.width / 2, b.y + 12)
  52  |   await page.mouse.down()
  53  |   await page.mouse.move(b.x + b.width / 2, hedefY, { steps: 20 })
  54  |   await page.mouse.up()
  55  |   await page.waitForTimeout(300)
  56  | }
  57  | 
  58  | async function yavaslat(page: Page) {
  59  |   const cdp = await page.context().newCDPSession(page)
  60  |   await cdp.send("Emulation.setCPUThrottlingRate", { rate: YAVASLATMA })
  61  |   await olcumBaslat(page)
  62  | }
  63  | 
  64  | async function karelerUygun(page: Page) {
  65  |   const l = await kareler(page)
  66  |   console.log(`uzun kareler (ms): ${l.map(Math.round).join(", ") || "yok"}`)
> 67  |   expect(Math.max(0, ...l)).toBeLessThan(EN_UZUN_KARE_MS)
      |                             ^ Error: expect(received).toBeLessThan(expected)
  68  |   expect(l.length).toBeLessThanOrEqual(EN_COK_UZUN_KARE)
  69  | }
  70  | 
  71  | test("alt pencere yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  72  |   await haritaAc(page)
  73  |   await yavaslat(page)
  74  |   const v = await page.locator("#v-harita").boundingBox()
  75  |   if (!v) throw new Error("harita yok")
  76  |   for (let i = 0; i < 3; i++) {
  77  |     await surukle(page, v.y + v.height * 0.2)
  78  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  79  |     await surukle(page, v.y + v.height * 0.5)
  80  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
  81  |     await surukle(page, v.y + v.height - 20)
  82  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  83  |   }
  84  |   await karelerUygun(page)
  85  | })
  86  | 
  87  | test("rota planı alt penceresi yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  88  |   await karoYok(page)
  89  |   await profilliAc(page)
  90  |   await planla(page)
  91  |   await page.waitForTimeout(1500)
  92  |   await yavaslat(page)
  93  |   const p = plan(page)
  94  |   const tutamak = p.getByRole("button", { name: /^Paneli (büyüt|küçült)$/ })
  95  |   const H = page.viewportSize()?.height ?? 0
  96  |   /** Panelin ekranda görünen yüksekliğinin ekrana oranı. */
  97  |   const oran = async () => (H - ((await p.boundingBox())?.y ?? H)) / H
  98  |   for (let i = 0; i < 3; i++) {
  99  |     await surukle(page, H * 0.1, tutamak)
  100 |     await expect.poll(oran).toBeGreaterThan(0.8)
  101 |     await surukle(page, H * 0.5, tutamak)
  102 |     await expect.poll(oran).toBeLessThan(0.6)
  103 |     await expect.poll(oran).toBeGreaterThan(0.35)
  104 |     await surukle(page, H - 20, tutamak)
  105 |     await expect.poll(oran).toBeLessThan(0.3)
  106 |   }
  107 |   await karelerUygun(page)
  108 | })
  109 | 
```