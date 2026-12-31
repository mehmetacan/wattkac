import { describe, expect, test } from "vitest"
import { istek, ortam, worker } from "./yardimci.mjs"

const YOL = "/api/panel/kullanicilar"
const SIFRE = "deneme-sifresi"

/** Türkiye saatine göre n gün önce. */
const gun = n => new Date(Date.now() + 3 * 36e5 - n * 864e5).toISOString().slice(0, 10)

/** Panele girmiş istemci ve hesap ekleyen yardımcı. */
async function girisli() {
  const w = await worker()
  const env = ortam({ PANEL_SIFRE: SIFRE })
  const g = await istek(w, env, "/api/panel/giris", { govde: { sifre: SIFRE } })
  const baslik = { cookie: g.baslik.get("set-cookie").split(";")[0] }
  const oku = (ek = "") => istek(w, env, YOL + ek, { baslik })
  const ekle = (sub, eposta, kayit, izin = 0) =>
    env.DB.prepare("INSERT INTO hesap (sub, eposta, profil, kayit, son_giris, izin) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(sub, eposta, '{"arac":"gizli"}', kayit, kayit, izin)
      .run()
  return { w, env, oku, ekle }
}

describe("panel: kullanıcılar", () => {
  test("panel oturumu olmadan okunmaz", async () => {
    const { w, env } = await girisli()
    expect(await istek(w, env, YOL)).toMatchObject({ durum: 401, j: { ok: false } })
    expect((await istek(w, env, YOL, { baslik: { cookie: "wk_panel=9999999999999.sahte" } })).durum).toBe(401)
  })

  test("hiç hesap yokken sayılar sıfırdır", async () => {
    const { oku } = await girisli()
    expect((await oku()).j).toEqual({
      ok: true,
      toplam: 0,
      google: 0,
      izinli: 0,
      noron: { harcanan: 0, butce: 9000 },
      liste: [],
      devam: false,
    })
  })

  test("en yeni üstte gelir; kimlik ve profil seçimleri gönderilmez", async () => {
    const { oku, ekle } = await girisli()
    await oku()
    await ekle("1234567", "eski@gmail.com", "2026-12-01T10:00:00.000Z", 1)
    await ekle("e:yeni@ornek.com", "yeni@ornek.com", "2026-12-02T10:00:00.000Z")
    const { j, baslik } = await oku()
    expect(j).toMatchObject({ toplam: 2, google: 1, izinli: 1, devam: false })
    const [yeni, eski] = j.liste
    expect(yeni).toEqual({
      eposta: "yeni@ornek.com",
      google: false,
      kayit: "2026-12-02T10:00:00.000Z",
      son: "2026-12-02T10:00:00.000Z",
      izin: false,
      asistan: { bugun: 0, soz: 0, yz: 0 },
    })
    expect(eski).toMatchObject({ eposta: "eski@gmail.com", google: true, izin: true })
    expect(JSON.stringify(j)).not.toMatch(/1234567|gizli/)
    expect(baslik.get("cache-control")).toContain("no-store")
    expect((await oku("?izin=1")).j.liste.map(k => k.eposta)).toEqual(["eski@gmail.com"])
  })

  test("kişinin bugünkü ve 30 günlük asistan kullanımı ile sitenin bugünkü nöronu gelir", async () => {
    const { env, oku, ekle } = await girisli()
    await oku()
    await ekle("1", "a@gmail.com", "2026-12-01T10:00:00.000Z")
    const yaz = (g, soz, yz) =>
      env.DB.prepare("INSERT INTO asistan_kullanim (sub, gun, soz, yz) VALUES ('1', ?, ?, ?)").bind(g, soz, yz).run()
    await Promise.all([yaz(gun(0), 3, 1), yaz(gun(29), 10, 4), yaz(gun(30), 100, 50)])
    await env.DB.prepare("INSERT INTO analiz VALUES (?, 'asistan_noron', '', 40)")
      .bind(new Date().toISOString().slice(0, 10))
      .run()
    const { j } = await oku()
    expect(j.liste[0].asistan).toEqual({ bugun: 3, soz: 13, yz: 5 })
    expect(j.noron).toEqual({ harcanan: 40, butce: 9000 })
  })

  test("100 kişiden sonrası devamında gelir, geçersiz sayfa reddedilir", async () => {
    const { oku, ekle } = await girisli()
    await oku()
    await Promise.all(
      Array.from({ length: 101 }, (_, i) => ekle(`${i}`, `k${i}@gmail.com`, "2026-12-01T10:00:00.000Z")),
    )
    const ilk = (await oku()).j
    const son = (await oku("?atla=100")).j
    expect([ilk.liste.length, ilk.devam, son.liste.length, son.devam]).toEqual([100, true, 1, false])
    expect(new Set([...ilk.liste, ...son.liste].map(k => k.eposta)).size).toBe(101)
    expect((await oku("?atla=-1")).durum).toBe(400)
  })
})
