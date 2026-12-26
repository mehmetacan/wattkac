import { expect, test, type Page } from "@playwright/test"
import { TOGG, durumYanitla, haritaAc, haritalariYakala, plan, profilAraci } from "./yardimci"

// Asistan uçtan uca: cümle → gerçek yerel komut motoru (test sunucusunda, yapay zekâsız) → harita. Dış hizmete gidilmez.

async function ac(page: Page, arac = true) {
  await page.route("**/api/asistan", r =>
    r.request().method() === "GET" ? r.fulfill({ json: { ok: true, acik: true } }) : r.continue(),
  )
  await page.route(/electroop/, r => r.abort())
  if (arac)
    await page.addInitScript(p => localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)), {
      v: 1,
      araclar: [profilAraci(TOGG)],
    })
  await haritaAc(page)
  return page.getByRole("dialog", { name: "Asistan" })
}
type Pencere = Awaited<ReturnType<typeof ac>>

async function soyle(d: Pencere, cumle: string) {
  // Sonuç haritada açılınca pencere kapanır: sıradaki komut için yeniden açılır
  if (!(await d.and(d.page().locator("[open]")).count()))
    await d.page().getByRole("button", { name: "Asistan: ne istediğini söyle" }).click()
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill(cumle)
  await d.getByRole("button", { name: "Gönder" }).click()
  // Yanıt gelene dek düğmede "Anlamaya çalışıyorum…" yazar
  await expect(d.getByRole("button", { name: /Anlamaya/ })).toHaveCount(0)
}
/** Haritadaki iletide yazan istasyon sayısı; pencere kapanmış, liste açılmış olmalı. */
async function sayi(d: Pencere) {
  await expect(d).toBeHidden()
  const y = d.page().locator("#mapmsg")
  await expect(y).toContainText(/\d+ istasyon var/)
  return Number((/([\d.]+) istasyon var/.exec(await y.innerText())?.[1] ?? "").replaceAll(".", ""))
}
const cip = (page: Page) => page.getByRole("button", { name: /^Asistan koşulları:/ })
const satirlar = (page: Page) => page.locator("#v-harita .stn")

test("yakın arama ve süzme: liste haritada açılır, sayı ve çip birbirini tutar", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "yakınımdaki DC istasyonlar")
  const hepsi = await sayi(d)
  expect(hepsi).toBeGreaterThan(0)
  await expect(satirlar(page).first()).toBeInViewport()
  await soyle(d, "150 kW ve üzeri olsun, Trugo olmasın")
  await expect(cip(page)).toContainText("150 kW ve üstü · Trugo hariç")
  const az = await sayi(d)
  expect(az).toBeLessThanOrEqual(hepsi)
  for (const t of await satirlar(page).allInnerTexts()) {
    expect(t).not.toMatch(/trugo/i)
    expect(Number(/(\d+) kW/.exec(t)?.[1])).toBeGreaterThanOrEqual(150)
  }
  await expect(page.locator("#sh-h")).toContainText(`${az} istasyon`)
  await page.getByRole("button", { name: "Asistan koşullarını kaldır" }).click()
  await expect(cip(page)).toHaveCount(0)
})

// DC elektrik türüdür; haritadaki DC (120 kW altı) ve DC+ düğmeleri söylenen güce göre seçilir
for (const [cumle, dc, hpc, enAz, enCok] of [
  ["DC göster", true, true, 0, 999],
  ["50 kW DC", true, false, 50, 119],
  ["120 kW altı DC", true, false, 0, 119],
  ["150 kW üzeri DC", false, true, 151, 999],
  ["100–200 kW DC", true, true, 100, 200],
  ["150–250 kW DC", false, true, 150, 250],
] as const)
  test(`DC sınıfı ve gücü: ${cumle}`, async ({ page }) => {
    const d = await ac(page, false)
    await soyle(d, `yakınımda ${cumle}`)
    expect(await sayi(d)).toBeGreaterThan(0)
    const dugme = (ad: string) => page.getByRole("button", { name: ad, exact: true })
    await expect(dugme("DC: hızlı şarj (120 kW altı)")).toHaveAttribute("aria-pressed", String(dc))
    await expect(dugme("Çok hızlı DC: 120 kW ve üzeri")).toHaveAttribute("aria-pressed", String(hpc))
    for (const t of await satirlar(page).allInnerTexts()) {
      const kw = Number(/DC · (\d+) kW/.exec(t)?.[1])
      expect(kw).toBeGreaterThanOrEqual(enAz)
      expect(kw).toBeLessThanOrEqual(enCok)
    }
  })

