import { expect, test, type Page } from "@playwright/test"
import { sahteGoogle } from "./sahteHesap"
import { haritaAc, kutu, plan, planla, profilliAc, uyeOl } from "./yardimci"

// Asistan yalnızca üyelere açıktır: misafire giriş ekranı gelir, giriş yapınca aynı pencere kullanılır.

const DUGME = "Asistan: ne istediğini söyle"
const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
const kutusu = (page: Page) => pencere(page).getByRole("textbox", { name: "Ne istiyorsun?" })
const cagri = (page: Page) => pencere(page).getByText("Faz'ı kullanmak için giriş yap.")

/** Sahte Google ile giriş ve açık asistan; asistana giden isteklerin oturumunu toplar. */
async function kur(page: Page) {
  await sahteGoogle(page)
  const oturumlar: (string | undefined)[] = []
  await page.route("**/api/asistan", r => {
    if (r.request().method() === "GET") return r.fulfill({ json: { ok: true, acik: true } })
    oturumlar.push(r.request().headers().authorization)
    return r.fulfill({ json: { ok: true, yazi: "Şunları söyleyebilirsin" } })
  })
  return oturumlar
}
const asistaniAc = (page: Page) => page.getByRole("button", { name: DUGME }).first().click()
const profil = (page: Page) => page.evaluate(() => localStorage.getItem("wattkac.profil.v1"))

test("misafir asistana dokununca giriş istenir; Google ile girince aynı pencerede kullanır", async ({ page }) => {
  const oturumlar = await kur(page)
  await haritaAc(page)
  await asistaniAc(page)
  await expect(cagri(page)).toBeVisible()
  await expect(kutusu(page)).toHaveCount(0)
  const google = pencere(page).getByRole("button", { name: "Google ile giriş yap" })
  await expect(google).toBeVisible()
  // Düğme kaydırmadan görünür (pencere açılırken aşağıdan gelir)
  await expect
    .poll(async () => {
      const g = await kutu(google)
      return g.y + g.height
    })
    .toBeLessThan(page.viewportSize()?.height ?? 0)
  await google.click()
  await kutusu(page).fill("yardım")
  await pencere(page).getByRole("button", { name: "Gönder" }).click()
  await expect(pencere(page)).toContainText("Şunları söyleyebilirsin")
  expect(oturumlar).toEqual(["Bearer test-jeton"])
  // Hesaptaki kartlar geldi
  expect(await profil(page)).toContain("garanti")
})

test("e-posta koduyla da girilir; kod penceresi kapanınca asistana dönülür", async ({ page }) => {
  await kur(page)
  await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "", eposta: true } }))
  await page.route("**/api/hesap/kod", r => r.fulfill({ json: { ok: true } }))
  await haritaAc(page)
  await asistaniAc(page)
  const eposta = pencere(page).getByRole("button", { name: "E-posta ile devam et" })
  await eposta.click()
  const d = page.getByRole("dialog", { name: "E-posta ile devam et" })
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await expect(cagri(page)).toBeVisible()
  await eposta.click()
  await d.getByRole("textbox", { name: "E-posta adresin" }).fill("ornek@example.com")
  await d.getByRole("button", { name: "Kod gönder" }).click()
  await d.getByRole("textbox", { name: /6 haneli kod/ }).fill("123456")
  await d.getByRole("button", { name: "Onayla" }).click()
  await expect(d).toBeHidden()
  await expect(kutusu(page)).toBeVisible()
})

test("oturum düşmüşse giriş ekranı gelir, yazılan cümle kaybolmaz", async ({ page }) => {
  await kur(page)
  await uyeOl(page)
  await haritaAc(page)
  await page.route("**/api/asistan", r =>
    r.fulfill({ status: 401, json: { ok: false, hata: "giris", ileti: "Giriş" } }),
  )
  await asistaniAc(page)
  await kutusu(page).fill("yakınımdaki istasyonlar")
  await pencere(page).getByRole("button", { name: "Gönder" }).click()
  await expect(cagri(page)).toBeVisible()
  await pencere(page).getByRole("button", { name: "Google ile giriş yap" }).click()
  await expect(kutusu(page)).toHaveValue("yakınımdaki istasyonlar")
})

test("Profilim'de asistandan girince sayfadaki kartlar hesaptakiyle değişir", async ({ page }) => {
  await kur(page)
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/profil/")
  await expect(page.getByRole("button", { name: "Kartlarım" })).toBeVisible()
  const d = page.getByRole("button", { name: DUGME })
  // Masaüstünde asistan düğmesi yalnızca haritadadır
  if ((page.viewportSize()?.width ?? 0) >= 900) return expect(d).toHaveCount(0)
  await d.click()
  await pencere(page).getByRole("button", { name: "Google ile giriş yap" }).click()
  await expect(kutusu(page)).toBeVisible()
  await expect(page.locator("#pv-banka")).toHaveText("Garanti BBVA")
})

test("rota planında da giriş istenir; girince plan ekranda kalır", async ({ page }) => {
  await kur(page)
  await profilliAc(page)
  await planla(page)
  const durak = plan(page).locator("[data-durak]").first()
  await expect(durak).toBeVisible({ timeout: 20_000 })
  await asistaniAc(page)
  await expect(cagri(page)).toBeVisible()
  await pencere(page).getByRole("button", { name: "Google ile giriş yap" }).click()
  await expect(kutusu(page)).toBeVisible()
  await expect(durak).toBeVisible()
})

test("giriş hizmetine ulaşılamazsa nedeni yazılır", async ({ page }) => {
  await kur(page)
  await page.route("**/api/hesap/ayar", r => r.abort())
  await haritaAc(page)
  await asistaniAc(page)
  await expect(pencere(page).getByRole("alert").filter({ hasText: "Giriş şu an açılamadı" })).toBeVisible()
})
