# Gemini'ye verilecek promptlar

Köşeli parantezli yerleri doldur. Promptlar, Gemini depo klasöründe açıkken kullanılır.

## 1. İlk kurulum (bir kez)

```
Bu klasör @wattkac Instagram sayfasının deposu. Önce GEMINI.md, CLAUDE.md ve tools/gonderi/TASARIM.md dosyalarını baştan sona oku. tools/gonderi/referans klasöründeki görselleri aç ve tasarımı incele.

Sonra ortamı hazırla ve denetle:
1. node, python ve git kurulu mu bak. Eksik varsa bana söyle, kendin kurma.
2. Depo kökünde şunu çalıştır: npm install --no-save playwright && npx playwright install chromium
3. Şunu çalıştır: node tools/gonderi/uret.mjs tools/gonderi/ornek.json --taslak
4. Çıkan media/2026-12-26-ornek/otowatt/post.jpg görselini tools/gonderi/referans/1-otowatt-post.jpg ile karşılaştır; aynı olmalı. Sonra media/2026-12-26-ornek klasörünü sil.
5. git push yetkimin olduğunu "git push --dry-run" ile dene.

Hiçbir şeyi commit etme. Bitince bana şunları yaz: her adımın sonucu, uyacağın en önemli 5 kural, asla yapmayacağın 3 şey.
```

## 2. Günlük kampanya takibi

```
Günlük kampanya takibini yap. GEMINI.md, CLAUDE.md ve tools/otomatik/GOREV.md (A ve B bölümleri) kurallarına uy.

1. git pull --rebase
2. data/kampanyalar.json içinde süresi dolan kampanyaları çıkar.
3. Bugün ve önümüzdeki 3 günde bitecek kampanyaların resmi sayfasını aç: uzatılmış mı bak.
4. "kontrol": true olanları resmi sitede ve kurumun resmi Instagram hesabında yeniden ara.
5. data/kesif.json'daki listeler ve aramalar ile yeni kampanya ara. data/ig_adaylar.json'da durumu "yeni" olanları incele.
6. Yeni ve doğrulanmış her kampanyayı veriye ekle, gönderisini GEMINI.md 3. bölüme göre hazırla ve kuyruğa koy.
7. son_kontrol tarihini bugün yap, veri_kontrol.py çalıştır, commit ve push et.

Yalnızca resmi sayfada ya da kurumun resmi Instagram duyurusunda gözünle gördüğünü yaz. Açamadığın sayfayı tahminle geçme, raporda listele.
Rapor: eklenenler, çıkarılanlar, uzatılanlar, onay bekleyen gönderiler ve saatleri, doğrulayamadıkların.
```

## 3. Yeni kampanya gördüm (ekran görüntüsüyle)

```
Yeni bir kampanya gördüm: [kurum adı ve kampanya, ya da ekli ekran görüntüsü / bağlantı]
Uygulamadan kontrol ettim mi: [evet, uygulamada gördüm / hayır]
Ek bilgi: [varsa tarih, koşul]

GEMINI.md'ye göre:
1. git pull yap, kampanya veride ya da kuyrukta zaten var mı bak.
2. Resmi kaynağını bul ve doğrula. Ekran görüntüsündeki tarih ve fiyatla karşılaştır; fark varsa dur ve bana sor.
3. Liste fiyatını site/tarifeler.json'dan al, indirimli fiyatı ve 50 kWh örneğini hesapla.
4. Kampanyayı siteye (data/kampanyalar.json) ekle.
5. Girdi JSON'unu yaz, --taslak ile görselleri üret, ikisini de aç ve referanslarla karşılaştır.
6. Sorun yoksa kuyruğa koy, veri_kontrol.py çalıştır, commit ve push et.

Tasarıma dokunma: uret.mjs'i değiştirme, HTML yazma, yapay zekâ görseli üretme.
Bitince iki görselin yolunu, fiyat tablosunu, kaynağını ve planlanan saatleri yaz. Onayı ben panelden vereceğim.
```

## 4. Onay bekleyen gönderide düzeltme

```
[grup adı, ör. 2027-01-05-zes] gönderisinde şunu düzelt: [düzeltme]
git pull yap, tools/gonderi/girdi içindeki girdi dosyasını düzelt, --taslak ile üret, görseli aç ve kontrol et, sonra kuyruğa yaz ve push et.
Gönderi onaylanmış ya da paylaşılmışsa hiçbir şeyi değiştirme, bana söyle.
Yeni bir kampanyaysa ya da fiyat/tarih değişiyorsa data/kampanyalar.json'daki kaydı da düzelt.
```

## 5. Gemini hata yaparsa

```
Dur, yeni bir şey yapma. git status ve git diff çıktısını göster. Yalnızca bu işte değiştirdiğin dosyaları listele ve her birini neden değiştirdiğini yaz. Commit etme.
```

## 6. Yalnızca Gemini sohbet uygulaması varsa (depoya erişemez)

Sohbet uygulaması görseli üretemez ve panele gönderemez; yalnızca metinleri hazırlar. `TASARIM.md`, `ornek.json` ve referans görselleri ekleyip şunu yaz:

```
Ekli TASARIM.md kurallarına ve ornek.json biçimine göre, ekli ekran görüntüsündeki kampanya için yalnızca girdi JSON'unu yaz. Görsel üretme. Kaynakta göremediğin tarih, fiyat ya da koşulu uydurma; emin olmadığın alanı JSON'dan sonra ayrıca listele.
Liste fiyatı: [ağın AC/DC liste fiyatı]
```

Çıkan JSON depoya erişimi olan Gemini'ye ya da Claude'a verilir.
