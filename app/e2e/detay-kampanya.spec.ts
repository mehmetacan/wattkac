import { expect, test, type Locator, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc, kampanyaliAc, kesin, kutu, mobil } from "./yardimci"

// İstasyon detayı (kullanıcı kararı, 20 Aralık 2026): yol tarifi sağda hata bildirin altında; "Kampanyaları göster"
// pencereyi tam açar ve kampanyaları "Kampanyalar" başlığıyla başa getirir. Telefonda yarım pencere bu düğmenin altında biter (yarım öğe yok).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

const goster = (page: Page) => page.getByRole("button", { name: "Kampanyaları göster" })
const baslik = (page: Page) => page.getByRole("heading", { name: "Kampanyalar", exact: true })

test("Kampanyaları göster kampanyaları başa getirir; yol tarifi sağda", async ({ page }) => {
  await kampanyaliAc(page)
  await dursun(page.getByRole("button", { name: "Yol tarifi al" }))
  const y = await kutu(page.getByRole("button", { name: "Yol tarifi al" }))
  const h = await kutu(page.getByRole("link", { name: "Hata bildir" }))
  expect(Math.abs(y.x + y.width - h.x - h.width)).toBeLessThan(2)
  expect(y.y).toBeGreaterThan(h.y)
  // Masaüstünde kampanyalar zaten açıktır: düğme yok, yalnızca başlık. Telefonda düğme açılınca yerini başlığa bırakır
  if (!mobil(page)) {
    await expect(goster(page)).toBeHidden()
    await expect(baslik(page)).toBeVisible()
    return
  }
  await goster(page).click()
  await expect(goster(page)).toBeHidden()
  await expect(baslik(page)).toBeInViewport()
  await expect(baslik(page)).toBeFocused()
  await expect(async () => {
    const t = await page.evaluate(() => {
      const k = document.getElementById("dkamp")?.getBoundingClientRect().top ?? -1
      return Math.abs(k - (document.getElementById("sh-b")?.getBoundingClientRect().top ?? 0))
    })
    expect(t).toBeLessThan(2)
  }).toPass()
  await expect(page.getByText("Banka kartıyla").or(page.getByText("Şarj uygulamasıyla")).first()).toBeInViewport()
})

const kanal = (x = 0) => (x <= 10 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4)
/** "rgb(119, 113, 106)" renginin bağıl parlaklığı. */
function parlaklik(renk: string) {
  const [r, g, b] = (renk.match(/[\d.]+/g) ?? []).map(Number)
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b)
}
/** Yazının rengi ile arkasındaki ilk dolu zeminin kontrast oranı (WCAG 1.4.3). */
async function kontrast(l: Locator) {
  const [yazi, zemin] = await l.evaluate(el => {
    let z = el
    while (getComputedStyle(z).backgroundColor === "rgba(0, 0, 0, 0)" && z.parentElement) z = z.parentElement
    return [getComputedStyle(el).color, getComputedStyle(z).backgroundColor] as const
  })
  const [koyu = 0, acik = 0] = [parlaklik(yazi), parlaklik(zemin)].toSorted((a, b) => a - b)
  return (acik + 0.05) / (koyu + 0.05)
}

test("yakındaki restoran ve kafelerin mesafesi okunur", async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  type Kayit = { i: string; b?: string; z?: [string, number][] }
  const { istasyonlar }: { istasyonlar: Kayit[] } = await (await page.request.get("/istasyonlar.json")).json()
  const ist = istasyonlar.find(s => s.b && s.z?.some(([zincir]) => zincir === "burgerking"))
  await page.goto("/harita/#ist=" + kesin(ist, "yakınında Burger King olan istasyon").i)
  await page.getByText(/^Yakındaki restoran ve kafeler/).click()
  const mesafe = page.getByText(/^~[\d.,]+ k?m$/).first()
  await expect(mesafe).toBeVisible()
  expect(await kontrast(mesafe)).toBeGreaterThanOrEqual(4.5)
})

