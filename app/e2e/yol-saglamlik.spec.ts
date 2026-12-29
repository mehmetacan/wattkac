import { expect, test, type Page } from "@playwright/test"
import { soyle } from "./asistanYardim"
import { AGRI, basla, baslik, kimlikler, menzil, satir, yolda } from "./doguYardim"
import { dinleyen, gpsKur, olc, type Olcum } from "./sahteGps"

// Yolda zor koşullar (27 Aralık 2026, test paketi): oynak ve eski konum, tünel, paralel yol, U dönüşü, bağlantı ve GPS'in
// farklı sıralarla kesilmesi, ekran döndürme, geri tuşu ve arka plan. Yol: Ağrı → Iğdır (144 km, sabit veri).

/** Yoldaki km; yan: metre cinsinden yana kayma (kuzeye). */
const yer = (km: number, dogruluk = 5, yan = 0): Olcum => {
  const n = AGRI.nokta(km)
  return { ...n, latitude: n.latitude + yan / 111_200, accuracy: dogruluk }
}
const kalan = async (page: Page) => parseInt((await menzil(page).innerText()).replace(/\D+/, ""), 10)

/** Yol açılır ve verilen km'ye gelinir. */
async function surus(page: Page, km = 0) {
  await gpsKur(page, AGRI.bas)
  const d = await basla(page, AGRI)
  await yolda(page, d, "Iğdır'a", 4)
  if (km) {
    await olc(page, yer(km))
    await expect.poll(() => kalan(page)).toBe(144 - km)
    await expect(satir(page)).toBeAttached()
  }
  return d
}
/** Liste ve kalan yol, ekranda okunduğu gibi. */
const durum = async (page: Page) => [await kalan(page), await baslik(page).innerText(), await kimlikler(page)]

test("eski zaman damgalı konum yeni konumun yerine geçmez", async ({ page }) => {
  await surus(page, 50)
  const once = await durum(page)
  await olc(page, yer(47), 45_000)
  // Sıçrama onayının süresinden (2 sn) uzun beklenir
  await page.waitForTimeout(2600)
  expect(await durum(page)).toEqual(once)
  await olc(page, yer(52))
  await expect.poll(() => kalan(page)).toBe(92)
})

test("GPS'i tek dinleyici izler: konum düğmesi, bölüm değişimi ve ekrana dönüş ikincisini eklemez", async ({
  page,
}) => {
  await surus(page, 10)
  expect(await dinleyen(page)).toBe(1)
  const dugme = page.getByRole("button", { name: "Konumuma git" })
  await dugme.click()
  await dugme.click()
  await page.getByRole("link", { name: "Kampanyalar" }).first().click()
  await expect(page).toHaveURL(/kampanya/)
  await expect.poll(() => dinleyen(page)).toBe(0)
  await page.goBack()
  await expect(baslik(page)).toBeVisible()
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) document.dispatchEvent(new Event("visibilitychange"))
  })
  await expect.poll(() => dinleyen(page)).toBe(1)
  // Geri tuşuyla dönülen haritada yol sürer
  await olc(page, yer(20))
  await expect.poll(() => kalan(page)).toBe(124)
  await expect(baslik(page)).toContainText("Iğdır yolunda")
})

test("arka plandan dönünce o arada gidilen yol işlenir, liste ilerler", async ({ page }) => {
  await surus(page, 10)
  const gizle = (g: boolean) =>
    page.evaluate(x => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => x })
      document.dispatchEvent(new Event("visibilitychange"))
    }, g)
  await gizle(true)
  expect(await dinleyen(page)).toBe(0)
  await olc(page, yer(60))
  await page.waitForTimeout(300)
  expect(await kalan(page)).toBe(134)
  await gizle(false)
  await expect.poll(() => kalan(page)).toBe(84)
  await expect(baslik(page)).toContainText("3 istasyon · Iğdır yolunda")
})

test("dururken 5–50 m oynayan konum listeyi ve kalan yolu değiştirmez", async ({ page }) => {
  await surus(page, 30)
  const once = await durum(page)
  for (const [m, yan, dog] of [
    [-0.03, 20, 30],
    [0.02, -40, 50],
    [-0.045, 45, 50],
    [0.01, -5, 5],
    [-0.02, 30, 40],
  ]) {
    await olc(page, yer(30 + m, dog, yan))
    await page.waitForTimeout(120)
    expect(await durum(page)).toEqual(once)
  }
})

