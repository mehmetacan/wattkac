import { expect, test, type Page } from "@playwright/test"
import { TOGG, haritaAc, plan, profilAraci } from "./yardimci"

// Asistan: cümle → anlaşılanlar → rota planı ya da yol üstü. Yapay zekâ yanıtı burada sabittir; dış hizmete gidilmez.

const DUGME = "Asistan: ne istediğini söyle"
const BOS = {
  niyet: "PLAN_ROUTE",
  baslangic: null,
  varis: "İstanbul",
  yer: null,
  sarj: null,
  hedefSarj: null,
  varisSarj: null,
  menzilKm: null,
  kwh: null,
  akim: null,
  guc: null,
  ag: [],
  agHaric: [],
  agTercih: [],
  agEkle: false,
  musait: false,
  yakinKm: null,
  sapmaKm: null,
  sapmaDk: null,
  cevre: [],
  birDurakta: [],
  herDurakta: [],
  banka: [],
  kampanya: false,
  sira: null,
  tercih: null,
  siraNo: null,
  yapilamayan: [],
}

/** Asistanı açık bir sunucu gibi yanıtlar; gönderilen cümleleri toplar. */
async function asistanKur(page: Page, istek: Record<string, unknown>, arac = true) {
  const giden: unknown[] = []
  await page.route("**/api/asistan", r => {
    if (r.request().method() === "GET") return r.fulfill({ json: { ok: true, acik: true } })
    giden.push(r.request().postDataJSON())
    return r.fulfill({ json: { ok: true, komut: { ...BOS, ...istek } } })
  })
  if (arac)
    await page.addInitScript(p => localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)), {
      v: 1,
      araclar: [profilAraci(TOGG)],
    })
  await haritaAc(page)
  return giden
}

async function sor(page: Page, cumle: string) {
  await page.getByRole("button", { name: DUGME }).click()
  const d = page.getByRole("dialog", { name: "Asistan" })
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill(cumle)
  await d.getByRole("button", { name: "Gönder" }).click()
  return d
}

test("asistan sunucuda kapalıysa düğmesi görünmez", async ({ page }) => {
  await haritaAc(page)
  await expect(page.getByRole("button", { name: "Konumuma git" })).toBeVisible()
  await expect(page.getByRole("button", { name: DUGME })).toHaveCount(0)
})

test("rota: şarj ve durak koşulu plana geçer, koşul kaldırılabilir", async ({ page }) => {
  const giden = await asistanKur(page, { sarj: 60, herDurakta: ["restoran"], yapilamayan: ["Bolu'ya uğramak"] })
  const cumle = "İstanbul'a rota planla, şarjım %60, durakta restoran olsun"
  const d = await sor(page, cumle)
  await expect(d.getByRole("combobox", { name: "Nereye" })).toHaveText(/İstanbul/)
  await expect(d.getByRole("slider", { name: "Başlangıçta şarjım" })).toHaveAttribute("aria-valuetext", "%60")
  await expect(d.getByText("Bolu'ya uğramak")).toBeVisible()
  // Yalnızca cümle gider: konum, araç ve profil gönderilmez
  expect(giden).toEqual([{ metin: cumle, s: 2, yol: false }])
  await d.getByRole("link", { name: "Rotayı planla" }).click()
  await expect(plan(page).getByText(/^Çıkış .* · %60 şarj/)).toBeVisible()
  const kosul = plan(page).getByRole("button", { name: "Her durakta: Restoran. Koşulu kaldır" })
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await kosul.click()
  await expect(kosul).toHaveCount(0)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
})

test("rota: araç kayıtlı değilse form açılır ve araç istenir", async ({ page }) => {
  await asistanKur(page, { birDurakta: ["kofteciyusuf"] }, false)
  const d = await sor(page, "İstanbul'a git, yolda Köfteci Yusuf")
  await d.getByRole("link", { name: "Rotayı planla" }).click()
  await expect(page.getByText("Aracını seç.")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Nereye\? İstanbul/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Yolda bir kez: Köfteci Yusuf/ })).toBeVisible()
})

