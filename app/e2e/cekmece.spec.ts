import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc, kesin, kutu, mobil, plan, planla, profilliAc } from "./yardimci"

// Alt pencere kısa ve seri çekişle de konum değiştirir (kullanıcı isteği, 24 Aralık 2026: uzun çekmek gerekiyordu).
test.beforeEach(({ page, browserName }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
})

const durum = (page: Page) => page.locator("#v-harita")

type Cekis = { y: number; dy: number; dx?: number; ms: number }
/** Gerçek parmak: `ms` sürede dy kadar çeker, sona doğru yavaşlar ve bırakır (zaman damgaları sabittir, makine hızından etkilenmez). */
async function cek(page: Page, { y, dy, dx = 0, ms }: Cekis) {
  const cdp = await page.context().newCDPSession(page)
  const t0 = Date.now() / 1000
  const olay = (type: "touchStart" | "touchMove" | "touchEnd", oran: number) => {
    const yol = 1 - (1 - oran) ** 2
    return cdp.send("Input.dispatchTouchEvent", {
      type,
      timestamp: t0 + (ms * oran) / 1000,
      touchPoints: type === "touchEnd" ? [] : [{ x: 200 + dx * yol, y: y + dy * yol }],
    })
  }
  await olay("touchStart", 0)
  for (const oran of [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]) await olay("touchMove", oran)
  await olay("touchEnd", 1)
}

async function bekle(page: Page, s: string) {
  await expect(durum(page)).toHaveAttribute("data-s", s)
  await dursun(page.locator("#sheet"))
}

/** Tutamağın ortası ya da içeriğin (süzgeçlerin) üst bölümü. */
const yerler: [string, (page: Page) => Promise<number>][] = [
  ["tutamaktan", async page => (await kutu(page.locator("#handle"))).y + 14],
  ["içerikten", async page => (await kutu(page.locator("#sh-b"))).y + 24],
]

for (const [ad, yer] of yerler)
  for (const [tur, c] of [
    ["seri", { dy: 45, ms: 120 }],
    ["yavaş", { dy: 60, ms: 600 }],
    ["çapraz", { dy: 60, dx: 70, ms: 160 }],
  ] as const)
    test(`${ad} kısa ${tur} çekiş pencereyi sıradaki konuma götürür`, async ({ page }) => {
      await haritaAc(page)
      await page.locator("#handle").click()
      await bekle(page, "half")
      await cek(page, { ...c, y: await yer(page), dy: -c.dy })
      await bekle(page, "full")
      await cek(page, { ...c, y: await yer(page) })
      await bekle(page, "half")
      await cek(page, { ...c, y: await yer(page) })
      await bekle(page, "peek")
    })

test("çok kısa oynatılan pencere yerinde kalır", async ({ page }) => {
  await haritaAc(page)
  await page.locator("#handle").click()
  await bekle(page, "half")
  await cek(page, { y: await yerler[0][1](page), dy: -15, ms: 500 })
  await page.waitForTimeout(400)
  await bekle(page, "half")
})

// Rota planının çekmecesi de her yerinden çekilir (kullanıcı isteği, 27 Aralık 2026: yalnızca tutamaktan oynuyordu).
type Konum = "dar" | "yari" | "tam"
/** Panelin görünen yüksekliğinin ekrana oranı: en az, en çok. */
const ORAN: Record<Konum, [number, number]> = { dar: [0.1, 0.35], yari: [0.35, 0.8], tam: [0.8, 1] }
async function planda(page: Page, konum: Konum) {
  await dursun(plan(page))
  const H = kesin(page.viewportSize(), "ekran").height
  const oran = (H - (await kutu(plan(page))).y) / H
  expect(oran).toBeGreaterThan(ORAN[konum][0])
  expect(oran).toBeLessThan(ORAN[konum][1])
}
const icerik = (page: Page) => plan(page).evaluate(e => e.lastElementChild?.scrollTop ?? -1)
async function planAc(page: Page) {
  await profilliAc(page)
  await planla(page)
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  await planda(page, "yari")
}
const ortasi = async (page: Page, ad: string) => {
  const b = await kutu(plan(page).getByText(ad).first())
  return b.y + b.height / 2
}

for (const [ad, yer] of [
  ["özet yazısından", "Mesafe"],
  ["Google Haritalar düğmesinden", "Google Haritalar'da başlat"],
] as const)
  for (const [tur, c] of [
    ["seri", { dy: 45, ms: 120 }],
    ["yavaş", { dy: 60, ms: 600 }],
  ] as const)
    test(`rota planı ${ad} ${tur} çekişle açılır, küçülür`, async ({ page }) => {
      await planAc(page)
      await cek(page, { ...c, y: await ortasi(page, yer), dy: -c.dy })
      await planda(page, "tam")
      await cek(page, { ...c, y: await ortasi(page, yer) })
      await planda(page, "yari")
      await cek(page, { ...c, y: await ortasi(page, yer) })
      await planda(page, "dar")
      await cek(page, { ...c, y: await ortasi(page, yer), dy: -c.dy })
      await planda(page, "yari")
      // Çekiş dokunma sayılmaz: plan ekranında kalınır
      await expect(page).toHaveURL(/\/rota\/$/)
    })

test("rota planı tam açıkken önce içerik kayar; başa gelince çekmeye devam edilirse yarıma iner", async ({ page }) => {
  await planAc(page)
  await cek(page, { y: await ortasi(page, "Mesafe"), dy: -60, ms: 160 })
  await planda(page, "tam")
  await cek(page, { y: 600, dy: -350, ms: 700 })
  await expect.poll(() => icerik(page)).toBeGreaterThan(150)
  await page.waitForTimeout(600)
  const once = await icerik(page)
  await cek(page, { y: 300, dy: 60, ms: 500 })
  await expect.poll(() => icerik(page)).toBeLessThan(once)
  await planda(page, "tam")
  await page.waitForTimeout(600)
  await cek(page, { y: 160, dy: 640, ms: 900 })
  await planda(page, "yari")
})
