import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { durumYanitla, mobil } from "./yardimci"

// "Bana uygun en ucuz" kişinin seçili kartına ve uygulamasına göredir; uygulaması olmayan kampanya ayrı bir öneridir.
// Haritada açık kalan seçim aramayı sessizce boşaltmaz (kullanıcı ekran görüntüleri, 27 Aralık 2026).

// Antalya Kepez: 1 km içinde altı ağdan DC istasyon; biri Garanti + Shell Recharge uygulaması kampanyalı Shell
test.use({ geolocation: { latitude: 36.9134, longitude: 30.65705 } })
const DUGME = "Asistan: ne istediğini söyle"
const CUMLE = "1 km içinde bana uygun en ucuz DC istasyon göster"

/** Kampanyanın tarihi geçse de sınama aynı kalır. */
async function kur(page: Page, profil: Record<string, unknown>) {
  await page.addInitScript(p => localStorage.setItem("wattkac.profil.v1", p), JSON.stringify({ v: 1, ...profil }))
  await page.route("**/kampanyalar.json*", async r => {
    const y = await r.fetch()
    const j = await y.json()
    const u = j.uygulamalar.find((a: { id: string }) => a.id === "shellrecharge")
    u.offers = [
      {
        big: "%50 bonus",
        det: "Shell Recharge uygulamasıyla 500 TL+ şarjda",
        st: ["Shell Recharge"],
        kart: "garanti",
        link: "https://www.shell.com.tr/",
      },
    ]
    await r.fulfill({ response: y, json: j })
  })
  await durumYanitla(page, "bos")
  return ac(page, false)
}
const baslik = (page: Page) => page.locator(".dhead")
const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
/** Yanıt ve seçenekler konuşmada yazar, haritanın ortasında değil. */
const ileti = (page: Page) => pencere(page).locator(".as-son")
const secenek = (page: Page) => pencere(page).getByRole("list", { name: "Seçenekler" }).getByRole("listitem")

async function uygulamaSec(page: Page, ad: string) {
  if (mobil(page)) await page.locator("#handle .sh-y").click()
  await page.getByRole("button", { name: /^Uygulama seç/ }).click()
  const d = page.getByRole("dialog", { name: "Uygulama" })
  await d.getByRole("searchbox", { name: "Uygulama ara" }).fill(ad)
  await d.getByRole("button", { name: new RegExp(`^${ad}[^:]*: `, "i") }).click()
  await d.locator("#mfs-ok").click()
  await expect(d).toBeHidden()
}

test("kampanyanın uygulaması seçili değilse istasyon önerilmez, daha ucuz seçenek olarak sunulur", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"], uyg: ["trugo"] })
  await soyle(d, CUMLE)
  await expect(d).toBeVisible()
  await expect(page.locator("#mapmsg")).toBeHidden()
  await expect(baslik(page)).not.toContainText("Shell")
  await expect(secenek(page)).toHaveCount(2)
  // Haritada açılmış olan da öbürü gibi görünür (kullanıcı isteği, 31 Aralık 2026: "Haritada açık" düğme sanılmıyordu)
  await expect(secenek(page).getByRole("button")).toHaveText(["Öneriyi göster", "Öneriyi göster"])
  await expect(secenek(page).nth(1)).toContainText(/Shell Recharge uygulamas\S+ yüklersen/)
  await secenek(page)
    .nth(1)
    .getByRole("button", { name: /öneriyi göster/ })
    .click()
  await expect(d).toBeHidden()
  await expect(baslik(page)).toContainText("Shell")
  // Konuşma silinmez; iki öneri de yerinde durur
  await page.getByRole("button", { name: DUGME }).first().click()
  await expect(ileti(page)).toContainText(CUMLE)
  await expect(secenek(page).getByRole("button")).toHaveText(["Öneriyi göster", "Öneriyi göster"])
  await soyle(d, "diğerini göster")
  await expect(d).toBeHidden()
  await expect(baslik(page)).not.toContainText("Shell")
})

test("uygulama seçiliyse kartlı fiyatıyla önerilir", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"], uyg: ["shellrecharge"] })
  await soyle(d, CUMLE)
  await expect(baslik(page)).toContainText("Shell")
  await expect(ileti(page)).toContainText(/Kartınla [\d,]+ TL\/kWh/)
  await expect(ileti(page)).not.toContainText("yüklersen")
})

test("uygulama hiç seçilmemişse de kampanyası varmış gibi sayılmaz", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"] })
  await soyle(d, CUMLE)
  await expect(baslik(page)).not.toContainText("Shell")
  await expect(ileti(page)).toContainText("yüklersen")
})

test("haritada seçili uygulama da sayılır; seçim kaldırılınca yanıt değişir", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"] })
  await uygulamaSec(page, "shell")
  await soyle(d, CUMLE)
  await expect(baslik(page)).toContainText("Shell")
  await expect(ileti(page)).not.toContainText("yüklersen")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Uygulama filtresini kaldır" }).click()
  await soyle(d, CUMLE)
  await expect(baslik(page)).not.toContainText("Shell")
})

test("haritada seçili uygulamanın istasyonu yoksa öbürlerine bakılır ve söylenir", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"] })
  await uygulamaSec(page, "trugo")
  await soyle(d, "600 metre içinde bana uygun en ucuz DC istasyon göster")
  await expect(page.locator("#mapmsg")).toBeHidden()
  await expect(baslik(page)).toBeAttached()
  await expect(ileti(page)).toContainText(/seçili Trugo için uyan yok/)
})

test("söylenen uzaklıkta istasyon yoksa en yakını ve uzaklığı söylenir", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"] })
  await soyle(d, "300 metre içinde bana uygun en ucuz DC istasyon göster")
  await expect(page.locator("#mapmsg")).toBeHidden()
  await expect(baslik(page)).toBeAttached()
  await expect(ileti(page)).toContainText(/300 m içinde uyan yok/)
  // Açılan sınır sonraki cümleye kalmaz
  const ilk = await baslik(page).innerText()
  await soyle(d, "bana en uygun istasyonu bul")
  await expect(baslik(page)).not.toHaveText(ilk)
})

test("devam cümlesi öncekini baz alır; konuşma pencere kapanınca da durur", async ({ page }) => {
  const d = await kur(page, { banka: ["garanti"], uyg: ["shellrecharge"] })
  await soyle(d, CUMLE)
  await expect(secenek(page).first()).toContainText("DC")
  await soyle(d, "daha yakını yok mu")
  // Aranan yine tek ve DC istasyondur, bu kez en yakını
  await expect(ileti(page)).toContainText("En yakını")
  await expect(secenek(page).first()).toContainText("DC")
  await expect(d.getByRole("list", { name: "Önceki konuşma" })).toContainText(CUMLE)
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await page.getByRole("button", { name: DUGME }).first().click()
  await expect(d.getByRole("list", { name: "Önceki konuşma" })).toContainText(CUMLE)
  await expect(ileti(page)).toContainText("daha yakını yok mu")
  await expect(d.getByRole("textbox", { name: "Ne istiyorsun?" })).toBeInViewport({ ratio: 1 })
})
