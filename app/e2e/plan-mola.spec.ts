import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { ARALIK, durumYanitla, plan } from "./yardimci"

// Rota planı açıkken Faz: söylenen şehir yola girer, istenen yemek yeri bütün güzergâhlarda aranır ve bedeli söylenir.

const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
const yanit = (page: Page) => pencere(page).locator(".as-yanit p")
const secenek = (page: Page) => pencere(page).locator(".as-yolda li")
const adlar = (page: Page) => plan(page).locator("[data-durak] h3").allInnerTexts()
const hazir = (page: Page) => expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)

type Kayit = { a: number; o: number; z?: [string, number][]; n?: string; pr?: { dc: number } }
/** Günlük veriden bağımsız: Burger King yalnızca verilen çevredeki istasyonların yanındadır; oralar pahalıdır, plan kendiliğinden durmaz. */
async function burgerKing(page: Page, [lat, lon]: [number, number]) {
  await page.route("**/istasyonlar.json*", async r => {
    const v: { istasyonlar: Kayit[] } = await (await r.fetch()).json()
    for (const s of v.istasyonlar) {
      const diger = (s.z ?? []).filter(([k]) => k !== "burgerking")
      const orada = Math.hypot(s.a - lat, s.o - lon) < 0.08
      s.z = orada ? [["burgerking", 40], ...diger] : diger
      if (!orada) continue
      s.n = (s.n ?? "").replaceAll(/avm|outlet|mall/gi, "Tesis")
      s.pr = { dc: 29.9 }
    }
    await r.fulfill({ json: v })
  })
}
const KONYA: [number, number] = [37.89, 32.49]

async function planAc(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-30T09:00:00+03:00"))
  await durumYanitla(page, "bos")
  // Kampanyasız: indirimi olan ağ günden güne değişir, plan da onunla değişirdi
  await page.route("**/kampanyalar.json*", r =>
    r.fulfill({ json: { ...ARALIK, istasyonlar: [], bankalar: [], uygulamalar: [] } }),
  )
  await ac(page)
  await soyle(pencere(page), "Antalya'dan Ankara'ya rota planla, şarjım %80")
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible({ timeout: 20_000 })
  await hazir(page)
}

test("uğranmak istenen şehir yola girer, farkı yazılır; çıkarılır ve geri alınır", async ({ page }) => {
  await planAc(page)
  const once = await adlar(page)
  await soyle(pencere(page), "Afyon'a da uğramak istiyorum")
  await expect(pencere(page)).toBeHidden()
  await expect(
    plan(page).getByText(/^Afyonkarahisar yola eklendi: yol \d+ km uzuyor, .*varıyorsun\. .*“geri al”/),
  ).toBeVisible()
  await expect(plan(page).getByRole("heading", { name: "Afyonkarahisar" })).toBeVisible()
  await hazir(page)
  expect(await adlar(page)).not.toEqual(once)
  await soyle(pencere(page), "Afyon'a uğrayalım")
  await expect(pencere(page)).toContainText("Afyonkarahisar zaten yolunda.")
  await soyle(pencere(page), "Afyon'u çıkar")
  await expect(plan(page).getByText(/^Afyonkarahisar yoldan çıkarıldı: yol \d+ km kısalıyor/)).toBeVisible()
  await expect(plan(page).getByRole("heading", { name: "Afyonkarahisar" })).toHaveCount(0)
  await hazir(page)
  expect(await adlar(page)).toEqual(once)
  await soyle(pencere(page), "geri al")
  await expect(plan(page).getByRole("heading", { name: "Afyonkarahisar" })).toBeVisible()
})

