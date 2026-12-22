import { afterEach, beforeAll, describe, expect, test, vi } from "vitest"
import { istek, ortam, sahteAg, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const ISTEMCI = "istemci.apps.googleusercontent.com"
const b64u = v => Buffer.from(v).toString("base64url")
let anahtar, jwk

beforeAll(async () => {
  anahtar = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )
  jwk = { ...(await crypto.subtle.exportKey("jwk", anahtar.publicKey)), kid: "k1" }
})

/** Google kimlik jetonu benzeri, test anahtarıyla imzalı JWT. */
async function jeton(ek = {}, bas = { alg: "RS256", kid: "k1" }) {
  const simdi = Math.floor(Date.now() / 1000)
  const govde = {
    aud: ISTEMCI,
    iss: "https://accounts.google.com",
    sub: "g-1",
    email: "a@b.c",
    email_verified: true,
    iat: simdi,
    exp: simdi + 600,
    ...ek,
  }
  const veri = b64u(JSON.stringify(bas)) + "." + b64u(JSON.stringify(govde))
  const imza = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", anahtar.privateKey, new TextEncoder().encode(veri))
  return veri + "." + b64u(new Uint8Array(imza))
}

const googleAnahtarlari = () =>
  sahteAg([["https://www.googleapis.com/oauth2/v3/certs", () => Response.json({ keys: [jwk] })]])

describe("hesap", () => {
  test("ayar herkese açık, giriş kapalıyken 503", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/api/hesap/ayar")).j).toEqual({ ok: true, google: "" })
    expect((await istek(w, ortam({ GOOGLE_CLIENT_ID: ISTEMCI }), "/api/hesap/ayar")).j.google).toBe(ISTEMCI)
    expect((await istek(w, ortam(), "/api/hesap/giris", { govde: {} })).durum).toBe(503)
    expect((await istek(w, ortam(), "/api/hesap/profil")).durum).toBe(405)
    expect((await istek(w, ortam(), "/api/hesap")).j).toEqual({ ok: false, hata: "oturum" })
  })

  test("geçersiz kimlik jetonları reddedilir", async () => {
    const w = await worker()
    const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI })
    googleAnahtarlari()
    const dene = async kimlik => (await istek(w, env, "/api/hesap/giris", { govde: { kimlik } })).durum
    expect(await dene("a.b")).toBe(401)
    expect(await dene("!.!.!")).toBe(401)
    expect(await dene(await jeton({ aud: "baska" }))).toBe(401)
    expect(await dene(await jeton({ exp: 1 }))).toBe(401)
    expect(await dene(await jeton({ email_verified: false }))).toBe(401)
    expect(await dene(await jeton({ iss: "kotu" }))).toBe(401)
    expect(await dene(await jeton({}, { alg: "none", kid: "k1" }))).toBe(401)
    expect(await dene(await jeton({}, { alg: "RS256", kid: "yok" }))).toBe(401)
    const bozuk = (await jeton()).slice(0, -4) + "AAAA"
    expect(await dene(bozuk)).toBe(401)
  })

  test("giriş, profil eşitleme, izin, çıkış ve silme", async () => {
    const w = await worker()
    const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI })
    const ag = googleAnahtarlari()
    const giris = await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton() } })
    expect(giris.j).toEqual({
      ok: true,
      jeton: expect.stringMatching(/^[\w-]{43}$/),
      eposta: "a@b.c",
      profil: null,
      guncel: 0,
      izin: false,
      ad: "",
      foto: "",
    })
    const foto = "https://lh3.googleusercontent.com/a/x"
    const kisi = { email: "yeni@b.c", name: "Deneme", picture: foto }
    const adli = await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton(kisi) } })
    expect(adli.j).toMatchObject({ ad: "Deneme", foto })
    const kotu = await istek(w, env, "/api/hesap/giris", {
      govde: { kimlik: await jeton({ email: "yeni@b.c", picture: "https://kotu.example/x" }) },
    })
    expect(kotu.j.foto).toBe("")
    expect(ag).toHaveLength(1)

    const baslik = { authorization: "Bearer " + giris.j.jeton }
    const yaz = (yol, govde) => istek(w, env, "/api/hesap/" + yol, { govde, baslik })
    expect((await yaz("profil", { profil: [1], guncel: 5 })).durum).toBe(400)
    expect((await yaz("profil", { profil: { banka: ["a"] }, guncel: 100 })).j).toEqual({ ok: true, yazildi: true })
    expect((await yaz("profil", { profil: { banka: ["eski"] }, guncel: 50 })).j).toEqual({ ok: true, yazildi: false })
    expect((await yaz("izin", { izin: true })).j).toEqual({ ok: true, izin: true })
    expect((await istek(w, env, "/api/hesap", { baslik })).j).toEqual({
      ok: true,
      eposta: "yeni@b.c",
      profil: { banka: ["a"] },
      guncel: 100,
      izin: true,
    })
    expect((await yaz("yok", {})).durum).toBe(404)

    expect((await yaz("cikis", {})).j).toEqual({ ok: true })
    expect((await istek(w, env, "/api/hesap", { baslik })).durum).toBe(401)

    const ikinci = await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton() } })
    const b2 = { authorization: "Bearer " + ikinci.j.jeton }
    expect(ikinci.j.profil).toEqual({ banka: ["a"] })
    expect((await istek(w, env, "/api/hesap/sil", { govde: {}, baslik: b2 })).j).toEqual({ ok: true })
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM hesap").get().n).toBe(0)
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM oturum").get().n).toBe(0)
  })

  test("180 günden eski oturum düşer", async () => {
    const w = await worker()
    const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI })
    googleAnahtarlari()
    const giris = await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton() } })
    env.DB.db.prepare("UPDATE oturum SET son = ?").run(new Date(Date.now() - 181 * 864e5).toISOString())
    expect((await istek(w, env, "/api/hesap", { baslik: { authorization: "Bearer " + giris.j.jeton } })).durum).toBe(
      401,
    )
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM oturum").get().n).toBe(0)
  })
})
