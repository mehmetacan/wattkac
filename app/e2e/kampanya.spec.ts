import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { TOGG, plan, planla, profilAraci, profilliAc } from "./yardimci"

// Rota planlamada ana siteyle aynı kampanya ve profil kuralları: kart / uygulama kampanyası fiyatı,
// "yalnızca kullandığım ağlar" süzgeci, gerçek sapma (/api/sapma), Araçlarım.

const KAMP = JSON.parse(readFileSync(new URL("../../data/kampanyalar.json", import.meta.url), "utf8"))
const ORNEK_BANKA = {
  id: "ornekbank",
  name: "Örnek Bank",
  sub: "Kredi kartı",
  offers: [
    {
      big: "%50 indirim",
      det: "Tüm şarj istasyonlarında kartla ödemede.",
      st: ["Tüm şarj istasyonları"],
      bas: "2026-01-01",
      bit: "2099-12-31",
      son: "",
      link: "https://www.ornekbank.com.tr/kampanya",
    },
  ],
}

// Gerçek veriye, her istasyonda geçerli bir test kart kampanyası eklenir (tarihi geçmez; günlük veri değişse de test aynı kalır)
async function ornekKampanya(page: Page) {
  await page.route("**/kampanyalar.json", r =>
    r.fulfill({ json: { ...KAMP, bankalar: [...KAMP.bankalar, ORNEK_BANKA] } }),
  )
}
const duraklar = (page: Page) => plan(page).locator("[data-durak]")

test.describe("Kampanyalı fiyat", () => {
  test("profildeki kartın kampanyası durak fiyatına katılır", async ({ page }) => {
    await ornekKampanya(page)
    await profilliAc(page, "/rota/", { banka: ["ornekbank"] })
    await planla(page)
    await expect(duraklar(page).first()).toBeVisible()
    await expect(duraklar(page).filter({ hasText: "Örnek Bank indirimi" }).first()).toBeVisible()
    await plan(page).getByRole("button", { name: "Hesap hakkında bilgi" }).click()
    await expect(plan(page).getByText(/profilindeki kart ve uygulamaların kampanyalarıyla/)).toBeVisible()
  })

  test("kartı seçmeyen kullanıcıya kart kampanyası uygulanmaz", async ({ page }) => {
    await ornekKampanya(page)
    await profilliAc(page)
    await planla(page)
    await expect(duraklar(page).first()).toBeVisible()
    await expect(plan(page).getByText("Örnek Bank indirimi")).toHaveCount(0)
    await plan(page).getByRole("button", { name: "Hesap hakkında bilgi" }).click()
    await expect(plan(page).getByText(/Profilim'de seçersen/)).toBeVisible()
  })
})

test.describe("Kullandığım ağlar", () => {
  test("profilde ağ yoksa seçenek formda görünmez", async ({ page }) => {
    await profilliAc(page)
    await expect(page.getByRole("switch", { name: /Yalnızca kullandığım/ })).toHaveCount(0)
  })

  test("açıkken yalnızca profildeki ağ ve uygulamasının ağlarında durulur", async ({ page }) => {
    await profilliAc(page, "/rota/", { ag: ["ZES"] })
    const sw = page.getByRole("switch", { name: /Yalnızca kullandığım/ })
    await expect(sw).toBeVisible()
    await expect(page.getByRole("main").getByText(/Profilinde: ZES/)).toBeVisible()
    await sw.check()
    await planla(page)
    // ZES uygulamasıyla WAT Mobilite ve Beefull istasyonlarında da şarj başlatılabiliyor (site/uygulamalar.json)
    const adlar = await duraklar(page).locator("h3").allTextContents()
    expect(adlar.length).toBeGreaterThan(0)
    for (const a of adlar) expect(a).toMatch(/^(ZES|WAT Mobilite|Beefull) · /)
    // Ayar kalıcı
    await page.goBack()
    await page.reload()
    await expect(page.getByRole("switch", { name: /Yalnızca kullandığım/ })).toBeChecked()
  })
})

test.describe("Gerçek sapma", () => {
  test("adayların sapması istenir, gelince plan güncellenir", async ({ page }) => {
    const istekler: number[][][] = []
    let bitir: () => void = () => {}
    const bekle = new Promise<void>(r => {
      bitir = r
    })
    await page.route("**/api/sapma", async r => {
      const l: number[][] = r.request().postDataJSON().l
      istekler.push(l)
      await bekle
      await r.fulfill({ json: { ok: true, l: l.map(() => [600, 50]) } })
    })
    await profilliAc(page)
    await planla(page)
    await expect(page.getByRole("status").filter({ hasText: "gerçek sapmalar hesaplanıyor" })).toBeVisible()
    expect(istekler.length).toBeGreaterThan(0)
    for (const l of istekler) {
      expect(l.length).toBeLessThanOrEqual(40)
      for (const x of l) expect(x).toHaveLength(8)
    }
    bitir()
    await expect(page.getByRole("status").filter({ hasText: "gerçek sapmalar hesaplanıyor" })).toHaveCount(0)
    await expect(duraklar(page).first()).toContainText("+600 m · +1 dk sapma")
  })

  test("sapma hizmeti yanıt vermezse yaklaşık sapmayla plan kalır", async ({ page }) => {
    await page.route("**/api/sapma", r => r.fulfill({ status: 503, json: { ok: false } }))
    await profilliAc(page)
    await planla(page)
    await expect(duraklar(page).first()).toBeVisible()
    await expect(page.getByRole("status").filter({ hasText: "gerçek sapmalar hesaplanıyor" })).toHaveCount(0)
  })
})

test.describe("Araçlarım", () => {
  test("profildeki araçlar pencerenin başında, takma adıyla", async ({ page }) => {
    await profilliAc(page, "/rota/", {
      araclar: [profilAraci(TOGG, "Bizim araba"), profilAraci("hyundai-ioniq-6-awd-72-6")],
    })
    const b = page.getByRole("button", { name: /^Araç: Bizim araba/ })
    await expect(b).toBeVisible()
    await b.click()
    const d = page.getByRole("dialog", { name: "Aracını seç" })
    const grup = d.getByRole("group", { name: "Araçlarım" })
    await expect(grup.getByRole("option")).toHaveCount(2)
    await grup.getByRole("option", { name: /IONIQ 6/i }).click()
    await expect(page.getByRole("button", { name: /^Araç: Hyundai IONIQ 6/i })).toBeVisible()
  })
})
