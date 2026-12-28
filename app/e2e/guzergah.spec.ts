import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc, kesin, kutu, plan, planla, profilliAc } from "./yardimci"

// Aranan yer ve yol üstü (19 Aralık 2026, kullanıcı isteği): telefonda alt pencere kapalıyken yarım liste görünmez,
// sayaç ve "Listele" yer kartının altında; yol üstünde yalnızca menzil çubuğu. Alternatif güzergâhlar haritada süre/km
// balonlarıyla seçilir (harita yol üstü ve rota planlama). Antalya → İstanbul kaydında iki güzergâh var (e2e/veri/rota/).

test.use({ geolocation: { latitude: 37.03, longitude: 30.6 } })

const dar = (page: Page) => (page.viewportSize()?.width ?? 1000) < 900

async function istanbulAra(page: Page) {
  await haritaAc(page)
  await page.getByRole("combobox", { name: /^Yer ara/ }).fill("İstanbul")
  await page
    .getByRole("region", { name: "Arama sonuçları" })
    .getByRole("button", { name: /^İstanbul/ })
    .first()
    .click()
  await expect(page.locator(".yerk")).toContainText("İstanbul")
}

/** Seçili olmayan (gri) çizginin 12 px yanında, üstünde işaret ya da pencere olmayan bir yer; tarayıcıda çalışır. */
function yolYani() {
  const c = document.querySelector<SVGPathElement>('path[stroke="#8B95A7"]')
  const m = c?.getScreenCTM()
  if (!c || !m) return null
  const boy = c.getTotalLength()
  // Ortadan uçlara: uçlarda iki yol aynı yerden geçer
  for (let i = 0; i < 30; i++) {
    const p = c.getPointAtLength(boy * (0.5 + (i % 2 ? i : -i) / 80)).matrixTransform(m)
    const n = { x: p.x + 12, y: p.y }
    const el = document.elementFromPoint(n.x, n.y)
    if (el?.closest(".leaflet-container") && !el.closest(".leaflet-marker-icon")) return n
  }
  return null
}

/** Harita hareketi bitince seçili olmayan güzergâhın yanına dokunur. */
async function yolaDokun(page: Page) {
  await dursun(page.locator(".gb").first())
  const n = kesin(await page.evaluate(yolYani), "yolun yanında boş yer")
  await page.mouse.click(n.x, n.y)
}

/** Süre balonlarının üstüne bindiği şarj durağı sayısı; tarayıcıda çalışır. */
function ortulenDurak() {
  const balon = [...document.querySelectorAll(".gb")].map(e => e.getBoundingClientRect())
  return [...document.querySelectorAll(".wk-durak")].filter(e => {
    const d = e.getBoundingClientRect()
    return balon.some(b => b.left < d.right && d.left < b.right && b.top < d.bottom && d.top < b.bottom)
  }).length
}

/** Yol üstünde pencere yukarı çekilince önce yarımda durur: menzil, süzgeçler ve "Listele" düğmesi; istasyon görünmez. */
async function yarimPencere(page: Page) {
  await dursun(page.locator("#handle"))
  const t = await kutu(page.locator("#handle"))
  await page.mouse.move(t.x + 60, t.y + 12)
  await page.mouse.down()
  await page.mouse.move(t.x + 60, t.y - 160, { steps: 8 })
  await page.waitForTimeout(100)
  await page.mouse.move(t.x + 60, t.y - 161)
  await page.mouse.up()
  const v = page.locator("#v-harita")
  await expect(v).toHaveAttribute("data-s", "half")
  const listele = page.getByRole("button", { name: /istasyonu listele$/ })
  await expect(listele).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole("slider")).toBeInViewport()
  await expect(page.getByRole("group", { name: "Yakınında" })).toBeInViewport()
  // Parmak gibi yerinden basılır: Playwright'ın tıklaması düğmeyi görünür yapmak için listeyi ara sıra kaydırıyor
  await dursun(listele)
  const l = await kutu(listele)
  await page.mouse.click(l.x + l.width / 2, l.y + l.height / 2)
  await expect(v).toHaveAttribute("data-s", "full")
  await expect(page.locator(".stn").first()).toBeInViewport()
  await dursun(page.locator("#handle"))
  // Süzgeç satırı tek satır; sıralama süzgeçlerin altında, ilk istasyonun üstünde
  const sira = await kutu(page.getByRole("combobox", { name: "Sırala" }))
  const uyg = await kutu(page.getByRole("button", { name: /^Uygulama seç/ }))
  const akim = await kutu(page.locator(".sortbar .seg"))
  const cevre = await kutu(page.getByRole("group", { name: "Yakınında" }))
  expect(sira.y).toBeGreaterThanOrEqual(cevre.y + cevre.height)
  expect(sira.y + sira.height).toBeLessThanOrEqual((await kutu(page.locator(".stn").first())).y)
  expect(Math.abs(uyg.y + uyg.height / 2 - akim.y - akim.height / 2)).toBeLessThan(3)
  await page.locator("#handle .sh-y").click()
  await expect(v).toHaveAttribute("data-s", "peek")
}

