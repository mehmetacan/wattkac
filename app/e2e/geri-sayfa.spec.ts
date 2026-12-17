import { expect, test, type Page } from "@playwright/test"

// Geri bildirim sayfası (/geri/) ve "Geri bildirimin çözüldü" kartı (bütün React sayfalarında)

type Govde = Record<string, unknown>
async function ac(page: Page, adres = "/geri/") {
  const hatalar: string[] = [],
    govdeler: Govde[] = []
  page.on("pageerror", e => hatalar.push(e.message))
  await page.route("**/api/geri-bildirim", r => {
    govdeler.push(r.request().postDataJSON())
    return r.fulfill({ json: { ok: true, id: 42 } })
  })
  await page.goto(adres)
  await expect(page.getByRole("heading", { name: "Geri bildirim", level: 1 })).toBeVisible()
  return { hatalar, govdeler }
}
const gb = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("wk.gb") || "[]"))

test.describe("Geri bildirim", () => {
  test("kısa mesaj gönderilmez; konu, mesaj ve e-postayla gönderilir, takip kodu saklanır", async ({ page }) => {
    const { hatalar, govdeler } = await ac(page)
    await expect(page.locator("#fb-ctx")).toHaveCount(0)
    await page.getByRole("button", { name: "Gönder" }).click()
    await expect(page.getByRole("status").filter({ hasText: "Lütfen birkaç kelimeyle anlat." })).toBeVisible()
    await expect(page.getByLabel("Mesajın")).toBeFocused()
    expect(govdeler).toHaveLength(0)

    const fiyat = page.getByRole("button", { name: "Yanlış fiyat" })
    await fiyat.click()
    await expect(fiyat).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "Öneri" }).click()
    await expect(fiyat).toHaveAttribute("aria-pressed", "false")
    await page.getByRole("button", { name: "Öneri" }).click()
    await expect(page.getByRole("button", { name: "Öneri" })).toHaveAttribute("aria-pressed", "false")
    await fiyat.click()
    await page.getByLabel("Mesajın").fill("ZES Kadıköy fiyatı eski görünüyor")
    await page.getByLabel(/E-posta/).fill("ornek@example.com")
    await page.getByRole("button", { name: "Gönder" }).click()
    await expect(page.locator("#fb-msg")).toHaveText("Teşekkürler, aldık! Çözülünce burada haber vereceğiz.")
    await expect(page.locator("#fb-msg")).toHaveClass(/ok/)
    expect(govdeler).toHaveLength(1)
    const g = govdeler[0]
    expect(g).toMatchObject({
      tur: "fiyat",
      mesaj: "ZES Kadıköy fiyatı eski görünüyor",
      iletisim: "ornek@example.com",
      istasyon: "",
      sayfa: "/geri/",
      web: "",
      endpoint: "",
    })
    expect(String(g.kod)).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(Number(g.sure)).toBeGreaterThan(0)
    const kayit = await gb(page)
    expect(kayit).toHaveLength(1)
    expect(kayit[0]).toMatchObject({
      id: 42,
      kod: g.kod,
      m: "ZES Kadıköy fiyatı eski görünüyor",
    })
    await expect(page.getByLabel("Mesajın")).toHaveValue("")
    await expect(fiyat).toHaveAttribute("aria-pressed", "false")
    expect(hatalar).toEqual([])
  })

  test("istasyon bağlamı adresten gelir ve gövdeye eklenir; konu gönderilmezse 'diger' olur", async ({ page }) => {
    const h = new URLSearchParams({
      fbs: "zes-123",
      fbc: "ZES · Kadıköy · Moda Cd.",
      fbl: "40.98765,29.02345",
    })
    const { govdeler } = await ac(page, "/geri/#" + h)
    await expect(page.locator("#fb-ctx")).toHaveText("İstasyon: ZES · Kadıköy · Moda Cd.")
    await expect(page.getByRole("button", { name: "İstasyon / konum" })).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "İstasyon / konum" }).click()
    await page.getByLabel("Mesajın").fill("Soket sayısı yanlış")
    await page.getByRole("button", { name: "Gönder" }).click()
    await expect(page.locator("#fb-msg")).toContainText("Teşekkürler")
    expect(govdeler[0]).toMatchObject({
      tur: "diger",
      istasyon: "ZES · Kadıköy · Moda Cd. [zes-123] @40.98765,29.02345",
    })
    await expect(page.locator("#fb-ctx")).toHaveCount(0)
    expect(new URL(page.url()).hash).toBe("")
  })

  test("geçersiz konum yazılmaz; gizli alan (bot tuzağı) gövdeye gider", async ({ page }) => {
    const { govdeler } = await ac(page, "/geri/#fbs=x1&fbc=Deneme&fbl=javascript:1")
    await page.locator("#fb-w").evaluate((el: HTMLInputElement) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, "bot")
      el.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await page.getByLabel("Mesajın").fill("Bir şey yanlış")
    await page.getByRole("button", { name: "Gönder" }).click()
    await expect(page.locator("#fb-msg")).toContainText("Teşekkürler")
    expect(govdeler[0]).toMatchObject({ istasyon: "Deneme [x1]", web: "bot" })
  })

  test("sunucu hatasında yeniden denenebilir", async ({ page }) => {
    await page.goto("/geri/")
    await page.route("**/api/geri-bildirim", r => r.fulfill({ status: 500, json: { ok: false } }))
    await page.getByLabel("Mesajın").fill("Bir şey yanlış")
    await page.getByRole("button", { name: "Gönder" }).click()
    await expect(page.locator("#fb-msg")).toHaveText("Gönderilemedi. Biraz sonra tekrar dene.")
    await expect(page.getByRole("button", { name: "Gönder" })).toBeEnabled()
    await expect(page.getByLabel("Mesajın")).toHaveValue("Bir şey yanlış")
    expect(await gb(page)).toEqual([])
  })

  test("yardım penceresi açılır ve kapanır; bölüm çubuğu çalışır", async ({ page }) => {
    await ac(page)
    await page.getByRole("button", { name: "Yardım: bu ekranda ne var?" }).click()
    const d = page.getByRole("dialog", { name: "Yardım" })
    await expect(d).toBeVisible()
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Profilim" }).click()
    await expect(page).toHaveURL(/\/profil\/$/)
    await page.getByRole("link", { name: "Geri bildirim gönder" }).click()
    await expect(page).toHaveURL(/\/geri\/$/)
  })
})

