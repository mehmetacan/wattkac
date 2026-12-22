import { expect, test, type Page } from "@playwright/test"
import { haritaAc } from "./yardimci"

const FOTO = "https://lh3.googleusercontent.com/a/ornek"
const RESIM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#3b7dd8"/></svg>`
/** Google'ın betiği yerine: düğmeye basınca kimlik jetonu verir. */
const GIS = `let o;window.google={accounts:{id:{initialize:x=>{o=x},disableAutoSelect(){},
renderButton:e=>{const b=document.createElement("button");b.textContent="Google ile devam et";b.onclick=()=>o.callback({credential:"kimlik"});e.append(b)}}}}`

async function sahteGoogle(page: Page) {
  let govde: unknown
  const hesap = { ok: true, eposta: "ornek@example.com", izin: false, guncel: 5, profil: { v: 1, banka: ["garanti"] } }
  await page.route("https://accounts.google.com/gsi/client", r =>
    r.fulfill({ contentType: "text/javascript", body: GIS }),
  )
  await page.route(FOTO, r => r.fulfill({ contentType: "image/svg+xml", body: RESIM }))
  await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "test-istemci" } }))
  await page.route("**/api/hesap", r => r.fulfill({ json: hesap }))
  await page.route("**/api/hesap/cikis", r => r.fulfill({ json: { ok: true } }))
  await page.route("**/api/hesap/giris", r => {
    govde = r.request().postDataJSON()
    return r.fulfill({ json: { ...hesap, jeton: "test-jeton", ad: "Deneme Kişi", foto: FOTO } })
  })
  return () => govde
}

test("haritadaki profil resmi: giriş, Google resmi, hesaptaki seçimler ve çıkış", async ({ page }) => {
  const gonderilen = await sahteGoogle(page)
  await haritaAc(page)
  const dugme = page.getByRole("button", { name: "Hesabım" })
  await expect(dugme.locator("svg")).toBeVisible()
  await dugme.click()
  const d = page.getByRole("dialog", { name: "Hesabım" })
  await expect(d.getByRole("link", { name: "Aydınlatma Metni" })).toHaveAttribute("href", "/gizlilik.html")
  await d.getByRole("button", { name: "Google ile devam et" }).click()

  await expect(d.getByText("Deneme Kişi")).toBeVisible()
  await expect(d.getByText("ornek@example.com")).toBeVisible()
  await expect(d.getByRole("status")).toHaveText("Hesabındaki seçimler bu cihaza yüklendi.")
  expect(gonderilen()).toEqual({ kimlik: "kimlik" })
  await expect(dugme.locator("img")).toHaveAttribute("src", FOTO)
  expect(await page.evaluate(() => localStorage.getItem("wattkac.profil.v1"))).toContain("garanti")

  // Yenilenince giriş ve resim korunur
  await page.reload()
  await expect(dugme.locator("img")).toBeVisible()
  await dugme.click()
  await d.getByRole("button", { name: "Çıkış yap" }).click()
  await expect(d.getByRole("button", { name: "Google ile devam et" })).toBeVisible()
  await d.getByRole("button", { name: "Kapat" }).click()
  await expect(dugme.locator("svg")).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem("wk.kisi"))).not.toContain("Deneme")
})

test("profil resmi ilk denemede yüklenemezse kendiliğinden yeniden denenir", async ({ page }) => {
  await sahteGoogle(page)
  let deneme = 0
  await page.route(FOTO, r => (deneme++ < 2 ? r.fulfill({ status: 429 }) : r.fallback()))
  await haritaAc(page)
  const dugme = page.getByRole("button", { name: "Hesabım" })
  await dugme.click()
  await page.getByRole("button", { name: "Google ile devam et" }).click()
  await expect
    .poll(() => dugme.locator("img").evaluateAll(l => l.some(e => (e as HTMLImageElement).naturalWidth > 0)))
    .toBe(true)
})

test("banka listesi gelmeden giriş sunulmaz; hesaptaki seçimler boşalmaz", async ({ page }) => {
  await sahteGoogle(page)
  await page.route("**/kampanyalar.json", r => r.abort())
  await haritaAc(page)
  await page.getByRole("button", { name: "Hesabım" }).click()
  const d = page.getByRole("dialog", { name: "Hesabım" })
  await expect(d.getByText("Google ile giriş yap")).toBeVisible()
  await expect(d.getByRole("button", { name: "Google ile devam et" })).toHaveCount(0)
})

test("Profilim'in altındaki kart: giriş yapılınca hesap bilgisi görünür", async ({ page }) => {
  await sahteGoogle(page)
  await page.goto("/profil/")
  const k = page.locator("#p-hesap")
  await expect(k.getByRole("heading", { name: "Verilerin kaybolmasın" })).toBeVisible()
  await k.getByRole("button", { name: "Google ile devam et" }).click()
  await expect(k.getByRole("heading", { name: "Hesabım" })).toBeVisible()
  await expect(k.getByText("Deneme Kişi")).toBeVisible()
  await expect(k.getByRole("button", { name: "Hesabımı sil" })).toBeVisible()
})