test("yola çıkmışken bir mola istenirse durak seçilir: Köfteci Yusuf'a %10–40 şarjla varılır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", sarj: 60, birDurakta: ["kofteciyusuf"] })
  const d = await sor(page, "İstanbul'a gidiyorum, şarjım %60, yolda Köfteci Yusuf'ta yemek istiyorum")
  await expect(d.getByText("%10–40 şarjla varılacak istasyonda")).toBeVisible()
  await d.getByRole("link", { name: "Rotayı planla" }).click()
  await expect(plan(page).getByText(/^Çıkış .* · %60 şarj/)).toBeVisible()
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(plan(page).locator("[data-durak]").getByText("Yakınında Köfteci Yusuf").first()).toBeVisible()
  await expect(plan(page).getByText(/koşuluna uyan plan bulunamadı|şarjla denk gelinmiyor/)).toHaveCount(0)
})

test("yol üstü: söylenen menzil paylı uygulanır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 200 })
  const d = await sor(page, "İstanbul'a gidiyorum, en fazla 200 km gidebilirim")
  await expect(d.getByRole("spinbutton")).toHaveValue("180")
  await d.getByRole("button", { name: "İstasyonları göster" }).click()
  await expect(d).toBeHidden()
  await expect(page.locator("#mz-v")).toHaveText("180 km'ye kadar")
  await expect(page.getByRole("button", { name: /^Yol üstü: İstanbul, [1-9]\d* istasyon/ })).toBeVisible()
})

test("yol üstü: menzil yolda ilerledikçe azalır, geçilen bölüm yeniden eklenmez", async ({ page, context }) => {
  await context.setGeolocation({ latitude: 37.03, longitude: 30.6 })
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 200 })
  const d = await sor(page, "İstanbul'a gidiyorum, en fazla 200 km gidebilirim")
  await d.getByRole("button", { name: "İstasyonları göster" }).click()
  const menzil = page.locator("#mz-v")
  await expect(menzil).toHaveText("180 km'ye kadar")
  // Yolun yaklaşık 70. kilometresi
  await context.setGeolocation({ latitude: 37.48109, longitude: 30.56604 })
  await expect(menzil).not.toHaveText("180 km'ye kadar")
  const kalan = parseInt(await menzil.innerText(), 10)
  expect(kalan).toBeGreaterThan(90)
  expect(kalan).toBeLessThan(135)
  // Kaydırıcıya klavyeyle yalnızca uğramak kalan menzili en yakın adıma yuvarlamaz
  await page.locator("#mz").focus()
  await page.keyboard.press("Shift")
  await page.waitForTimeout(200)
  await expect(menzil).toHaveText(`${kalan} km'ye kadar`)
  // 180. kilometre geçildi
  await context.setGeolocation({ latitude: 39.07413, longitude: 30.21473 })
  await expect(menzil).toHaveText("Km doldu, yeniden seç")
})

test("yol üstü: şarj yüzdesi kayıtlı araçla kilometreye çevrilir", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", sarj: 10 })
  const d = await sor(page, "Şu an İstanbul'a gidiyorum, şarjım %10")
  await expect(d.getByText(/%10 şarjla yaklaşık; güvenlik payı bırakıldı/)).toBeVisible()
  const km = Number(await d.getByRole("spinbutton").inputValue())
  // 89,6 kWh'lik araç: %10 şarj en iyi koşulda bile 60 km'nin altında gösterilir
  expect(km).toBeGreaterThan(15)
  expect(km).toBeLessThan(60)
})

test("menzilde istasyon yoksa nedeni yazılır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 1, herDurakta: ["restoran"] })
  const d = await sor(page, "İstanbul'a gidiyorum, 1 km gidebilirim")
  await d.getByRole("button", { name: "İstasyonları göster" }).click()
  await expect(page.locator("#mapmsg")).toContainText("süzgeçlerine uyan istasyon yok")
})

test("eksik ya da anlaşılmayan cümlede ne yapılacağı yazılır, cümle silinmez", async ({ page }) => {
  await asistanKur(page, {})
  await page.route("**/api/asistan", r => (r.request().method() === "GET" ? r.fallback() : r.continue()))
  const d = await sor(page, "rota planla")
  await expect(d.getByRole("alert")).toContainText("Nereye gideceğini anlayamadım")
  await expect(d.getByRole("textbox")).toHaveValue("rota planla")
  await page.route("**/api/asistan", r =>
    r.fulfill({ status: 429, json: { ok: false, hata: "sinir", ileti: "Bir dakika sonra tekrar dene." } }),
  )
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByRole("alert")).toContainText("Bir dakika sonra")
})
