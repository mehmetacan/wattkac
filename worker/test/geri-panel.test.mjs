import { afterEach, describe, expect, test, vi } from "vitest"
import { UC, istek, ortam, sahteAg, worker, sinirlayici } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const KOD = "k".repeat(24)
const SIFRE = "gizli-sifre"

async function girisYap(w, env) {
  const r = await istek(w, env, "/api/panel/giris", { govde: { sifre: SIFRE } })
  return r.baslik.get("set-cookie").split(";")[0]
}

describe("yönlendirme ve yönlendirici", () => {
  test("www alan adı ana alana kalıcı yönlenir", async () => {
    const w = await worker()
    const r = await w.fetch(new Request("http://www.wattkac.com/harita/?a=1"), ortam(), {})
    expect(r.status).toBe(301)
    expect(r.headers.get("location")).toBe("https://wattkac.com/harita/?a=1")
  })
  test("api dışı istek statik dosyaya gider, bilinmeyen api 404", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/")).j).toBe("site")
    expect((await istek(w, ortam(), "/api/yok")).durum).toBe(404)
  })
  test("veritabanı yoksa 503", async () => {
    const w = await worker()
    const r = await istek(w, { ...ortam(), DB: undefined }, "/api/olay", { govde: {} })
    expect(r).toMatchObject({ durum: 503, j: { hata: "veritabanı yok" } })
  })
})

describe("geri bildirim", () => {
  test("kaydeder, takip koduyla durum sorulur", async () => {
    const w = await worker()
    const env = ortam()
    expect((await istek(w, env, "/api/geri-bildirim")).durum).toBe(405)
    expect((await istek(w, env, "/api/geri-bildirim", { govde: "{" })).durum).toBe(400)
    expect((await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "kısa" } })).j).toEqual({
      ok: false,
      hata: "mesaj kısa",
    })
    expect((await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "bot mesajı", web: "x" } })).j).toEqual({
      ok: true,
    })
    expect((await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "hızlı mesaj", sure: 100 } })).j).toEqual({
      ok: true,
    })
    expect(env.DB.db.prepare("SELECT COUNT(*) n FROM geri_bildirim").get().n).toBe(0)

    const kayit = await istek(w, env, "/api/geri-bildirim", {
      govde: { mesaj: "  Fiyat\u0007 yanlış  ", tur: "fiyat", kod: KOD, endpoint: UC, istasyon: "X" },
    })
    expect(kayit.j).toEqual({ ok: true, id: 1 })
    expect(env.DB.db.prepare("SELECT tur, mesaj, istasyon, durum FROM geri_bildirim").get()).toEqual({
      tur: "fiyat",
      mesaj: "Fiyat  yanlış",
      istasyon: "X",
      durum: "yeni",
    })
    const ikinci = await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "takipsiz mesaj", tur: "uydurma" } })
    expect(ikinci.j).toEqual({ ok: true })
    expect(env.DB.db.prepare("SELECT tur FROM geri_bildirim WHERE id = 2").get().tur).toBe("diger")

    const sor = liste => istek(w, env, "/api/geri-bildirim/durum", { govde: { liste } })
    expect((await sor([])).j).toEqual({ ok: true, sonuc: {} })
    expect(
      (
        await sor([
          { id: 1, kod: KOD },
          { id: 2, kod: KOD },
          { id: 1.5, kod: KOD },
        ])
      ).j,
    ).toEqual({
      ok: true,
      sonuc: { 1: { durum: "acik" }, 2: { durum: "yok" } },
    })
    expect((await sor([{ id: 1, kod: "z".repeat(24) }])).j.sonuc).toEqual({ 1: { durum: "yok" } })
  })
})

