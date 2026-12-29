import { generateKeyPairSync } from "node:crypto"
import { afterEach, describe, expect, test, vi } from "vitest"
import { UC, baglam, bugun, istek, ortam, sahteAg, worker } from "./yardimci.mjs"

// Android uygulamasına bildirim (worker/uygulama-push.js): kayıtlar web push ile aynı tabloda, gönderim FCM ile

afterEach(() => vi.unstubAllGlobals())

const TELEFON = "https://fcm.googleapis.com/wattkac-android/jeton:APA91b_x-1"
const TELEFON2 = "https://fcm.googleapis.com/wattkac-android/jeton:APA91b_x-2"
const YETKI = "https://oauth2.googleapis.com/token"
const FCM = "https://fcm.googleapis.com/v1/projects/deneme-proje/messages:send"
const HESAP = JSON.stringify({
  project_id: "deneme-proje",
  client_email: "gonderen@deneme-proje.iam.gserviceaccount.com",
  private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }),
})
const VERI = {
  bankalar: [
    {
      id: "akbank",
      name: "Akbank",
      offers: [{ big: "%10", det: "Kartla", link: "https://a", st: [], eklendi: bugun() }],
    },
  ],
}

const kayit = endpoint => ({ govde: { abonelik: { endpoint }, profil: { banka: ["akbank"] } } })

async function kur(ek = { FCM_HESAP: HESAP }, adresler = [TELEFON, TELEFON2, UC]) {
  const w = await worker()
  const env = ortam(ek, { "/kampanyalar.json": VERI })
  await Promise.all(adresler.map(e => istek(w, env, "/api/bildirim/abone", kayit(e))))
  return { w, env }
}
async function calistir({ w, env }) {
  const b = baglam()
  await w.scheduled({}, env, b)
  await b.bitir()
}
const kalan = env =>
  env.DB.db
    .prepare("SELECT endpoint, son_gun FROM abone ORDER BY endpoint")
    .all()
    .map(x => [x.endpoint, x.son_gun])
const yetkiVer = () => Response.json({ access_token: "gecici", expires_in: 3600 })

/** FCM'in hata yanıtı. */
const yanit = (durum, kod) => () => Response.json({ error: { details: [{ errorCode: kod }] } }, { status: durum })

describe("Android uygulamasına bildirim", () => {
  test("metin bildirimin içinde gider, yetki bir kez alınır, tarayıcıya web push sürer", async () => {
    const o = await kur()
    const ag = sahteAg([
      [YETKI, yetkiVer],
      [FCM, () => Response.json({ name: "x" })],
      [UC, () => new Response(null, { status: 201 })],
    ])
    await calistir(o)
    expect(ag.map(x => x.url).toSorted()).toEqual([UC, FCM, FCM, YETKI].toSorted())
    const giden = ag.filter(x => x.url === FCM)
    expect(giden[0].init.headers.authorization).toBe("Bearer gecici")
    const mesajlar = giden.map(x => JSON.parse(x.init.body).message)
    expect(mesajlar.map(m => m.token).toSorted()).toEqual(["jeton:APA91b_x-1", "jeton:APA91b_x-2"])
    expect(mesajlar[0]).toMatchObject({
      notification: { title: "Akbank: %10", body: "Kartla" },
      data: { url: "https://wattkac.com/kampanya/#bana=1" },
      android: { ttl: "86400s", notification: { channel_id: "kampanya", tag: "wk-kampanya" } },
    })
    // Yetki isteği: hizmet hesabı adına, yalnızca bildirim kapsamında
    const jwt = ag.find(x => x.url === YETKI).init.body.get("assertion")
    expect(JSON.parse(atob(jwt.split(".")[1]))).toMatchObject({
      iss: "gonderen@deneme-proje.iam.gserviceaccount.com",
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: YETKI,
    })
    // Günde en fazla bir, kampanya başına bir kez
    await calistir(o)
    expect(ag).toHaveLength(4)
  })

  test("uygulamayı kaldıran silinir; yanlış proje (404) ve yetki hatası (403) kimseyi sildirmez", async () => {
    const o = await kur(undefined, [TELEFON])
    sahteAg([
      [YETKI, yetkiVer],
      [FCM, yanit(404, "NOT_FOUND")],
    ])
    await calistir(o)
    expect(kalan(o.env)).toEqual([[TELEFON, null]])
    sahteAg([
      [YETKI, yetkiVer],
      [FCM, yanit(403, "SENDER_ID_MISMATCH")],
    ])
    await calistir(o)
    expect(kalan(o.env)).toEqual([[TELEFON, null]])
    sahteAg([
      [YETKI, yetkiVer],
      [FCM, yanit(404, "UNREGISTERED")],
    ])
    await calistir(o)
    expect(kalan(o.env)).toEqual([])
  })

  test("gizli anahtar yoksa ya da bozuksa uygulama kaydı bekler, tarayıcı bildirimi yine gider", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const anahtarsiz = await kur({}, [TELEFON, UC])
    sahteAg([[UC, () => new Response(null, { status: 201 })]])
    await calistir(anahtarsiz)
    expect(kalan(anahtarsiz.env)).toEqual([
      [UC, bugun()],
      [TELEFON, null],
    ])
    const bozuk = await kur({ FCM_HESAP: "{" }, [TELEFON])
    await calistir(bozuk)
    expect(kalan(bozuk.env)).toEqual([[TELEFON, null]])
  })
})
