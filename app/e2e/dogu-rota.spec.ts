import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { birikimliUzunluk, cizgiNoktasi, type Cizgi } from "../src/lib/konum"
import { ac, soyle, type Pencere } from "./asistanYardim"
import { TOGG, plan, profilAraci } from "./yardimci"

// Doğu rotaları (27 Aralık 2026, sürüş simülasyonu raporu): filtre temizliği yolu kapatmaz, sonuç yoksa aynı yolda tek
// öneri çıkar, plana eklenen koşul önce denenir, boş profilde genel liste kişisel gibi gösterilmez.
// Sabit veri: 26 Aralık 2026 istasyonları ve gerçek sapmaları (veri/dogu.json), kayıtlı rotalar; dış hizmete gidilmez.

const oku = (ad: string) => JSON.parse(readFileSync(new URL(`./veri/${ad}.json`, import.meta.url), "utf8"))
const { sapma, ...ISTASYONLAR } = oku("dogu") as { sapma: Record<string, [number, number]> }

const yolu = (dosya: string) => {
  const r = oku(`rota/${dosya}`) as { km: number; p: Cizgi }
  const kum = birikimliUzunluk(r.p)
  const [latitude, longitude] = dosya.split("_")[0].split(",").map(Number)
  const nokta = (km: number) => {
    const [lat, lon] = cizgiNoktasi(r.p, kum, (km / r.km) * kum[kum.length - 1])
    return { latitude: lat, longitude: lon, accuracy: 5 }
  }
  return { bas: { latitude, longitude, accuracy: 5 }, nokta }
}
const VAN = yolu("38.5012,43.3730_37.5767,43.7378")
const KARS = yolu("40.6013,43.0975_41.1103,42.7036")
const AGRI = yolu("39.7217,43.0567_39.9219,44.0468")
const T10X = "togg-t10x-v1-rwd-standart-menzil-52-4"

async function basla(page: Page, yol: typeof VAN, profil?: Record<string, unknown> | string): Promise<Pencere> {
  await page.context().setGeolocation(yol.bas)
  await page.route("**/istasyonlar.json*", r => r.fulfill({ json: ISTASYONLAR }))
  await page.route("**/api/sapma", r => {
    const { l } = r.request().postDataJSON() as { l: number[][] }
    return r.fulfill({ json: { ok: true, l: l.map(x => sapma[`${x[0]},${x[1]}`] ?? null) } })
  })
  if (profil)
    await page.addInitScript(
      p => localStorage.setItem("wattkac.profil.v1", p),
      typeof profil === "string" ? profil : JSON.stringify({ v: 1, ...profil }),
    )
  return ac(page, false)
}

const baslik = (page: Page) => page.locator("#sh-h")
const menzil = (page: Page) => page.locator("#mz-v")
const kimlikler = (page: Page) => page.locator(".stn").evaluateAll(l => l.map(e => (e as HTMLElement).dataset.sid))
const satir = (page: Page, i = 0) => page.locator(".stn").nth(i)
const uygCipi = (page: Page) => page.getByRole("button", { name: /^Uygulama filtresi:/ })
/** Boş sonuçtaki düğme: telefonda yarım pencerede, açık listede ve masaüstünde listenin içinde. */
const oneri = (page: Page, ad: string) =>
  page.locator("#v-harita").getByRole("button", { name: ad, exact: true }).filter({ visible: true }).first()
/** Telefonda kapalı duran alt pencere açılır. */
async function listeAc(page: Page) {
  const b = baslik(page).getByText("Listele")
  if (!(await b.isVisible())) return
  await b.click()
  await expect(page.locator('.mapview[data-s="full"]')).toBeVisible()
}

async function yolda(page: Page, d: Pencere, varis: string, n: number) {
  await soyle(d, `${varis} yol üstü istasyonları göster`)
  await expect(baslik(page)).toContainText(new RegExp(`^${n} istasyon · `))
}
/** Km çubuğundaki sınır, sürüklenmiş gibi. */
async function kmSinir(page: Page, km: number) {
  const c = page.getByRole("slider")
  const i = [25, 50, 75, 100, 125].indexOf(km)
  await c.fill(String(i))
  await expect(menzil(page)).toHaveText(`${km} km'ye kadar`)
}

