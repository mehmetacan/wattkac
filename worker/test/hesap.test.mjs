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

/** E-posta gönderimi açık ortam; gönderilen iletiler l'de birikir. */
function epostali() {
  const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI, RESEND_API_KEY: "test" })
  const l = []
  let tamam = true
  sahteAg([
    ["https://www.googleapis.com/oauth2/v3/certs", () => Response.json({ keys: [jwk] })],
    [
      "https://api.resend.com/emails",
      (_, o) => {
        l.push(JSON.parse(o.body))
        return Response.json({}, { status: tamam ? 200 : 500 })
      },
    ],
  ])
  const kod = () => /\d{6}/.exec(l.at(-1).text)[0]
  return { env, l, kod, boz: () => (tamam = false) }
}

describe("e-posta kodu", () => {
  test("kodla hesap açılır; kod tek kullanımlıktır; Google aynı hesaba girer", async () => {
    const w = await worker()
    const { env, l, kod } = epostali()
    const giris = govde => istek(w, env, "/api/hesap/giris", { govde })
    expect((await istek(w, env, "/api/hesap/ayar")).j.eposta).toBe(true)
    expect((await istek(w, env, "/api/hesap/kod", { govde: { eposta: " Ali@Gmail.com " } })).j).toEqual({ ok: true })
    expect(l[0].to).toEqual(["ali@gmail.com"])
    const ilk = await giris({ eposta: "ALI@gmail.com", kod: kod() })
    expect(ilk.j).toMatchObject({ ok: true, eposta: "ali@gmail.com", profil: null })
    expect((await giris({ eposta: "ali@gmail.com", kod: kod() })).durum).toBe(401)

    expect((await giris({ kimlik: await jeton({ email: "ali@gmail.com" }) })).durum).toBe(200)
    // Sahipliğini Google'ın bilmediği adres var olan hesaba bağlanmaz
    await istek(w, env, "/api/hesap/kod", { govde: { eposta: "a@b.co" } })
    await giris({ eposta: "a@b.co", kod: kod() })
    await giris({ kimlik: await jeton({ sub: "g-9", email: "a@b.co" }) })
    const hesaplar = env.DB.db.prepare("SELECT sub FROM hesap ORDER BY sub").all()
    expect(hesaplar.map(h => h.sub)).toEqual(["e:a@b.co", "e:ali@gmail.com", "g-9"])
  })

  test("Google hesabı olan, aynı adrese gelen kodla kendi hesabına girer", async () => {
    const w = await worker()
    const { env, kod } = epostali()
    await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton({ email: "Veli@b.co" }) } })
    await istek(w, env, "/api/hesap/kod", { govde: { eposta: "veli@b.co" } })
    await istek(w, env, "/api/hesap/giris", { govde: { eposta: "veli@b.co", kod: kod() } })
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM hesap").get().n).toBe(1)
  })

  test("yanlış, eski ve çok denenen kod reddedilir", async () => {
    const w = await worker()
    const { env, kod } = epostali()
    const iste = () => istek(w, env, "/api/hesap/kod", { govde: { eposta: "a@b.co" } })
    const dene = async k => (await istek(w, env, "/api/hesap/giris", { govde: { eposta: "a@b.co", kod: k } })).durum
    await iste()
    const yanlis = kod() === "000000" ? "000001" : "000000"
    for (let i = 0; i < 5; i++) expect(await dene(yanlis)).toBe(401)
    expect(await dene(kod())).toBe(401)
    await iste()
    env.DB.db.prepare("UPDATE giris_kodu SET bitis = 1").run()
    expect(await dene(kod())).toBe(401)
    await iste()
    expect(await dene(kod())).toBe(200)
  })

  test("gönderim sınırları, geçersiz adres ve gönderim hatası", async () => {
    const w = await worker()
    const { env, l, boz } = epostali()
    const iste = async (eposta, ip = "1.1.1.1") =>
      (await istek(w, env, "/api/hesap/kod", { govde: { eposta }, baslik: { "cf-connecting-ip": ip } })).durum
    for (const kotu of ["", "a", "a@b", "a@b.co,c@d.co", "a b@c.co"]) expect(await iste(kotu)).toBe(400)
    for (let i = 0; i < 5; i++) expect(await iste("a@b.co")).toBe(200)
    expect(await iste("a@b.co", "2.2.2.2")).toBe(429)
    for (let i = 0; i < 10; i++) await iste(`k${i}@b.co`)
    expect(await iste("yeni@b.co")).toBe(429)
    expect(l).toHaveLength(15)
    env.DB.db.prepare("UPDATE kod_sinir SET bitis = 1").run()
    expect(await iste("a@b.co")).toBe(200)
    env.DB.db.prepare("UPDATE kod_sinir SET n = 95 WHERE anahtar LIKE 'g%'").run()
    // Günlük hak dolunca ayrı yanıt: kişiye "bir saat sonra" değil "yarın" denir
    const dolu = await istek(w, env, "/api/hesap/kod", { govde: { eposta: "son@b.co" } })
    expect(dolu).toMatchObject({ durum: 429, j: { hata: "günlük" } })
    env.DB.db.prepare("DELETE FROM kod_sinir").run()
    boz()
    expect(await iste("son@b.co")).toBe(502)
  })
})

