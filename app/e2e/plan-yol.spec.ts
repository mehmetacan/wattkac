import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { gpsKur, olc } from "./sahteGps"
import { durumYanitla, plan, planla, profilliAc } from "./yardimci"

// Rota planı yolda: Faz plan yolunda arar (haritaya atmaz), son plan saklanır, sıradaki durağa yaklaşınca uyarılır.

const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
const takip = (page: Page) => plan(page).getByRole("region", { name: "Yolda takip" })
const duraklar = (page: Page) => plan(page).locator("[data-durak]")
async function planAc(page: Page, cumle: string) {
  await durumYanitla(page, "bos")
  await ac(page)
  await soyle(pencere(page), cumle)
  await expect(duraklar(page).first()).toBeVisible({ timeout: 20_000 })
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
}
const YOL = "Antalya'dan Ankara'ya rota planla, şarjım %60"

test("Domino's istenince plan onu taşıyan bir durakla kurulur ve durakta yazar", async ({ page }) => {
  await planAc(page, "Antalya'dan Ankara'ya giderken Domino's'ta pizza yemek istiyorum, şarjım %60")
  await expect(plan(page).getByRole("button", { name: /^Yolda bir kez: Domino's/ })).toBeVisible()
  const uyari = plan(page).getByText(/İstediğin yer koşuluna uyan plan bulunamadı/)
  await expect(uyari.or(duraklar(page).getByText(/Yakınında .*Domino's \(/)).first()).toBeVisible()
})

test("istenen yer AVM'deyse ve kapalıyken varılıyorsa gerçek neden yazılır", async ({ page }) => {
  // Günlük veriden bağımsız: Domino's yakınındaki bütün istasyonlar AVM'dedir
  type Kayit = { n?: string; z?: [string, number][] }
  await page.route("**/istasyonlar.json*", async r => {
    const v: { istasyonlar: Kayit[] } = await (await r.fetch()).json()
    for (const s of v.istasyonlar) if (s.z?.some(([k]) => k === "dominos")) s.n = `${s.n ?? ""} AVM`
    await r.fulfill({ json: v })
  })
  await page.clock.setFixedTime(new Date("2026-12-30T21:00:00+03:00"))
  await planAc(page, "İstanbul'a giderken Domino's'ta pizza yemek istiyorum, şarjım %80")
  await expect(plan(page).getByText(/^Domino's plana alınamadı:.*AVM kapalıyken/)).toBeVisible()
  await expect(plan(page).getByText(/Yoldan sapma sınırını büyütürsen/)).toHaveCount(0)
})

test("plan açıkken yer sorulunca yolun üstünde aranır, haritaya gidilmez; seçilen durak olarak eklenir", async ({
  page,
}) => {
  await planAc(page, YOL)
  await soyle(pencere(page), "dominos hangi istasyonda")
  const l = pencere(page).locator(".as-yolda li")
  await expect(l.first()).toContainText(/\d+\. km · Domino's \d+ m/)
  await expect(pencere(page).getByRole("button", { name: "Haritada yap" })).toHaveCount(0)
  await expect(plan(page)).toBeVisible()
  await l
    .getByRole("button", { name: /durak olarak ekle$/ })
    .first()
    .click()
  await expect(plan(page).getByText(/ durak olarak eklendi\.| eklenince bu şarjla plan çıkmıyor/)).toBeVisible()
})

for (const [soru, yanit] of [
  ["ne zaman varırım", /Ankara: saat .* gibi, yaklaşık %\d+ şarjla/],
  ["yolda kaç kere duracağım", /^\d kez duracaksın: 1\. /],
  ["toplam kaç TL tutar", /Yolda şarj yaklaşık [\d.]+ TL/],
  ["sonraki durağa kaç km kaldı", /İlk durağın .*başlangıçtan [\d,]+ km/],
  ["rotayı özetle", /^\d+ km\. \d kez duracaksın/],
  ["en ucuz istasyon hangisi", /^En ucuzu .* km/],
] as const)
  test(`plana dair soru planda yanıtlanır: ${soru}`, async ({ page }) => {
    await planAc(page, YOL)
    await soyle(pencere(page), soru)
    await expect(pencere(page).locator(".as-yanit p")).toContainText(yanit)
    await expect(pencere(page).getByRole("button", { name: "Haritada yap" })).toHaveCount(0)
  })

const KALKIS = { latitude: 37.03, longitude: 30.6, accuracy: 10 }
/** Planın saklanan yolunda baştan km kilometredeki nokta. */
const yolda = (page: Page, km: number) =>
  page.evaluate(hedef => {
    const { p } = JSON.parse(localStorage.getItem("wk.rota.son") ?? "").yol as { p: [number, number][] }
    let kalan = hedef
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]]
      const d = Math.hypot((b[0] - a[0]) * 111.2, (b[1] - a[1]) * 111.2 * Math.cos((a[0] * Math.PI) / 180))
      const t = kalan / d
      if (t <= 1) return { latitude: a[0] + t * (b[0] - a[0]), longitude: a[1] + t * (b[1] - a[1]), accuracy: 10 }
      kalan -= d
    }
    throw new Error("yol daha kısa")
  }, km)
const sakli = (page: Page) => page.evaluate(() => localStorage.getItem("wk.rota.son"))
async function yolaCik(page: Page) {
  await gpsKur(page, KALKIS)
  await profilliAc(page)
  await planla(page)
  await expect(duraklar(page).first()).toBeVisible()
  await expect.poll(() => sakli(page)).toContain('"v":1')
}

test("son plan saklanır: çıkıp girince aynı duraklarla devam edilir, silinebilir", async ({ page }) => {
  await yolaCik(page)
  const adlar = await duraklar(page).locator("h3").allInnerTexts()
  await page.goto("/rota/")
  const son = page.getByRole("region", { name: "Son rotan" })
  await son.getByRole("button", { name: /Devam et/ }).click()
  await expect(duraklar(page).locator("h3")).toHaveText(adlar)
  await page.goBack()
  await expect(son).toBeHidden()
  await page.goto("/rota/")
  await son.getByRole("button", { name: "Son rotayı sil" }).click()
  await expect(son).toBeHidden()
  await page.reload()
  await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
  await expect(son).toBeHidden()
})

test("takip: sıradaki durağa kalan yol azalır, yaklaşınca bir kez seslenir; uygulama kapansa da sürer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const l: string[] = []
    Object.assign(globalThis, { sozler: l })
    localStorage.setItem("wk.kurulum", "1")
    // Safari okuma nesnesini yeniden kurabilir, üstüne yazılan işlev kaybolur: nesnenin tamamı değiştirilir
    Object.defineProperty(globalThis, "speechSynthesis", {
      value: { speak: (s: SpeechSynthesisUtterance) => void l.push(s.text), cancel: () => undefined },
    })
  })
  const sozler = () => page.evaluate(() => Reflect.get(globalThis, "sozler") as string[])
  await yolaCik(page)
  await plan(page).getByRole("button", { name: "Takip et" }).click()
  await expect(takip(page)).toContainText("Sıradaki durak · 1/")
  const kalan = async () => {
    const [, sayi, birim] = /1\/\d\s+([\d,]+) (k?m)/.exec(await takip(page).innerText()) ?? []
    return parseFloat((sayi ?? "0").replace(",", ".")) / (birim === "m" ? 1000 : 1)
  }
  const durak = await kalan()
  await olc(page, await yolda(page, durak / 2))
  await expect.poll(kalan).toBeLessThan(durak * 0.6)
  // 10 km altında kalan yol ondalıkla yazar: durağın yeri oradan kesinleşir
  await olc(page, await yolda(page, durak - 4))
  await expect.poll(kalan).toBeLessThan(5)
  const yer = durak - 4 + (await kalan())
  for (const geri of [3, 0.8, 0.6]) {
    await olc(page, await yolda(page, yer - geri))
    await expect.poll(kalan).toBeLessThan(geri + 0.1)
  }
  const l = await sozler()
  expect(l).toHaveLength(2)
  for (const t of l) expect(t).toMatch(/^[\d,]+ k?m sonra şarj durağın: /)
  await olc(page, await yolda(page, yer + 1))
  await expect(plan(page).getByText("(geçildi)")).toHaveCount(1)
  await page.goto("/harita/")
  await page.getByRole("link", { name: /yolculuğun sürüyor/ }).click()
  await expect(takip(page)).toContainText(/Sıradaki durak/)
  await plan(page).getByRole("button", { name: "Takibi bitir" }).click()
  await expect(takip(page)).toBeHidden()
})
