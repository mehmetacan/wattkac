import { expect, type Locator, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"

/** Değer yoksa testi neyin bulunamadığını yazarak düşürür. */
export function kesin<T>(x: T | null | undefined, ne: string): T {
  if (x === null || x === undefined) throw new Error(`${ne} bulunamadı`)
  return x
}
/** Öğenin ekrandaki kutusu; görünmüyorsa test düşer. */
export const kutu = async (l: Locator) => kesin(await l.boundingBox(), "öğe kutusu")

/** Öğe kaymayı bitirene dek bekler. */
export async function dursun(l: Locator) {
  await expect(async () => {
    const a = await kutu(l)
    await l.page().waitForTimeout(300)
    expect(await kutu(l)).toEqual(a)
  }).toPass()
}

export const TOGG = "togg-t10x-v2-rwd-uzun-menzil-89-6"
const ARACLAR: Record<string, unknown>[] = JSON.parse(
  readFileSync(new URL("../../site/araclar.json", import.meta.url), "utf8"),
).araclar

// Ana sitedeki Profilim'in araca kaydettiği kopya (app/src/motor/kampanya/profil.ts → aracNorm alanları)
export function profilAraci(id: string, ad?: string) {
  const a = kesin(
    ARACLAR.find(x => x.id === id),
    "araç " + id,
  )
  const o: Record<string, unknown> = {}
  for (const k of ["id", "marka", "model", "surum", "kwh", "wh", "ac", "dc", "k", "dk", "dka", "brut"])
    if (a[k] !== undefined) o[k] = a[k]
  if (ad) o.ad = ad
  return o
}

/** Harita altlığının sunucusu. Testler gerçek sunucuya gitmez. */
export const ALTLIK = /tiles\.openfreemap\.org/
/** Boş ama geçerli harita altlığı; kaynak yazısı gerçek altlıktaki gibi görünür. */
const BOS_ALTLIK = {
  version: 8,
  sources: {
    bos: {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
      attribution: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap",
    },
  },
  layers: [{ id: "bos", type: "line", source: "bos" }],
}
export async function altlikBos(page: Page) {
  await page.route(ALTLIK, r => r.fulfill({ json: BOS_ALTLIK }))
}
/** Gerçek altlık: çizim süresini ve altlığın kesilmesini sınayan testler için. */
export const altlikGercek = () => Promise.resolve()

// Ana sitedeki profil kaydı (Araçlarım, kart, ağ, uygulama) ile gelen kullanıcı
export async function profilliAc(page: Page, yol = "/rota/", ek: Record<string, unknown> = {}, altlik = altlikBos) {
  await altlik(page)
  const profil = { v: 1, araclar: [profilAraci(TOGG)], ...ek }
  await page.addInitScript(p => {
    try {
      localStorage.setItem("wattkac.profil.v1", JSON.stringify(p))
    } catch {
      /* yok */
    }
  }, profil)
  await page.goto(yol)
  await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
}

// Yer seçme penceresinden bir yer seçer (yerel il/ilçe listesi)
// baslik: "Nereden?", "Nereye?" ya da "Ara durak" (alan düğmesinin adı "<başlık> <seçili yer | seçilmedi>")
export async function yerSec(page: Page, baslik: string, ad: string) {
  const b = page
    .getByRole("button", {
      name: new RegExp(`^${baslik.replace("?", "\\?")} (?!ekle$)`),
    })
    .last()
  await b.click()
  const d = page.getByRole("dialog", { name: baslik })
  await expect(d).toBeVisible()
  await d.getByRole("combobox").fill(ad)
  await d
    .getByRole("option", { name: new RegExp(`^${ad}`) })
    .first()
    .click()
  await expect(d).toBeHidden()
}

export async function planla(page: Page, hedef = "İstanbul") {
  await yerSec(page, "Nereye?", hedef)
  await page.getByRole("button", { name: "Planla" }).click()
  await expect(
    page.getByRole("region", { name: "Plan" }).or(page.getByRole("complementary", { name: "Plan" })),
  ).toBeVisible()
}

export const plan = (page: Page) =>
  page.getByRole("region", { name: "Plan" }).or(page.getByRole("complementary", { name: "Plan" }))
/** Durak kartının görünen kısmına dokunur (ayrıntısını açar ya da kapatır); kartı döndürür. */
export async function durakAc(page: Page, i = 0) {
  const kart = plan(page).locator(`[data-durak='${i}']`)
  await kart.locator("h3 button").click()
  return kart
}
export const mobil = (page: Page) => (page.viewportSize()?.width ?? 1000) < 768

/** Test sunucusunun tanıdığı oturum (sunucu.mjs → uyeliDB): asistan yalnızca üyeye açıktır. */
const OTURUM = "deneme-oturumu-yalnizca-test-sunucusunda-gecer"
export const uyeOl = (page: Page) => page.addInitScript(j => localStorage.setItem("wk.oturum", j), OTURUM)

/** Haritayı döşemesiz açar ve istasyonlar yüklenene dek bekler; kurulum false ise ilk ziyaret (hızlı kurulum açılır). */
export async function haritaAc(page: Page, yol = "/harita/", kurulum = true) {
  await altlikBos(page)
  if (kurulum)
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
  await page.goto(yol)
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
}
// Telefonda liste kapalı başlar: tutamağa dokununca süzgeçler, "… istasyonu listele" ile liste tam açılır
export async function listeyiAc(page: Page) {
  const s = await page.locator("#v-harita").getAttribute("data-s")
  if (s === "peek" && (await page.locator("#handle").isVisible()) && (page.viewportSize()?.width || 0) < 900) {
    await page.locator("#handle .sh-y").click()
    await page.getByRole("button", { name: /istasyonu listele$/ }).click()
  }
  await expect(page.locator(".stn").first()).toBeVisible()
}

/** Konum gelince harita kayar: listenin ilk satırları değişmeyi bırakana dek bekler; liste imzasını döndürür. */
export async function listeDurulsun(page: Page) {
  const imza = () =>
    page.evaluate(
      () =>
        document.querySelector("#sh-h")?.textContent +
        "|" +
        [...document.querySelectorAll(".stn")]
          .slice(0, 5)
          .map(x => (x as HTMLElement).dataset.sid)
          .join(","),
    )
  await expect(async () => {
    const a = await imza()
    await page.waitForTimeout(800)
    expect(await imza()).toBe(a)
  }).toPass({ timeout: 20_000 })
  return imza
}

const jsonAl = (yol: string) => JSON.parse(readFileSync(new URL(yol, import.meta.url), "utf8"))
const KAMP = jsonAl("../../data/kampanyalar.json")
/** Aralık 2026 kampanyaları: ay dönünce değişmeyen örnek veri. */
export const ARALIK = jsonAl("./veri/kampanyalar.json")
const ORNEK_BANKA = {
  id: "ornekbank",
  name: "Örnek Bank",
  sub: "Kredi kartı",
  offers: [
    {
      big: "%50 indirim",
      det: "Tüm şarj istasyonlarında kartla ödemede.",
      st: ["Tüm şarj istasyonları"],
      bas: "2026-01-01",
      bit: "2099-12-31",
      son: "",
      link: "https://www.ornekbank.com.tr/kampanya",
    },
  ],
}

/** Kampanyalar ve tarih sabittir: testler o gün hangi kampanyaların sürdüğünden etkilenmez. */
export async function aralikKampanyalari(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-29T12:00:00+03:00"))
  await page.route("**/kampanyalar.json", r => r.fulfill({ json: ARALIK }))
}

/** Kampanya verisine (verilmezse günün gerçek verisi) her istasyonda geçerli, süresi dolmayan bir test kart kampanyası ekler. */
export const ornekKampanya = (page: Page, banka: { id?: string; name?: string } = {}, kamp = KAMP) =>
  page.route("**/kampanyalar.json", r =>
    r.fulfill({ json: { ...kamp, bankalar: [...kamp.bankalar, { ...ORNEK_BANKA, ...banka }] } }),
  )

/** Anlık durum isteklerini (/api/durum/*) yanıtlar: istenen her cihaz verilen durumdadır. */
export const durumYanitla = (page: Page, durum: string) =>
  page.route("**/api/durum/**", r => {
    const c = (new URL(r.request().url()).searchParams.get("c") || "").split(",").filter(Boolean)
    return r.fulfill({ json: { ok: true, cihazlar: Object.fromEntries(c.map(x => [decodeURIComponent(x), durum])) } })
  })

/** Listeden kampanyası olan ilk istasyonu açar. */
export async function kampanyaliAc(page: Page) {
  await haritaAc(page)
  await listeyiAc(page)
  await listeDurulsun(page)
  const n = await page.locator(".stn").count()
  for (let i = 0; i < n; i++) {
    await page.locator(".stn").nth(i).click()
    await expect(page.locator(".dhead")).toBeVisible()
    if (await page.locator("#dkamp-h").count()) return
    await page.getByRole("button", { name: "Listeye dön" }).click()
  }
  throw new Error("kampanyalı istasyon yok")
}

/** Google Haritalar'a gidiş yakalanır (dış siteye çıkılmaz); açılan adresleri okuyan işlev döner. */
export async function haritalariYakala(page: Page) {
  await page.addInitScript(() => {
    const l: string[] = []
    Object.assign(globalThis, { acilanlar: l })
    globalThis.open = u => {
      l.push(String(u))
      return globalThis.window
    }
  })
  return () => page.evaluate(() => (Reflect.get(globalThis, "acilanlar") as string[]).slice())
}
