import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { TOGG, haritaAc, haritalariYakala, plan, profilAraci, uyeOl } from "./yardimci"

// Asistan: cümle → rota planı ya da yol üstü (onay ekranı yok). Yapay zekâ yanıtı burada sabittir; dış hizmete gidilmez.

const DUGME = "Asistan: ne istediğini söyle"
const BOS = {
  niyet: "PLAN_ROUTE",
  baslangic: null,
  varis: "İstanbul",
  yer: null,
  ara: [],
  molaYeri: null,
  molaSaat: null,
  yeter: false,
  uygulama: [],
  sarj: null,
  hedefSarj: null,
  varisSarj: null,
  istasyonSarj: null,
  hiz: null,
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
  git: false,
  tek: false,
  yapilamayan: [],
}

/** Asistanı açık bir sunucu gibi yanıtlar; gönderilen cümleleri toplar. */
async function asistanKur(page: Page, istek: Record<string, unknown>, arac = true) {
  const giden: unknown[] = []
  await uyeOl(page)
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
  await sor(page, cumle)
  // Düğmeye basılmadan plan ekranı açılır ve hesaplanır
  await expect(page.getByText(/hesaba katılmadı: Bolu'ya uğramak/)).toBeVisible()
  // Yalnızca cümle ve konuşmanın öncesi gider: konum, araç ve profil gönderilmez
  expect(giden).toEqual([{ metin: cumle, s: 3, yol: false, plan: false, once: [] }])
  await expect(plan(page).getByText(/^Çıkış .* · %60 şarj/)).toBeVisible()
  const kosul = plan(page).getByRole("button", { name: "Her durakta: Restoran. Koşulu kaldır" })
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await kosul.click()
  await expect(kosul).toHaveCount(0)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
})

test("rota: araç kayıtlı değilse form açılır ve araç istenir", async ({ page }) => {
  await asistanKur(page, { birDurakta: ["kofteciyusuf"] }, false)
  await sor(page, "İstanbul'a git, yolda Köfteci Yusuf")
  await expect(page.getByText("Aracını seç.")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Nereye\? İstanbul/ })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Yolda bir kez: Köfteci Yusuf/ })).toBeVisible()
  // Asistan yer seçtirmeden plan ekranını açtı; harita sayfasına geri dönülebilir
  await page.goBack()
  await expect(page.getByRole("button", { name: DUGME })).toBeVisible()
})

test("rota: profildeki araç değişince eski seçim kullanılmaz", async ({ page }) => {
  // Önceki sürümün kaydı: yalnızca aracın kimliği
  await page.addInitScript(() => localStorage.setItem("wk.rota.arac", '"togg-t10f-v1-rwd-standart-menzil-52-4"'))
  await asistanKur(page, { niyet: "PLAN_ROUTE" })
  await page.goto("/rota/")
  await expect(page.getByRole("button", { name: /^Araç: .*T10X/ })).toBeVisible()
})

test("yola çıkmışken bir mola istenirse durak seçilir: Köfteci Yusuf'a %10–40 şarjla varılır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", sarj: 60, birDurakta: ["kofteciyusuf"] })
  await sor(page, "İstanbul'a gidiyorum, şarjım %60, yolda Köfteci Yusuf'ta yemek istiyorum")
  await expect(plan(page).getByText(/^Çıkış .* · %60 şarj/)).toBeVisible()
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(
    plan(page)
      .locator("[data-durak]")
      .getByText(/^Yakınında .*Köfteci Yusuf \(/)
      .first(),
  ).toBeVisible()
  await expect(plan(page).getByText(/koşuluna uyan plan bulunamadı|şarjla denk gelinmiyor/)).toHaveCount(0)
})

test("yol üstü: söylenen menzil paylı uygulanır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 200 })
  const d = await sor(page, "İstanbul'a gidiyorum, en fazla 200 km gidebilirim")
  await expect(d).toBeHidden()
  await expect(page.locator("#mz-v")).toHaveText("180 km'ye kadar")
  await expect(page.getByRole("button", { name: /^Yol üstü: İstanbul yolu · [1-9]\d* istasyon/ })).toBeVisible()
})