describe("hesap", () => {
  test("ayar herkese açık, giriş kapalıyken 503", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/api/hesap/ayar")).j).toEqual({ ok: true, google: "", eposta: false })
    expect((await istek(w, ortam({ GOOGLE_CLIENT_ID: ISTEMCI }), "/api/hesap/ayar")).j.google).toBe(ISTEMCI)
    expect((await istek(w, ortam(), "/api/hesap/giris", { govde: {} })).durum).toBe(401)
    expect((await istek(w, ortam(), "/api/hesap/kod", { govde: { eposta: "a@b.co" } })).durum).toBe(503)
    expect((await istek(w, ortam(), "/api/hesap/profil")).durum).toBe(405)
    expect((await istek(w, ortam(), "/api/hesap")).j).toEqual({ ok: false, hata: "oturum" })
  })

  test("geçersiz kimlik jetonları reddedilir", async () => {
    const w = await worker()
    const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI })
    const ag = googleAnahtarlari()
    const dene = async kimlik => (await istek(w, env, "/api/hesap/giris", { govde: { kimlik } })).durum
    expect(await dene("a.b")).toBe(401)
    expect(await dene("!.!.!")).toBe(401)
    expect(await dene(await jeton({ aud: "baska" }))).toBe(401)
    expect(await dene(await jeton({ exp: 1 }))).toBe(401)
    expect(await dene(await jeton({ email_verified: false }))).toBe(401)
    expect(await dene(await jeton({ iss: "kotu" }))).toBe(401)
    expect(await dene(await jeton({}, { alg: "none", kid: "k1" }))).toBe(401)
    expect(await dene(await jeton({}, { alg: "RS256", kid: "yok" }))).toBe(401)
    const once = ag.length
    expect(await dene(await jeton({}, { alg: "RS256", kid: "yok2" }))).toBe(401)
    expect(ag.length).toBe(once)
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
      resim: "",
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
      resim: "",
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

  test("profil fotoğrafı eklenir, değişir, kaldırılır; hesapla silinir", async () => {
    const w = await worker()
    const env = ortam({ GOOGLE_CLIENT_ID: ISTEMCI })
    googleAnahtarlari()
    const giris = async () => (await istek(w, env, "/api/hesap/giris", { govde: { kimlik: await jeton() } })).j
    const baslik = { authorization: "Bearer " + (await giris()).jeton }
    const yaz = async foto => (await istek(w, env, "/api/hesap/foto", { govde: { foto }, baslik })).durum
    const oku = async () => (await istek(w, env, "/api/hesap", { baslik })).j.resim
    const resim = "data:image/jpeg;base64,/9j/"
    for (const kotu of [
      undefined,
      5,
      "https://kotu.example/x.jpg",
      "data:image/svg+xml;base64,PHN2Zz4=",
      resim + '"><b>',
      resim + "A".repeat(50000),
    ])
      expect(await yaz(kotu)).toBe(400)
    expect(await yaz(resim + "AAAA")).toBe(200)
    expect(await yaz(resim + "BBBB")).toBe(200)
    expect(await oku()).toBe(resim + "BBBB")
    expect((await giris()).resim).toBe(resim + "BBBB")
    expect(await yaz("")).toBe(200)
    expect(await oku()).toBe("")
    await yaz(resim + "AAAA")
    await istek(w, env, "/api/hesap/sil", { govde: {}, baslik })
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM hesap_foto").get().n).toBe(0)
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
