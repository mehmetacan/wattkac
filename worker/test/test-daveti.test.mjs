import { afterEach, describe, expect, test, vi } from "vitest"
import { istek, ortam, sahteAg, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const YOL = "/api/panel/test-daveti"
const SIFRE = "deneme-sifresi"

/** Panele girmiş istemci; Resend'e giden istekler ag'da birikir. */
async function girisli(ek = { RESEND_API_KEY: "test" }, durum = 200) {
  const w = await worker()
  const env = ortam({ PANEL_SIFRE: SIFRE, ...ek })
  const g = await istek(w, env, "/api/panel/giris", { govde: { sifre: SIFRE } })
  const baslik = { cookie: g.baslik.get("set-cookie").split(";")[0] }
  const ag = sahteAg([["https://api.resend.com/", () => Response.json({}, { status: durum })]])
  return {
    w,
    env,
    ag,
    oku: () => istek(w, env, YOL, { baslik }),
    yolla: govde => istek(w, env, YOL, { govde, baslik }),
  }
}

const cokAdres = (n, on = "k") => Array.from({ length: n }, (_, i) => `${on}${i}@gmail.com`).join("\n")

describe("test daveti", () => {
  test("panel oturumu olmadan ne okunur ne gönderilir; servis kapalıysa 503", async () => {
    const { w, env, ag } = await girisli()
    expect((await istek(w, env, YOL)).durum).toBe(401)
    expect((await istek(w, env, YOL, { govde: { tur: "davet", adresler: "a@gmail.com" } })).durum).toBe(401)
    expect(ag).toHaveLength(0)
    expect((await (await girisli({})).oku()).durum).toBe(503)
  })

  test("her adrese ayrı ileti gider, yinelenen adres bir kez; kalan sayı düşer", async () => {
    const { oku, yolla, ag } = await girisli()
    expect((await oku()).j).toMatchObject({ ok: true, enCok: 25, kalan: 60 })
    const r = await yolla({ tur: "davet", adresler: "Ali@Gmail.com, ayse@gmail.com\nali@gmail.com;" })
    expect(r.j).toEqual({ ok: true, gonderilen: ["ali@gmail.com", "ayse@gmail.com"] })
    expect(ag.map(c => c.url)).toEqual(["https://api.resend.com/emails/batch"])
    const l = JSON.parse(ag[0].init.body)
    expect(l.map(i => i.to)).toEqual([["ali@gmail.com"], ["ayse@gmail.com"]])
    expect(l[0].from).toContain("@wattkac.com")
    expect(l[0].text).toContain("https://play.google.com/apps/testing/com.wattkac.app")
    expect((await oku()).j.kalan).toBe(58)
  })

  test.each(["davet", "hatirlatma"])(
    "%s hem düz metin hem logolu HTML gider, ikisinde de iki bağlantı var",
    async tur => {
      const { oku, yolla, ag } = await girisli()
      await yolla({ tur, adresler: "a@gmail.com" })
      const [i] = JSON.parse(ag[0].init.body)
      for (const url of [
        "https://play.google.com/apps/testing/com.wattkac.app",
        "https://play.google.com/store/apps/details?id=com.wattkac.app",
      ]) {
        expect(i.text).toContain(url)
        expect(i.html).toContain(`href="${url}"`)
      }
      expect(i.html).toContain('src="https://wattkac.com/logo.png"')
      for (const govde of [i.text, i.html]) {
        expect(govde).toContain("“Leave the program” (Programdan çık) düğmesine basma")
        expect(govde).not.toContain("undefined")
      }
      expect((await oku()).j.ileti[tur]).toEqual({ konu: i.subject, metin: i.text, html: i.html })
    },
  )

  test("hatırlatma kendi metniyle gider; dışarıdan metin alınmaz", async () => {
    const { yolla, ag } = await girisli()
    await yolla({ tur: "hatirlatma", adresler: "a@gmail.com", konu: "x", metin: "y" })
    const [i] = JSON.parse(ag[0].init.body)
    expect(i.subject).toContain("hatırlatma")
    expect(i.text).not.toBe("y")
  })

  test.each([
    [{ tur: "constructor", adresler: "a@gmail.com" }, "okunamadı"],
    [{ tur: "davet", adresler: "a@gmail.com, bozuk" }, "bozuk"],
    [{ tur: "davet", adresler: " , " }, "En az bir"],
    [{ tur: "davet", adresler: cokAdres(26) }, "en çok 25"],
  ])("geçersiz istek hiç gönderilmez: %j", async (govde, hata) => {
    const { oku, yolla, ag } = await girisli()
    const r = await yolla(govde)
    expect(r.durum).toBe(400)
    expect(r.j.hata).toContain(hata)
    expect(ag).toHaveLength(0)
    expect((await oku()).j.kalan).toBe(60)
  })

  test("günlük davet sınırı aşılmaz, giriş kodlarına yer kalır", async () => {
    const { w, env, yolla, ag } = await girisli()
    expect((await yolla({ tur: "davet", adresler: cokAdres(25, "a") })).durum).toBe(200)
    expect((await yolla({ tur: "davet", adresler: cokAdres(25, "b") })).durum).toBe(200)
    expect((await yolla({ tur: "davet", adresler: cokAdres(25, "c") })).durum).toBe(429)
    expect((await yolla({ tur: "davet", adresler: cokAdres(10, "d") })).durum).toBe(200)
    expect(ag).toHaveLength(3)
    expect((await istek(w, env, "/api/hesap/kod", { govde: { eposta: "e@gmail.com" } })).j).toEqual({ ok: true })
  })

  test("servis kabul etmezse gönderildi denmez ve günlük hak düşülmez", async () => {
    const { oku, yolla } = await girisli({ RESEND_API_KEY: "test" }, 500)
    const r = await yolla({ tur: "davet", adresler: "a@gmail.com" })
    expect(r).toMatchObject({ durum: 502, j: { ok: false } })
    expect((await oku()).j.kalan).toBe(60)
  })
})
