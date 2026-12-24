import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc, kutu, mobil } from "./yardimci"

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