test("aranan yer: sayaç kartın altında; telefonda liste kapalı, Listele tam açar", async ({ page }) => {
  await istanbulAra(page)
  const say = page.locator("#sh-h")
  await expect(say).toContainText(/\d+ istasyon · İstanbul çevresinde/)
  // Sayaç satırı Rota planla / Yol üstü düğmelerinin altında
  // Panel kayarken de doğru olsun diye iki kutu aynı anda ölçülür
  const altinda = await page.evaluate(() => {
    const k = document.querySelector(".yerk")?.getBoundingClientRect()
    const s = document.querySelector("#sh-h")?.getBoundingClientRect()
    return !!k && !!s && s.top >= k.bottom - 1
  })
  expect(altinda).toBe(true)
  yalnizcaBurada(!dar(page), "yalnizcaTelefon")
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  await expect(page.getByRole("combobox", { name: "Sırala" })).not.toBeInViewport()
  await expect(page.locator(".stn").first()).not.toBeInViewport()
  await say.getByText("Listele").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeInViewport()
  await expect(page.locator(".stn").first()).toBeInViewport()
  await page.locator("#sh-h").getByText("Haritaya dön").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  await expect(page.locator(".yerk")).toBeInViewport()
})

test("yol üstü: yalnızca menzil çubuğu; alternatif güzergâh haritadaki balonla seçilir", async ({ page }) => {
  await istanbulAra(page)
  await page.getByRole("button", { name: "Yol üstü istasyonlar" }).click()
  await page.getByRole("button", { name: "1 km", exact: true }).click()
  await expect(page.locator("#sh-h")).toContainText("İstanbul yolunda")
  await expect(page.getByRole("slider", { name: "Şarjım kaç km götürür?" })).toBeInViewport()
  // Güzergâh çipleri listede değil; seçili olmayan güzergâhın haritada süresini yazan balonu var
  await expect(page.getByRole("group", { name: "Güzergâh" })).toHaveCount(0)
  const balon = page.locator(".gb")
  await expect(balon).toHaveCount(1)
  await expect(balon).toContainText("9 sa 47 dk")
  if (dar(page)) {
    await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
    await expect(page.locator(".stn").first()).not.toBeInViewport()
  }
  if (dar(page)) await yarimPencere(page)
  // Harita güzergâhlara sığınca balon ekrana gelir (önceden tıklanırsa Playwright haritayı kaydırmaya çalışır)
  await expect(balon).toBeInViewport()
  await balon.click()
  await expect(balon).toHaveCount(1)
  await expect(balon).toContainText("9 sa 12 dk")
  await expect(page.getByText(/İstanbul yolu · \d+ istasyon/)).toBeVisible()
  // Yola yakın dokunuş da seçer: çizginin 12 px yanı
  await yolaDokun(page)
  await expect(balon).toContainText("9 sa 47 dk")
  if (!dar(page)) return
  await page.locator("#sh-h").getByText("Filtrele").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
  await page.getByRole("button", { name: /istasyonu listele$/ }).click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toHaveValue("yol")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeInViewport()
  // Yakındaki yer çipleri araç satırının altında (simgeye gerek kalmadan) görünür
  await expect(page.getByRole("group", { name: "Yakınında" }).getByRole("button").first()).toBeInViewport()
})

test("rota planlama: alternatif güzergâh haritada seçilince plan o yolla yeniden kurulur", async ({ page }) => {
  await profilliAc(page)
  await planla(page)
  const mesafe = (km: string) => plan(page).getByText(`${km} km`, { exact: true })
  await expect(mesafe("759")).toBeVisible()
  // Yalnızca öbür güzergâhın balonu var: seçilininki yolundaki istasyonları örtmesin (23 Aralık 2026, kullanıcı kararı)
  const balon = page.locator(".gb")
  await expect(balon).toHaveCount(1)
  await expect(balon).toContainText("854 km")
  // Balon şarj durağının önüne geçmez (23 Aralık 2026, kullanıcı bildirimi)
  await expect(page.locator(".wk-durak").first()).toBeVisible()
  // Dokunma hedefi kuralı kabı büyütürse balon ucundan kayar
  await expect(page.locator(".gbx")).toHaveCSS("height", "0px")
  await expect.poll(() => page.evaluate(ortulenDurak)).toBe(0)
  await expect(balon).toBeInViewport()
  await balon.click()
  await expect(balon).toHaveCount(1)
  await expect(balon).toContainText("759 km")
  // Plan özetindeki mesafe yeni güzergâhınki
  await expect(mesafe("854")).toBeVisible()
  await expect.poll(() => page.evaluate(ortulenDurak)).toBe(0)
  await yolaDokun(page)
  await expect(mesafe("759")).toBeVisible()
  await expect(balon).toContainText("854 km")
})
