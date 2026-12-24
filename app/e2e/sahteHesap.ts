// Hesap testlerinin ortak sahte sunucusu ve Google betiği.
import type { Page } from "@playwright/test"

export const FOTO = "https://lh3.googleusercontent.com/a/ornek"
const RESIM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#3b7dd8"/></svg>`
/** Google'ın betiği yerine: düğmeye basınca kimlik jetonu verir. */
const GIS = `let o;window.google={accounts:{id:{initialize:x=>{o=x},
renderButton:e=>{const b=document.createElement("button");b.textContent="Google ile giriş yap";b.onclick=()=>o.callback({credential:"kimlik"});e.append(b)}}}}`

export async function sahteGoogle(page: Page) {
  let govde: unknown
  const hesap = { ok: true, eposta: "ornek@example.com", izin: false, guncel: 5, profil: { v: 1, banka: ["garanti"] } }
  await page.route("https://accounts.google.com/gsi/client", r =>
    r.fulfill({ contentType: "text/javascript", body: GIS }),
  )
  await page.route(FOTO, r => r.fulfill({ contentType: "image/svg+xml", body: RESIM }))
  await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "test-istemci" } }))
  await page.route("**/api/hesap", r => r.fulfill({ json: hesap }))
  await page.route("**/api/hesap/cikis", r => r.fulfill({ json: { ok: true } }))
  await page.route("**/api/hesap/giris", r => {
    govde = r.request().postDataJSON()
    return r.fulfill({ json: { ...hesap, jeton: "test-jeton", ad: "Deneme Kişi", foto: FOTO } })
  })
  return () => govde
}