test("yol üstü: menzil yolda ilerledikçe azalır, geçilen bölüm yeniden eklenmez", async ({ page, context }) => {
  await context.setGeolocation({ latitude: 37.03, longitude: 30.6 })
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 200 })
  await sor(page, "İstanbul'a gidiyorum, en fazla 200 km gidebilirim")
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
  await sor(page, "Şu an İstanbul'a gidiyorum, şarjım %10")
  const menzil = page.locator("#mz-v")
  await expect(menzil).toHaveText(/^\d+ km'ye kadar/)
  const km = parseInt(await menzil.innerText(), 10)
  // 89,6 kWh'lik araç: %10 şarj en iyi koşulda bile 60 km'nin altında gösterilir
  expect(km).toBeGreaterThan(15)
  expect(km).toBeLessThan(60)
})

test("menzilde istasyon yoksa nedeni yazılır", async ({ page }) => {
  await asistanKur(page, { niyet: "SEARCH_ALONG_ROUTE", menzilKm: 1, herDurakta: ["restoran"] })
  await sor(page, "İstanbul'a gidiyorum, 1 km gidebilirim")
  // Neden alt pencerede; 1 km'de hiçbir koşulla istasyon olmadığı için düğme çıkmaz
  await expect(page.locator("#v-harita")).toContainText("Bu yolda 1 km içinde uygun istasyon bulunamadı.")
  await expect(page.getByRole("button", { name: "Filtreleri temizle" })).toHaveCount(0)
})

test("eksik ya da anlaşılmayan cümlede ne yapılacağı yazılır, cümle silinmez", async ({ page }) => {
  await asistanKur(page, {})
  await page.route("**/api/asistan", r => (r.request().method() === "GET" ? r.fallback() : r.continue()))
  const d = await sor(page, "rota planla")
  await expect(d.getByRole("alert")).toContainText("Nereye gideceğini anlayamadım")
  // Önceki cümle görünür kalır, kutu yanıt için boşalır
  await expect(d).toContainText("rota planla")
  await expect(d.getByRole("textbox")).toHaveValue("")
  await d.getByRole("textbox").fill("Ankara")
  await page.route("**/api/asistan", r =>
    r.fulfill({ status: 429, json: { ok: false, hata: "sinir", ileti: "Bir dakika sonra tekrar dene." } }),
  )
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByRole("alert")).toContainText("Bir dakika sonra")
})

test("rota planla ve Google Haritalar'da aç: plan kesinleşince durakları ile bir kez açılır", async ({ page }) => {
  const acilan = await haritalariYakala(page)
  await asistanKur(page, { sarj: 60, git: true })
  await sor(page, "İstanbul'a rota planla ve Google Haritalar'da aç")
  await expect.poll(() => acilan().then(l => l.length), { timeout: 40_000 }).toBe(1)
  const u = new URL((await acilan())[0])
  expect(u.origin + u.pathname).toBe("https://www.google.com/maps/dir/")
  // Planın durakları da gider
  const durak = await plan(page).locator("[data-durak]").count()
  expect(durak).toBeGreaterThan(0)
  expect((u.searchParams.get("waypoints") ?? "").split("|")).toHaveLength(durak)
  await page.waitForTimeout(2000)
  expect(await acilan()).toHaveLength(1)
})

test("rota: istenmediyse Google Haritalar açılmaz", async ({ page }) => {
  const acilan = await haritalariYakala(page)
  await asistanKur(page, { sarj: 60 })
  await sor(page, "İstanbul'a rota planla")
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  await page.waitForTimeout(2000)
  expect(await acilan()).toEqual([])
})

/** Cihazdaki davranış: ilk dinleme duyar; sonraki yalnızca arada telefon konuştuysa ve hiçbir dinleme kesilmediyse. */
function telefonKur() {
  const t = { oturum: 0, soz: false, kesildi: false }
  const cumleler = ["İstanbul'a rota planla", "İstanbul'a gidiyorum"]
  class Ses extends EventTarget {
    olay = (tur: string, ek = {}) => this.dispatchEvent(Object.assign(new Event(tur), ek))
    start() {
      const metin = cumleler[t.oturum]
      const duyar = !t.oturum++ || (t.soz && !t.kesildi)
      t.soz = false
      setTimeout(() => this.olay("start"), 50)
      if (!duyar) return
      setTimeout(() => this.olay("result", { results: [[{ transcript: metin }]] }), 600)
      setTimeout(() => this.olay("end"), 900)
    }
    stop() {
      t.kesildi = true
      this.olay("end")
    }
    abort() {
      this.stop()
    }
  }
  const speak = (s: EventTarget) =>
    setTimeout(() => {
      t.soz = true
      s.dispatchEvent(new Event("end"))
    }, 400)
  for (const [ad, value] of Object.entries({
    SpeechRecognition: Ses,
    webkitSpeechRecognition: Ses,
    SpeechSynthesisUtterance: class extends EventTarget {},
    speechSynthesis: { speak, cancel: () => {} },
  }))
    Object.defineProperty(window, ad, { value, configurable: true })
}

