import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc as ac, kutu, listeDurulsun, mobil } from "./yardimci"

// Süzgeçler alt pencerede: telefonda ilk açılışta yalnızca süzgeçler, "Listele" ile tam liste ve sağ üstte sıralama.
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

const gorunum = (page: Page) => page.locator("#v-harita")
const sayi = async (page: Page) => Number((await page.locator("#sh-h b").innerText()).replace(/\D/g, ""))
const uygulama = (page: Page) => page.getByRole("button", { name: /^Uygulama seç/ })

test("telefonda pencere ilk açılınca yalnızca süzgeçler görünür, Listele tam listeyi ve sıralamayı açar", async ({
  page,
}) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  await ac(page)
  await listeDurulsun(page)
  await page.locator("#handle .sh-y").click()
  await expect(gorunum(page)).toHaveAttribute("data-s", "half")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeHidden()
  await expect(page.locator(".panel-ust .seg")).toBeHidden()
  await expect(page.locator(".qf")).toBeHidden()

  // Pencere Listele düğmesinin hemen altında biter; çipler tek sıradır
  const v = await kutu(gorunum(page))
  const listele = page.getByRole("button", { name: /istasyonu listele$/ })
  await expect
    .poll(async () => {
      const b = await kutu(listele)
      return Math.abs(v.y + v.height - (b.y + b.height) - 12)
    })
    .toBeLessThan(3)
  // Ekranın hiçbir yerinde istasyon kartı görünmez (ilk kart Listele düğmesinin arkasındadır)
  const kartlar = await page.evaluate(
    () =>
      Array.from({ length: Math.floor(innerHeight / 4) }, (_, i) => document.elementFromPoint(24, i * 4)).filter(e =>
        e?.closest(".stn"),
      ).length,
  )
  expect(kartlar).toBe(0)
  // Yakındaki yerler yana kayan tek sıradır; en sonda pencere açan "Diğer" vardır
  const cipler = page.locator(".sbcevre .chip")
  const diger = cipler.last()
  // Pencere yerine otururken de aynı sıradadır: hepsi aynı anda ölçülür
  expect(await cipler.evaluateAll(l => new Set(l.map(e => e.getBoundingClientRect().y)).size)).toBe(1)
  await expect(diger).toContainText("Diğer")
  await expect(diger).toHaveAttribute("aria-haspopup", "dialog")
  await page.locator(".sbcevre").evaluate(e => e.scrollTo({ left: e.scrollWidth }))
  await expect
    .poll(async () => {
      const b = await kutu(diger)
      return b.x + b.width
    })
    .toBeLessThanOrEqual(v.width)
  // İndirim düğmeleri akım anahtarı ile uygulama seçicisinin tam ortasında
  const ind = await kutu(page.locator(".sbind")),
    seg = await kutu(page.locator(".sortbar .seg")),
    uyg = await kutu(uygulama(page))
  expect(Math.abs(ind.x - (seg.x + seg.width) - (uyg.x - ind.x - ind.width))).toBeLessThan(2)
  // AC · DC · DC+ aynı boyda ayrı düğmelerdir, yazıları düğmeden taşmaz
  const akimlar = await page
    .locator(".sortbar .seg button")
    .evaluateAll(l =>
      l.map(b => [b.getBoundingClientRect().width, b.getBoundingClientRect().height, +(b.scrollWidth > b.clientWidth)]),
    )
  expect(akimlar).toEqual(Array.from({ length: 3 }, () => [akimlar[0]?.[0], akimlar[0]?.[1], 0]))

  await listele.click()
  await expect(gorunum(page)).toHaveAttribute("data-s", "full")
  await expect(page.locator(".stn").first()).toBeVisible()
  await expect(listele).toBeHidden()
  const sirala = page.getByRole("combobox", { name: "Sırala" })
  await sirala.selectOption("ucuz")
  await expect(sirala).toHaveValue("ucuz")
  // Süzgeçler tam listede de kalır
  await expect(page.locator(".sortbar .seg").getByRole("button", { name: /^DC: hızlı/ })).toBeInViewport()
})

test("telefonda kapalıyken Filtrele yazısı süzgeçleri açar, liste altındaki düğmeyle açılır", async ({ page }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  await ac(page)
  await expect(page.locator("#sh-h")).not.toContainText("Listele")
  await page.locator("#sh-h").getByText("Filtrele").click()
  await expect(gorunum(page)).toHaveAttribute("data-s", "half")
  await expect(uygulama(page)).toBeInViewport()
  await expect(page.locator("#sh-h")).not.toContainText("Filtrele")
  await page.getByRole("button", { name: /istasyonu listele$/ }).click()
  await expect(gorunum(page)).toHaveAttribute("data-s", "full")
})

