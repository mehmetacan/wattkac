import { afterEach, describe, expect, test, vi } from "vitest"
import { UC, baglam, bugun, istek, ortam, sahteAg, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const UC2 = "https://updates.push.services.mozilla.com/wpush/v2/x"
const UC3 = "https://web.push.apple.com/abc"

const kampanyaVerisi = () => ({
  bankalar: [
    {
      id: "akbank",
      name: "Akbank",
      offers: [
        { big: "%10", det: "Akbank kartla", link: "https://a", st: ["Tüm şarj istasyonları"], eklendi: bugun() },
        { big: "%50", det: "eski", link: "https://a", st: ["Zes"], bit: "2000-01-01", eklendi: bugun() },
        { big: "%70", det: "doğrulanmadı", link: "https://a", st: ["Zes"], kontrol: true, eklendi: bugun() },
      ],
    },
  ],
  istasyonlar: [{ id: "zes", name: "Zes", own: [{ big: "%5", det: "Zes indirimi", link: "https://z", bas: bugun() }] }],
  uygulamalar: [
    {
      id: "rotawatt",
      name: "Rotawatt",
      offers: [{ big: "%20", det: "Salı", link: "https://r", st: ["Trugo"], arac: ["Togg"], eklendi: bugun() }],
    },
  ],
})

const abone = (w, env, endpoint, profil) =>
  istek(w, env, "/api/bildirim/abone", { govde: { abonelik: { endpoint }, profil } })

describe("abonelik", () => {
  test("anahtar kalıcıdır, geçersiz abonelik reddedilir", async () => {
    const w = await worker()
    const env = ortam()
    const a = await istek(w, env, "/api/bildirim/anahtar")
    expect(a.j.anahtar).toMatch(/^[\w-]{87}$/)
    expect((await istek(w, env, "/api/bildirim/anahtar")).j.anahtar).toBe(a.j.anahtar)
    expect((await istek(w, env, "/api/bildirim/abone")).durum).toBe(405)
    expect((await istek(w, env, "/api/bildirim/abone", { govde: "x" })).durum).toBe(400)
    expect((await abone(w, env, "https://kotu.example.com/x", {})).j).toEqual({ ok: false, hata: "abonelik" })
    expect((await abone(w, env, "http://fcm.googleapis.com/x", {})).durum).toBe(400)
    expect((await istek(w, env, "/api/bildirim/yok", { govde: { endpoint: UC } })).durum).toBe(404)
  })

  test("profil temizlenerek yazılır, güncellenir ve silinir", async () => {
    const w = await worker()
    const env = ortam()
    await abone(w, env, UC, { banka: ["akbank", 5, ""], ag: ["Zes"], arac: "Togg\u0000", il: "Ankara", fazla: 1 })
    await abone(w, env, UC, { banka: ["ykb"] })
    const satir = env.DB.db.prepare("SELECT endpoint, profil, kayit FROM abone").all()
    expect(satir).toHaveLength(1)
    expect(JSON.parse(satir[0].profil)).toEqual({ banka: ["ykb"], ag: [], uyg: [], arac: "", il: "" })
    expect(satir[0].kayit).toBe(bugun())
    expect((await istek(w, env, "/api/bildirim/cik", { govde: { endpoint: UC } })).j).toEqual({ ok: true })
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM abone").get().n).toBe(0)
  })
})

async function kur() {
  const w = await worker()
  const env = ortam({}, { "/kampanyalar.json": kampanyaVerisi() })
  await abone(w, env, UC, { banka: ["akbank"], ag: ["Zes"] })
  await abone(w, env, UC2, { ag: ["Trugo"], arac: "Togg" })
  await abone(w, env, UC3, { banka: ["ykb"] })
  return { w, env }
}
/** Bütün push adresleri bildirimi kabul eder. */
const hepsiKabul = () =>
  sahteAg([
    [/push/, () => new Response(null, { status: 201 })],
    [UC, () => new Response(null, { status: 201 })],
  ])

async function calistir(w, env) {
  const b = baglam()
  await w.scheduled({}, env, b)
  await b.bitir()
}

describe("zamanlanmış gönderim", () => {
  test("profile uyan en eski kampanya günde bir kez gider", async () => {
    const { w, env } = await kur()
    const ag = hepsiKabul()
    await calistir(w, env)
    expect(ag.map(x => x.url).toSorted()).toEqual([UC2, UC].toSorted())
    expect(ag[0].init.headers).toMatchObject({ ttl: "86400", "content-length": "0" })

    const icerik = e => istek(w, env, "/api/bildirim/icerik", { govde: { endpoint: e } })
    expect((await icerik(UC)).j).toEqual({
      ok: true,
      baslik: "Akbank: %10",
      metin: "Akbank kartla",
      url: "./kampanya/#bana=1",
    })
    expect((await icerik(UC2)).j).toMatchObject({ baslik: "Rotawatt: %20" })
    expect((await icerik(UC3)).j).toEqual({ ok: false })

    const gonderim = env.DB.db.prepare("SELECT abone_id, kampanya FROM gonderim ORDER BY abone_id").all()
    expect(gonderim).toEqual([
      { abone_id: 1, kampanya: "akbank|%10|" },
      { abone_id: 2, kampanya: "rotawatt|%20|" },
    ])
    await calistir(w, env)
    expect(ag).toHaveLength(2)

    env.DB.db.exec("UPDATE abone SET son_gun = '2000-01-01', bakildi = NULL")
    await calistir(w, env)
    expect(ag.map(x => x.url).slice(2)).toEqual([UC])
    expect((await icerik(UC)).j.baslik).toBe(`Zes: %5`)
  })

  test("kampanyadaki ağ adı profildekinden farklı yazılsa da bildirim gider", async () => {
    const w = await worker()
    const offers = [{ big: "%20", det: "iade", link: "https://i", st: ["En Yakıt"], eklendi: bugun() }]
    const own = [{ big: "%5", det: "indirim", link: "https://e", eklendi: bugun() }]
    const env = ortam(
      {},
      {
        "/kampanyalar.json": {
          bankalar: [{ id: "isbank", name: "İş Bankası", offers }],
          istasyonlar: [{ id: "epsis", name: "EPSIS Emobility", own }],
        },
      },
    )
    await abone(w, env, UC, { banka: ["isbank"], ag: ["Enyakıt"] })
    await abone(w, env, UC2, { ag: ["EPSIS"] })
    await abone(w, env, UC3, { banka: ["isbank"], ag: ["ZES"] })
    const ag = hepsiKabul()
    await calistir(w, env)
    expect(ag.map(x => x.url).toSorted()).toEqual([UC2, UC].toSorted())
  })

  test("iptal edilen abonelik silinir, geçici hata yeniden denenir", async () => {
    const { w, env } = await kur()
    sahteAg([
      [UC, () => new Response(null, { status: 410 })],
      [UC2, () => new Response(null, { status: 500 })],
    ])
    await calistir(w, env)
    expect(env.DB.db.prepare("SELECT endpoint, bakildi FROM abone ORDER BY id").all()).toEqual([
      { endpoint: UC2, bakildi: null },
      { endpoint: UC3, bakildi: bugun() },
    ])
  })

  test("kalıcı 403 hatasında abone bugün bakıldı işaretlenir, kuyruğu tıkamaz", async () => {
    const { w, env } = await kur()
    sahteAg([
      [UC, () => new Response(null, { status: 403 })],
      [UC2, () => new Response(null, { status: 201 })],
    ])
    await calistir(w, env)
    expect(env.DB.db.prepare("SELECT endpoint, bakildi FROM abone ORDER BY id").all()).toEqual([
      { endpoint: UC, bakildi: bugun() },
      { endpoint: UC2, bakildi: bugun() },
      { endpoint: UC3, bakildi: bugun() },
    ])
  })

  test("abone yoksa ve veritabanı yoksa bir şey yapmaz", async () => {
    const w = await worker()
    const ag = sahteAg([])
    await calistir(w, ortam())
    await calistir(w, { ...ortam(), DB: undefined })
    expect(ag).toHaveLength(0)
  })
})
