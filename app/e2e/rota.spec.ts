import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { durakAc, kesin, kutu, mobil, plan, planla, profilliAc, yerSec } from "./yardimci"

/** Alt pencerenin ekranda görünen yüksekliği, px. */
const gorunenPanel = async (page: Page) =>
  Math.round(kesin(page.viewportSize(), "ekran").height - (await kutu(plan(page))).y)

/** Plan haritasında işaretsiz, balonlardan uzak bir yer; tarayıcıda çalışır. */
function bosNokta() {
  const sol = innerWidth >= 768 ? 500 : 52
  for (let y = 130; y < innerHeight * 0.45; y += 20)
    for (const x of [innerWidth - 50, sol]) {
      const l = [-30, 0, 30].flatMap(d => [-30, 0, 30].map(e => document.elementFromPoint(x + d, y + e)))
      if (l.every(el => el?.closest(".leaflet-container") && !el.closest(".leaflet-marker-icon, .leaflet-popup")))
        return { x, y }
    }
  return null
}

test.describe("Rota formu", () => {
  test("tek ekrana sığar; bölüm çubuğunda ayrı Rota sekmesi yok", async ({ page }) => {
    await profilliAc(page)
    await expect(page).toHaveTitle(/Rota planla/)
    const nav = page.getByRole("navigation", { name: "Bölümler" })
    await expect(nav.getByRole("link")).toHaveCount(2)
    await expect(nav.getByRole("link", { name: "Rota planla" })).toHaveCount(0)
    await expect(nav.getByRole("link", { name: "Harita" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^Araç: Togg T10X/ })).toBeVisible()
    // Sayfa aşağı yukarı kaymaz (kullanıcı isteği: tek ekran)
    const tasma = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    expect(tasma).toBeLessThanOrEqual(1)
    // Planla düğmesi ekranda, bölüm çubuğunun üstünde
    const pl = await kutu(page.getByRole("button", { name: "Planla" }))
    const alt = mobil(page) ? (await kutu(nav)).y + 1 : kesin(page.viewportSize(), "ekran").height
    expect(pl.y + pl.height).toBeLessThanOrEqual(alt)
  })

  test("varış seçilmeden planlanmaz, hata okunur", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: "Planla" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "Nereye gideceğini seç." })).toBeVisible()
  })

  test("yer seçme penceresi yerli dialog; Esc ile kapanır, odak geri döner", async ({ page }) => {
    await profilliAc(page)
    const alan = page.getByRole("button", { name: /^Nereye\?/ })
    await alan.click()
    await expect(page.locator("dialog[open]")).toHaveCount(1)
    await expect(page.getByRole("dialog", { name: "Nereye?" }).getByRole("combobox")).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(page.locator("dialog[open]")).toHaveCount(0)
    await expect(alan).toBeFocused()
  })

  test("ara durak eklenir (arama hemen açılır) ve kaldırılır", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: "Ara durak ekle" }).click()
    const d = page.getByRole("dialog", { name: "Ara durak" })
    await expect(d.getByRole("combobox")).toBeFocused()
    await d.getByRole("combobox").fill("Burdur")
    await d
      .getByRole("option", { name: /^Burdur/ })
      .first()
      .click()
    await expect(d).toBeHidden()
    await page.getByRole("button", { name: /Burdur kaldır/ }).click()
    await expect(page.getByRole("button", { name: /^Ara durak (seçilmedi|Burdur)$/ })).toHaveCount(0)
  })

  test("ara durak plan haritasında adı yazan belirgin iğneyle görünür", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: "Ara durak ekle" }).click()
    const d = page.getByRole("dialog", { name: "Ara durak" })
    await d.getByRole("combobox").fill("Burdur")
    await d
      .getByRole("option", { name: /^Burdur/ })
      .first()
      .click()
    await planla(page)
    const igne = page.locator(".wk-ara > span")
    await expect(igne).toHaveCount(1)
    await expect(igne).toContainText("Burdur")
    await expect(page.locator(".leaflet-marker-icon[title^='Ara durak: Burdur']")).toHaveCount(1)
    // Küçük nokta değil: en az 24 px yüksek, koyu zeminli
    await expect(async () => {
      const k = await igne.evaluate(el => ({
        h: el.getBoundingClientRect().height,
        bg: getComputedStyle(el).backgroundColor,
      }))
      expect(k.h).toBeGreaterThanOrEqual(24)
      expect(k.bg).toBe("rgb(33, 30, 25)")
    }).toPass()
    // Google Haritalar'a aktarılan yolda ara durak da var, şarj duraklarıyla yol sırasında (Burdur ilk şarj durağından sonra)
    const href = await page.getByRole("link", { name: /Google Haritalar'da başlat/ }).getAttribute("href")
    const wp = kesin(new URL(kesin(href, "bağlantı")).searchParams.get("waypoints"), "waypoints").split("|")
    const bi = wp.indexOf("37.72480,30.28870")
    expect(bi).toBeGreaterThan(-1)
    const enlem = wp.map(w => Number(w.split(",")[0]))
    expect(enlem).toEqual(enlem.toSorted((a, b) => a - b))
  })

  test("yer seçilmemiş ara durak da kaldırılır", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: "Ara durak ekle" }).click()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("button", { name: "Ara durak seçilmedi" })).toBeVisible()
    await page.getByRole("button", { name: "Boş ara durak kaldır" }).click()
    await expect(page.getByRole("button", { name: "Ara durak seçilmedi" })).toHaveCount(0)
  })

  test("üç ara durakla sayfa kaymaz, Planla görünür kalır", async ({ page }) => {
    await profilliAc(page)
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: "Ara durak ekle" }).click()
      await page.keyboard.press("Escape")
    }
    await expect(page.getByRole("button", { name: "Ara durak seçilmedi" })).toHaveCount(3)
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1)
    await expect(page.getByRole("button", { name: "Planla" })).toBeInViewport()
    // Kartın altındaki alanlar kartın içinde kaydırılarak erişilir
    const s0 = page.getByRole("slider", { name: "Başlangıçta şarjım" })
    await s0.scrollIntoViewIfNeeded()
    await expect(s0).toBeInViewport()
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test("araç seçme penceresinde arama", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: /Togg T10X/ }).click()
    const d = page.getByRole("dialog", { name: "Aracını seç" })
    const ara = d.getByRole("combobox")
    // Liste aşağı kaydırılmışken yazılınca yalnızca uyan araçlar kalır ve liste başa döner
    const liste = d.getByRole("listbox")
    await liste.evaluate(el => el.scrollTo(0, 3000))
    await ara.pressSequentially("togg")
    expect(await liste.evaluate(el => el.scrollTop)).toBe(0)
    for (const ad of await d.getByRole("option").allInnerTexts()) expect(ad).toMatch(/Togg/i)
    await expect(d.getByRole("option").first()).toBeInViewport({ ratio: 1 })
    // Kutunun çevresinde siyah çerçeve yok
    expect(await ara.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("none")
    await ara.fill("ioniq 6")
    await d.getByRole("option").first().click()
    const dugme = page.getByRole("button", { name: /IONIQ 6/i })
    await expect(dugme).toBeVisible()
    // Dokunarak seçince düğmede odak halkası kalmaz; klavyeyle seçince çizilir
    expect(await dugme.evaluate(el => getComputedStyle(el).outlineStyle)).toBe("none")
    await page.reload()
    await expect(dugme).toBeVisible()
  })

  test("araç seçme penceresi klavyeyle kullanılır", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("button", { name: /Togg T10X/ }).click()
    const d = page.getByRole("dialog", { name: "Aracını seç" })
    const ara = d.getByRole("combobox")
    await ara.fill("ioniq 6")
    await ara.press("ArrowDown")
    await ara.press("ArrowDown")
    const ikinci = d.getByRole("option").nth(1)
    await expect(ikinci).toHaveAttribute("aria-selected", "true")
    await expect(ara).toHaveAttribute("aria-activedescendant", kesin(await ikinci.getAttribute("id"), "id"))
    await ara.press("Enter")
    await expect(d).toBeHidden()
    await expect(page.getByRole("button", { name: /IONIQ 6/i })).toBeVisible()
  })

  test("kaydırıcı klavyeyle değişir ve değeri okunur", async ({ page }) => {
    await profilliAc(page)
    const s = page.getByRole("slider", { name: "Başlangıçta şarjım" })
    await expect(s).toHaveAttribute("aria-valuetext", "%80")
    await s.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(s).toHaveAttribute("aria-valuetext", "%75")
  })

  test("depolama kapalıyken (gizli pencere, kısıtlı Safari) çalışır", async ({ page }) => {
    await page.addInitScript(() => {
      // Kısıtlı Safari / gizli pencere: okuma ve yazma hata verir
      Storage.prototype.getItem = Storage.prototype.setItem = () => {
        throw new DOMException("engelli", "SecurityError")
      }
    })
    await page.goto("/rota/")
    await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
    await page.getByRole("button", { name: /Aracını seç/ }).click()
    const d = page.getByRole("dialog", { name: "Aracını seç" })
    await d.getByRole("combobox").fill("T10X")
    await d.getByRole("option").first().click()
    await planla(page)
  })
})

