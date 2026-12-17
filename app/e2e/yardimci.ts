import { expect, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"

export const TOGG = "togg-t10x-v2-rwd-uzun-menzil-89-6"
const ARACLAR: Record<string, unknown>[] = JSON.parse(
  readFileSync(new URL("../../site/araclar.json", import.meta.url), "utf8"),
).araclar

// Ana sitedeki Profilim'in araca kaydettiği kopya (site/index.html → aracNorm alanları)
export function profilAraci(id: string, ad?: string) {
  const a = ARACLAR.find(x => x.id === id)!
  const o: Record<string, unknown> = {}
  for (const k of ["id", "marka", "model", "surum", "kwh", "wh", "ac", "dc", "k", "dk", "dka", "brut"])
    if (a[k] !== undefined) o[k] = a[k]
  if (ad) o.ad = ad
  return o
}

// Ana sitedeki profil kaydı (Araçlarım, kart, ağ, uygulama) ile gelen kullanıcı
export async function profilliAc(page: Page, yol = "/rota/", ek: Record<string, unknown> = {}) {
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
export const mobil = (page: Page) => (page.viewportSize()?.width ?? 1000) < 768
