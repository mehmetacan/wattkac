import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { yalnizcaBurada } from "./kosul"
import { dursun, kutu } from "./yardimci"

// Faz: asistan karşılamayla açılır, örnek cümle dokununca çalışır, yanıtta yüzü görünür.

const DUGME = "Asistan: ne istediğini söyle"

test("asistan Faz'ın karşılamasıyla açılır; örnek cümle dokununca çalışır", async ({ page }) => {
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  await expect(d.getByRole("heading", { name: "Faz, şarj asistanın" })).toBeVisible()
  await expect(d.getByText("Merhaba, ben Faz.")).toBeVisible()
  await expect(d.locator(".faz")).toBeVisible()
  // Yazı kutusu da pencere açılınca ekranda
  await expect(d.getByRole("textbox", { name: "Ne istiyorsun?" })).toBeInViewport({ ratio: 1 })
  await d.getByRole("button", { name: "Yakınımdaki müsait istasyonlar" }).click()
  await expect(d).toBeHidden()
  await expect(page.locator(".stn").first()).toBeAttached()
})

test("rota örneği eksik bilgiyi sorar, karşılama kapanır", async ({ page }) => {
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  // Kişi Antalya'da: bulunduğu şehre rota önerilmez
  await expect(d.getByRole("button", { name: "Antalya'ya rota planla" })).toHaveCount(0)
  await d.getByRole("button", { name: "Ankara'ya rota planla" }).click()
  await expect(d.getByRole("alert")).toContainText(/şarj/i)
  await expect(d.getByText("Merhaba, ben Faz.")).toHaveCount(0)
  await expect(d.locator(".faz-yuz")).toBeVisible()
})

test("yanıtın yanında Faz'ın yüzü durur", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "şarjım yüzde 40 kaç km giderim")
  await expect(d.getByRole("status").filter({ hasText: "km" }).locator(".faz-yuz")).toBeVisible()
})

test("alt çubukta asistan ortada, çubuktan taşan dairededir; süzgeçlerin düğmesini örtmez", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width ?? 0) >= 900, "yalnizcaTelefon")
  await ac(page)
  const cubuk = page.getByRole("navigation", { name: "Bölümler" })
  const c = await kutu(cubuk)
  const f = await kutu(cubuk.getByRole("button", { name: DUGME }))
  expect(f.width).toBeCloseTo(f.height, 0)
  expect(f.width).toBeGreaterThan(56)
  expect(f.y).toBeLessThan(c.y)
  expect(Math.abs(f.x + f.width / 2 - c.x - c.width / 2)).toBeLessThan(1)
  // Yüzü dairenin içine sığar
  const simge = await kutu(cubuk.getByRole("button", { name: DUGME }).locator("svg"))
  expect(simge.width).toBeLessThan(f.width * 0.8)
  expect(Math.abs(simge.y + simge.height / 2 - f.y - f.height / 2)).toBeLessThan(1)
  await page.locator("#handle .sh-y").click()
  const listele = page.getByRole("button", { name: /istasyonu listele$/ })
  await dursun(listele)
  const l = await kutu(listele)
  expect(l.y + l.height).toBeLessThanOrEqual(f.y)
})

test("küçük telefonda karşılama açıkken yazı kutusu da ekrana sığar", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width ?? 0) >= 900, "yalnizcaTelefon")
  await page.setViewportSize({ width: 320, height: 568 })
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  await expect(d.getByText("Merhaba, ben Faz.")).toBeVisible()
  await expect(d.getByRole("textbox", { name: "Ne istiyorsun?" })).toBeInViewport({ ratio: 1 })
})

/** Faz'ın süren hareketleri: adları. */
const hareketler = (page: Page) =>
  page.locator(".faz").evaluate(e => e.getAnimations({ subtree: true }).map(a => (a as CSSAnimation).animationName))

test("Faz pencere her açıldığında canlanır, sonra durur; parçaları resimden gelir", async ({ page }) => {
  const parca = page.waitForResponse(/faz-parca.*\.webp$/)
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  expect((await parca).ok()).toBe(true)
  await expect(d.locator(".faz")).toBeVisible()
  expect(await hareketler(page)).toEqual(expect.arrayContaining(["w-gel", "w-bas", "w-salla", "w-kapa"]))
  // Hiçbiri sonsuz değil: bittikten sonra özgün duruşta kalır
  await page.locator(".faz").evaluate(e => {
    for (const a of e.getAnimations({ subtree: true })) a.finish()
  })
  await expect.poll(() => hareketler(page)).toEqual([])
  await expect(d.locator(".w-goz-sag")).toHaveCSS("opacity", "0")
  await expect(d.locator(".w-agiz")).toHaveCSS("opacity", "1")
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await page.getByRole("button", { name: DUGME }).click()
  await expect.poll(() => hareketler(page)).toContain("w-gel")
})

test("yanıt beklenirken Faz kuyruğunu sallar", async ({ page }) => {
  const d = await ac(page)
  const kapi = Promise.withResolvers<void>()
  await page.route("**/api/asistan", async r => {
    if (r.request().method() === "POST") await kapi.promise
    return r.fallback()
  })
  await page.getByRole("button", { name: DUGME }).click()
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill("şarjım yüzde 40 kaç km giderim")
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByText("Hemen bakıyorum…")).toBeVisible()
  await expect(d.locator(".faz")).toHaveAttribute("data-dusun", "true")
  kapi.resolve()
  await expect(d.locator(".faz-yuz")).toBeVisible()
  await expect(d.locator(".faz")).toHaveCount(0)
})

test("hareketi azalt açıksa Faz kıpırdamaz", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  await expect(d.locator(".faz")).toBeVisible()
  expect(await hareketler(page)).toEqual([])
})