test.describe("Konum izni yok", () => {
  test.use({ permissions: [] })
  test("açıklayıcı mesaj gösterilir", async ({ page }) => {
    await profilliAc(page)
    await yerSec(page, "Nereye?", "İstanbul")
    await page.getByRole("button", { name: "Planla" }).click()
    await expect(page.getByRole("alert").filter({ hasText: /[Kk]onum/ })).toBeVisible({ timeout: 20_000 })
  })
})

test.describe("Plan sayfası", () => {
  test("uzun yolda duraklar, özet ve harita", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const p = plan(page)
    await expect(p.getByText("Mesafe")).toBeVisible()
    const duraklar = p.locator("[data-durak]")
    expect(await duraklar.count()).toBeGreaterThan(0)
    await expect(page.locator(".wk-durak")).toHaveCount(await duraklar.count())
    await expect(p.getByRole("link", { name: /Google Haritalar/ })).toHaveAttribute("href", /google\.com\/maps\/dir/)
  })

  test("en hızlı / en ucuz seçimi", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const hizli = page.getByRole("radio", { name: "En hızlı" })
    await hizli.check()
    await expect(hizli).toBeChecked()
    await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  })

  test("haritada durağa dokununca kart açılır, alternatif seçilir", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const ilk = await plan(page).locator("[data-durak='0'] h3").innerText()
    await page.locator(".wk-durak").first().dispatchEvent("click")
    const kart = plan(page).locator("[data-durak='0']")
    await kart.getByRole("button", { name: "Değiştir" }).click()
    const alt = kart.locator("button", { hasText: "TL" }).first()
    await expect(alt).toBeVisible()
    const altAd = (await alt.locator("span").first().innerText()).split("\n")[0]
    // Liste gerçek sapma yanıtı gelince yeniden sıralanabilir: okunan istasyonun kendisine tıklanır
    await kart.locator("button", { hasText: altAd.trim() }).first().click()
    await expect(plan(page).locator("h3").filter({ hasText: altAd.trim() }).first()).toBeVisible()
    expect(altAd).not.toBe(ilk)
    await expect(plan(page).getByRole("button", { name: "Önerilen duraklara dön" })).toBeVisible()
  })

  test("durak kartı kısa: ayrıntı dokununca açılır, yeniden dokununca kapanır", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const kart = plan(page).locator("[data-durak='0']")
    await expect(kart).toContainText(/%\d+[\s\S]*%\d+/)
    await expect(kart).not.toContainText(/kWh|km|Varış/)
    await durakAc(page)
    await expect(kart).toContainText("kWh")
    await expect(kart.getByText(/^Varış/)).toBeVisible()
    await durakAc(page)
    await expect(kart).not.toContainText("kWh")
  })

  test("haritadaki durak seçimi boş yere ya da yeniden dokununca kalkar, panel önceki haline döner", async ({
    page,
  }) => {
    await profilliAc(page)
    await planla(page)
    const p = plan(page)
    const acik = p.locator("[data-durak] h3 button[aria-expanded=true]")
    if (mobil(page)) {
      await p.getByRole("button", { name: "Paneli büyüt" }).click()
      await page.getByRole("button", { name: "Paneli küçült" }).first().click()
      await expect.poll(async () => gorunenPanel(page)).toBe(150)
    }
    const durak = page.locator(".wk-durak").first()
    await durak.dispatchEvent("click")
    await expect(acik).toHaveCount(1)
    await durak.dispatchEvent("click")
    await expect(acik).toHaveCount(0)
    await durak.dispatchEvent("click")
    await expect(acik).toHaveCount(1)
    await expect(async () => {
      const n = kesin(await page.evaluate(bosNokta), "boş yer")
      await page.mouse.click(n.x, n.y)
      await expect(acik).toHaveCount(0, { timeout: 1000 })
    }).toPass()
    if (!mobil(page)) return
    await expect.poll(async () => gorunenPanel(page)).toBe(150)
    await expect(p.getByText("Mesafe")).toBeInViewport()
  })

  test("durak çıkarılır ve öneriye dönülür", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    await (await durakAc(page)).getByRole("button", { name: "Durağı çıkar" }).click()
    const geri = plan(page).getByRole("button", {
      name: "Önerilen duraklara dön",
    })
    await expect(geri).toBeVisible()
    await geri.click()
    await expect(geri).toBeHidden()
  })

  test("kısa yolda şarj durağı gerekmez", async ({ page }) => {
    await profilliAc(page)
    await planla(page, "Burdur")
    await expect(plan(page).getByText("0 şarj durağı")).toBeVisible()
  })

  test("tarayıcı geri tuşu forma döner, seçimler korunur", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    await page.goBack()
    await expect(page.getByRole("button", { name: "Planla" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^Nereye\? İstanbul/ })).toBeVisible()
  })

  test("Düzenle düğmesi forma döner", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    await page.getByRole("button", { name: "Düzenle" }).click()
    await expect(page.getByRole("button", { name: "Planla" })).toBeVisible()
  })

  test("alt panel tutamacı yüksekliği değiştirir (telefon)", async ({ page }) => {
    yalnizcaBurada(!mobil(page), "masaustuSabitPanel")
    await profilliAc(page)
    await planla(page)
    // Panel transform ile kayar: görünen yükseklik, ekranın altından panelin üst kenarına kadardır
    const p = plan(page)
    const gorunen = async () => kesin(page.viewportSize(), "ekran").height - (await kutu(p)).y
    const h0 = await gorunen()
    await p.getByRole("button", { name: "Paneli büyüt" }).click()
    await expect.poll(gorunen).toBeGreaterThan(h0 + 50)
    await page.getByRole("button", { name: "Paneli küçült" }).first().click()
    await expect.poll(gorunen).toBeLessThan(h0 + 50)
  })
})