test("telefonda yarım detay Kampanyaları göster düğmesinin altında biter", async ({ page }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  await kampanyaliAc(page)
  const dugme = goster(page)
  await expect(page.locator(".mapview")).toHaveAttribute("data-s", "half")
  await expect(dugme).toBeInViewport({ ratio: 1 })
  // Düğmenin altındaki ilk bölümün (uygulama seçimi ya da "Banka kartıyla") hiçbir pikseli görünmez
  await expect(async () => {
    const [alt, ekran] = await page.evaluate(() => [
      document.querySelector("#dkamp > *")?.getBoundingClientRect().top ?? 0,
      document.getElementById("sheet")?.parentElement?.getBoundingClientRect().bottom ?? 0,
    ])
    expect(alt).toBeGreaterThanOrEqual(ekran - 0.5)
  }).toPass()
})

/** Ağın kendi indirimi: süresi dolmaz; bugünkü kampanya verisine bağlı değildir. */
const agIndirimi = (id: string, name: string, own: Record<string, unknown>) => ({
  id,
  name,
  own: [{ big: "%20 indirim", det: "DC şarjda", link: "https://ornek.com.tr/", bit: "2099-12-31", ...own }],
})
const TOGG_ICIN = agIndirimi("trugo", "Trugo", { kisa: "Togg'a özel", arac: ["Togg"] })
const SHELL = { id: "shell", name: "Shell Recharge", own: [] }
const HERKESE = agIndirimi("wat", "WAT Mobilite", { kisa: "Herkese indirim", herkese: true })

/** Profili Togg olan kullanıcıyla markanın ilk DC istasyonunu açar; yalnızca verilen ağ indirimleri vardır. */
async function istasyonAc(page: Page, marka: string) {
  await page.addInitScript(() => localStorage.setItem("wattkac.profil.v1", JSON.stringify({ v: 1, arac: "Togg" })))
  await page.route("**/kampanyalar.json*", r => r.fulfill({ json: { istasyonlar: [TOGG_ICIN, HERKESE, SHELL] } }))
  type Kayit = { i: string; b?: string; n?: string; dc?: number; pasif?: number }
  const { istasyonlar }: { istasyonlar: Kayit[] } = await (await page.request.get("/istasyonlar.json")).json()
  // Shell sahasındaki Trugo Shell kampanyalarını da alır: burada sade istasyon aranır
  const ist = istasyonlar.find(
    s => s.b === marka && s.dc && !s.pasif && (marka === "SHELL" || !/shell/i.test(s.n ?? "")),
  )
  await haritaAc(page)
  await page.goto("/harita/#ist=" + kesin(ist, marka + " DC istasyonu").i)
  await expect(page.locator(".dhead")).toBeVisible()
}
const uygulama = (page: Page, ad: string) =>
  page.getByRole("group", { name: "Hangi uygulamayla?" }).getByRole("button", { name: new RegExp("^" + ad) })

// Kullanıcı ekran görüntüsü (29 Aralık 2026): Shell Recharge'da Trugo seçilince "Togg'a 11,19 TL/kWh" yazıyordu
for (const [marka, app, indirim] of [
  ["SHELL", "Trugo", "Togg'a özel"],
  ["ZES", "WAT", "Herkese indirim"],
] as const)
  test(`${app} uygulamasıyla ${marka} istasyonunda ${app} ağının kendi indirimi görünmez`, async ({ page }) => {
    await istasyonAc(page, marka)
    await uygulama(page, app).click()
    await expect(uygulama(page, app)).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator(".sh-b")).toContainText("bu istasyonda bilinen kampanya yok")
    await expect(page.locator(".sh-b")).not.toContainText(indirim)
  })

test("Togg indirimi Trugo'nun kendi istasyonunda geçerli kalır", async ({ page }) => {
  await istasyonAc(page, "Trugo")
  // Liste fiyatının yanında indirimlisi yazar: ikincisi birincinin %20 eksiğidir
  const fiyatlar = (await page.locator(".sh-b").innerText()).match(/\d+,\d\d/g) ?? []
  const [liste = 0, indirimli = 0] = fiyatlar.map(x => Number(x.replace(",", ".")))
  expect(indirimli).toBeCloseTo(liste * 0.8, 1)
})
