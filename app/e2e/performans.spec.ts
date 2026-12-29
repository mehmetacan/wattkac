// Alt pencere performansı (harita ve rota planı): orta seviye bir telefonu taklit etmek için işlemci 4 kat yavaşlatılır,
// alt pencere tutamaktan defalarca sürüklenir ve uzun animasyon kareleri (Long Animation Frames) ölçülür.
import { expect, test, type Locator, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { plan, planla, profilliAc } from "./yardimci"

/** İşlemci yavaşlatma katı (Chrome DevTools'taki "4x slowdown"). */
const YAVASLATMA = 4
/** Sürükleme sırasında 50 ms'yi aşan karelerin en uzunu (yavaşlatılmış işlemcide). */
const EN_UZUN_KARE_MS = 120
/** Sürükleme sırasında 50 ms'yi aşan kare sayısı. */
const EN_COK_UZUN_KARE = 6

test.beforeEach(({ browserName, isMobile }) => {
  yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
  yalnizcaBurada(!isMobile, "yalnizcaTelefon")
})

const karoYok = (page: Page) => page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))

async function haritaAc(page: Page) {
  await karoYok(page)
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
    const l: number[] = []
    window.__kareler = l
    new PerformanceObserver(g => {
      for (const e of g.getEntries()) l.push(e.duration)
    }).observe({ type: "long-animation-frame" })
  })
const kareler = (page: Page) => page.evaluate(() => window.__kareler ?? [])

/** Tutamağı tutup verilen yüksekliğe sürükler (adım adım, parmak hareketi gibi). */
async function surukle(page: Page, hedefY: number, tutamak: Locator = page.locator("#handle")) {
  const b = await tutamak.boundingBox()
  if (!b) throw new Error("tutamak yok")
  await page.mouse.move(b.x + b.width / 2, b.y + 12)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, hedefY, { steps: 20 })
  await page.mouse.up()
  await page.waitForTimeout(300)
}

async function yavaslat(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: YAVASLATMA })
  await olcumBaslat(page)
}

async function karelerUygun(page: Page) {
  const l = await kareler(page)
  console.log(`uzun kareler (ms): ${l.map(Math.round).join(", ") || "yok"}`)
  expect(Math.max(0, ...l)).toBeLessThan(EN_UZUN_KARE_MS)
  expect(l.length).toBeLessThanOrEqual(EN_COK_UZUN_KARE)
}

// Kesirli yükseklik pencere kayarken bir 48 bir 49 okunur: ölçü her karede yeniden yazılır, bütün sayfa yeniden hesaplanır
test("alt pencerenin başlık satırı tam piksel yüksekliktedir", async ({ page }) => {
  await haritaAc(page)
  const y = await page.locator("#handle .sh-h").evaluate(e => e.getBoundingClientRect().height)
  expect(y).toBeGreaterThan(0)
  expect(y % 1).toBe(0)
})

test("alt pencere yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  await haritaAc(page)
  await yavaslat(page)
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
  await karelerUygun(page)
})

test("rota planı alt penceresi yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  await karoYok(page)
  await profilliAc(page)
  await planla(page)
  await page.waitForTimeout(1500)
  await yavaslat(page)
  const p = plan(page)
  const tutamak = p.getByRole("button", { name: /^Paneli (büyüt|küçült)$/ })
  const H = page.viewportSize()?.height ?? 0
  /** Panelin ekranda görünen yüksekliğinin ekrana oranı. */
  const oran = async () => (H - ((await p.boundingBox())?.y ?? H)) / H
  for (let i = 0; i < 3; i++) {
    await surukle(page, H * 0.1, tutamak)
    await expect.poll(oran).toBeGreaterThan(0.8)
    await surukle(page, H * 0.5, tutamak)
    await expect.poll(oran).toBeLessThan(0.6)
    await expect.poll(oran).toBeGreaterThan(0.35)
    await surukle(page, H - 20, tutamak)
    await expect.poll(oran).toBeLessThan(0.3)
  }
  await karelerUygun(page)
})