test("yalnızca güç değişince DC sınıfı da değişir", async ({ page }) => {
  const d = await ac(page, false)
  await soyle(d, "yakınımda 150 kW üzeri DC")
  await sayi(d)
  await soyle(d, "100 kW altı olsun")
  await expect(cip(page)).toContainText("100 kW altı")
  expect(await sayi(d)).toBeGreaterThan(0)
})

test("en yakın istasyonu göster: tek istasyon haritada açılır, siteden çıkılmaz", async ({ page }) => {
  const acilan = await haritalariYakala(page)
  const d = await ac(page, false)
  await soyle(d, "en yakın istasyonu göster")
  await expect(d).toBeHidden()
  await expect(page.locator(".dhead")).toBeVisible()
  expect(await acilan()).toEqual([])
})

test("karta göre en uygun: tek istasyon açılır, fiyatı ve nedeni yazılır; kart yoksa söylenir", async ({ page }) => {
  const d = await ac(page, false)
  await soyle(d, "profilimdeki karta göre bana en uygun istasyonu bul")
  await expect(d).toBeHidden()
  await expect(page.locator(".dhead")).toBeVisible()
  await expect(page.locator("#mapmsg")).toContainText(
    / km: [\d,]+ TL\/kWh.*Profilinde kart ya da uygulama seçili değil/,
  )
})

test("açıklama bilgi düğmesinin arkasında; düğme arama kutusu ile profil arasında", async ({ page }) => {
  const d = await ac(page, false)
  const dugme = page.getByRole("button", { name: "Asistan: ne istediğini söyle" })
  const sol = async (l: typeof dugme) => (await l.boundingBox())?.x ?? NaN
  expect(await sol(dugme)).toBeGreaterThan(await sol(page.getByRole("search")))
  expect(await sol(dugme)).toBeLessThan(await sol(page.locator(".mtop .pfl")))
  await dugme.click()
  const yazi = d.getByText(/Cümlen sunucumuzda anlaşılır/)
  await expect(yazi).toBeHidden()
  await d.getByRole("button", { name: "Bilgi" }).click()
  await expect(yazi).toBeVisible()
})

for (const [cumle, ag] of [
  ["en yakın DC istasyon konumuna git", null],
  ["en yakın Trugo'ya git", /trugo/i],
  ["yakınımdaki en ucuz istasyona git", null],
] as const)
  test(`Google Haritalar açılır: ${cumle}`, async ({ page }) => {
    const acilan = await haritalariYakala(page)
    const d = await ac(page, false)
    await soyle(d, cumle)
    await expect.poll(() => acilan().then(l => l.length)).toBe(1)
    // Adres, haritada açılan istasyonun kendi yol tarifi bağlantısıyla aynıdır
    const [url] = await acilan()
    expect(url).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=3\d\.\d+,\d+\.\d+$/)
    await expect(d).toBeHidden()
    await expect(page.locator(".dhead")).toBeVisible()
    if (ag) await expect(page.locator(".dhead")).toContainText(ag)
  })