const enyakitla = async (page: Page) => {
  const d = await basla(page, KARS)
  await yolda(page, d, "Ardahan'a", 2)
  await soyle(d, "Enyakıt istasyonlarını göster")
  await expect(baslik(page)).toContainText("1 istasyon · Ardahan yolunda")
  await page.context().setGeolocation(KARS.nokta(2.3))
  await expect(baslik(page)).toContainText("0 istasyon · Ardahan yolunda")
  await expect(menzil(page)).toHaveText("Varışa kadar · 87 km")
  return d
}

const yolDuruyor = async (page: Page) => {
  await expect(baslik(page)).toContainText("1 istasyon · Ardahan yolunda")
  await expect(menzil(page)).toHaveText("Varışa kadar · 87 km")
  await expect(page.locator("#fchips")).toContainText("sapma en fazla 500 m")
  await expect(satir(page)).toContainText("Özer Kardeşler")
  await expect(satir(page)).toContainText("75 km")
  await expect(uygCipi(page)).toHaveCount(0)
}

const planli = async (page: Page, ek: Record<string, unknown> = {}) => {
  // Durak sayısı saatli tarifeye bağlı: gece denenir
  await page.clock.setFixedTime(new Date("2026-12-27T01:30:00+03:00"))
  const d = await basla(page, VAN, { araclar: [profilAraci(T10X)], ...ek })
  await soyle(d, "Hakkari'ye rota planla")
  await expect(plan(page).locator("[data-durak]")).toHaveCount(2, { timeout: 20_000 })
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  return d
}

const duraklar = (page: Page) => plan(page).locator("[data-durak] h3").allInnerTexts()

const trugolu = async (page: Page) => {
  const d = await basla(page, AGRI)
  await yolda(page, d, "Iğdır'a", 4)
  await soyle(d, "Trugo uygulamasıyla şarj")
  await expect(baslik(page)).toContainText("2 istasyon · Iğdır yolunda")
  return d
}

test.describe("Kars → Ardahan: filtre temizliği", () => {
  test("boş sonuçtaki düğme yolu, hedefi ve kalan mesafeyi korur", async ({ page }) => {
    await enyakitla(page)
    await expect(page.locator("#v-harita")).toContainText(/Diğer ağlarda ilk seçenek 7[56] km ileride/)
    await listeAc(page)
    await oneri(page, "Diğer ağları göster").click()
    await yolDuruyor(page)
  })
  test("asistanla temizleme yalnızca filtreleri kaldırır", async ({ page }) => {
    const d = await enyakitla(page)
    // Yol yeniden istenmez: aynı yol açık kalır
    let rota = 0
    page.on("request", r => {
      if (r.url().includes("/api/rota")) rota++
    })
    await soyle(d, "Filtreleri temizle")
    await expect(page.locator("#mapmsg")).toContainText("yolun açık")
    await yolDuruyor(page)
    expect(rota).toBe(0)
  })
  test("etiketteki × yalnızca kendi filtresini kaldırır", async ({ page }) => {
    const d = await enyakitla(page)
    await soyle(d, "sadece 60 kW ve üstü")
    await page.keyboard.press("Escape")
    await page.getByRole("button", { name: "Uygulama filtresini kaldır" }).click()
    await expect(page.locator("#fchips")).toContainText("60 kW ve üstü")
    await expect(menzil(page)).toHaveText("Varışa kadar · 87 km")
  })
  test("yol yalnızca açık rota kaldırma ile kapanır", async ({ page }) => {
    const d = await enyakitla(page)
    await soyle(d, "rotayı kaldır")
    await expect(baslik(page)).not.toContainText("Ardahan yolunda")
  })
})

