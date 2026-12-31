import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { birikimliUzunluk, cizgiNoktasi, type Cizgi } from "../src/lib/konum"
import { ac, soyle, type Pencere } from "./asistanYardim"
import { listeDurulsun } from "./yardimci"

// Yol üstünde GPS takibi (26 Aralık 2026, sürüş simülasyonu raporu): geçilen istasyon öneriden çıkar, şehirden başlayan
// yol önizleme kalır ve istenince takibe geçer, aynı mesafe her yerde aynı yazılır. Antalya → Ankara kaydı kullanılır;
// istasyonlar her gün değiştiği için beklenen istasyonlar listeden okunur.

const ROTA: { km: number; dk: number; p: Cizgi } = JSON.parse(
  readFileSync(new URL("./veri/rota/36.8866,30.7030_39.9208,32.8540.json", import.meta.url), "utf8"),
)
const KUM = birikimliUzunluk(ROTA.p)
const BOY = KUM[KUM.length - 1]
/** Yolun başından km kilometredeki nokta. */
const nokta = (km: number) => {
  const [latitude, longitude] = cizgiNoktasi(ROTA.p, KUM, (km / ROTA.km) * BOY)
  return { latitude, longitude, accuracy: 5 }
}

/** Kayıtlı rotanın istendiği başlangıç (Antalya merkez). */
const BASLANGIC = { latitude: 36.8866, longitude: 30.703, accuracy: 5 }
test.use({ geolocation: BASLANGIC })

/** Konuma geçer. Uzun atlama tek konumda sıçrama sayılıp 2 sn bekletilir: sonuç yoklanarak okunur. */
const git = (page: Page, km: number) => page.context().setGeolocation(nokta(km))
const kalan = async (page: Page) => parseInt((await page.locator("#mz-v").innerText()).replace(/\D+/, ""), 10)
const satirlar = (page: Page) =>
  page.locator(".stn").evaluateAll(l =>
    l.map(e => ({
      id: (e as HTMLElement).dataset.sid ?? "",
      uz: e.querySelector(".ds")?.textContent ?? "",
      ad: e.querySelector(".nm")?.textContent ?? "",
    })),
  )
const metre = (t: string) => {
  const m = /([\d,]+) (k?)m/.exec(t)
  return m ? parseFloat(m[1].replace(",", ".")) * (m[2] ? 1000 : 1) : 0
}

async function yolda(page: Page, cumle: string): Promise<Pencere> {
  // Kayıtlı araç yok: menzil çubuğu aracın menzilini değil kalan yolu yazar
  const d = await ac(page, false)
  await soyle(d, cumle)
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon · Ankara yolunda/)
  await expect(page.locator(".stn").first()).toBeAttached()
  return d
}
/** Haritadaki süzgeç etiketi (aynı söz konuşmada da geçer). */
const kosul = (page: Page) => page.getByRole("button", { name: /^Asistan koşulları: .*150 kW ve üstü/ })
const KOSUL = "yol üstü istasyonları göster, yoldan en fazla 3 km sapayım, sadece kafesi olan 150 kW ve üstü DC olsun."

test("geçilen istasyon listeden ve asistandan çıkar; açık kartta geride yazar", async ({ page }) => {
  const d = await yolda(page, "Ankara'ya yol üstü istasyonları göster")
  await git(page, 100)
  await expect.poll(() => kalan(page)).toBe(435)
  const [ilk] = await satirlar(page)
  const yer = 100 + metre(ilk.uz) / 1000
  await soyle(d, "Yol üstünde en yakın istasyonu göster")
  await page.keyboard.press("Escape")
  const uz = page.locator("#sh-dh .dds")
  const yolda_ = page.getByRole("listitem", { name: "Yolda" })
  await expect(uz).toHaveText(ilk.uz)
  // Kartın üstü ve altı aynı mesafeyi yazar
  await expect(yolda_).toContainText(`${ilk.uz} ileride`)
  // 700 m sonrası: listedeki yuvarlama (±500 m) için pay
  await git(page, yer + 1.2)
  await expect(uz).toContainText("geride")
  await expect(yolda_).toContainText("geride")
  await expect(yolda_).not.toContainText("ileride")
  await expect(yolda_).not.toContainText("Yanında")
  await soyle(d, "Önümdeki en yakın şarj istasyonunu göster")
  await expect(uz).not.toContainText("geride")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Listeye dön" }).click()
  const sonra = await satirlar(page)
  expect(sonra.map(x => x.id)).not.toContain(ilk.id)
  // Geri dönünce yeniden önde
  await git(page, yer - 2)
  await expect.poll(async () => (await satirlar(page))[0]?.id).toBe(ilk.id)
})

