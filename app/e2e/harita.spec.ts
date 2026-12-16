import { expect, test, type Page } from "@playwright/test"

// Harita sayfası (/harita/): konum İstanbul (Beşiktaş). Harita döşemeleri dış sunucudan alınmaz (boş yanıt).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

async function ac(page: Page, yol = "/harita/", kurulum = true) {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  if (kurulum) await page.addInitScript(() => { try { localStorage.setItem("wk.kurulum", "1") } catch { /* yok */ } })
  await page.goto(yol)
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
}
// Telefonda liste kapalı başlar: tutamağa dokununca yarıya açılır
async function listeyiAc(page: Page) {
  const s = await page.locator("#v-harita").getAttribute("data-s")
  if (s === "peek" && await page.locator("#handle").isVisible() && (page.viewportSize()?.width || 0) < 900) await page.locator("#handle").click()
  await expect(page.locator(".stn").first()).toBeVisible()
}

test("harita açılır: istasyonlar haritada ve listede", async ({ page }) => {
  await ac(page)
  await expect(page.locator(".leaflet-marker-icon")).not.toHaveCount(0)
  await expect(page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" })).toHaveAttribute("aria-current", "page")
  await listeyiAc(page)
})

test("istasyon detayı açılır, yol tarifi menüsü ve listeye dönüş çalışır", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  // Konum gelince harita oraya kayar ve liste değişir: önce liste durulsun, sonra satır kimliğiyle seçilir
  const ilk = () => page.locator(".stn").first().getAttribute("data-sid")
  await expect(async () => { const a = await ilk(); await page.waitForTimeout(800); expect(await ilk()).toBe(a) }).toPass({ timeout: 20_000 })
  const sid = await page.locator(".stn").first().getAttribute("data-sid"), satir = page.locator(`.stn[data-sid="${sid}"]`)
  const ad = (await satir.locator(".nm").innerText()).replace("En ucuz", "").trim()
  await satir.click()
  await expect(page.locator(".dtitle .dn")).toContainText(ad.split("\n")[0])
  await expect(page.locator("dl.kv")).toBeVisible()
  await page.getByRole("button", { name: "Yol tarifi al" }).click()
  const d = page.getByRole("dialog", { name: "Hangi uygulamayla gidelim?" })
  await expect(d).toBeVisible()
  await expect(d.getByRole("link", { name: /Google Haritalar/ })).toHaveAttribute("href", /google\.com\/maps\/dir/)
  await d.getByRole("button", { name: "Vazgeç" }).click()
  await expect(d).toBeHidden()
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect(page.locator(".dtitle")).toHaveCount(0)
  await expect(page.locator(".stn").first()).toBeVisible()
})

test("filtre penceresi: seçim sayısı, istasyon sayısı ve Esc ile kapanma", async ({ page }) => {
  await ac(page)
  const fb = page.getByRole("button", { name: /^Filtreler/ })
  await fb.click()
  const d = page.getByRole("dialog", { name: "Harita filtreleri" })
  await expect(d).toBeVisible()
  const ok = d.locator("#mfs-ok"), once = await ok.innerText()
  await d.getByRole("button", { name: /^Kart indirimi/ }).click()
  await expect(d.getByRole("button", { name: /^Kart indirimi/ })).toHaveAttribute("aria-pressed", "true")
  await expect(ok).not.toHaveText(once)
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await expect(page.locator("#mf-n")).toHaveText("1")
  await expect(page.getByRole("group", { name: "Hızlı filtreler" }).getByRole("button", { name: "Kart indirimi" })).toHaveAttribute("aria-pressed", "true")
  // Temizle her şeyi kaldırır
  await fb.click()
  await d.getByRole("button", { name: "Temizle" }).click()
  await d.locator("#mfs-ok").click()
  await expect(d).toBeHidden()
  await expect(page.locator("#mf-n")).toBeHidden()
})

test("akım türü düğmesi haritayı süzer", async ({ page }) => {
  await ac(page)
  const dc = page.getByRole("group", { name: "Akım türü" }).getByRole("button", { name: /^DC: hızlı/ })
  const once = await page.locator("#sh-h b").innerText()
  await dc.click()
  await expect(dc).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#sh-h b")).not.toHaveText(once)
})