test.describe("Tercihler penceresi", () => {
  test("açılır, değişiklik planı yeniden hesaplar, Esc ve Tamam kapatır", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    await page.getByRole("button", { name: "Tercihler" }).click()
    const d = page.getByRole("dialog", { name: "Tercihler" })
    await expect(d).toBeVisible()
    await expect(page.locator("dialog.wk-alt[open]")).toHaveCount(1)
    await d.getByRole("radio", { name: "150 kW+" }).check()
    await expect(d.getByRole("radio", { name: "150 kW+" })).toBeChecked()
    await page.keyboard.press("Escape")
    await expect(d).toBeHidden()
    await page.getByRole("button", { name: "Tercihler" }).click()
    await expect(d.getByRole("radio", { name: "150 kW+" })).toBeChecked()
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
    await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  })

  test("pencere açıkken arkadaki sayfa kaymaz", async ({ page, isMobile, browserName }) => {
    yalnizcaBurada(isMobile && browserName === "webkit", "mobilWebkitKaydirma")
    await profilliAc(page)
    await planla(page)
    await page.getByRole("button", { name: "Tercihler" }).click()
    const once = await page.evaluate(() => [
      scrollY,
      document.querySelector("[aria-label='Plan'] .overflow-y-auto, aside[aria-label='Plan']")?.scrollTop ?? 0,
    ])
    await page.mouse.move(20, 20)
    await page.mouse.wheel(0, 800)
    await page.waitForTimeout(300)
    const sonra = await page.evaluate(() => [
      scrollY,
      document.querySelector("[aria-label='Plan'] .overflow-y-auto, aside[aria-label='Plan']")?.scrollTop ?? 0,
    ])
    expect(sonra).toEqual(once)
  })
})

