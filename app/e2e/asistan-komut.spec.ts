import { expect, test, type Page } from "@playwright/test"
import { TOGG, durumYanitla, haritaAc, plan, profilAraci } from "./yardimci"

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
  await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).click()
  return page.getByRole("dialog", { name: "Asistan" })
}
type Pencere = Awaited<ReturnType<typeof ac>>

async function soyle(d: Pencere, cumle: string) {
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill(cumle)
  await d.getByRole("button", { name: "Gönder" }).click()
  // Yanıt gelene dek düğmede "Anlamaya çalışıyorum…" yazar; onay ekranında düğme yoktur
  await expect(d.getByRole("button", { name: /Anlamaya/ })).toHaveCount(0)
}
/** Yanıtta yazan istasyon sayısı. */
async function sayi(d: Pencere) {
  const y = d.getByText(/\d+ istasyon var/)
  await expect(y).toBeVisible()
  return Number((/([\d.]+) istasyon var/.exec(await y.innerText())?.[1] ?? "").replaceAll(".", ""))
}
const cip = (page: Page) => page.getByRole("button", { name: /^Asistan koşulları:/ })

test("yakın arama ve süzme: yanıttaki sayı, satırlar ve haritadaki çip birbirini tutar", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "yakınımdaki DC istasyonlar")
  const hepsi = await sayi(d)
  expect(hepsi).toBeGreaterThan(0)
  await soyle(d, "150 kW ve üzeri olsun, Trugo olmasın")
  const az = await sayi(d)
  expect(az).toBeLessThanOrEqual(hepsi)
  for (const t of await d.locator(".stn").allInnerTexts()) {
    expect(t).not.toMatch(/trugo/i)
    expect(Number(/(\d+) kW/.exec(t)?.[1])).toBeGreaterThanOrEqual(150)
  }
  await d.getByRole("button", { name: "Haritada göster" }).click()
  await expect(cip(page)).toContainText("150 kW ve üstü · Trugo hariç")
  await expect(page.locator("#sh-h")).toContainText(`${az} istasyon`)
  await page.getByRole("button", { name: "Asistan koşullarını kaldır" }).click()
  await expect(cip(page)).toHaveCount(0)
})

test("takip: geri alınca önceki süzgeçler, temizleyince hiçbiri kalmaz", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "yakınımdaki istasyonlar")
  const ilk = await sayi(d)
  await soyle(d, "sadece 180 kW üzeri")
  await d.getByRole("button", { name: "Geri al" }).click()
  await expect(d.getByText(/Önceki süzgeçlere dönüldü/)).toBeVisible()
  expect(await sayi(d)).toBe(ilk)
  await soyle(d, "sadece 180 kW üzeri")
  await soyle(d, "filtreleri temizle")
  await expect(d.getByText("Bütün filtreler kaldırıldı.")).toBeVisible()
  await expect(cip(page)).toHaveCount(0)
})

test("yol üstü: süzgeç eklenir, durak eklenip çıkarılır ve plana geçer", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "İstanbul'a gidiyorum, şarjım %60, Trugo olmasın")
  await expect(d.getByText("Trugo hariç")).toBeVisible()
  await d.getByRole("button", { name: "İstasyonları göster" }).click()
  await expect(page.getByRole("button", { name: /^Yol üstü: İstanbul, [1-9]/ })).toBeVisible()
  await expect(cip(page)).toContainText("Trugo hariç")
  await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).click()
  await soyle(d, "yol üstündeki hızlı şarjlar")
  await expect(d.getByText(/Yol üstünde [1-9]\d* istasyon var/)).toBeVisible()
  await soyle(d, "ikinciyi rotama ekle")
  await expect(d.getByText(/durak olarak eklendi \(1 durak\)/)).toBeVisible()
  await soyle(d, "son eklediğini kaldır")
  await expect(d.getByText(/0 eklenen durak kaldı/)).toBeVisible()
  await soyle(d, "yol üstündeki hızlı şarjlar")
  await d.getByRole("button", { name: "Birinciyi rotaya ekle" }).click()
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
  await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).click()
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

test("yerdeki istasyonlar: yanıtta neye göre arandığı yazar", async ({ page }) => {
  const d = await ac(page, false)
  await soyle(d, "Isparta'daki istasyonlar")
  await expect(d.getByText(/^Isparta çevresinde: Haritada [1-9]\d* istasyon var/)).toBeVisible()
  // Harita oraya varmadan süzülürse bulunulan yerin (84 km ötedeki) istasyonları gelirdi
  for (const t of await d.locator(".stn").allInnerTexts()) {
    const m = /([\d,.]+) (k?m)\b/.exec(t)
    expect(Number(m?.[1].replace(",", ".")) / (m?.[2] === "m" ? 1000 : 1)).toBeLessThan(20)
  }
})

test("rota: istenmeyen ağ ve güç koşulu plana geçer", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "İstanbul'a rota planla, şarjım %60, Trugo ve ZES olmasın")
  await expect(d.getByText("Trugo, ZES hariç")).toBeVisible()
  await d.getByRole("link", { name: "Rotayı planla" }).click()
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  for (const t of await plan(page).locator("[data-durak]").allInnerTexts()) expect(t).not.toMatch(/trugo|\bzes\b/i)
})

test("şarj bitiyor: istasyon ve bilinmeyen müsaitlik açıkça yazılır", async ({ page }) => {
  await durumYanitla(page, "bilinmiyor")
  const d = await ac(page)
  await soyle(d, "şarjım bitiyor yüzde 8 kaldı")
  await expect(d.getByText(/En yakını .*Müsait olduğu bilinmiyor/)).toBeVisible()
  await expect(d.locator(".stn").first()).toBeVisible()
  await soyle(d, "1 km menzilim kaldı şarjım bitiyor")
  await expect(d.getByText(/varabileceğin istasyon yok\. Güvenli bir yerde dur ve yol yardımını ara/)).toBeVisible()
})

test("müsait olanlar: bilinmeyen müsait sayılmaz", async ({ page }) => {
  await durumYanitla(page, "bilinmiyor")
  const d = await ac(page)
  await soyle(d, "yakınımdaki müsait istasyonlar")
  await expect(d.getByText(/müsait olduğu bilinen istasyon yok/)).toBeVisible()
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
  await d.getByRole("button", { name: "Karşılaştır" }).click()
  await expect(d.getByText(/En yakın: .*En ucuz: .*En güçlü:/)).toBeVisible()
  await soyle(d, "kaç km giderim")
  await expect(d.getByRole("alert")).toContainText("yüzde kaç")
})

test("istasyon satırı detayı açar; anlaşılmayan cümle silinmez", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "bana bir fıkra anlat")
  await expect(d.getByRole("alert")).not.toBeEmpty()
  await expect(d.getByRole("textbox")).toHaveValue("bana bir fıkra anlat")
  await soyle(d, "yakınımdaki istasyonlar")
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
