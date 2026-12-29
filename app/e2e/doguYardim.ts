import { expect, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { birikimliUzunluk, cizgiNoktasi, type Cizgi } from "../src/lib/konum"
import { ac, soyle, type Pencere } from "./asistanYardim"
import { mobil } from "./yardimci"

// Doğu rotalarının sabit verisi ve ortak adımları (dogu-rota.spec.ts, yol-saglamlik.spec.ts).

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
export const VAN = yolu("38.5012,43.3730_37.5767,43.7378")
export const KARS = yolu("40.6013,43.0975_41.1103,42.7036")
export const AGRI = yolu("39.7217,43.0567_39.9219,44.0468")
export const T10X = "togg-t10x-v1-rwd-standart-menzil-52-4"

export async function basla(page: Page, yol: typeof VAN, profil?: Record<string, unknown> | string): Promise<Pencere> {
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

export const baslik = (page: Page) => page.locator("#sh-h")
export const menzil = (page: Page) => page.locator("#mz-v")
export const kimlikler = (page: Page) =>
  page.locator(".stn").evaluateAll(l => l.map(e => (e as HTMLElement).dataset.sid))
export const satir = (page: Page, i = 0) => page.locator(".stn").nth(i)
export const uygCipi = (page: Page) => page.getByRole("button", { name: /^Uygulama filtresi:/ })
/** Boş sonuçtaki düğme: telefonda yarım pencerede, açık listede ve masaüstünde listenin içinde. */
export const oneri = (page: Page, ad: string) =>
  page.locator("#v-harita").getByRole("button", { name: ad, exact: true }).filter({ visible: true }).first()
/** Telefonda kapalı duran alt pencere tam açılır: önce süzgeçler, sonra liste. */
export async function listeAc(page: Page) {
  if (!mobil(page)) return
  const b = baslik(page).getByText("Filtrele")
  // Komutun ardından başlık geç değişebilir: liste gerçekten açılana kadar denenir
  await expect(async () => {
    if (await b.isVisible()) await b.click({ timeout: 1000 })
    if (await page.locator('.mapview[data-s="half"]').isVisible())
      await page.locator("#handle .sh-y").click({ timeout: 1000 })
    await expect(page.locator('.mapview[data-s="full"]')).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15000 })
}

export async function yolda(page: Page, d: Pencere, varis: string, n: number) {
  await soyle(d, `${varis} yol üstü istasyonları göster`)
  await expect(baslik(page)).toContainText(new RegExp(`^${n} istasyon · `))
}
/** Km çubuğundaki sınır, sürüklenmiş gibi. */
export async function kmSinir(page: Page, km: number) {
  const c = page.getByRole("slider")
  const i = [25, 50, 75, 100, 125].indexOf(km)
  await c.fill(String(i))
  await expect(menzil(page)).toHaveText(`${km} km'ye kadar`)
}
