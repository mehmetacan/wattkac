import { expect, test, type Page } from "@playwright/test"
import { ac as asistanAc } from "./asistanYardim"
import { AGRI, basla, yolda } from "./doguYardim"
import { haritaAc, listeyiAc } from "./yardimci"

// Sayfa, veri dosyası ve harita altlığı ayrı ayrı erişilemez olabilir (27 Aralık 2026, test paketi):
// ağ hatası "istasyon yok" diye okunmaz, altlık yokken liste kullanılır, verinin tarihi görünür.

const karosuz = async (page: Page) => {
  await page.route("**/istasyonlar.json*", r => r.fulfill({ status: 503, body: "" }))
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/harita/")
}

test("istasyon dosyası alınamazsa hata yazar, “istasyon yok” demez; yeniden deneyince liste gelir", async ({
  page,
}) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.abort())
  await karosuz(page)
  await expect(page.locator("#mapmsg")).toContainText("İstasyon verisi alınamadı", { timeout: 25_000 })
  await expect(page.locator("#v-harita")).not.toContainText(/istasyon yok|0 istasyon/)
  await page.unroute("**/istasyonlar.json*")
  await page.getByRole("button", { name: "Tekrar dene" }).click()
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
})

test("açılışta kampanya ve istasyon alınamazsa yeniden deneyince kampanyalar da yüklenir", async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.route("**/kampanyalar.json*", r => r.fulfill({ status: 503, body: "" }))
  await karosuz(page)
  await expect(page.locator("#mapmsg")).toContainText("İstasyon verisi alınamadı", { timeout: 25_000 })
  await page.unroute("**/kampanyalar.json*")
  await page.unroute("**/istasyonlar.json*")
  await page.getByRole("button", { name: "Tekrar dene" }).click()
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
  await listeyiAc(page)
  await expect(page.locator('.stn [aria-label*="kampanyası"]').first()).toBeVisible()
})

test("harita altlığı gelmezse liste ve istasyon ayrıntısı çalışır, verinin tarihi görünür", async ({ page }) => {
  await haritaAc(page)
  await page.unroute(/tile\.openstreetmap\.org/)
  await page.route(/tile\.openstreetmap\.org/, r => r.abort())
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
  await expect(page.locator("#v-harita .atif")).toContainText(/\d{1,2} \p{L}+ \d{4}|\d{2}\.\d{2}\.\d{4}/u)
  await listeyiAc(page)
  await page.locator(".stn").first().click()
  await expect(page.locator(".dhead")).toBeVisible()
})

/** Yalnızca harfler ve rakamlar: simge, noktalama ve satır sonu sayılmaz. */
const sade = (t: string) =>
  t
    .toLocaleLowerCase("tr")
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
/** Düğmenin görünen yazısı erişilebilir adında geçmeli (WCAG 2.5.3): sesle komut verenler gördüğünü söyler. */
async function uyumsuzAdlar(page: Page) {
  const l = await page
    .locator("#v-harita :is(button, a)[aria-label]")
    .evaluateAll(d => d.map(b => [b.ariaLabel ?? "", b.checkVisibility() ? (b as HTMLElement).innerText : ""]))
  return l.filter(([ad, yazi]) => !sade(ad).includes(sade(yazi)))
}

test("düğmelerin erişilebilir adı görünen yazıyı içerir: açılışta, yolda ve boş sonuçta", async ({ page }) => {
  const d = await basla(page, AGRI)
  expect(await uyumsuzAdlar(page)).toEqual([])
  await yolda(page, d, "Iğdır'a", 4)
  expect(await uyumsuzAdlar(page)).toEqual([])
  await page.getByRole("button", { name: /^Yol üstü: Iğdır/ }).waitFor()
})

test("%200 büyütmede haritadan listeye geçilir, istasyon açılır ve dönülür", async ({ page }) => {
  // Tarayıcının %200 büyütmesi ekranı CSS pikselinde yarıya indirir
  const e = page.viewportSize() ?? { width: 412, height: 839 }
  await page.setViewportSize({ width: Math.max(320, Math.round(e.width / 2)), height: Math.round(e.height / 2) })
  await asistanAc(page, false)
  await listeyiAc(page)
  await page.locator(".stn").first().click()
  await expect(page.locator(".dhead")).toBeVisible()
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect(page.locator(".stn").first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