test("git: söylenen sıradaki istasyon; müsait olduğu bilinmiyorsa yola çıkarılmaz", async ({ page }) => {
  await durumYanitla(page, "bilinmiyor")
  const acilan = await haritalariYakala(page)
  const d = await ac(page, false)
  await soyle(d, "en yakın müsait istasyona git")
  await expect(page.locator("#mapmsg")).toContainText("müsait olduğu bilinen istasyon yok")
  expect(await acilan()).toEqual([])
  await soyle(d, "yakınımdaki istasyonlar")
  const ikinci = await satirlar(page).nth(1).innerText()
  await soyle(d, "ikincisine git")
  await expect.poll(() => acilan().then(l => l.length)).toBe(1)
  // Açılan istasyonun adı ve uzaklığı listedeki ikinci satırla aynıdır
  await expect(page.locator(".dhead")).toBeVisible()
  const baslik = (await page.locator(".dhead").innerText()).split("\n").filter(x => x.trim())
  for (const x of baslik) expect(ikinci).toContain(x.trim())
})

test("takip: geri alınca önceki süzgeçler, temizleyince hiçbiri kalmaz", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "yakınımdaki istasyonlar")
  const ilk = await sayi(d)
  await soyle(d, "sadece 180 kW üzeri")
  await expect(cip(page)).toBeVisible()
  await soyle(d, "geri al")
  await expect(page.locator("#mapmsg")).toContainText("Önceki süzgeçlere dönüldü")
  expect(await sayi(d)).toBe(ilk)
  await soyle(d, "sadece 180 kW üzeri")
  await soyle(d, "filtreleri temizle")
  await expect(page.locator("#mapmsg")).toContainText("Bütün filtreler kaldırıldı.")
  await expect(cip(page)).toHaveCount(0)
})

test("yol üstü: süzgeç eklenir, durak eklenip çıkarılır ve plana geçer", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "İstanbul'a gidiyorum, şarjım %60, Trugo olmasın")
  await expect(page.getByRole("button", { name: /^Yol üstü: İstanbul, [1-9]/ })).toBeVisible()
  await expect(cip(page)).toContainText("Trugo hariç")
  await soyle(d, "yol üstündeki hızlı şarjlar")
  await expect(page.locator("#mapmsg")).toContainText(/Yol üstünde [1-9]\d* istasyon var/)
  await soyle(d, "ikinciyi rotama ekle")
  await expect(d.getByText(/durak olarak eklendi \(1 durak\)/)).toBeVisible()
  await soyle(d, "son eklediğini kaldır")
  await expect(d.getByText(/0 eklenen durak kaldı/)).toBeVisible()
  await soyle(d, "birinciyi rotama ekle")
  await d.getByRole("link", { name: "Rotayı planla" }).click()
  // Söylenen şarjla çıkılır; eklenen durak planda kullanıcının değişikliği sayılır
  await expect(plan(page).getByText(/^Çıkış .* · %60 şarj/)).toBeVisible()
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(plan(page).getByRole("button", { name: "Önerilen duraklara dön" })).toBeVisible()
})

test("yol üstü listesi: söylenen yolda açılır, yemek yeri gerçek süzgeçtir", async ({ page }) => {
  const d = await ac(page, false)
  await soyle(d, "İstanbul yolu üzerindeki istasyonları göster")
  const yol = page.getByRole("button", { name: /^Yol üstü: İstanbul, [1-9]/ })
  await expect(yol).toBeVisible()
  await expect(d).toBeHidden()
  const say = async () => Number(/(\d+) istasyon/.exec((await yol.getAttribute("aria-label")) ?? "")?.[1])
  // Sapmalar hesaplandıkça sayı artar: durulan sayı okunur
  const durulan = async () => {
    let n = 0
    await expect(async () => {
      n = await say()
      await page.waitForTimeout(1200)
      expect(await say()).toBe(n)
    }).toPass()
    return n
  }
  const hepsi = await durulan()
  await soyle(d, "İstanbul yolunda yemek yiyebileceğim istasyonlar")
  await expect(d).toBeHidden()
  const yemek = page.getByRole("button", { name: /^Yakınında: Restoran/ })
  await expect(yemek).toBeVisible()
  const yemekli = await durulan()
  expect(yemekli).toBeGreaterThan(0)
  expect(yemekli).toBeLessThan(hepsi)
  expect(page.url()).toContain("/harita/")
  // Listedeki Restoran düğmesi de basılıdır ve her satırda yakınında restoran vardır
  await yemek.click()
  await expect(
    page.getByRole("group", { name: "Yakınında" }).getByRole("button", { name: /Restoran/ }),
  ).toHaveAttribute("aria-pressed", "true")
  for (const t of await page.locator("#v-harita .stn").allInnerTexts()) expect(t).toContain("🍲")
  await page.getByRole("button", { name: "Yakınında filtresini kaldır" }).click()
  expect(await durulan()).toBe(hepsi)
})