test.describe("Erişilebilirlik ve kullanıcı kararları", () => {
  test("her düğme ve bağlantının adı var; tek h1", async ({ page }) => {
    await profilliAc(page)
    const adsiz = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], input")]
        .filter(e => {
          const el = e as HTMLElement
          if (el.closest("dialog:not([open])") || el.offsetParent === null) return false
          const lab = (el as HTMLInputElement).labels?.length
          return !(
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            el.textContent?.trim() ||
            lab ||
            el.getAttribute("title")
          )
        })
        .map(e => e.outerHTML.slice(0, 80)),
    )
    expect(adsiz).toEqual([])
    expect(await page.locator("h1:not(dialog h1)").count()).toBe(1)
  })

  test("harita dışında yakınlaştırma kapalı (kullanıcı kararı)", async ({ page }) => {
    await profilliAc(page)
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /user-scalable=no/)
  })

  test("dokunmatik hedefler en az 44px (telefon)", async ({ page }) => {
    yalnizcaBurada(!mobil(page), "yalnizcaDokunmatik")
    await profilliAc(page)
    const kucuk = await page.evaluate(() =>
      [...document.querySelectorAll("button, a[href], input:not([type=radio])")]
        .filter(e => {
          const r = (e as HTMLElement).getBoundingClientRect()
          return (
            r.width &&
            r.height &&
            (r.height < 43.5 || r.width < 43.5) &&
            !(e as HTMLElement).closest("dialog:not([open])")
          )
        })
        .map(e => (e.getAttribute("aria-label") || e.textContent || e.tagName).slice(0, 40)),
    )
    expect(kucuk).toEqual([])
  })
})

test.describe("Ana siteyle geçiş", () => {
  test("bölüm çubuğundan haritaya gidilir", async ({ page }) => {
    await profilliAc(page)
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    await expect(page).toHaveURL(/\/harita\/$/)
  })

  test("eski #g=rota bağlantısı React sayfasını açar", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
    await page.goto("/#g=rota")
    await expect(page).toHaveURL(/\/rota\/$/)
    await expect(page.getByRole("button", { name: "Planla" })).toBeVisible()
  })
})
