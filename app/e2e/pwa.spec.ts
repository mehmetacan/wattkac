import { expect, test } from "@playwright/test"
import { kesin, profilliAc } from "./yardimci"

// PWA: ana ekrana eklenen uygulama; bağlantı yokken de açılmalı
test("manifest kurulabilir uygulama için gerekenleri taşır", async ({ page, request }) => {
  await page.goto("/rota/")
  const href = await page.locator('link[rel="manifest"]').getAttribute("href")
  const r = await request.get(kesin(href, "manifest bağlantısı"))
  expect(r.ok()).toBeTruthy()
  const m = await r.json()
  expect(m.name).toBeTruthy()
  expect(["standalone", "fullscreen", "minimal-ui"]).toContain(m.display)
  expect(m.start_url).toBeTruthy()
  const boy = (m.icons as { sizes: string; src: string }[]).map(i => i.sizes)
  expect(boy).toContain("192x192")
  expect(boy).toContain("512x512")
  for (const i of m.icons) expect((await request.get(new URL(i.src, r.url()).href)).ok(), i.src).toBeTruthy()
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
})

test("service worker kurulur, rota sayfası çevrimdışı açılır", async ({ page, context }) => {
  await profilliAc(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  // İlk açılışta denetim yoksa (ilk ziyaret) bir kez yenilenince sayfa ve dosyaları önbelleğe girer
  await page.reload()
  await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
  await expect(page.getByRole("button", { name: /Togg T10X/ })).toBeVisible()
  await context.setOffline(false)
})

test("çevrimdışıyken planlamada anlaşılır hata", async ({ page, context }) => {
  await profilliAc(page)
  await page.getByRole("button", { name: /^Nereye\?/ }).click()
  await page.getByRole("dialog").getByRole("combobox").fill("İstanbul")
  await page.getByRole("dialog").getByRole("option").first().click()
  await context.setOffline(true)
  await page.getByRole("button", { name: "Planla" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Rota alınamadı" })).toBeVisible()
  await context.setOffline(false)
})

test("harita sayfası çevrimdışı açılır", async ({ page, context }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.addInitScript(() => {
    try {
      localStorage.setItem("wk.kurulum", "1")
    } catch {
      /* yok */
    }
  })
  await page.goto("/harita/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await context.setOffline(false)
})

// 27 Aralık 2026, test paketi: ilk ziyaretin dosyaları service worker kurulmadan iner, ayrıca saklanmaları gerekir
test("harita ilk ziyaretten hemen sonra, arada yenilenmeden de çevrimdışı açılır", async ({ page, context }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/harita/")
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await page.goto("/harita/?kaynak=uygulama")
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await context.setOffline(false)
})

test("kampanyalar sayfası çevrimdışı açılır", async ({ page, context }) => {
  await page.goto("/kampanya/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.locator(".ksatir").first()).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator(".ksatir").first()).toBeVisible()
  await context.setOffline(false)
})

test("profilim sayfası çevrimdışı açılır", async ({ page, context }) => {
  await page.goto("/profil/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.getByRole("button", { name: "Kartlarım", exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole("button", { name: "Kartlarım", exact: true })).toBeVisible()
  await context.setOffline(false)
})

test("geri bildirim sayfası çevrimdışı açılır", async ({ page, context }) => {
  await page.goto("/geri/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect(page.getByRole("heading", { name: "Geri bildirim" })).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole("heading", { name: "Geri bildirim" })).toBeVisible()
  await context.setOffline(false)
})

// 22 Aralık 2026, kullanıcı bildirimi: yayından sonra telefonda eski sürüm kalıyordu.
// page.route kullanılmaz: istek kesme tarayıcı önbelleğini kapatır, service worker saklanan kopyaya hiç bakmaz.
test("açılışta sayfa az önce saklanan kopyadan değil sunucudan gelir", async ({ page }) => {
  await page.goto("/geri/")
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  await page.evaluate(async () => {
    const c = await caches.open((await caches.keys())[0])
    const headers = { "content-type": "text/html", "x-wk-alindi": String(Date.now()) }
    await c.put("/geri/?eski=1", new Response("<title>ESKI</title>", { headers }))
  })
  await page.goto("/geri/?eski=1")
  await expect(page.getByRole("heading", { name: "Geri bildirim" })).toBeVisible()
})

// 30 Aralık 2026, yayından saniyeler sonra: yeni dosya her sunucuya ulaşmadan istenince 404 bir yıl saklanıyor, sayfa bozuk kalıyordu
test("yayın anında bulunamayan dosya tarayıcıda takılı kalmaz", async ({ page }) => {
  const dosya = `/app-assets/gec-${crypto.randomUUID()}.css`
  const durum = () => page.evaluate(async u => (await fetch(u)).status, dosya)
  // Service worker'ın kurulmadığı ilk ziyaret: "yok" yanıtı tarayıcının önbelleğine girer
  await page.goto("/manifest.webmanifest")
  expect(await durum()).toBe(404)
  expect(await durum()).toBe(404)
  await page.goto("/harita/")
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy()
  expect(await durum()).toBe(200)
})