test("istenen yemek yeri yolunda: seçenek bedeliyle gösterilir, plan ancak seçince değişir", async ({ page }) => {
  await burgerKing(page, KONYA)
  await planAc(page)
  const once = await adlar(page)
  await soyle(pencere(page), "Burger King'de yemek istiyorum")
  await expect(yanit(page)).toContainText(
    /^Yolunda Burger King için en az geciktiren .*(yol \d+ km|yol uzamıyor).*varıyorsun\. Öbür güzergâhta yol boyunca Burger King yok\.$/,
  )
  await expect(secenek(page).first()).toContainText(/\d+\. km · Burger King 40 m/)
  await expect(secenek(page).first()).toContainText(/\d\d:\d\d gibi, %\d+ şarjla/)
  expect(await adlar(page)).toEqual(once)
  await secenek(page)
    .first()
    .getByRole("button", { name: /durak olarak ekle$/ })
    .click()
  await expect(plan(page).getByText(/ durak olarak eklendi: saat .* şarjla varırsın; yol /)).toBeVisible()
  await expect(
    plan(page)
      .locator("[data-durak]")
      .getByText(/Yakınında .*Burger King \(40 m\)/),
  ).toBeVisible()
  await soyle(pencere(page), "Burger King'de yemek istiyorum")
  await expect(yanit(page)).toContainText(/^Planında zaten var: \d\. durağın /)
})

test("istenen yer yalnızca öbür güzergâhtaysa söylenir ve oraya geçilir", async ({ page }) => {
  await burgerKing(page, KONYA)
  await planAc(page)
  await soyle(pencere(page), "ikinci güzergahı seç")
  await expect(plan(page).getByText(/^2\. güzergâha geçildi: /)).toBeVisible()
  await hazir(page)
  await soyle(pencere(page), "Burger King'de yemek istiyorum")
  await expect(yanit(page)).toContainText(
    /^Bu güzergâhta yolu 10 km uzatsan da yakınında Burger King olan hızlı şarj yok\. 1\. güzergâhta var: /,
  )
  await secenek(page)
    .first()
    .getByRole("button", { name: /1\. güzergâha geç/ })
    .click()
  await expect(plan(page).getByText(/^1\. güzergâha geçildi\. .* durak olarak eklendi/)).toBeVisible()
  await expect(
    plan(page)
      .locator("[data-durak]")
      .getByText(/Yakınında .*Burger King \(40 m\)/),
  ).toBeVisible()
})

test("istenen yer yalnızca varışın dibindeyse yolda var denmez", async ({ page }) => {
  await burgerKing(page, [39.91, 32.78])
  await planAc(page)
  await soyle(pencere(page), "Burger King'de yemek istiyorum")
  await expect(yanit(page)).toContainText(
    /hızlı şarj yok\. Öbür güzergâhta da yok\. Yalnızca varışa [\d,]+ km kala var\./,
  )
  await expect(yanit(page)).toContainText("Planın değişmedi.")
})

test("istenmeyen şehirden geçmeyen güzergâha geçilir; bu yolculuğun varışı söylenince plan kapanmaz", async ({
  page,
}) => {
  await planAc(page)
  await soyle(pencere(page), "Konya'dan geçmeyelim")
  await expect(plan(page).getByText(/^Konya çevresinden geçmeyen 2\. güzergâha geçildi: /)).toBeVisible()
  await hazir(page)
  await soyle(pencere(page), "öbür yoldan gidelim")
  await expect(plan(page).getByText(/^1\. güzergâha geçildi: /)).toBeVisible()
  await hazir(page)
  await soyle(pencere(page), "Ankara'ya giderken Afyon'a da uğramak istiyorum")
  await expect(plan(page).getByText(/^Afyonkarahisar yola eklendi: /)).toBeVisible()
})

test("planda konuşma silinmez: seçenekler durur, plan değişince düğmeleri kalkar; seçenek sözle de eklenir", async ({
  page,
}) => {
  await burgerKing(page, KONYA)
  await planAc(page)
  await soyle(pencere(page), "Burger King'de yemek istiyorum")
  await expect(secenek(page).first()).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(pencere(page)).toBeHidden()
  await soyle(pencere(page), "ilk seçeneği ekle")
  await expect(plan(page).getByText(/ durak olarak eklendi: saat /)).toBeVisible()
  await hazir(page)
  await soyle(pencere(page), "ikinci seçeneği ekle")
  await expect(pencere(page).getByRole("alert").last()).toHaveText("Şu an ekranda böyle bir seçenek yok.")
  await expect(secenek(page)).toHaveCount(0)
  const once = pencere(page).getByRole("list", { name: "Önceki konuşma" }).getByRole("listitem")
  await expect(once).toHaveCount(3)
  await expect(once.nth(0)).toContainText("Antalya'dan Ankara'ya rota planla, şarjım %80")
  await expect(once.nth(1)).toContainText("Yolunda Burger King için")
})