test("yer arama: il/ilçe sonucuna dokununca yer kartı açılır", async ({ page }) => {
  await ac(page)
  const q = page.getByRole("searchbox", { name: /^Yer ara/ })
  await q.fill("Kadıköy")
  const r = page.getByRole("region", { name: "Arama sonuçları" })
  await expect(r.getByRole("button", { name: /^Kadıköy/ }).first()).toBeVisible()
  await r.getByRole("button", { name: /^Kadıköy/ }).first().click()
  await expect(r).toBeHidden()
  await expect(page.locator(".yerk")).toContainText("Kadıköy")
  await expect(page.locator("#sh-h")).toContainText("Kadıköy çevresinde")
  await page.getByRole("button", { name: "Yeri kapat" }).click()
  await expect(page.locator(".yerk")).toHaveCount(0)
})

test("yardım penceresi açılır ve kapanır", async ({ page }) => {
  await ac(page)
  await page.getByRole("button", { name: /^Yardım/ }).click()
  const d = page.getByRole("dialog", { name: "Yardım" })
  await expect(d).toBeVisible()
  await expect(d.getByText("Şarj ağının indirimi")).toBeVisible()
  await d.getByRole("button", { name: "Tamam" }).click()
  await expect(d).toBeHidden()
})

test("süresi dolmuş kampanya bağlantısı bildirilir", async ({ page }) => {
  await ac(page, "/harita/#kamp=yok-boyle-bir-kampanya")
  await expect(page.locator("#mapmsg")).toContainText("süresi dolmuş")
})

test("ilk ziyarette hızlı kurulum açılır; seçimler profile yazılır, bir daha açılmaz", async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.goto("/")
  await expect(page).toHaveURL(/\/harita\/$/)
  const d = page.getByRole("dialog", { name: "Hızlı kurulum" })
  await expect(d).toBeVisible()
  await expect(d).toContainText("Hangi kartların var?")
  await d.getByRole("button", { name: "Garanti BBVA" }).click()
  await expect(d.getByRole("button", { name: "Garanti BBVA" })).toHaveAttribute("aria-pressed", "true")
  await d.getByRole("button", { name: "İleri" }).click()
  await expect(d).toContainText("Hangi şarj uygulamalarını kullanıyorsun?")
  await d.getByRole("button", { name: "İleri" }).click()
  await d.getByRole("searchbox", { name: "Araç ara" }).fill("t10x")
  await d.getByRole("button", { name: "Togg T10X" }).click()
  await d.getByRole("button", { name: /^V2 RWD Uzun Menzil/ }).first().click()
  await expect(d).toContainText("Seçili: Togg T10X")
  await d.getByRole("button", { name: "Bitir" }).click()
  await expect(d).toBeHidden()
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("wattkac.profil.v1") || "{}"))
  expect(p.banka).toEqual(["garanti"])
  expect(p.araclar[0].marka).toBe("Togg")
  expect(p.arac).toBe("Togg")
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await expect(page.getByRole("dialog", { name: "Hızlı kurulum" })).toBeHidden()
})

test.describe("Ana siteden yönlendirme", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => { try { localStorage.setItem("wk.kurulum", "1") } catch { /* yok */ } })
  })
  test("ana sayfa haritayı açar", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/harita\/$/)
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  })
  test("eski kampanya bağlantısı kampanyayla birlikte geçer", async ({ page }) => {
    await page.goto("/#g=harita&kamp=yok-boyle-bir-kampanya")
    await expect(page).toHaveURL(/\/harita\/#kamp=yok-boyle-bir-kampanya$/)
    await expect(page.locator("#mapmsg")).toContainText("süresi dolmuş")
  })
  test("bölüm çubuğundan Kampanyalar sayfasına geçilir ve haritaya dönülür", async ({ page }) => {
    await page.goto("/harita/")
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }).click()
    await expect(page).toHaveURL(/\/kampanya\/$/)
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    await expect(page).toHaveURL(/\/harita\/$/)
  })
  test("istasyon detayındaki Hata bildir geri bildirim formunu istasyonla açar", async ({ page }) => {
    await page.goto("/harita/")
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    await listeyiAc(page)
    await page.locator(".stn").first().click()
    await page.getByRole("link", { name: "Hata bildir" }).click()
    await expect(page).toHaveURL(/\/geri\/#fbs=/)
    await expect(page.locator("#fb-ctx")).toContainText("İstasyon:")
    await expect(page.getByRole("button", { name: "İstasyon / konum" })).toHaveAttribute("aria-pressed", "true")
  })
})
