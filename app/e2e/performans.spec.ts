// Alt pencere performansı: orta seviye bir telefonu taklit etmek için işlemci 4 kat yavaşlatılır,
// alt pencere tutamaktan defalarca sürüklenir ve uzun animasyon kareleri (Long Animation Frames) ölçülür.
import { expect, test, type Page } from "@playwright/test"

/** İşlemci yavaşlatma katı (Chrome DevTools'taki "4x slowdown"). */
const YAVASLATMA = 4
/** Sürükleme sırasında 50 ms'yi aşan karelerin en uzunu (yavaşlatılmış işlemcide). */
const EN_UZUN_KARE_MS = 120
/** Sürükleme sırasında 50 ms'yi aşan kare sayısı. */
const EN_COK_UZUN_KARE = 6

test.skip(({ browserName }) => browserName !== "chromium", "işlemci yavaşlatma ve LoAF yalnızca Chromium'da")
test.skip(({ isMobile }) => !isMobile, "alt pencere sürüklemesi telefonda")

async function haritaAc(page: Page) {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.addInitScript(() => {
    try {
      localStorage.setItem("wk.kurulum", "1")
    } catch {
      /* depolama kapalı */
    }
  })
  await page.goto("/harita/")
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  // Açılıştaki konum ve liste hesapları bitsin; ölçülen yalnızca sürükleme olsun
  await page.waitForTimeout(1500)
}

/** Ölçümü başlatır: bundan sonraki uzun animasyon karelerinin süreleri window.__kareler'e yazılır. */
const olcumBaslat = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __kareler: number[] }
    w.__kareler = []
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) w.__kareler.push(e.duration)
    }).observe({ type: "long-animation-frame" })
  })
const kareler = (page: Page) => page.evaluate(() => (window as unknown as { __kareler: number[] }).__kareler)

/** Tutamağı tutup verilen yüksekliğe sürükler (adım adım, parmak hareketi gibi). */
async function surukle(page: Page, hedefY: number) {
  const b = await page.locator("#handle").boundingBox()
  if (!b) throw new Error("tutamak yok")
  await page.mouse.move(b.x + b.width / 2, b.y + 12)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, hedefY, { steps: 20 })
  await page.mouse.up()
  await page.waitForTimeout(300)
}

test("alt pencere yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  await haritaAc(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: YAVASLATMA })
  await olcumBaslat(page)
  const v = await page.locator("#v-harita").boundingBox()
  if (!v) throw new Error("harita yok")
  for (let i = 0; i < 3; i++) {
    await surukle(page, v.y + v.height * 0.2)
    await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
    await surukle(page, v.y + v.height * 0.5)
    await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
    await surukle(page, v.y + v.height - 20)
    await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  }
  const l = await kareler(page)
  console.log(`uzun kareler (ms): ${l.map(Math.round).join(", ") || "yok"}`)
  expect(Math.max(0, ...l)).toBeLessThan(EN_UZUN_KARE_MS)
  expect(l.length).toBeLessThanOrEqual(EN_COK_UZUN_KARE)
})
