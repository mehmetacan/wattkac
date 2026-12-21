import { expect, test, type Page } from "@playwright/test"
import { ornekKampanya } from "./yardimci"

// Kampanyalar sayfası (/kampanya/): liste, süzgeç ve profil kuralları

const kartlar = (page: Page) => page.locator("#list .card")
const sayi = async (page: Page) => Number(/^\d+/.exec((await page.locator("#count").textContent()) ?? "")?.[0])

async function ac(page: Page, yol = "/kampanya/", profil?: Record<string, unknown>) {
  if (profil)
    await page.addInitScript(
      p => {
        try {
          localStorage.setItem("wattkac.profil.v1", JSON.stringify(p))
        } catch {
          /* yok */
        }
      },
      { v: 1, ...profil },
    )
  const hatalar: string[] = []
  page.on("pageerror", e => hatalar.push(e.message))
  await page.goto(yol)
  await expect(kartlar(page).first()).toBeVisible()
  return hatalar
}

test.describe("Kampanyalar sayfası", () => {
  test("bütün kampanyalar listelenir, bölüm çubuğunda Kampanyalar seçilidir", async ({ page }) => {
    const hatalar = await ac(page)
    await expect(page.locator("#count")).toHaveText(/^\d+ kampanya$/)
    expect(await kartlar(page).count()).toBe(await sayi(page))
    await expect(
      page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }),
    ).toHaveAttribute("aria-current", "page")
    await expect(page.locator("#upd")).toHaveText(/kontrol/)
    await expect(page.getByRole("link", { name: "+ Kartlarını seç" })).toHaveAttribute("href", "/profil/")
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wk.gorulen") || "[]").length)).toBe(
      await sayi(page),
    )
    expect(hatalar).toEqual([])
  })

  test("arama süzer ve adrese yazılır; sonuç yoksa süzgeçler temizlenir", async ({ page }) => {
    await ac(page)
    const hepsi = await sayi(page)
    await page.getByRole("searchbox", { name: "Ara" }).fill("Rotawatt")
    await expect(page.locator("#count span")).toHaveText(`/ ${hepsi}`)
    await expect(page).toHaveURL(/#q=Rotawatt$/)
    for (const k of await kartlar(page).all()) await expect(k).toContainText(/rotawatt/i)
    await page.getByRole("searchbox", { name: "Ara" }).fill("böyle bir şey yok")
    await expect(page.getByText("Bu seçime uyan kampanya yok.")).toBeVisible()
    await page.getByRole("button", { name: "Filtreleri temizle" }).click()
    await expect(page.locator("#count")).toHaveText(`${hepsi} kampanya`)
    await expect(page.getByRole("searchbox", { name: "Ara" })).toHaveValue("")
  })

  test("filtre penceresinde kart seçilir, Esc ile kapanır", async ({ page }) => {
    await ornekKampanya(page)
    await ac(page)
    await page.getByRole("button", { name: "Filtre" }).click()
    const d = page.getByRole("dialog", { name: "Filtreler" })
    await expect(d).toBeVisible()
    await expect(d.getByRole("button", { name: "Sonuçları göster" })).toBeFocused()
    await d.getByRole("button", { name: "Örnek Bank" }).click()
    await expect(d.getByRole("button", { name: "Örnek Bank" })).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("Escape")
    await expect(d).toBeHidden()
    await expect(page).toHaveURL(/#banka=ornekbank$/)
    await expect(kartlar(page)).toHaveCount(1)
    await expect(kartlar(page)).toContainText("%50 indirim")
    await expect(page.locator("#fcount")).toHaveText("1")
    await page.getByRole("button", { name: "Filtre" }).click()
    await d.getByRole("button", { name: "Temizle" }).click()
    await d.getByRole("button", { name: "Sonuçları göster" }).click()
    await expect(page.locator("#fcount")).toBeHidden()
    expect(await kartlar(page).count()).toBeGreaterThan(1)
  })

  test("adresteki süzgeç açılışta uygulanır; tür çipleri çalışır", async ({ page }) => {
    await ac(page, "/kampanya/#tip=uygulama&sirala=yeni")
    await expect(page.getByRole("button", { name: "Uygulama", exact: true })).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("combobox", { name: "Sırala" })).toHaveValue("yeni")
    await expect(page.locator("#list .card.banka")).toHaveCount(0)
    await expect(page.locator("h2.lh")).toHaveCount(0)
    // Şarj ağlarının kendi kampanyaları da "Uygulama" türünde (ayrı "Şarj ağı" türü yok)
    await expect(page.locator("#list .card.ag").first()).toBeVisible()
    await expect(page.getByRole("button", { name: "Şarj ağı", exact: true })).toHaveCount(0)
    await page.getByRole("button", { name: "Banka kartı", exact: true }).click()
    await page.getByRole("button", { name: "Uygulama", exact: true }).click()
    await expect(page).toHaveURL(/#tip=banka&sirala=yeni$/)
    await expect(page.locator("#list .card.ag")).toHaveCount(0)
    await expect(page.locator("#list .card.banka").first()).toBeVisible()
  })

  test("eski tip=ag bağlantısı Uygulama türünü açar", async ({ page }) => {
    await ac(page, "/kampanya/#tip=ag")
    await expect(page.getByRole("button", { name: "Uygulama", exact: true })).toHaveAttribute("aria-pressed", "true")
  })

  test("profildeki karta uyanlar: Bana uyanlar açık, kart rozeti görünür", async ({ page }) => {
    await ornekKampanya(page)
    await ac(page, "/kampanya/", { banka: ["ornekbank"] })
    const bana = page.getByRole("button", { name: "Bana uyanlar" })
    await expect(bana).toHaveAttribute("aria-pressed", "true")
    const ornek = kartlar(page).filter({ hasText: "Örnek Bank" })
    await expect(ornek.locator(".bdg.me")).toHaveText("Kartın")
    await expect(ornek).toHaveClass(/mine/)
    const uyan = await sayi(page)
    await bana.click()
    await expect(bana).toHaveAttribute("aria-pressed", "false")
    await expect(page).toHaveURL(/#bana=0$/)
    expect(await sayi(page)).toBeGreaterThan(uyan)
  })

  test("kart kısa; Detay kartı açar (katılım, şartlar, resmi sayfa); harita simgesi kampanyayı haritada süzer", async ({
    page,
  }) => {
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
    await ac(page)
    const k = kartlar(page).first()
    await expect(k.getByRole("link", { name: "Resmi sayfa ↗" })).toHaveCount(0)
    const detay = k.getByRole("button", { name: "Detay" })
    await detay.click()
    await expect(detay).toHaveAttribute("aria-expanded", "true")
    await expect(k.locator(".how")).toContainText("Kısaca şartlar")
    await expect(k.getByRole("link", { name: "Resmi sayfa ↗" })).toHaveAttribute("href", /^https?:\/\//)
    const kurum = (await k.locator(".kurum").textContent()) ?? ""
    await k.getByRole("link", { name: /haritada gör$/ }).click()
    await expect(page).toHaveURL(/\/harita\/#kamp=[\w-]+$/)
    await expect(page.locator(".fchip")).toContainText(kurum)
  })

  test("yardım penceresi açılır ve kapanır", async ({ page }) => {
    await ac(page)
    await page.getByRole("button", { name: /^Yardım/ }).click()
    const d = page.getByRole("dialog", { name: "Yardım" })
    await expect(d).toContainText("Banka kartı kampanyası")
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
  })
})

test.describe("Ana siteden kampanyalara", () => {
  test("eski #g=kamp bağlantısı süzgeçleriyle geçer", async ({ page }) => {
    await page.goto("/#g=kamp&tip=banka&q=garanti")
    await expect(page).toHaveURL(/\/kampanya\/#tip=banka&q=garanti$/)
    await expect(page.getByRole("searchbox", { name: "Ara" })).toHaveValue("garanti")
  })
  test("bildirim bağlantısı Bana uyanlar ile açılır", async ({ page }) => {
    await ac(page, "/kampanya/#bana=1", { banka: ["garanti"] })
    await expect(page.getByRole("button", { name: "Bana uyanlar" })).toHaveAttribute("aria-pressed", "true")
  })
  test("Profilim'deki Göster düğmesi profile uyan kampanyaları açar", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
        localStorage.setItem("wattkac.profil.v1", JSON.stringify({ v: 1, banka: ["garanti"] }))
      } catch {
        /* yok */
      }
    })
    await page.goto("/profil/")
    await page.getByRole("link", { name: "Göster" }).click()
    await expect(page).toHaveURL(/\/kampanya\/#bana=1$/)
    await expect(page.getByRole("button", { name: "Bana uyanlar" })).toHaveAttribute("aria-pressed", "true")
  })
  test("eski #g=kamp bağlantısı süzgeçsiz de Kampanyalar sayfasını açar", async ({ page }) => {
    await page.goto("/#g=kamp")
    await expect(page).toHaveURL(/\/kampanya\/$/)
  })
})
