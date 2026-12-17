import { expect, test } from "@playwright/test"
import { mobil, plan, planla, profilliAc, yerSec } from "./yardimci"

test.describe("Rota formu", () => {
  test("tek ekrana sığar; bölüm çubuğunda ayrı Rota sekmesi yok", async ({ page }) => {
    await profilliAc(page)
    await expect(page).toHaveTitle(/Rota planla/)
    const nav = page.getByRole("navigation", { name: "Bölümler" })
    await expect(nav.getByRole("link")).toHaveCount(3)
    await expect(nav.getByRole("link", { name: "Rota planla" })).toHaveCount(0)
    await expect(nav.getByRole("link", { name: "Harita" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^Araç: Togg T10X/ })).toBeVisible()
    // Sayfa aşağı yukarı kaymaz (kullanıcı isteği: tek ekran)
    const tasma = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    expect(tasma).toBeLessThanOrEqual(1)
    // Planla düğmesi ekranda, bölüm çubuğunun üstünde
    const pl = await page.getByRole("button", { name: "Planla" }).boundingBox()
    const nk = await nav.boundingBox()
    expect(pl!.y + pl!.height).toBeLessThanOrEqual(mobil(page) ? nk!.y + 1 : page.viewportSize()!.height)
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
    const wp = new URL(href!).searchParams.get("waypoints")!.split("|")
    const bi = wp.indexOf("37.72480,30.28870")
    expect(bi).toBeGreaterThan(-1)
    const enlem = wp.map(w => Number(w.split(",")[0]))
    expect(enlem).toEqual([...enlem].sort((a, b) => a - b))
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
    await d.getByRole("combobox").fill("ioniq 6")
    await d.getByRole("option").first().click()
    await expect(page.getByRole("button", { name: /IONIQ 6/i })).toBeVisible()
    // Seçim kalıcı (yeniden açınca aynı araç)
    await page.reload()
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
      const hata = () => {
        throw new DOMException("engelli", "SecurityError")
      }
      Storage.prototype.getItem = hata
      Storage.prototype.setItem = hata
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
    await expect(kart.getByRole("button", { name: "Değiştir" })).toHaveAttribute("aria-expanded", "true")
    const alt = kart.locator("button", { hasText: "TL" }).first()
    await expect(alt).toBeVisible()
    const altAd = (await alt.locator("span").first().innerText()).split("\n")[0]
    // Liste gerçek sapma yanıtı gelince yeniden sıralanabilir: okunan istasyonun kendisine tıklanır
    await kart.locator("button", { hasText: altAd.trim() }).first().click()
    await expect(plan(page).locator("h3").filter({ hasText: altAd.trim() }).first()).toBeVisible()
    expect(altAd).not.toBe(ilk)
    await expect(plan(page).getByRole("button", { name: "Önerilen duraklara dön" })).toBeVisible()
  })

  test("durak çıkarılır ve öneriye dönülür", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    await plan(page).locator("[data-durak='0']").getByRole("button", { name: "Durağı çıkar" }).click()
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
    test.skip(!mobil(page), "masaüstünde panel solda sabit")
    await profilliAc(page)
    await planla(page)
    // Panel transform ile kayar: görünen yükseklik, ekranın altından panelin üst kenarına kadardır
    const p = plan(page)
    const gorunen = async () => page.viewportSize()!.height - (await p.boundingBox())!.y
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
    test.skip(
      isMobile && browserName === "webkit",
      "Mobil WebKit'te fare tekerleği yok; Playwright dokunmatik kaydırmayı orada taklit edemiyor",
    )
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
    test.skip(!mobil(page), "yalnızca dokunmatik")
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

// Haritadan "Rota planla", yol boyu ara durak araması, plan haritasındaki istasyon noktaları
test.describe("Haritadan rota ve yol boyu arama", () => {
  test("haritadan gelen varış noktası dolu gelir, adres çubuğu temizlenir", async ({ page }) => {
    await profilliAc(page, "/rota/#b=41.21100,28.49600&bad=%C4%B0stanbul+Havaliman%C4%B1&btur=Havaliman%C4%B1")
    await expect(page.getByRole("button", { name: "Nereye? İstanbul Havalimanı" })).toBeVisible()
    await expect(page).toHaveURL(/\/rota\/$/)
    await page.getByRole("button", { name: "Planla" }).click()
    await expect(
      page.getByRole("region", { name: "Plan" }).or(page.getByRole("complementary", { name: "Plan" })),
    ).toBeVisible()
  })

  test("ara durakta her yer aranır; yalnızca tür yazınca yoldan uzak sonuçlar çıkmaz", async ({ page }) => {
    const istek: string[] = []
    await page.route(/photon\.komoot\.io/, r => {
      istek.push(r.request().url())
      const f = (ad: string, lat: number, lon: number, il: string) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [lon, lat] },
        properties: {
          name: ad,
          osm_key: "aeroway",
          osm_value: "aerodrome",
          city: il,
          countrycode: "TR",
        },
      })
      const metro = {
        type: "Feature",
        geometry: { type: "Point", coordinates: [30.62, 36.95] },
        properties: {
          name: "Havalimanı Caddesi",
          osm_key: "highway",
          osm_value: "primary",
          type: "street",
          city: "Antalya",
          countrycode: "TR",
        },
      }
      return r.fulfill({
        json: {
          features: [
            metro,
            f("Mardin Havalimanı", 37.223, 40.638, "Mardin"),
            f("Isparta Süleyman Demirel Havalimanı", 37.855, 30.368, "Isparta"),
            f("Sabiha Gökçen Havalimanı", 40.898, 29.309, "İstanbul"),
          ],
        },
      })
    })
    await profilliAc(page)
    await yerSec(page, "Nereden?", "Antalya")
    await yerSec(page, "Nereye?", "İstanbul")
    await page.getByRole("button", { name: "Ara durak ekle" }).click()
    const d = page.getByRole("dialog", { name: "Ara durak" })
    await d.getByRole("combobox").fill("havalimanı")
    await expect(d.getByRole("option", { name: /^Isparta Süleyman Demirel Havalimanı/ })).toBeVisible()
    await expect(d.getByRole("option", { name: /^Sabiha Gökçen/ })).toBeVisible()
    await expect(d.getByRole("option", { name: /Mardin/ })).toHaveCount(0)
    // Havalimanları yoldaki caddeden önce
    await expect(d.getByRole("option").first()).toContainText("Havalimanı ·")
    // Arama yolun çevresiyle sınırlı (Antalya–İstanbul kutusu; Mardin dışarıda)
    // ("Antalya"/"İstanbul" yazılırken giden yol boyu olmayan aramalar sayılmaz)
    const hv = istek.map(u => new URL(u)).filter(u => /havaliman/i.test(u.searchParams.get("q") || ""))
    expect(hv.length).toBeGreaterThan(0)
    const bb = hv[0].searchParams.get("bbox")!.split(",").map(Number)
    expect(bb[2]).toBeLessThan(32)
    await d.getByRole("option", { name: /^Isparta/ }).click()
    await expect(
      page.getByRole("button", {
        name: /^Ara durak Isparta Süleyman Demirel Havalimanı/,
      }),
    ).toBeVisible()
  })

  test("plan haritasında yol yakınındaki istasyonlar küçük nokta; dokununca durak olarak eklenir", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const tuval = page.locator(".leaflet-noktalar-pane canvas")
    await expect(tuval).toHaveCount(1)
    // Tuvaldeki yeşil noktalardan, üstünde başka öğe olmayan birine dokun (harita sığdırma kaydırması bitmeden tıklama boşa gidebilir: yeniden dene)
    const pop = page.locator(".wk-nokta")
    await expect(async () => {
      const p = await page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>(".leaflet-noktalar-pane canvas")
        if (!c) return null
        const g = c.getContext("2d")!,
          r = c.getBoundingClientRect(),
          d = g.getImageData(0, 0, c.width, c.height).data,
          sx = r.width / c.width,
          sy = r.height / c.height
        for (let y = 0; y < c.height; y += 2)
          for (let x = 0; x < c.width; x += 2) {
            const i = (y * c.width + x) * 4
            if (d[i] === 22 && d[i + 1] === 163 && d[i + 2] === 74) {
              const px = r.left + x * sx,
                py = r.top + y * sy
              if (document.elementFromPoint(px, py) === c && py > 140 && py < innerHeight * 0.45)
                return { x: px, y: py }
            }
          }
        return null
      })
      expect(p).not.toBeNull()
      await page.mouse.click(p!.x, p!.y)
      await expect(pop).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20000 })
    const ad = (await pop.locator("div").first().innerText()).split(" · ").slice(1).join(" · ")
    await pop.getByRole("button", { name: "Durak olarak ekle" }).click()
    await expect(pop).toHaveCount(0)
    await expect(plan(page)).toContainText(ad)
  })
})