test("tünel: konum kesilip 4 km ileride dönünce yol kaldığı yerden sürer, istek gitmez", async ({ page }) => {
  await surus(page, 42)
  let istek = 0
  page.on("request", r => {
    if (r.url().includes("/api/rota")) istek++
  })
  // 45. km'deki istasyon tünelde geçilir; çıkışta ilk ölçüm kabadır
  await olc(page, yer(46.5, 400))
  await olc(page, yer(47))
  await expect.poll(() => kalan(page)).toBe(97)
  await expect(baslik(page)).toContainText("3 istasyon")
  await expect(satir(page)).not.toContainText("Yenigun")
  expect(istek).toBe(0)
})

test("yan yolda giderken yol kapanmaz, yoldan çıkıldı denmez; ilerleme sürer", async ({ page }) => {
  await surus(page, 20)
  for (const km of [22, 24, 26]) {
    await olc(page, yer(km, 15, 120))
    await expect.poll(async () => Math.abs((await kalan(page)) - (144 - km))).toBeLessThanOrEqual(1)
  }
  await expect(page.getByText("Yoldan çıkmışsın gibi görünüyor.")).toHaveCount(0)
})

test("U dönüşü gerçektir: geçilen istasyon geride bırakılınca çıkar, geri dönülünce gelir", async ({ page }) => {
  await surus(page, 44)
  await expect(satir(page)).toContainText("Yenigun")
  await olc(page, yer(46))
  await expect(satir(page)).not.toContainText("Yenigun")
  for (const km of [45.8, 45.4, 44.6, 43]) await olc(page, yer(km))
  await expect(satir(page)).toContainText("Yenigun")
  await expect.poll(() => kalan(page)).toBe(101)
})

// Bağlantı ve GPS birbirinden bağımsız kesilir: hangi sırayla olursa olsun son durum aynıdır
type Olay = "agYok" | "agVar" | "ilerle" | "kaba"
const SIRALAR: Olay[][] = [
  ["agYok", "ilerle", "agVar", "kaba"],
  ["ilerle", "agYok", "kaba", "agVar"],
  ["kaba", "agYok", "agVar", "ilerle"],
  ["agYok", "kaba", "ilerle", "agVar"],
]
for (const sira of SIRALAR)
  test(`ağ ve GPS sırası: ${sira.join(" → ")}`, async ({ page, context }) => {
    await surus(page, 30)
    const yap: Record<Olay, () => Promise<unknown>> = {
      agYok: () => context.setOffline(true),
      agVar: () => context.setOffline(false),
      ilerle: () => olc(page, yer(50)),
      kaba: () => olc(page, yer(50.1, 1500)),
    }
    await sira.reduce((p, o) => p.then(() => yap[o]()).then(() => page.waitForTimeout(150)), Promise.resolve())
    await expect.poll(() => kalan(page)).toBe(94)
    await expect(baslik(page)).toContainText("3 istasyon · Iğdır yolunda")
    await expect(satir(page)).toContainText("43 km")
  })

test("ekran döndürülünce yol, sıra ve kalan km değişmez", async ({ page }) => {
  await surus(page, 50)
  const once = [await kalan(page), await kimlikler(page)]
  const ilk = page.viewportSize() ?? { width: 412, height: 839 }
  await page.setViewportSize({ width: ilk.height, height: ilk.width })
  await expect.poll(async () => [await kalan(page), await kimlikler(page)]).toEqual(once)
  await olc(page, yer(51))
  await expect.poll(() => kalan(page)).toBe(93)
  await page.setViewportSize(ilk)
  await expect(baslik(page)).toContainText("Iğdır yolunda")
  expect(await kalan(page)).toBe(93)
})

test("istek beklerken GPS ilerlerse yeni yol eski yerden sayılmaz", async ({ page }) => {
  const d = await surus(page, 30)
  const { promise: bekle, resolve: birak } = Promise.withResolvers<void>()
  let istek = 0
  await page.route("**/api/rota**", async r => {
    istek++
    await bekle
    await r.fulfill({ path: "e2e/veri/rota/39.7217,43.0567_39.9219,44.0468.json" })
  })
  void soyle(d, "Iğdır'a yol üstü istasyonları göster")
  await expect.poll(() => istek).toBe(1)
  await olc(page, yer(50))
  birak()
  await expect.poll(() => kalan(page)).toBe(94)
  await expect(satir(page)).toContainText("43 km")
})