test("yerdeki istasyonlar: neye göre arandığı haritada yazar", async ({ page }) => {
  const d = await ac(page, false)
  await soyle(d, "Isparta'daki istasyonlar")
  await expect(page.locator("#mapmsg")).toContainText(/Isparta çevresinde: Haritada [1-9]\d* istasyon var/)
  // Harita oraya varmadan süzülürse bulunulan yerin (84 km ötedeki) istasyonları gelirdi
  for (const t of await satirlar(page).allInnerTexts()) {
    const m = /([\d,.]+) (k?m)\b/.exec(t)
    expect(Number(m?.[1].replace(",", ".")) / (m?.[2] === "m" ? 1000 : 1)).toBeLessThan(20)
  }
})

test("rota: istenmeyen ağ ve güç koşulu plana geçer", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "İstanbul'a rota planla, şarjım %60, Trugo ve ZES olmasın")
  await expect(page.getByText("Duraklar: Trugo, ZES hariç.")).toBeVisible()
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  for (const t of await plan(page).locator("[data-durak]").allInnerTexts()) expect(t).not.toMatch(/trugo|\bzes\b/i)
})

for (const [cumle, not, enAz, enCok] of [
  ["50 kW DC ile", "Duraklar: DC (120 kW altı) · 50 kW ve üstü. En düşük istasyon gücü bu plan için 50 kW.", 50, 119],
  ["DC+ ile", "Duraklar: DC+ (120 kW ve üstü).", 120, 999],
  ["150–250 kW DC ile", "Duraklar: DC+ (120 kW ve üstü) · 150 kW ve üstü · en fazla 250 kW.", 150, 250],
] as const)
  test(`rota: DC/DC+ ayrımı duraklara uygulanır: ${cumle}`, async ({ page }) => {
    const d = await ac(page)
    await soyle(d, `İstanbul'a ${cumle} rota planla, şarjım %60`)
    await expect(plan(page).getByText(not)).toBeVisible()
    const durak = plan(page).locator("[data-durak]")
    await expect(durak.first()).toBeVisible()
    await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
    // Güç, durağa dokununca açılan bölümde yazar
    const gucuUyar = async (l: typeof durak) => {
      await l.getByRole("button").first().click()
      const y = l.getByText(/km · DC \d+ kW/)
      await expect(y).toBeVisible()
      const kw = Number(/DC (\d+) kW/.exec(await y.innerText())?.[1])
      expect(kw).toBeGreaterThanOrEqual(enAz)
      expect(kw).toBeLessThanOrEqual(enCok)
    }
    await gucuUyar(durak.first())
    await gucuUyar(durak.last())
    // Kayıtlı tercih değişmez
    expect(await page.evaluate(() => Object.values(localStorage).find(v => /"guc":/.test(v)))).toContain('"guc":100')
  })

test("şarj bitiyor: istasyon ve bilinmeyen müsaitlik açıkça yazılır", async ({ page }) => {
  await durumYanitla(page, "bilinmiyor")
  const d = await ac(page)
  await soyle(d, "şarjım bitiyor yüzde 8 kaldı")
  await expect(page.locator("#mapmsg")).toContainText(/En yakını .*Müsait olduğu bilinmiyor/)
  await expect(page.locator(".dhead")).toBeVisible()
  await soyle(d, "1 km menzilim kaldı şarjım bitiyor")
  await expect(d.getByText(/varabileceğin istasyon yok\. Güvenli bir yerde dur ve yol yardımını ara/)).toBeVisible()
})

