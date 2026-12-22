import { expect, test, type Locator, type Page } from "@playwright/test"
import { haritaAc } from "./yardimci"

const FOTO = "https://lh3.googleusercontent.com/a/ornek"
const RESIM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#3b7dd8"/></svg>`
/** Google'ın betiği yerine: düğmeye basınca kimlik jetonu verir. */
const GIS = `let o;window.google={accounts:{id:{initialize:x=>{o=x},
renderButton:e=>{const b=document.createElement("button");b.textContent="Google ile giriş yap";b.onclick=()=>o.callback({credential:"kimlik"});e.append(b)}}}}`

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

const kutu = (l: Locator) => l.evaluate(e => e.getBoundingClientRect().toJSON() as DOMRect)
const kart = (page: Page) => page.locator("#p-hesap")
const profilLink = (page: Page) => page.getByRole("link", { name: "Profilim", exact: true })

test("haritadaki profil resminden Profilim'e girilir; Google ile giriş, resim ve çıkış", async ({ page }) => {
  const gonderilen = await sahteGoogle(page)
  await haritaAc(page)
  await expect(profilLink(page).locator("svg")).toBeVisible()
  await profilLink(page).click()
  await expect(page).toHaveURL(/\/profil\/$/)
  const k = kart(page)
  await expect(k.getByRole("heading", { name: "WattKaç hesabın" })).toBeVisible()
  // Hesap bölümü en üsttedir; açıklaması yalnızca bilgi düğmesinde yazar
  const kartlar = page.getByRole("button", { name: "Kartlarım", exact: true })
  expect((await kutu(k)).y).toBeLessThan((await kutu(kartlar)).y)
  await k.getByRole("button", { name: "Hesap hakkında" }).click()
  const bilgi = page.getByRole("dialog", { name: "Bilgi" })
  await expect(bilgi).toContainText("Zorunlu değil")
  await expect(bilgi.getByRole("link", { name: /Aydınlatma Metni/ })).toHaveAttribute("href", "/gizlilik.html")
  await page.keyboard.press("Escape")
  await k.getByRole("button", { name: "Google ile giriş yap" }).click()

  await expect(k.getByRole("heading", { name: "Hesabım" })).toBeVisible()
  await expect(k.getByText("Deneme Kişi")).toBeVisible()
  await expect(k.getByText("ornek@example.com")).toBeVisible()
  await expect(k.getByRole("button", { name: "Hesabımı sil" })).toBeVisible()
  expect(gonderilen()).toEqual({ kimlik: "kimlik" })
  expect(await page.evaluate(() => localStorage.getItem("wattkac.profil.v1"))).toContain("garanti")

  // Haritada ve yenilenince resim korunur
  await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
  await expect(profilLink(page).locator("img")).toHaveAttribute("src", FOTO)
  await page.reload()
  await expect(profilLink(page).locator("img")).toBeVisible()
  await profilLink(page).click()
  await k.getByRole("button", { name: "Çıkış yap" }).click()
  await expect(k.getByRole("button", { name: "Google ile giriş yap" })).toBeVisible()
  await expect(profilLink(page).locator("svg")).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem("wk.kisi"))).not.toContain("Deneme")
})

test("profil resmi ilk denemede yüklenemezse kendiliğinden yeniden denenir", async ({ page }) => {
  await sahteGoogle(page)
  let deneme = 0
  await page.route(FOTO, r => (deneme++ < 3 ? r.fulfill({ status: 429 }) : r.fallback()))
  await page.goto("/profil/")
  await page.getByRole("button", { name: "Google ile giriş yap" }).click()
  const resim = profilLink(page).locator("img")
  await expect
    .poll(() => resim.evaluateAll(l => l.some(e => (e as HTMLImageElement).naturalWidth > 0)), { timeout: 12_000 })
    .toBe(true)
})

test("banka listesi gelmeden giriş sunulmaz; hesaptaki seçimler boşalmaz", async ({ page }) => {
  await sahteGoogle(page)
  await page.route("**/kampanyalar.json", r => r.abort())
  await page.goto("/profil/")
  await expect(page.getByText("Profil bilgileri yüklenemedi")).toBeVisible()
  await expect(kart(page)).toHaveCount(0)
})

