import { expect, test, type Page } from "@playwright/test"
import { ARALIK, aralikKampanyalari, dursun, ornekKampanya } from "./yardimci"

// Kampanyalar sayfası (/kampanya/): "Şarj ağları" / "Bankalar" sekmeleri, kapanan satırlar, süzgeç ve profil kuralları

test.beforeEach(({ page }) => aralikKampanyalari(page))

const satirlar = (page: Page) => page.locator("#list .ksatir")
const satir = (page: Page, ad: string) =>
  satirlar(page).filter({ has: page.locator("b").getByText(ad, { exact: true }) })
const sekme = (page: Page, ad: string) =>
  page.getByRole("group", { name: "Kampanyaları grupla" }).getByRole("button", { name: ad })
const kartlar = (page: Page) => page.locator("#list .card")
const sayi = async (page: Page) => Number(/^\d+/.exec((await page.locator("#count").textContent()) ?? "")?.[0])

async function ac(page: Page, yol = "/kampanya/", profil?: Record<string, unknown>) {
  if (profil)
    await page.addInitScript(
      p => {
        try {
          localStorage.setItem("wattkac.profil.v1", JSON.stringify(p))
        } catch {
          /* yok */
        }
      },
      { v: 1, ...profil },
    )
  const hatalar: string[] = []
  page.on("pageerror", e => hatalar.push(e.message))
  await page.goto(yol)
  await expect(satirlar(page).first()).toBeVisible()
  return hatalar
}

