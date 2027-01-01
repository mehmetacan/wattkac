// Harita motorunun başlayamadığı cihaz (WebGL yok): sayfa boş kalmaz, liste ve rota planı çalışır (Duet denetimi, 1 Ocak 2027).
import { expect, test } from "@playwright/test"
import { haritaAc, listeyiAc, plan, planla, profilliAc } from "./yardimci"

const ILETI = /Bu cihazda harita çizilemiyor/

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  }),
)

test("harita çizilemeyince istasyon listesi ve ayrıntı çalışır", async ({ page }) => {
  const hatalar: string[] = []
  page.on("pageerror", e => hatalar.push(e.message))
  await page.route(/electroop/, r => r.fulfill({ json: [], headers: { "access-control-allow-origin": "*" } }))
  await haritaAc(page)
  await expect(page.getByText(ILETI)).toBeVisible()
  await listeyiAc(page)
  await page.locator(".stn").first().click()
  await expect(page.locator(".dhead")).toBeVisible()
  expect(hatalar).toEqual([])
})

test("harita çizilemeyince rota planı açılır", async ({ page }) => {
  await profilliAc(page)
  await planla(page)
  await expect(page.getByText(ILETI)).toBeVisible()
  await expect(plan(page).getByText("şarj durağı")).toBeVisible()
})