test("e-posta ile giriş: kod istenir, yanlış kod uyarır, doğru kod giriş yapar", async ({ page }) => {
  await sahteGoogle(page)
  await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "", eposta: true } }))
  const istekler: unknown[] = []
  await page.route("**/api/hesap/kod", r => {
    istekler.push(r.request().postDataJSON())
    return r.fulfill({ json: { ok: true } })
  })
  await page.route("**/api/hesap/giris", r => {
    const g = r.request().postDataJSON()
    istekler.push(g)
    if (g.kod !== "123456") return r.fulfill({ status: 401, json: { ok: false, hata: "kimlik" } })
    return r.fulfill({
      json: { ok: true, jeton: "t", ad: "", foto: "", eposta: g.eposta, izin: false, guncel: 0, profil: null },
    })
  })
  await page.route("**/api/hesap/profil", r => r.fulfill({ json: { ok: true } }))
  await page.goto("/profil/")
  const k = kart(page)
  await expect(k.getByRole("textbox")).toHaveCount(0)
  await k.getByRole("button", { name: "E-posta ile kayıt ol" }).click()
  const d = page.getByRole("dialog", { name: "E-posta ile kayıt ol" })
  const adres = d.getByRole("textbox", { name: "E-posta adresin" })
  await expect(adres).toBeFocused()
  await adres.fill("ornek@example.com")
  await d.getByRole("button", { name: "Kod gönder" }).click()
  const kod = d.getByRole("textbox", { name: "ornek@example.com adresine gelen 6 haneli kod" })
  await kod.fill("111111")
  await d.getByRole("button", { name: "Onayla" }).click()
  await expect(d.getByRole("alert").filter({ hasText: "Kod yanlış ya da süresi dolmuş." })).toBeVisible()
  await kod.fill("123456")
  await d.getByRole("button", { name: "Onayla" }).click()
  await expect(k.getByRole("heading", { name: "Hesabım" })).toBeVisible()
  await expect(page.locator("dialog[open]")).toHaveCount(0)
  await expect(k.getByText("ornek@example.com")).toBeVisible()
  // Fotoğrafı olmayan girişli kişide robot görünür; kaydetme iletisi yazılmaz
  await expect(profilLink(page).locator("svg.rbt")).toBeVisible()
  await expect(k).not.toContainText("kaydedil")
  expect(istekler).toEqual([
    { eposta: "ornek@example.com" },
    { eposta: "ornek@example.com", kod: "111111" },
    { eposta: "ornek@example.com", kod: "123456" },
  ])
})

test("profil fotoğrafı eklenir, yenilenince kalır, kaldırılınca robot görünür", async ({ page }) => {
  await sahteGoogle(page)
  let resim = ""
  await page.route("**/api/hesap/foto", r => {
    resim = r.request().postDataJSON().foto
    return r.fulfill({ json: { ok: true } })
  })
  await page.route("**/api/hesap", r => r.fulfill({ json: { ok: true, eposta: "ornek@example.com", resim } }))
  await page.addInitScript(() => localStorage.setItem("wk.oturum", "test-jeton"))
  await page.goto("/profil/")
  const k = kart(page)
  await expect(k.locator("svg.rbt")).toBeVisible()
  await k.getByLabel("Fotoğraf ekle").setInputFiles("../site/og.png")
  await expect(k.locator("img")).toBeVisible()
  await expect(profilLink(page).locator("img")).toHaveAttribute("src", /^data:image\/jpeg;base64,\/9j\//)
  expect(resim.length).toBeLessThan(40_000)
  await page.reload()
  await expect(k.locator("img")).toHaveAttribute("src", resim)
  await k.getByRole("button", { name: "Kaldır" }).click()
  await expect(k.locator("svg.rbt")).toBeVisible()
  expect(resim).toBe("")
  await k.getByLabel("Fotoğraf ekle").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") })
  await expect(k.getByRole("status")).toContainText("Fotoğraf kaydedilemedi")
})

test("ana ekrana ekle düğmesi yalnızca Android'de, haritada profil resminin altında", async ({ page }) => {
  await haritaAc(page)
  const dugme = page.getByRole("button", { name: "WattKaç'ı ana ekrana ekle" })
  await expect(dugme).toHaveCount(0)
  await page.evaluate(() => {
    const e = Object.assign(new Event("beforeinstallprompt"), {
      prompt: () => document.body.setAttribute("data-kur", "1"),
      userChoice: Promise.resolve({ outcome: "accepted" }),
    })
    dispatchEvent(e)
  })
  if (!(await page.evaluate(() => /android/i.test(navigator.userAgent)))) return expect(dugme).toHaveCount(0)
  await expect(dugme).toBeVisible()
  const ust = await kutu(profilLink(page))
  const yer = await kutu(dugme)
  const alt = await kutu(page.getByRole("button", { name: "Kart indirimi" }).first())
  expect(yer.y).toBeGreaterThanOrEqual(ust.y + ust.height)
  expect(yer.x).toBeCloseTo(ust.x, 0)
  expect(alt.y).toBeGreaterThanOrEqual(yer.y + yer.height)
  await dugme.click()
  await expect(page.locator("body")).toHaveAttribute("data-kur", "1")
  await expect(dugme).toHaveCount(0)
})
