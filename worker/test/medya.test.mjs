import { expect, test } from "vitest"
import { ozetle } from "../ortak.js"
import { istek, ortam, worker } from "./yardimci.mjs"

const ANAHTAR = "deneme-anahtari-0123456789-abcdefghij"
const BASLIK = { "x-medya-key": ANAHTAR, "content-length": "3" }

/** Bellekte R2 deposu. */
function depo() {
  const d = new Map()
  return {
    d,
    head: async k => d.get(k) || null,
    put: async (k, govde, o) => void d.set(k, { metin: await new Response(govde).text(), ...o }),
    delete: async k => void d.delete(k),
  }
}

const kur = async () => {
  const MEDYA = depo()
  return { w: await worker(), MEDYA, env: ortam({ MEDYA, MEDYA_OZET: await ozetle(ANAHTAR) }) }
}
const koy = (o, yol, baslik = BASLIK) => istek(o.w, o.env, `/api/medya/${yol}`, { yontem: "PUT", govde: "abc", baslik })

test("doğru anahtarla yükler, türünü yazar ve herkese açık adresi verir", async () => {
  const o = await kur()
  const r = await koy(o, "reels/2027-01-12_deneme.mp4")
  expect(r.durum).toBe(201)
  expect(r.j.adres).toBe("https://medya.wattkac.com/reels/2027-01-12_deneme.mp4")
  const kayit = o.MEDYA.d.get("reels/2027-01-12_deneme.mp4")
  expect(kayit.metin).toBe("abc")
  expect(kayit.httpMetadata.contentType).toBe("video/mp4")
})

test("anahtar yoksa, yanlışsa ya da özet tanımlı değilse hiçbir şey yazılmaz ve silinmez", async () => {
  const o = await kur()
  await koy(o, "reels/a.mp4")
  const yanlis = { ...BASLIK, "x-medya-key": `${ANAHTAR}x` }
  expect((await koy(o, "reels/b.mp4", { "content-length": "3" })).durum).toBe(401)
  expect((await koy(o, "reels/b.mp4", yanlis)).durum).toBe(401)
  expect((await istek(o.w, o.env, "/api/medya/reels/a.mp4", { yontem: "DELETE", baslik: yanlis })).durum).toBe(401)
  o.env.MEDYA_OZET = ""
  expect((await koy(o, "reels/b.mp4")).durum).toBe(401)
  expect([...o.MEDYA.d.keys()]).toEqual(["reels/a.mp4"])
})

test("var olan dosyanın üstüne yazılmaz, silinince yeniden yüklenir", async () => {
  const o = await kur()
  await koy(o, "aday/1_1.jpg")
  expect((await koy(o, "aday/1_1.jpg")).durum).toBe(409)
  expect((await istek(o.w, o.env, "/api/medya/aday/1_1.jpg", { yontem: "DELETE", baslik: BASLIK })).durum).toBe(200)
  expect((await koy(o, "aday/1_1.jpg")).durum).toBe(201)
})

test("izin verilmeyen yol, tür, boyut ve yöntem reddedilir", async () => {
  const o = await kur()
  for (const yol of ["baska/a.mp4", "reels/a.html", "reels/A.mp4", "reels/a..mp4", "reels/%2e%2e/a.mp4"])
    expect((await koy(o, yol)).durum).toBe(400)
  expect((await koy(o, "reels/a.mp4", { ...BASLIK, "content-length": String(96 * 1024 * 1024) })).durum).toBe(413)
  expect((await koy(o, "reels/a.mp4", { "x-medya-key": ANAHTAR })).durum).toBe(411)
  expect((await istek(o.w, o.env, "/api/medya/reels/a.mp4", { baslik: BASLIK })).durum).toBe(405)
  expect(o.MEDYA.d.size).toBe(0)
})

test("kurulumda anahtarın yalnızca özeti döner; kısa anahtar kabul edilmez", async () => {
  const o = await kur()
  const r = await istek(o.w, o.env, "/api/medya/ozet", { baslik: BASLIK })
  expect(r.j).toEqual({ ok: true, ozet: await ozetle(ANAHTAR) })
  expect((await istek(o.w, o.env, "/api/medya/ozet", { baslik: { "x-medya-key": "kisa" } })).durum).toBe(401)
})