test("müsait olanlar: bilinmeyen müsait sayılmaz", async ({ page }) => {
  await durumYanitla(page, "bilinmiyor")
  const d = await ac(page)
  await soyle(d, "yakınımdaki müsait istasyonlar")
  await expect(page.locator("#mapmsg")).toContainText(/müsait olduğu bilinen istasyon yok/)
})

test("maliyet, menzil ve karşılaştırma; eksik bilgi sorulur", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "yakınımdaki DC istasyonlar")
  await sayi(d)
  await soyle(d, "40 kWh kaç TL tutar")
  await expect(d.getByText(/40 kWh:.*TL|fiyatını bilmiyorum/)).toBeVisible()
  await soyle(d, "şarjım yüzde 40 kaç km giderim")
  await expect(d.getByText(/^Yaklaşık \d+ km\..*garanti değildir/)).toBeVisible()
  await soyle(d, "yakınımdaki DC istasyonlar")
  await soyle(d, "bunları karşılaştır")
  await expect(d.getByText(/En yakın: .*En ucuz: .*En güçlü:/)).toBeVisible()
  await soyle(d, "kaç km giderim")
  await expect(d.getByRole("alert")).toContainText("yüzde kaç")
})

for (const [cumle, ag] of [
  ["ZES DC'de 40 kWh kaç TL", "ZES"],
  ["Trugo 40 kWh kaç TL", "Trugo"],
] as const)
  test(`maliyet söylenen ağdan hesaplanır: ${cumle}`, async ({ page }) => {
    const d = await ac(page)
    await soyle(d, cumle)
    await expect(d.locator(".as-yanit p")).toContainText(new RegExp(`^${ag}, 40 kWh:.* TL`))
    await expect(d.locator(".stn")).toContainText(ag)
  })

for (const [cumle, adres] of [
  ["Kampanyaları aç", /\/kampanya\/$/],
  ["Profilime git", /\/profil\/$/],
] as const)
  test(`sayfa açılır: ${cumle}`, async ({ page }) => {
    const acilan = await haritalariYakala(page)
    const d = await ac(page)
    await soyle(d, cumle)
    await expect(page).toHaveURL(adres)
    await expect(d).toBeHidden()
    expect(await acilan()).toEqual([])
  })

test("en yakın dolu ise atlanır ve yazılır", async ({ page }) => {
  await durumYanitla(page, "sarj")
  const d = await ac(page, false)
  await soyle(d, "en yakın istasyonu göster")
  await expect(d).toBeHidden()
  await expect(page.locator("#mapmsg")).toContainText(/dolu ya da arızalı, atlandı/)
  await expect(page.locator(".dhead")).toBeVisible()
})

/** Cümlenin rota planı; araç kayıtlı olduğundan kendiliğinden kurulur. */
async function planlat(page: Page, cumle: string) {
  const d = await ac(page)
  await soyle(d, cumle)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible({ timeout: 20_000 })
}

test("Afyon'da yemek molası: ara durak formda, yolda ve durakta", async ({ page }) => {
  const yollar: string[] = []
  page.on("request", r => {
    if (r.url().includes("/api/rota")) yollar.push(decodeURIComponent(r.url()))
  })
  await planlat(
    page,
    "Antalya'dan Ankara'ya %65 şarjla gideceğim. Afyon'da yemek yiyebileceğim bir şarj molası planla.",
  )
  await expect(plan(page).getByRole("button", { name: /^Şarj molası: Afyonkarahisar/ })).toBeVisible()
  await expect(plan(page).getByRole("button", { name: /^Bu molada: Restoran/ })).toBeVisible()
  await expect(plan(page)).not.toContainText("Bunu yapamıyorum")
  expect(yollar.some(u => /38\.7\d*,30\.5/.test(u))).toBe(true)
  await page.getByRole("button", { name: "Düzenle" }).click()
  await expect(page.getByRole("button", { name: /^Ara durak Afyonkarahisar/ })).toBeVisible()
})

