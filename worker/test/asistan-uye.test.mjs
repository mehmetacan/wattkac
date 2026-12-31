// Asistan yalnızca üyeye açıktır, üyenin kullanımı sayılır; yapay zekâ araçları ortak test hesabıyla girer.
import { afterEach, describe, expect, test, vi } from "vitest"
import { asistanaSor, bugun, istek, ortam, sahteAg, uye, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const YOL = "/api/asistan"
const KOLAY = { metin: "sadece Trugo", s: 3 }
const ZOR = { metin: "Ankara'ya gidelim diyoruz da şarj 10, yemeği Köfteci Yusuf'ta yeriz bir ara", s: 3 }
/** Yapay zekânın sahtesi: 1.000 giriş, 100 çıkış belirteci (12 nöron). */
const AI = () => ({
  run: vi.fn(async () => ({
    choices: [{ message: { content: '{"niyet":"PLAN_ROUTE","varis":"Ankara","sarj":10}' } }],
    usage: { prompt_tokens: 1000, completion_tokens: 100 },
  })),
})
const kullanim = async env =>
  (await env.DB.prepare("SELECT sub, gun, soz, yz, noron FROM asistan_kullanim ORDER BY sub").all()).results

describe("asistan: üyelik", () => {
  test("misafir, düşmüş ve uydurma oturum kullanamaz; yapay zekâ çağrılmaz, kullanım yazılmaz", async () => {
    const w = await worker()
    const env = ortam({ AI: AI() })
    const giris = { durum: 401, j: { ok: false, hata: "giris", ileti: expect.stringContaining("giriş yap") } }
    expect(await istek(w, env, YOL, { govde: ZOR })).toMatchObject(giris)
    // Yalnızca sayfa açma ve plan sorusu da üyeliğe bağlıdır
    expect(await istek(w, env, YOL, { govde: { metin: "kampanyaları aç", s: 3 } })).toMatchObject(giris)
    const sahte = { authorization: "Bearer " + "x".repeat(43) }
    expect(await istek(w, env, YOL, { govde: KOLAY, baslik: sahte })).toMatchObject(giris)
    const baslik = await uye(env)
    env.DB.db.prepare("UPDATE oturum SET son = '2020-01-01T00:00:00.000Z'").run()
    expect(await istek(w, env, YOL, { govde: KOLAY, baslik })).toMatchObject(giris)
    expect(env.AI.run).not.toHaveBeenCalled()
    expect(await kullanim(env)).toEqual([])
  })

  test("üyenin günlük kullanımı kişi başına sayılır; söylediği yazılmaz", async () => {
    const w = await worker()
    const env = ortam({ AI: AI() })
    expect((await asistanaSor(w, env, KOLAY)).j).toMatchObject({ ok: true, kaynak: "yerel" })
    expect((await asistanaSor(w, env, ZOR)).j).toMatchObject({ ok: true, kaynak: "yz" })
    await istek(w, env, YOL, { govde: KOLAY, baslik: await uye(env, "g-2") })
    // Boş söz sayılmaz
    await asistanaSor(w, env, { metin: " ", s: 3 })
    expect(await kullanim(env)).toEqual([
      { sub: "e:uye@ornek.com", gun: bugun(), soz: 2, yz: 1, noron: 12 },
      { sub: "g-2", gun: bugun(), soz: 1, yz: 0, noron: 0 },
    ])
  })

  test("veritabanı yoksa asistan kapalıdır; hesap silinince kullanım da silinir", async () => {
    const w = await worker()
    const env = ortam({ AI: AI() })
    expect((await istek(w, { ...env, DB: undefined }, YOL)).j).toEqual({ ok: true, acik: false })
    expect((await istek(w, { ...env, DB: undefined }, YOL, { govde: KOLAY })).durum).toBe(503)
    await asistanaSor(w, env, KOLAY)
    await istek(w, env, "/api/hesap/sil", { govde: {}, baslik: await uye(env) })
    expect(await kullanim(env)).toEqual([])
  })
})

describe("test hesabı", () => {
  const ADRES = "test@wattkac.com"
  const kur = async ek => {
    const w = await worker()
    const env = ortam({ RESEND_API_KEY: "x", ...ek })
    const gonderilen = sahteAg([[/resend/, () => Response.json({})]])
    const gir = kod => istek(w, env, "/api/hesap/giris", { govde: { eposta: ADRES, kod } })
    return { w, env, gonderilen, gir }
  }

  test("panelde tanımlanan kodla girer, ileti gönderilmez, asistanı kullanır", async () => {
    const { w, env, gonderilen, gir } = await kur({ TEST_KODU: "482913", AI: AI() })
    expect((await istek(w, env, "/api/hesap/kod", { govde: { eposta: "Test@WattKac.com" } })).j).toEqual({ ok: true })
    expect(gonderilen).toEqual([])
    expect((await gir("111111")).durum).toBe(401)
    const { j } = await gir("482913")
    expect(j).toMatchObject({ ok: true, eposta: ADRES })
    // Kod tek kullanımlık değildir: her araç aynı kodla girer
    expect((await gir("482913")).durum).toBe(200)
    const r = await istek(w, env, YOL, { govde: KOLAY, baslik: { authorization: "Bearer " + j.jeton } })
    expect(r.j.ok).toBe(true)
  })

  test("kod tanımlı değilse ya da 6 rakam değilse girilemez", async () => {
    const yok = await kur({})
    expect((await yok.gir("")).durum).toBe(401)
    expect((await yok.gir("undefined")).durum).toBe(401)
    expect((await (await kur({ TEST_KODU: "1234" })).gir("1234")).durum).toBe(401)
  })

  test("saatte 20 denemeden sonra doğru kod da reddedilir", async () => {
    const { gir } = await kur({ TEST_KODU: "482913" })
    const l = await Promise.all(Array.from({ length: 20 }, () => gir("000000")))
    expect(new Set(l.map(r => r.durum))).toEqual(new Set([401]))
    expect((await gir("482913")).durum).toBe(401)
  })
})