test("güneye giderken de asistan öndeki ilk istasyonu açar", async ({ page }) => {
  await page.context().setGeolocation(nokta(ROTA.km))
  await page.route("**/api/rota**", r =>
    r.fulfill({ json: { ok: true, km: ROTA.km, dk: ROTA.dk, p: ROTA.p.toReversed() } }),
  )
  const d = await ac(page, false)
  await soyle(d, "Antalya'ya yol üstü istasyonları göster")
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon · Antalya yolunda/)
  await git(page, ROTA.km - 60)
  await expect.poll(() => kalan(page)).toBe(475)
  const [ilk] = await satirlar(page)
  await soyle(d, "Yol üstünde en yakın istasyonu göster")
  await expect(page.locator("#sh-dh .dds")).toHaveText(ilk.uz)
})

test("şehirden başlayan yol önizlemedir; takip başlayınca bulunulan yerden başlayanla aynı ilerler", async ({
  page,
  browser,
}) => {
  const istek: string[] = []
  page.on("request", r => r.url().includes("/api/rota") && istek.push(r.url()))
  await yolda(page, `Antalya'dan Ankara'ya ${KOSUL}`)
  await expect.poll(() => kalan(page)).toBe(535)
  const takip = page.getByRole("button", { name: "Konumumdan takip et" })
  await expect(kosul(page)).toBeVisible()
  await listeDurulsun(page)
  const bas = await satirlar(page)
  // Konum düğmesi yalnızca haritayı ortalar; önizleme araçla değişmez
  await page.getByRole("button", { name: "Konumuma git" }).click()
  await git(page, 10.5)
  await page.waitForTimeout(2500)
  expect(await kalan(page)).toBe(535)
  expect(await satirlar(page)).toEqual(bas)
  await git(page, 0)
  await takip.dblclick()
  await expect(takip).toHaveCount(0)
  await expect(kosul(page)).toBeVisible()

  const c = await browser.newContext({ geolocation: BASLANGIC, permissions: ["geolocation"], locale: "tr-TR" })
  const b = await c.newPage()
  await b.setViewportSize(page.viewportSize() ?? { width: 390, height: 844 })
  await yolda(b, `Ankara'ya ${KOSUL}`)
  for (const [km, son] of [
    [2.5, 532],
    [5, 530],
    [10.5, 524],
  ]) {
    await Promise.all([git(page, km), git(b, km)])
    await expect.poll(() => kalan(page)).toBe(son)
    await expect.poll(() => kalan(b)).toBe(son)
    await expect.poll(async () => JSON.stringify(await satirlar(page))).toBe(JSON.stringify(await satirlar(b)))
  }
  // Yol üstündeyken aynı güzergâh sürer: çift dokunuşta da ikinci istek yok
  expect(istek).toHaveLength(1)
  await c.close()
})

test("önizleme, yol alınamazsa kalır; uzaktan takipte yol bulunulan yerden kurulur", async ({ page }) => {
  await page.context().setGeolocation({ latitude: 37.03, longitude: 30.6, accuracy: 5 })
  await yolda(page, `Antalya'dan Ankara'ya ${KOSUL}`)
  const takip = page.getByRole("button", { name: "Konumumdan takip et" })
  await takip.click()
  await expect(page.locator("#mapmsg")).toContainText("eski yol duruyor")
  await expect(takip).toBeVisible()
  expect(await kalan(page)).toBe(535)
  await page.route("**/api/rota**", r =>
    r.fulfill({
      json: { ok: true, km: 500, dk: 350, p: [[37.03, 30.6], ...ROTA.p.filter((_, i) => KUM[i] > 40_000)] },
    }),
  )
  await takip.click()
  await expect.poll(() => kalan(page)).toBe(500)
  await expect(takip).toHaveCount(0)
  await expect(page.locator("#mapmsg")).toBeHidden()
  await expect(page.locator("#fchips")).toContainText("sapma en fazla 3 km")
  await expect(kosul(page)).toBeVisible()
})

test("seçilen 50 km ilerledikçe azalır, dolunca uyarır; kaldırılınca istasyonlar döner", async ({ page }) => {
  await yolda(page, "Ankara'ya yol üstü istasyonları göster")
  const cubuk = page.getByRole("slider", { name: "Şarjım kaç km götürür?" })
  await cubuk.focus()
  await cubuk.press("Home")
  await cubuk.press("ArrowRight")
  const yazi = page.locator("#mz-v")
  await expect(yazi).toHaveText("50 km'ye kadar")
  await git(page, 20)
  await expect(yazi).toHaveText("30 km'ye kadar")
  await git(page, 51)
  await expect(yazi).toHaveText("Km doldu, yeniden seç")
  await cubuk.press("End")
  await expect(yazi).toHaveText("Varışa kadar · 484 km")
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
})