/** Bu cihazda saklanan iki geri bildirim kaydı. */
const kayit = (t: number) => [
  { id: 7, kod: "k7", m: "Fiyat yanlış", t },
  { id: 8, kod: "k8", m: "Öneri", t },
]

test.describe("Geri bildirimin çözüldü kartı", () => {
  for (const adres of ["/harita/", "/kampanya/", "/profil/", "/geri/"]) {
    test(`${adres} açılınca çözülen bildirim gösterilir, açık olan saklanır`, async ({ page }) => {
      await page.addInitScript(x => {
        try {
          if (!sessionStorage.getItem("ilk")) {
            sessionStorage.setItem("ilk", "1")
            localStorage.setItem("wk.kurulum", "1")
            localStorage.setItem("wk.gb", JSON.stringify(x))
          }
        } catch {
          /* yok */
        }
      }, kayit(Date.now()))
      let soru: Govde | null = null
      await page.route("**/api/geri-bildirim/durum", r => {
        soru = r.request().postDataJSON()
        return r.fulfill({
          json: {
            ok: true,
            sonuc: {
              7: { durum: "cozuldu", yanit: "Fiyatı düzelttik, teşekkürler!" },
              8: { durum: "acik" },
            },
          },
        })
      })
      await page.goto(adres)
      const k = page.getByRole("status").filter({ hasText: "Geri bildirimin çözüldü" })
      await expect(k).toBeVisible()
      await expect(k).toContainText("Fiyatı düzelttik, teşekkürler!")
      await expect(k).toContainText("Bildirimin: “Fiyat yanlış”")
      expect(soru).toEqual({
        liste: [
          { id: 7, kod: "k7" },
          { id: 8, kod: "k8" },
        ],
      })
      expect((await gb(page)).map((x: { id: number }) => x.id)).toEqual([8])
      await k.getByRole("button", { name: "Kapat" }).click()
      await expect(k).toBeHidden()
    })
  }
  test("kayıt yoksa sunucuya sorulmaz", async ({ page }) => {
    let soruldu = false
    await page.route("**/api/geri-bildirim/durum", r => {
      soruldu = true
      return r.fulfill({ json: { ok: true, sonuc: {} } })
    })
    await page.goto("/kampanya/")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await page.waitForTimeout(300)
    expect(soruldu).toBe(false)
  })
})

test.describe("Ana siteden geri bildirime", () => {
  test("eski #g=geri bağlantısı istasyonla birlikte yeni sayfaya gider", async ({ page }) => {
    await page.goto("/#g=geri&fbs=zes-1&fbc=ZES%20%C2%B7%20Moda&fbl=40.1,29.2")
    await expect(page).toHaveURL(/\/geri\/#fbs=zes-1&fbc=/)
    await expect(page.locator("#fb-ctx")).toHaveText("İstasyon: ZES · Moda")
  })
  test("çözüldü bildirimi (#gb=…) haritayı açar", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
    await page.goto("/#gb=7")
    await expect(page).toHaveURL(/\/harita\/#gb=7$/)
  })
  test("Kampanyalar'daki Hata mı gördün? Bildir geri bildirim sayfasını açar", async ({ page }) => {
    await page.goto("/kampanya/")
    await page.getByRole("link", { name: "Hata mı gördün? Bildir" }).click()
    await expect(page).toHaveURL(/\/geri\/$/)
  })
})