test.describe("Van → Hakkâri", () => {
  test("Tesla sonucu yokken asistanın düğmesi yolu ve 139 km'yi korur", async ({ page }) => {
    const d = await basla(page, VAN)
    await yolda(page, d, "Hakkari'ye", 10)
    await soyle(d, "Tesla istasyonlarını göster")
    await page.context().setGeolocation(VAN.nokta(55))
    await expect(menzil(page)).toHaveText("Varışa kadar · 139 km")
    await soyle(d, "Yol üstünde en yakın istasyonu göster")
    await expect(d).toContainText("Bu yolda Tesla istasyonu yok. Diğer ağlarda ilk seçenek")
    await expect(page.locator(".dhead")).toHaveCount(0)
    await d.getByRole("button", { name: "Diğer ağları göster" }).click()
    await expect(baslik(page)).toContainText(/[1-9] istasyon · Hakkari yolunda/)
    await expect(menzil(page)).toHaveText("Varışa kadar · 139 km")
  })

  test("yol açıkken “Tesla ile planla” yolu kapatmaz, uzaktaki istasyonu açmaz", async ({ page }) => {
    const d = await basla(page, VAN)
    await yolda(page, d, "Hakkari'ye", 10)
    await soyle(d, "Sadece Tesla istasyonlarında şarj olacak şekilde planla")
    await expect(
      d.getByText("Bu yolda Tesla istasyonu yok. Diğer ağlarda ilk seçenek yanında.", { exact: true }),
    ).toBeVisible()
    await expect(baslik(page)).toContainText("0 istasyon · Hakkari yolunda")
    await expect(page.locator(".dhead")).toHaveCount(0)
  })

  test("plana eklenen koşul denenir: Tesla'yla plan çıkmazsa önceki plan, karşılamadığı yazılarak kalır", async ({
    page,
  }) => {
    const d = await planli(page)
    const once = await duraklar(page)
    await soyle(d, "Sadece Tesla istasyonlarında şarj olacak şekilde planla")
    await expect(d).toContainText("Tesla koşuluyla plan çıkmadı")
    await expect(d).toContainText("Önceki planın duruyor; bu koşulu karşılamıyor.")
    await expect(d.getByRole("button", { name: "Haritada yap" })).toHaveCount(0)
    expect(await duraklar(page)).toEqual(once)
    await expect(page).toHaveURL(/\/rota\/$/)
  })
  test("şarj gerekmiyorsa bu, plan bulunamamasından ayrı söylenir", async ({ page }) => {
    const d = await basla(page, VAN, { araclar: [profilAraci(TOGG)] })
    await soyle(d, "Hakkari'ye rota planla, şarjım %90")
    await expect(plan(page).getByText(/^Çıkış .* · %90 şarj/)).toBeVisible({ timeout: 20_000 })
    await expect(plan(page).locator("[data-durak]")).toHaveCount(0)
    await soyle(d, "Sadece Tesla istasyonlarında şarj olacak şekilde planla")
    await expect(plan(page).getByText(/^Tesla koşuluyla şarj durağı gerekmiyor: %\d+ şarjla varırsın\.$/)).toBeVisible()
  })
  test("planın yapamadığı yol sorusu haritaya hedefiyle taşınır", async ({ page }) => {
    const d = await planli(page)
    await soyle(d, "Yol üstünde en yakın istasyonu göster")
    await expect(d).toContainText("yolun haritada açılır")
    await d.getByRole("button", { name: "Haritada yap" }).click()
    await expect(page.locator("#fchips")).toContainText("Hakkari yolu")
    await expect(menzil(page)).toHaveText("Varışa kadar · 194 km")
    await expect(page.locator(".dhead")).toBeVisible()
  })
  test("haritanın taşıyamadığı plan koşulunda durulur", async ({ page }) => {
    const d = await planli(page)
    await soyle(d, "Voltrun olmasın")
    await expect(plan(page).getByText("Plan güncellendi.")).toBeVisible()
    await soyle(d, "Yol üstünde en yakın istasyonu göster")
    await expect(d).toContainText("Planın açık kaldı")
    await expect(d.getByRole("button", { name: "Haritada yap" })).toHaveCount(0)
  })
})