// iOS 27'de ses tanıma uygulama açıldıktan sonra yalnızca bir kez duyuyor (24 Aralık 2026, kullanıcı bildirimi; WebKit 321436)
test.describe("iPhone, iOS 27", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1",
  })

  test("mikrofon arka arkaya iki kez dinler", async ({ page }) => {
    await page.addInitScript(telefonKur)
    const giden = await asistanKur(page, { niyet: "PLAN_ROUTE" })
    const d = page.getByRole("dialog", { name: "Asistan" })
    for (const metin of ["İstanbul'a rota planla", "İstanbul'a gidiyorum"]) {
      await page.getByRole("button", { name: DUGME }).click()
      await d.getByRole("button", { name: "Sesle söyle" }).click()
      await expect(d.getByText("Hazırlanıyor…")).toBeVisible()
      await expect(d.getByText("Dinliyorum… Bitince dokun")).toBeVisible()
      // Söylenen cümleyle plan kendiliğinden açılır; haritaya dönüp yeniden konuşulur
      await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
      expect(giden.at(-1)).toMatchObject({ metin })
      // Plan ekranı ile form ayrı geri adımlarıdır
      await page.goBack()
      await page.goBack()
      await expect(d).toBeHidden()
    }
  })
})

/** Üye olarak, asistan açık; cümleleri yerel komut motoru yanıtlar. */
async function yalnizcaAcik(page: Page) {
  await uyeOl(page)
  await page.route("**/api/asistan", r =>
    r.request().method() === "GET" ? r.fulfill({ json: { acik: true } }) : r.continue(),
  )
}

test("telefonda asistan alt çubuğun ortasındadır; Kampanyalar'da sayfadan çıkmadan açılır", async ({ page }) => {
  await yalnizcaAcik(page)
  await haritaAc(page)
  const d = page.getByRole("button", { name: DUGME })
  await expect(d).toHaveCount(1)
  const cubukta = page.getByRole("navigation", { name: "Bölümler" }).getByRole("button", { name: DUGME })
  const genis = (page.viewportSize()?.width ?? 0) >= 900
  await expect(cubukta).toHaveCount(genis ? 0 : 1)
  if (genis) return
  await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(page).toHaveURL(/\/kampanya\/$/)
  const pencere = page.getByRole("dialog", { name: "Asistan" })
  await cubukta.click()
  await expect(pencere).toBeVisible()
  await expect(page).toHaveURL(/\/kampanya\/$/)
  await page.keyboard.press("Escape")
  await expect(pencere).toBeHidden()
  await expect(page).toHaveURL(/\/kampanya\/$/)
  // Cümle gönderilince haritaya geçilir ve orada çalışır
  await cubukta.click()
  await pencere.getByRole("button", { name: "Yakınımdaki müsait istasyonlar" }).click()
  await expect(page).toHaveURL(/\/harita\//)
  await expect(pencere).toBeHidden()
  // Sonuç gelince çekmece kendiliğinden yarım açılır
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
  // İstasyon tam açıkken haritanın üst çubuğu gizlidir; pencere yine görünür
  await page.getByRole("button", { name: /istasyonu listele$/ }).click()
  await page.locator(".stn").first().click()
  await expect(page.locator(".dhead")).toBeVisible()
  await page.getByRole("button", { name: "Kampanyaları göster" }).click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await cubukta.click()
  await expect(page.getByRole("dialog", { name: "Asistan" })).toBeVisible()
})

test("harita hiç açılmadan Kampanyalar'da söylenen cümle haritada çalışır", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width ?? 0) >= 900, "yalnizcaTelefon")
  await yalnizcaAcik(page)
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/kampanya/")
  await page.getByRole("button", { name: DUGME }).click()
  const pencere = page.getByRole("dialog", { name: "Asistan" })
  await pencere.getByRole("textbox", { name: "Ne istiyorsun?" }).fill("Ankara'daki istasyonları göster")
  await pencere.getByRole("button", { name: "Gönder" }).click()
  await expect(page).toHaveURL(/\/harita\//)
  await expect(pencere).toBeHidden()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon · Ankara/)
})