test("birden fazla uygulama seçilir; en az biriyle şarj edilen istasyonlar kalır", async ({ page }) => {
  await ac(page)
  await listeDurulsun(page)
  if (mobil(page)) await page.locator("#handle .sh-y").click()
  const hepsi = await sayi(page)
  await uygulama(page).click()
  const d = page.getByRole("dialog", { name: "Uygulama" })
  const satir = (ad: string) => d.getByRole("button", { name: new RegExp(`^${ad}: `) })
  await satir("ZES").click()
  const zes = await sayi(page)
  expect(zes).toBeLessThan(hepsi)
  await satir("Trugo").click()
  await expect(satir("ZES")).toHaveAttribute("aria-pressed", "true")
  await expect(satir("Trugo")).toHaveAttribute("aria-pressed", "true")
  const ikisi = await sayi(page)
  expect(ikisi).toBeGreaterThan(zes)

  // Arama satırları daraltır, seçim kalır
  await d.getByRole("searchbox", { name: "Uygulama ara" }).fill("trugo")
  await expect(satir("ZES")).toHaveCount(0)
  await d.locator("#mfs-ok").click()
  await expect(d).toBeHidden()
  await expect(uygulama(page)).toHaveText("ZES +1")
  await expect(page.locator("#fchips")).toContainText("ZES, Trugo ile şarj")

  await page.getByRole("button", { name: "Uygulama filtresini kaldır" }).click()
  await expect(uygulama(page)).toHaveText("Uygulama")
  await expect.poll(() => sayi(page)).toBe(hepsi)
})

test("uygulama aranırken basılı tutulan satır parmağın altından kaymaz, seçilir", async ({ page }) => {
  await ac(page)
  if (mobil(page)) await page.locator("#handle .sh-y").click()
  await uygulama(page).click()
  const d = page.getByRole("dialog", { name: "Uygulama" })
  const kutucuk = d.getByRole("searchbox", { name: "Uygulama ara" })
  await kutucuk.fill("trugo")
  await expect(kutucuk).toBeFocused()
  const satir = d.getByRole("button", { name: /^Trugo[^:]*: / })
  await dursun(satir)
  const k = await kutu(satir)
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2)
  await page.mouse.down()
  // Gerçek dokunuş anlık değildir
  await page.waitForTimeout(150)
  await page.mouse.up()
  await expect(satir).toHaveAttribute("aria-pressed", "true")
})

test("uygulaması listede olmayan şarj ağı da seçilebilir; tanımsız istasyonlar aynı pencerede", async ({ page }) => {
  await ac(page)
  await listeDurulsun(page)
  if (mobil(page)) await page.locator("#handle .sh-y").click()
  await uygulama(page).click()
  const d = page.getByRole("dialog", { name: "Uygulama" })
  const satir = d.getByRole("button", { name: /^Voltrun: / })
  const n = Number(await satir.locator(".fn").innerText())
  await satir.click()
  await expect(d.locator("#mfs-ok")).toHaveText(`${n} istasyonu göster`)
  await d.getByRole("button", { name: "Temizle" }).click()
  await expect(satir).toHaveAttribute("aria-pressed", "false")
  await d.getByLabel("Tanımsız istasyonları göster").check()
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
})

test("öbür restoran ve kafe zincirleri Diğer penceresinden seçilir; en az birinin yakınındakiler kalır", async ({
  page,
}) => {
  await ac(page)
  await listeDurulsun(page)
  if (mobil(page)) await page.locator("#handle .sh-y").click()
  const hepsi = await sayi(page)
  const diger = page.getByRole("button", { name: /^Yakınında diğer restoran ve kafeler/ })
  await expect(diger).toContainText("Diğer")
  await diger.click()
  const d = page.getByRole("dialog", { name: "Restoran ve kafeler" })
  const satir = (ad: string) => d.getByRole("button", { name: new RegExp(`^${ad}: `) })
  // Kısayolu olanlar burada tekrar edilmez
  await expect(satir("Starbucks")).toHaveCount(0)
  await satir("Burger King").click()
  await expect(satir("Burger King")).toHaveAttribute("aria-pressed", "true")
  const bir = await sayi(page)
  expect(bir).toBeLessThan(hepsi)
  await expect(satir("Burger King").locator(".fn")).toHaveText(String(bir))
  await d
    .getByRole("group", { name: "Kafeler" })
    .getByRole("button", { name: /^Kahve Dünyası: / })
    .click()
  expect(await sayi(page)).toBeGreaterThan(bir)
  await d.getByRole("button", { name: /istasyonu göster$/ }).click()
  await expect(d).toBeHidden()
  await expect(diger).toContainText("Burger King +1")

  await diger.click()
  await d.getByRole("button", { name: "Temizle" }).click()
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await expect(diger).toContainText("Diğer")
  await expect.poll(() => sayi(page)).toBe(hepsi)
})