describe("analiz", () => {
  test("olayları gün + değer başına toplar, bilinmeyeni atar", async () => {
    const w = await worker()
    const env = ortam()
    const r = await istek(w, env, "/api/olay", {
      govde: { e: [["ziyaret", "", 1], ["istasyon", "Zes", 3], ["istasyon", "Zes", 60], ["uydurma", "x"], "bozuk"] },
    })
    expect(r.j).toEqual({ ok: true })
    await istek(w, env, "/api/olay", { govde: { e: [["ziyaret"]] } })
    const satir = env.DB.db.prepare("SELECT olay, deger, sayi FROM analiz WHERE olay <> 'yazim' ORDER BY olay").all()
    expect(satir).toEqual([
      { olay: "istasyon", deger: "Zes", sayi: 50 },
      { olay: "ziyaret", deger: "", sayi: 2 },
    ])
  })
  test("ziyaret sınırı aşılınca yalnızca ziyaret sayılır", async () => {
    const w = await worker()
    const env = ortam()
    await istek(w, env, "/api/olay", { govde: { e: [["ziyaret"]] } })
    env.DB.db.exec("UPDATE analiz SET sayi = 5000")
    await istek(w, env, "/api/olay", { govde: { e: [["ziyaret"], ["kampanya", "a"]] } })
    expect(env.DB.db.prepare("SELECT COUNT(*) n, MAX(sayi) s FROM analiz WHERE olay <> 'yazim'").get()).toEqual({
      n: 1,
      s: 5001,
    })
  })
  test("günlük yazma sınırında önce ayrıntı, sonra bütün sayım durur; yazma sayacını istemci değiştiremez", async () => {
    const w = await worker()
    const env = ortam()
    const yolla = e => istek(w, env, "/api/olay", { govde: { e } })
    const satir = olay => env.DB.db.prepare("SELECT SUM(sayi) n FROM analiz WHERE olay = ?").get(olay).n
    await yolla([["ziyaret"], ["istasyon", "Zes"], ["yazim", "", 50]])
    expect(satir("yazim")).toBe(3)
    env.DB.db.exec("UPDATE analiz SET sayi = 20000 WHERE olay = 'yazim'")
    await yolla([["ziyaret"], ["istasyon", "Zes"]])
    expect([satir("ziyaret"), satir("istasyon")]).toEqual([2, 1])
    env.DB.db.exec("UPDATE analiz SET sayi = 30000 WHERE olay = 'yazim'")
    expect((await yolla([["ziyaret"]])).j).toEqual({ ok: true })
    expect([satir("ziyaret"), satir("yazim")]).toEqual([2, 30000])
  })
  test("bir IP sınırı doldurunca yalnızca o IP 429 alır, veritabanına yazılmaz", async () => {
    const w = await worker()
    const env = ortam({ OLAY_KISI: sinirlayici(2) })
    const yolla = ip => istek(w, env, "/api/olay", { govde: { e: [["ziyaret"]] }, baslik: { "cf-connecting-ip": ip } })
    expect([await yolla("1.1.1.1"), await yolla("1.1.1.1"), await yolla("1.1.1.1")].map(r => r.durum)).toEqual([
      200, 200, 429,
    ])
    expect((await yolla("2.2.2.2")).durum).toBe(200)
    expect(env.DB.db.prepare("SELECT sayi FROM analiz WHERE olay = 'ziyaret'").get().sayi).toBe(3)
  })
})

