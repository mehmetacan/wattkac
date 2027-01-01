import { expect, test, type Locator, type Page } from "@playwright/test"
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

const sonlandir = (page: Page) =>
  page.locator(".faz").evaluate(e => {
    for (const a of e.getAnimations({ subtree: true })) a.finish()
  })

/** Yazı kutusunun üstünü örttüğü yazılar ve düğmeler. */
const ortulen = (d: Locator) =>
  d.evaluate(e => {
    const ust = e.querySelector(".as-kutu")?.getBoundingClientRect().top ?? 0
    return [...e.querySelectorAll(".as-form :is(button, p, a, .faz)")]
      .filter(x => !x.closest(".as-kutu") && x.getBoundingClientRect().bottom > ust + 1)
      .map(x => x.textContent || x.getAttribute("aria-label"))
  })
/** Klavye açılınca pencere kısalır: telefon boylarının klavyeli hâlleri. */
const KLAVYELI = [
  [412, 575],
  [393, 548],
  [360, 440],
  [360, 360],
  [320, 320],
]
const KLAVYESIZ = [
  [412, 905],
  [393, 870],
  [360, 640],
  [360, 560],
  [320, 568],
  [844, 390],
  [740, 360],
]
/** Her boyda örtülenler; boş olması beklenir. */
async function boylardaOrtulen(page: Page, d: Locator, boylar: number[][]): Promise<string[]> {
  const [ilk, ...kalan] = boylar
  if (!ilk) return []
  const [width, height] = ilk
  await page.setViewportSize({ width, height })
  await dursun(d.locator(".as-kutu"))
  const o = (await ortulen(d)).map(x => `${width}x${height}: ${x}`)
  return [...o, ...(await boylardaOrtulen(page, d, kalan))]
}

test("yazı kutusu hiçbir yazıyı ve düğmeyi örtmez: klavye kapalıyken, açıkken ve soru sorulunca", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width ?? 0) >= 900, "yalnizcaTelefon")
  // Linux'taki WebKit'te ses tanıma yok: mikrofon düğmesi yine de yerinde denenir
  await page.addInitScript(() => {
    if (!("webkitSpeechRecognition" in window)) Object.assign(window, { webkitSpeechRecognition: EventTarget })
  })
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  const kutusu = d.getByRole("textbox", { name: "Ne istiyorsun?" })
  await expect(d.locator(".faz")).toBeVisible()
  await sonlandir(page)
  expect(await boylardaOrtulen(page, d, KLAVYESIZ)).toEqual([])
  await expect(d.getByRole("button", { name: "Sesle söyle" })).toBeVisible()
  await kutusu.click()
  expect(await boylardaOrtulen(page, d, KLAVYELI)).toEqual([])
  await expect(kutusu).toBeInViewport({ ratio: 1 })
  // Klavye kapanınca mikrofon geri gelir
  await page.setViewportSize({ width: 393, height: 870 })
  await expect(d.getByRole("button", { name: "Sesle söyle" })).toBeVisible()
  await kutusu.fill("Ankara'ya rota planla")
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByRole("alert")).toContainText(/şarj/i)
  await kutusu.click()
  expect(await boylardaOrtulen(page, d, KLAVYELI)).toEqual([])
})

/** Faz'ın süren hareketleri: adları. */
const hareketler = (page: Page) =>
  page.locator(".faz").evaluate(e => e.getAnimations({ subtree: true }).map(a => (a as CSSAnimation).animationName))

/** Görünen göz: yalnızca biri görünür olmalı. */
const goz = (faz: Locator) =>
  faz.evaluate(e =>
    [...e.querySelectorAll("use[class]")]
      .filter(u => getComputedStyle(u).visibility === "visible")
      .map(u => u.getAttribute("class"))
      .join(),
  )

test("Faz pencere her açıldığında el sallar, sonra durur", async ({ page }) => {
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  await expect(d.locator(".faz")).toBeVisible()
  expect(await hareketler(page)).toEqual(expect.arrayContaining(["fz-gel", "fz-el", "fz-kafa", "fz-gorun"]))
  // Hiçbiri sonsuz değil: bittikten sonra gözleri açık durur
  await sonlandir(page)
  await expect.poll(() => hareketler(page)).toEqual([])
  expect(await goz(d.locator(".faz"))).toBe("fz-acik")
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await page.getByRole("button", { name: DUGME }).click()
  await expect.poll(() => hareketler(page)).toContain("fz-gel")
})

/** Asistan isteği serbest bırakılana dek bekler. */
async function istekBeklet(page: Page) {
  const kapi = Promise.withResolvers<void>()
  await page.route("**/api/asistan", async r => {
    if (r.request().method() === "POST") await kapi.promise
    return r.fallback()
  })
  return () => kapi.resolve()
}

test("yanıt beklenirken Faz gözlük takar, yanıtta göz kırpar; düğmedeki yüz de aynı hâldedir", async ({ page }) => {
  const d = await ac(page)
  const birak = await istekBeklet(page)
  const dugme = page.locator(".wk-as:visible, .asbtn:visible").locator(".fz")
  await page.mouse.move(0, 0)
  expect(await goz(dugme)).toBe("fz-acik")
  await page.getByRole("button", { name: DUGME }).click()
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill("şarjım yüzde 40 kaç km giderim")
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByText("Hemen bakıyorum…")).toBeVisible()
  expect(await goz(d.locator(".faz"))).toBe("fz-gozluk")
  expect(await goz(dugme)).toBe("fz-gozluk")
  birak()
  await expect(d.locator(".faz-yuz")).toBeVisible()
  await expect(d.locator(".faz")).toHaveCount(0)
  expect(await goz(d.locator(".faz-yuz"))).toBe("fz-kirp")
  // Yazı yüzün yanındadır, altında değil
  const y = await kutu(d.locator(".faz-yuz"))
  const m = await kutu(d.locator(".as-soz p").first())
  expect(m.x).toBeGreaterThanOrEqual(y.x + y.width)
  // Düğme kısa süre sonra boştaki hâline döner
  await expect(dugme).toHaveAttribute("data-hal", "bos")
})

test("vazgeçilince Faz gözlüğünü çıkarır; soru sorarken göz kırpmaz", async ({ page }) => {
  const d = await ac(page)
  const birak = await istekBeklet(page)
  await page.getByRole("button", { name: DUGME }).click()
  await d.getByRole("button", { name: "Ankara'ya rota planla" }).click()
  await expect(d.locator(".faz")).toHaveAttribute("data-hal", "is")
  await d.getByRole("button", { name: "Vazgeç" }).click()
  await expect(d.locator(".faz")).toHaveAttribute("data-hal", "bos")
  birak()
  await d.getByRole("button", { name: "Ankara'ya rota planla" }).click()
  await expect(d.getByRole("alert")).toContainText(/şarj/i)
  expect(await goz(d.locator(".faz-yuz"))).toBe("fz-acik")
})

test("hareketi azalt açıksa Faz kıpırdamaz", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  const d = await ac(page)
  await page.getByRole("button", { name: DUGME }).click()
  await expect(d.locator(".faz")).toBeVisible()
  expect(await hareketler(page)).toEqual([])
})