test("ara durak eklenir; söylenen iki yüzde doğru yere gider", async ({ page }) => {
  await planlat(
    page,
    "Antalya'dan Ankara'ya giderken Afyonkarahisar'ı ara durak ekle. Şarjım %80, varışta en az %25 kalsın.",
  )
  await expect(plan(page).getByText(/^Çıkış .* · %80 şarj/)).toBeVisible()
  await page.getByRole("button", { name: "Düzenle" }).click()
  await expect(page.getByRole("button", { name: /^Nereden\? Antalya/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Ara durak Afyonkarahisar/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Nereye\? Ankara/ })).toBeVisible()
})

test("hız ve sapma yalnızca bu plana uygulanır, kayıtlı tercih değişmez", async ({ page }) => {
  await planlat(page, "Antalya'dan Ankara'ya 120 km hızla git, en fazla 5 km sapayım, istasyona en az %20 ile varayım")
  await page.getByRole("button", { name: "Tercihler" }).first().click()
  const t = page.getByRole("dialog", { name: "Tercihler" })
  await expect(t.getByRole("group", { name: /Otoyolda hızım/ }).getByText("120", { exact: true })).toBeVisible()
  await expect(t.getByRole("radio", { name: "120", exact: true })).toBeChecked()
  await expect(t.getByRole("radio", { name: "5 km", exact: true })).toBeChecked()
  const kayit = await page.evaluate(() => localStorage.getItem("wk.rota.ayar") ?? "")
  expect(JSON.parse(kayit)).toMatchObject({ hz: 130, sap: 1, si: 15, sx: 30 })
})

test("söylenen başlangıçtan yol üstü listesi: 3 km sınırı yuvarlanmaz, tercih olarak kaydedilmez", async ({ page }) => {
  const d = await ac(page)
  await soyle(
    d,
    "Antalya'dan Ankara'ya yol üstü istasyonları göster, yoldan en fazla 3 km sapayım, sadece kafesi olan 150 kW ve üstü DC olsun.",
  )
  await expect(d).toBeHidden()
  await expect(page).toHaveURL(/\/harita\/$/)
  await expect(page.getByText(/Antalya – Ankara yolu/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/sapma en fazla 3 km/)).toBeVisible()
  await expect(page.getByRole("button", { name: /^Yakınında: Kafe/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /150 kW/ }).first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem("wk.sapma"))).toBeNull()
})

test("kart ve uygulama seçili değilken: indirim süzgeci açılmaz, eksik söylenir", async ({ page }) => {
  await durumYanitla(page, "bos")
  const d = await ac(page)
  await soyle(d, "Kartlarıma ve şarj uygulamalarıma göre bana en uygun istasyonu bul.")
  await expect(d).toBeHidden()
  await expect(page.locator("#mapmsg")).toContainText("Profilinde kart ya da uygulama seçili değil")
  await expect(page.locator(".dhead")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Kampanya filtresi/ })).toHaveCount(0)
})

test("istasyon satırı detayı açar; anlaşılmayan cümle silinmez", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "bana bir fıkra anlat")
  await expect(d.getByRole("alert")).not.toBeEmpty()
  await expect(d.getByRole("textbox")).toHaveValue("bana bir fıkra anlat")
  await soyle(d, "yakınımdaki istasyonlar")
  await soyle(d, "bunları karşılaştır")
  await d.locator(".stn").first().click()
  await expect(d).toBeHidden()
  await expect(page.locator(".dhead")).toBeVisible()
})

test("pencere kapandıktan sonra gelen yanıt haritayı değiştirmez", async ({ page }) => {
  const d = await ac(page)
  const kapi = Promise.withResolvers<void>()
  await page.route("**/api/asistan", async r => {
    await kapi.promise
    await r.continue()
  })
  await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).click()
  await d.getByRole("textbox").fill("sadece Trugo olmasın")
  await d.getByRole("button", { name: "Gönder" }).click()
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  const yanit = page.waitForResponse("**/api/asistan")
  kapi.resolve()
  await yanit
  await page.waitForTimeout(500)
  await expect(cip(page)).toHaveCount(0)
})