describe("panel", () => {
  test("şifresiz panel kapalı, yanlış şifre 401, oturumsuz 401", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/api/panel/giris", { govde: { sifre: "x" } })).durum).toBe(503)
    const env = ortam({ PANEL_SIFRE: SIFRE })
    expect((await istek(w, env, "/api/panel/giris", { govde: { sifre: "yanlış" } })).durum).toBe(401)
    expect((await istek(w, env, "/api/panel/ozet")).durum).toBe(401)
    expect((await istek(w, env, "/api/panel/ozet", { baslik: { cookie: "wk_panel=1.abc" } })).durum).toBe(401)
    const cikis = await istek(w, env, "/api/panel/cikis", { govde: {} })
    expect(cikis.baslik.get("set-cookie")).toContain("Max-Age=0")
  })

  test("dakikada 10'dan fazla giriş denemesi 429", async () => {
    const w = await worker()
    const env = ortam({ PANEL_SIFRE: SIFRE })
    env.DB.db.prepare("INSERT INTO giris_deneme VALUES (?, 10)").run(new Date().toISOString().slice(0, 16))
    expect((await istek(w, env, "/api/panel/giris", { govde: { sifre: SIFRE } })).durum).toBe(429)
  })

  test("özet, geri bildirim listesi ve çözüldü bildirimi", async () => {
    const w = await worker()
    const env = ortam({ PANEL_SIFRE: SIFRE })
    const cerez = await girisYap(w, env)
    expect(cerez).toMatch(/^wk_panel=\d+\.[\w-]+$/)
    const baslik = { cookie: "a=b; " + cerez }

    await istek(w, env, "/api/olay", { govde: { e: [["ziyaret"], ["kampanya", "x", 2]] } })
    await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "birinci mesaj", kod: KOD, endpoint: UC } })
    await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "ikinci mesaj" } })

    const oz = await istek(w, env, "/api/panel/ozet?gun=500", { baslik })
    expect(oz.j).toMatchObject({
      ok: true,
      gun: 90,
      gunluk: [
        { olay: "kampanya", n: 2 },
        { olay: "ziyaret", n: 1 },
      ],
      gb: [{ durum: "yeni", n: 2 }],
      sinir: { bugun_olay: 3, bugun_satir: 2, ayrinti_siniri: 3000 },
    })
    expect((await istek(w, env, "/api/panel/yok", { baslik })).durum).toBe(404)

    const liste = await istek(w, env, "/api/panel/geri-bildirim", { baslik })
    expect(liste.j.liste.map(x => [x.id, x.takip])).toEqual([
      [2, 0],
      [1, 2],
    ])

    const ag = sahteAg([[UC, () => new Response(null, { status: 201 })]])
    const yaz = govde => istek(w, env, "/api/panel/geri-bildirim", { govde, baslik })
    expect((await yaz({ id: 1, durum: "uydurma" })).durum).toBe(400)
    expect((await yaz({ id: 2, durum: "cozuldu" })).j).toEqual({ ok: true, push: "takip yok" })
    expect((await yaz({ id: 1, durum: "cozuldu", yanit: "Düzelttik" })).j).toEqual({ ok: true, push: "gonderildi" })
    expect(ag).toHaveLength(1)
    expect(ag[0].init.headers).toMatchObject({
      ttl: "604800",
      authorization: expect.stringMatching(/^vapid t=.+, k=.+/),
    })
    const durum = () => istek(w, env, "/api/geri-bildirim/durum", { govde: { liste: [{ id: 1, kod: KOD }] } })
    expect((await durum()).j.sonuc).toEqual({ 1: { durum: "cozuldu", yanit: "Düzelttik" } })
    expect((await yaz({ id: 1, durum: "cozuldu" })).j).toEqual({ ok: true, push: "gonderildi" })
    expect(ag).toHaveLength(1)
    expect((await durum()).j.sonuc[1].yanit).toMatch(/^Geri bildirimin için/)
    expect((await istek(w, env, "/api/panel/geri-bildirim?durum=tum", { baslik })).j.liste).toHaveLength(2)
    expect((await istek(w, env, "/api/panel/geri-bildirim", { baslik })).j.liste).toHaveLength(0)

    const icerik = await istek(w, env, "/api/bildirim/icerik", { govde: { endpoint: UC } })
    expect(icerik.j).toEqual({
      ok: true,
      baslik: "WattKaç: geri bildirimin çözüldü ✅",
      metin: "Geri bildirimin için teşekkürler! Kontrol ettik, sorun çözüldü.",
      url: "./harita/#gb=1",
      tag: "wk-gb",
    })
    expect((await istek(w, env, "/api/bildirim/icerik", { govde: { endpoint: UC } })).j).toEqual({ ok: false })
  })

  test("çözüldü bildirimi: abonelik yoksa yok, hata kalıcı yazılmaz", async () => {
    const w = await worker()
    const env = ortam({ PANEL_SIFRE: SIFRE })
    const baslik = { cookie: await girisYap(w, env) }
    await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "birinci mesaj", kod: KOD } })
    await istek(w, env, "/api/geri-bildirim", { govde: { mesaj: "ikinci mesaj", kod: KOD, endpoint: UC } })
    const yaz = govde => istek(w, env, "/api/panel/geri-bildirim", { govde, baslik })
    expect((await yaz({ id: 1, durum: "cozuldu" })).j.push).toBe("yok")
    sahteAg([[UC, () => new Response(null, { status: 500 })]])
    expect((await yaz({ id: 2, durum: "cozuldu" })).j.push).toBe("hata")
    sahteAg([[UC, () => new Response(null, { status: 410 })]])
    expect((await yaz({ id: 2, durum: "cozuldu" })).j.push).toBe("yok")
    expect((await yaz({ id: 2, durum: "okundu" })).j).toEqual({ ok: true })
  })
})
