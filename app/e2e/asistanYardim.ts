import { expect, type Page } from "@playwright/test"
import { TOGG, haritaAc, profilAraci, uyeOl } from "./yardimci"

/** Üye olarak, asistanı açık haritayı açar; araç kayıtlı gelir. Dönen: asistan penceresi. */
export async function ac(page: Page, arac = true) {
  await uyeOl(page)
  await page.route("**/api/asistan", r =>
    r.request().method() === "GET" ? r.fulfill({ json: { ok: true, acik: true } }) : r.continue(),
  )
  await page.route(/electroop/, r => r.abort())
  if (arac)
    await page.addInitScript(p => localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)), {
      v: 1,
      araclar: [profilAraci(TOGG)],
    })
  await haritaAc(page)
  return page.getByRole("dialog", { name: "Asistan" })
}
export type Pencere = Awaited<ReturnType<typeof ac>>

/** Cümleyi yazıp gönderir, yanıtı bekler. */
export async function soyle(d: Pencere, cumle: string) {
  // Sonuç haritada açılınca pencere kapanır: sıradaki komut için yeniden açılır
  // Rota planında alt çubuktaki düğme ekranın arkasında kalır: öndeki ilkidir
  if (!(await d.and(d.page().locator("[open]")).count()))
    await d.page().getByRole("button", { name: "Asistan: ne istediğini söyle" }).first().click()
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill(cumle)
  await d.getByRole("button", { name: "Gönder" }).click()
  // Yanıt gelene dek düğmede "Anlamaya çalışıyorum…" yazar
  await expect(d.getByRole("button", { name: /Anlamaya/ })).toHaveCount(0)
}