test.describe("Kampanyalar sayfası", () => {
  test("satırlar kapalı gelir, dokununca açılıp kapanır; Bankalar sekmesinde bankalar listelenir", async ({ page }) => {
    await ac(page)
    await expect(sekme(page, "Şarj ağları")).toHaveAttribute("aria-pressed", "true")
    await expect(kartlar(page)).toHaveCount(0)
    const zes = satir(page, "ZES")
    const dugme = zes.getByRole("heading").getByRole("button")
    const n = Number(/(\d+) kampanya/.exec((await dugme.textContent()) ?? "")?.[1])
    await dugme.click()
    await expect(dugme).toHaveAttribute("aria-expanded", "true")
    await expect(zes.locator(".card")).toHaveCount(n)
    await expect(zes.locator(".card.ag").first()).toBeVisible()
    await dugme.click()
    await expect(kartlar(page)).toHaveCount(0)
    await sekme(page, "Bankalar").click()
    await expect(page).toHaveURL(/#tip=banka$/)
    await expect(satir(page, "Halkbank")).toBeVisible()
    await expect(satir(page, "ZES")).toHaveCount(0)
  })

  test("birçok ağda geçen banka kampanyası bir kez, ortak satırda görünür; tek ağa özel olan ağın satırındadır", async ({
    page,
  }) => {
    await ornekKampanya(page, {}, ARALIK)
    await ac(page)
    await page.getByRole("button", { name: /^Diğer \d+ ağı göster$/ }).click()
    for (const b of await satirlar(page).getByRole("heading").getByRole("button").all()) await b.click()
    // Her kampanya bir kez
    await expect(kartlar(page)).toHaveCount(await sayi(page))
    const ortak = satir(page, "Birçok ağda geçerli")
    await expect(ortak.locator(".card").filter({ hasText: "Örnek Bank · Tüm istasyonlarda" })).toHaveCount(1)
    await expect(ortak.locator(".card").filter({ hasText: /Ziraat Bankası · .+ ve \d+ ağda/ })).toHaveCount(1)
    await expect(ortak.locator(".card:not(.banka)")).toHaveCount(0)
    await expect(satir(page, "Ovolt").locator(".card.banka")).toContainText("Garanti BBVA")
    await expect(satir(page, "ZES").locator(".card.banka")).toHaveCount(0)
  })

  test("az kampanyalı ağlar düğmenin arkasındadır; aynı ağ iki satır olmaz", async ({ page }) => {
    await ac(page)
    const once = await satirlar(page).count()
    const gizli = page.getByRole("button", { name: /^Diğer \d+ ağı göster$/ })
    const n = Number(/\d+/.exec((await gizli.textContent()) ?? "")?.[0])
    await gizli.click()
    await expect(satirlar(page)).toHaveCount(once + n)
    await expect(gizli).toHaveCount(0)
    const adlar = (await satirlar(page).locator("b").allTextContents()).map(a => a.toLowerCase().replaceAll(" ", ""))
    expect(new Set(adlar).size).toBe(adlar.length)
  })

  test("bütün kampanyalar sayılır, bölüm çubuğunda Kampanyalar seçilidir", async ({ page }) => {
    const hatalar = await ac(page)
    await expect(page.locator("#count")).toHaveText(
      /^\d+ kampanya · \d+ ağ ve uygulama · (Bugün kontrol edildi|Dün kontrol edildi|Son kontrol: \d+ \S+)$/,
    )
    await expect(
      page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }),
    ).toHaveAttribute("aria-current", "page")
    // Son kontrol günü yalnızca en alttaki satırdadır; başlığın yanında ayrı etiket yoktur
    await expect(page.getByText(/kontrol edildi|Son kontrol/)).toHaveCount(1)
    await expect(page.getByRole("link", { name: "+ Kartlarını seç" })).toHaveAttribute("href", "/profil/")
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wk.gorulen") || "[]").length)).toBe(
      await sayi(page),
    )
    expect(hatalar).toEqual([])
  })

  test("arama süzer ve adrese yazılır; sonuç yoksa süzgeçler temizlenir", async ({ page }) => {
    await ac(page)
    const hepsi = await sayi(page)
    await page.getByRole("searchbox", { name: "Ara" }).fill("Rotawatt")
    await expect.poll(() => sayi(page)).toBeLessThan(hepsi)
    await expect(page).toHaveURL(/#q=Rotawatt$/)
    // Sonuç bir iki satıra inince satır açık gelir
    await expect(kartlar(page).first()).toBeVisible()
    await expect(satir(page, "Rotawatt")).toBeVisible()
    await page.getByRole("searchbox", { name: "Ara" }).fill("böyle bir şey yok")
    await expect(page.getByText("Bu seçime uyan kampanya yok.")).toBeVisible()
    await page.getByRole("button", { name: "Filtreleri temizle" }).click()
    await expect.poll(() => sayi(page)).toBe(hepsi)
    await expect(page.getByRole("searchbox", { name: "Ara" })).toHaveValue("")
  })

  test("filtre penceresinde kart seçilir, Esc ile kapanır", async ({ page }) => {
    await ornekKampanya(page, {}, ARALIK)
    await ac(page)
    await page.getByRole("button", { name: "Filtre" }).click()
    const d = page.getByRole("dialog", { name: "Filtreler" })
    await expect(d).toBeVisible()
    await expect(d.getByRole("button", { name: "Sonuçları göster" })).toBeFocused()
    await d.getByRole("button", { name: "Örnek Bank" }).click()
    await expect(d.getByRole("button", { name: "Örnek Bank" })).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("Escape")
    await expect(d).toBeHidden()
    await expect(page).toHaveURL(/#banka=ornekbank$/)
    await expect(kartlar(page)).toHaveCount(1)
    await expect(kartlar(page)).toContainText("%50 indirim")
    await expect(page.locator("#fcount")).toHaveText("1")
    await page.getByRole("button", { name: "Filtre" }).click()
    await d.getByRole("button", { name: "Temizle" }).click()
    await d.getByRole("button", { name: "Sonuçları göster" }).click()
    await expect(page.locator("#fcount")).toBeHidden()
    expect(await sayi(page)).toBeGreaterThan(1)
  })

  test("adresteki sekme ve sıralama açılışta uygulanır; sıralama Bana uyanlar satırındadır", async ({ page }) => {
    await ac(page, "/kampanya/#tip=banka&sirala=kurum")
    await expect(sekme(page, "Bankalar")).toHaveAttribute("aria-pressed", "true")
    const adlar = await satirlar(page).locator("b").allTextContents()
    expect(adlar).toEqual(adlar.toSorted((a, b) => a.localeCompare(b, "tr")))
    const sirala = page.getByRole("combobox", { name: "Sırala" })
    await expect(sirala).toHaveValue("kurum")
    await sirala.selectOption("Yeniden eskiye")
    await expect(page).toHaveURL(/#tip=banka&sirala=yeni$/)
  })

  test("Diğer sekmesinde banka ve şarj ağı olmayan markalar listelenir; TokenFlex Bankalar'da yoktur", async ({
    page,
  }) => {
    await ac(page)
    await sekme(page, "Diğer").click()
    await expect(page).toHaveURL(/#tip=diger$/)
    await expect(page.locator("#count")).toHaveText(/^\d+ kampanya · \d+ marka · /)
    await satir(page, "Vodafone").getByRole("button").click()
    await expect(satir(page, "Vodafone").locator(".card").first()).toContainText("ZES istasyonlarında")
    await expect(satir(page, "TokenFlex")).toBeVisible()
    await expect(satir(page, "ZES")).toHaveCount(0)
    await sekme(page, "Bankalar").click()
    await expect(satir(page, "Garanti BBVA")).toBeVisible()
    await expect(satir(page, "TokenFlex")).toHaveCount(0)
  })

  test("filtrede yalnızca kampanyası olan bankalar vardır", async ({ page }) => {
    await ac(page)
    await page.getByRole("button", { name: "Filtre" }).click()
    const d = page.getByRole("dialog", { name: "Filtreler" })
    await expect(d.getByRole("button", { name: "Garanti BBVA" })).toBeVisible()
    await expect(d.getByRole("button", { name: "Şekerbank" })).toHaveCount(0)
  })

  for (const tip of ["ag", "uygulama"])
    test(`eski tip=${tip} bağlantısı Şarj ağları sekmesini açar`, async ({ page }) => {
      await ac(page, "/kampanya/#tip=" + tip)
      await expect(sekme(page, "Şarj ağları")).toHaveAttribute("aria-pressed", "true")
    })

  test("Bana uyanlar kapalı gelir; seçilince profildeki karta uyanlar kalır, kart rozeti görünür", async ({ page }) => {
    await ornekKampanya(page, {}, ARALIK)
    await ac(page, "/kampanya/", { banka: ["ornekbank"] })
    const bana = page.getByRole("button", { name: "Bana uyanlar" })
    await expect(bana).toHaveAttribute("aria-pressed", "false")
    await sekme(page, "Bankalar").click()
    const hepsi = await sayi(page)
    await bana.click()
    await expect(bana).toHaveAttribute("aria-pressed", "true")
    await expect(page).toHaveURL(/#tip=banka&bana=1$/)
    const ornek = satir(page, "Örnek Bank").locator(".card")
    await expect(ornek.locator(".bdg.me")).toHaveText("Kartın")
    await expect(ornek).toHaveClass(/mine/)
    expect(await sayi(page)).toBeLessThan(hepsi)
    await bana.click()
    await expect(page).toHaveURL(/#tip=banka$/)
    expect(await sayi(page)).toBe(hepsi)
  })

  test("kampanyaya dokununca ayrıntısı açılır (katılım, şartlar, resmi sayfa); harita simgesi kampanyayı haritada süzer", async ({
    page,
  }) => {
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
    await ac(page)
    await satir(page, "ZES").getByRole("button").click()
    const k = kartlar(page).first()
    await expect(k.getByRole("link", { name: "Resmi sayfa ↗" })).toHaveCount(0)
    const detay = k.getByRole("button")
    await detay.click()
    await expect(detay).toHaveAttribute("aria-expanded", "true")
    await expect(k.locator(".how")).toContainText("Kısaca şartlar")
    await expect(k.getByRole("link", { name: "Resmi sayfa ↗" })).toHaveAttribute("href", /^https?:\/\//)
    await k.getByRole("link", { name: /haritada gör$/ }).click()
    await expect(page).toHaveURL(/\/harita\/#kamp=[\w-]+$/)
    await expect(page.locator(".fchip")).toContainText("ZES")
  })

  test("harita kodu önceden inmişken de haritada gör kampanyayı süzer", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await ac(page)
    // Bölümler açılıştan 1,5 sn sonra arka planda indirilir
    await page.waitForTimeout(2500)
    await satir(page, "ZES").getByRole("button").click()
    await kartlar(page)
      .first()
      .getByRole("link", { name: /haritada gör$/ })
      .click()
    await expect(page.locator(".fchip")).toContainText("ZES")
  })

  test("açıklama en alttaki bilgi düğmesindedir", async ({ page }) => {
    await ac(page)
    await expect(page.getByText(/^Kampanyalar her sabah/)).toHaveCount(0)
    const bilgi = page.getByRole("button", { name: "Kampanyalar hakkında" })
    // Kutu sayfa kayınca kapanır: önce kaydırma biter
    await bilgi.scrollIntoViewIfNeeded()
    await dursun(bilgi)
    await bilgi.click()
    await expect(page.locator("#tip")).toContainText("Kampanyalar her sabah")
  })

  test("yardım penceresi açılır ve kapanır", async ({ page }) => {
    await ac(page)
    await page.getByRole("button", { name: /^Yardım/ }).click()
    const d = page.getByRole("dialog", { name: "Yardım" })
    await expect(d).toContainText("Şarj ağları, Bankalar ve Diğer")
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
  })
})

test.describe("Ana siteden kampanyalara", () => {
  test("eski #g=kamp bağlantısı süzgeçleriyle geçer", async ({ page }) => {
    await page.goto("/#g=kamp&tip=banka&q=garanti")
    await expect(page).toHaveURL(/\/kampanya\/#tip=banka&q=garanti$/)
    await expect(page.getByRole("searchbox", { name: "Ara" })).toHaveValue("garanti")
  })
  test("bildirim bağlantısı Bana uyanlar ile açılır", async ({ page }) => {
    await ac(page, "/kampanya/#bana=1", { banka: ["garanti"] })
    await expect(page.getByRole("button", { name: "Bana uyanlar" })).toHaveAttribute("aria-pressed", "true")
  })
  test("Profilim'deki Göster düğmesi profile uyan kampanyaları açar", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
        localStorage.setItem("wattkac.profil.v1", JSON.stringify({ v: 1, banka: ["garanti"] }))
      } catch {
        /* yok */
      }
    })
    await page.goto("/profil/")
    await page.getByRole("link", { name: "Göster" }).click()
    await expect(page).toHaveURL(/\/kampanya\/#bana=1$/)
    await expect(page.getByRole("button", { name: "Bana uyanlar" })).toHaveAttribute("aria-pressed", "true")
  })
  test("eski #g=kamp bağlantısı süzgeçsiz de Kampanyalar sayfasını açar", async ({ page }) => {
    await page.goto("/#g=kamp")
    await expect(page).toHaveURL(/\/kampanya\/$/)
  })
})