test.describe("Ağrı → Iğdır: km sınırı ve öneri", () => {
  test("50 km'de Trugo yoksa diğer ağlar önerilir; onaydan sonra sınır ve hedef kalır", async ({ page }) => {
    await trugolu(page)
    await kmSinir(page, 50)
    const alan = page.locator("#v-harita")
    await expect(alan).toContainText(
      "50 km içinde Trugo ile şarj seçeneği yok. Diğer ağlarda ilk seçenek 45 km ileride.",
    )
    // Onaya kadar filtre değişmez
    await expect(uygCipi(page)).toBeVisible()
    await listeAc(page)
    await oneri(page, "Diğer ağları göster").click()
    await expect(baslik(page)).toContainText("1 istasyon · Iğdır yolunda")
    await expect(satir(page)).toContainText("Yenigun")
    await expect(satir(page)).toContainText("45 km")
    await expect(menzil(page)).toHaveText("50 km'ye kadar")
  })
  test("25 km'de hiçbir ağda yoksa uzaktaki önerilmez, düğme çıkmaz", async ({ page }) => {
    await trugolu(page)
    await kmSinir(page, 25)
    await expect(page.locator("#v-harita")).toContainText("Bu yolda 25 km içinde uygun istasyon bulunamadı.")
    await expect(oneri(page, "Diğer ağları göster")).toHaveCount(0)
    await expect(oneri(page, "Filtreleri temizle")).toHaveCount(0)
  })
  test("öneri baştaki 50 km'yle değil, 15 km sonra kalan 35 km'yle hesaplanır", async ({ page }) => {
    await trugolu(page)
    await kmSinir(page, 50)
    await page.context().setGeolocation(AGRI.nokta(15))
    await expect(menzil(page)).toHaveText(/^3[45] km'ye kadar$/)
    await expect(page.locator("#v-harita")).toContainText(
      /3[45] km içinde Trugo ile şarj seçeneği yok\. Diğer ağlarda ilk seçenek 30 km ileride\./,
    )
  })
  test("asistana söylenen km, yol sınırıdır ve yolda azalır", async ({ page }) => {
    const d = await trugolu(page)
    await soyle(d, "50 km içindeki istasyonları göster")
    await expect(d.getByText(/^50 km içinde Trugo ile şarj seçeneği yok\./)).toBeVisible()
    await expect(menzil(page)).toHaveText("50 km'ye kadar")
  })
  test("uygulamayla şarj ile ağın kendi istasyonları ayrıdır", async ({ page }) => {
    const d = await basla(page, AGRI)
    await yolda(page, d, "Iğdır'a", 4)
    await soyle(d, "Trugo ile şarj edebileceğim istasyonları göster")
    await expect(baslik(page)).toContainText("2 istasyon")
    await expect(satir(page, 1)).toContainText("Kadoil")
    await soyle(d, "yalnızca Trugo'nun işlettiği istasyonlar")
    await expect(baslik(page)).toContainText("1 istasyon")
    await expect(satir(page)).toContainText("Ertur")
  })
  test("sapma hizmeti yanıt vermezse uzaklıkların yaklaşık olduğu yazılır", async ({ page }) => {
    const d = await basla(page, AGRI)
    await page.route("**/api/sapma", r => r.fulfill({ status: 503, json: { ok: false } }))
    await soyle(d, "Iğdır'a yol üstü istasyonları göster")
    await expect(baslik(page)).toContainText(/[1-9] istasyon · Iğdır yolunda/)
    await soyle(d, "Tesla istasyonlarını göster")
    await expect(d).toContainText("Yol hizmeti yanıt vermedi; sapmalar yaklaşık.")
  })
})

test.describe("anlaşmalı ağlar", () => {
  const CUMLE = "Hakkâri'ye giderken sadece anlaşmalı olduğum şarj istasyonlarını göster"
  for (const { ad, profil } of [
    { ad: "boş profilde", profil: undefined },
    { ad: "okunamayan profilde", profil: "{bozuk" },
  ])
    test(`${ad} genel liste açılmaz, ağ seçimine gidilir`, async ({ page }) => {
      const d = await basla(page, VAN, profil)
      await soyle(d, CUMLE)
      await expect(d).toContainText("Profilinde seçili şarj ağı yok.")
      await expect(baslik(page)).not.toContainText("yolunda")
      await d.getByRole("link", { name: "Ağlarımı seç" }).click()
      await expect(page).toHaveURL(/\/profil\/$/)
    })
  for (const { ag, n } of [
    { ag: ["Tesla"], n: 0 },
    { ag: ["Enyakıt"], n: 0 },
    { ag: ["Trugo", "Otopriz"], n: 1 },
  ])
    test(`profilde ${ag.join(", ")}: yalnızca onlar gösterilir`, async ({ page }) => {
      const d = await basla(page, VAN, { ag })
      await soyle(d, CUMLE)
      await expect(baslik(page)).toContainText(n ? /[1-9] istasyon · Hakkari/ : "0 istasyon · Hakkari yolunda")
      for (const i of await page.locator(".stn .nm").allInnerTexts()) expect(i).toMatch(new RegExp(ag.join("|"), "i"))
      if (!n) await expect(page.locator("#v-harita")).toContainText("profilindeki ağlardan istasyon yok")
      const kayit = await page.evaluate(() => localStorage.getItem("wattkac.profil.v1"))
      expect(JSON.parse(kayit ?? "{}").ag).toEqual(ag)
    })
  test("“anlaşmalı” belirsizse tek soru sorulur; yanıta göre ağ ya da banka aranır", async ({ page }) => {
    const d = await basla(page, VAN, { ag: ["Trugo"] })
    await soyle(d, "anlaşmalı istasyonları göster")
    await expect(d).toContainText("profilindeki şarj ağlarını mı, bankanın kampanyasını mı")
  })
})

test("konum kesilip dönünce ilerleme ve seçilen filtre kalır; kart ile liste aynı mesafeyi yazar", async ({ page }) => {
  const d = await basla(page, AGRI)
  await yolda(page, d, "Iğdır'a", 4)
  await page.context().setGeolocation(null)
  await soyle(d, "Trugo uygulamasıyla şarj")
  await page.context().setGeolocation(AGRI.nokta(50))
  await expect(menzil(page)).toHaveText("Varışa kadar · 94 km")
  await expect(satir(page)).toContainText("43 km")
  expect(await kimlikler(page)).toHaveLength(2)
  await soyle(d, "Yol üstünde en yakın istasyonu göster")
  await expect(page.locator("#sh-dh .dds")).toHaveText("43 km")
})

test("yol yeniden hesaplanırken seçilen filtre ve km sınırı yeni yolda kalır", async ({ page }) => {
  const d = await basla(page, AGRI)
  await yolda(page, d, "Iğdır'a", 4)
  const { promise: bekle, resolve: birak } = Promise.withResolvers<void>()
  let istek = 0
  await page.route("**/api/rota**", async r => {
    istek++
    await bekle
    await r.fulfill({ path: "e2e/veri/rota/39.7217,43.0567_39.9219,44.0468.json" })
  })
  // Yoldan çıkılır; "Yolu buradan yenile" yanıtı beklenirken filtre değişir
  await page.context().setGeolocation({ latitude: 39.68, longitude: 43.0567, accuracy: 5 })
  await listeAc(page)
  await page.getByRole("button", { name: /Yolu buradan yenile/ }).click()
  await expect.poll(() => istek).toBe(1)
  await soyle(d, "Trugo uygulamasıyla şarj")
  await page.context().setGeolocation(AGRI.bas)
  birak()
  await expect(baslik(page)).toContainText("2 istasyon · Iğdır yolunda")
  await expect(uygCipi(page)).toBeVisible()
})

test("geç gelen yol yanıtı, sonradan istenen yolu ve filtrelerini değiştirmez", async ({ page }) => {
  const d = await basla(page, VAN)
  const { promise: bekle, resolve: birak } = Promise.withResolvers<void>()
  let istek = 0
  await page.route("**/api/rota**", async r => {
    istek++
    if (istek === 1) await bekle
    await r.fulfill({ path: "e2e/veri/rota/38.5012,43.3730_37.5767,43.7378.json" })
  })
  void soyle(d, "Hakkari'ye giderken Tesla istasyonlarını göster")
  await expect.poll(() => istek).toBe(1)
  await page.keyboard.press("Escape")
  await soyle(d, "Başkale'ye yol üstü istasyonları göster")
  await expect(baslik(page)).toHaveText(/istasyon · Başkale yolunda(Listele ↑)?$/)
  const once = await baslik(page).innerText()
  birak()
  await page.waitForTimeout(1500)
  expect(await baslik(page).innerText()).toBe(once)
  await expect(uygCipi(page)).toHaveCount(0)
})

test("ara duraklı plan haritaya taşınamaz: durulur, plan kalır", async ({ page }) => {
  const d = await basla(page, VAN, { araclar: [profilAraci(TOGG)] })
  await soyle(d, "Hakkari'ye giderken Başkale'yi ara durak ekle, rota planla")
  await expect(plan(page).getByText(/^Çıkış .* · %\d+ şarj/)).toBeVisible({ timeout: 20_000 })
  await soyle(d, "Yol üstünde en yakın istasyonu göster")
  await expect(d).toContainText("plandaki ara durakları")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Düzenle" }).click()
  await expect(page.getByRole("button", { name: /^Ara durak Başkale/ })).toBeVisible()
})
