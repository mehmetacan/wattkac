import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { asistanaSor, baglam, bugun, istek, ortam, sahteOnbellek, sinirlayici, uye, worker } from "./yardimci.mjs"

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const YOL = "/api/asistan"
/** Yerel motorun emin olmadığı cümle: yapay zekâya gider. */
const ZOR = "Ankara'ya gidelim diyoruz da şarj 10, yemeği Köfteci Yusuf'ta yeriz, saat beşte orada olalım"
const TAM = {
  niyet: "PLAN_ROUTE",
  varis: "Ankara",
  sarj: 10,
  birDurakta: ["kofteciyusuf"],
  herDurakta: ["restoran"],
  yapilamayan: ["saat beşte orada olmak"],
}
/** Workers AI'nin sahtesi: her çağrıda sıradaki yanıt (metin, nesne ya da fırlatılacak hata). */
function ai(...yanitlar) {
  const cagri = []
  return {
    cagri,
    run: async (model, girdi) => {
      cagri.push({ model, girdi })
      const y = yanitlar[cagri.length - 1]
      if (y instanceof Error) throw y
      return {
        choices: [{ message: { content: typeof y === "string" ? y : JSON.stringify(y) } }],
        usage: { prompt_tokens: 1000, completion_tokens: 100 },
      }
    },
  }
}
const sor = async (AI, ek = {}, govde = { metin: ZOR, s: 2 }) =>
  asistanaSor(await worker(), ortam({ AI, ...ek }), govde)

describe("asistan", () => {
  test("bağlantı yoksa kapalıdır", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), YOL)).j).toEqual({ ok: true, acik: false })
    expect((await istek(w, ortam(), YOL, { govde: { metin: "Ankara'ya git" } })).durum).toBe(503)
    expect((await istek(w, ortam({ AI: ai() }), YOL)).j).toEqual({ ok: true, acik: true })
  })

  test("basit komut yapay zekâya gitmez", async () => {
    const a = ai()
    const r = await sor(a, {}, { metin: "yakınımda Trugo olmasın, 180 kW ve üzeri", s: 2 })
    expect(r.j).toMatchObject({ ok: true, kaynak: "yerel" })
    expect(r.j.komut).toMatchObject({
      niyet: "SEARCH_NEARBY",
      agHaric: ["Trugo"],
      guc: { enAz: 180, enCok: null, dahil: true },
    })
    expect(a.cagri).toEqual([])
  })

  test.each([
    ["Kampanyaları aç", "/kampanya/"],
    ["Kampanyalar sayfasına git", "/kampanya/"],
    ["Profilime git", "/profil/"],
    ["Rota sayfasını aç", "/rota/"],
    ["Geri bildirim sayfasını aç", "/geri/"],
  ])("sayfa açılır, istasyon aranmaz: %s", async (metin, sayfa) => {
    const a = ai()
    const r = await sor(a, {}, { metin, s: 2 })
    expect(r.j).toMatchObject({ ok: true, sayfa })
    expect(r.j.komut).toBeUndefined()
    expect(a.cagri).toEqual([])
  })

  test.each(["Profilimdeki karta göre istasyona git", "Trugo kampanyalarını aç", "Kampanyalı istasyonları göster"])(
    "sayfa istenmiyor: %s",
    async metin => expect((await sor(ai(), {}, { metin, s: 2 })).j.sayfa).toBeUndefined(),
  )

  test("önceki sürüm istemci aynı biçimi alır", async () => {
    const r = await sor(ai(), {}, { metin: "Ankara'ya gidiyorum, şarjım %10" })
    expect(r.j).toEqual({
      ok: true,
      istek: {
        tur: "yolustu",
        baslangic: null,
        varis: "Ankara",
        sarj: 10,
        varisSarj: null,
        menzilKm: null,
        birDurakta: [],
        herDurakta: [],
        tercih: null,
        yapilamayan: [],
      },
    })
  })

  test("zor cümle yapay zekâya gider; modele yalnızca cümle verilir", async () => {
    const a = ai("```json\n" + JSON.stringify(TAM) + "\n```")
    const r = await sor(a)
    expect(r.j).toMatchObject({ ok: true, kaynak: "yz", komut: { ...TAM, yer: null, eksik: [] } })
    expect(a.cagri).toHaveLength(1)
    expect(a.cagri[0].girdi.messages[1]).toEqual({ role: "user", content: ZOR })
  })

  test("ilk model yanıt vermezse yedeği denenir; günlük hak bittiyse denenmez", async () => {
    const a = ai(new Error("3040: Capacity temporarily exceeded"), TAM)
    expect((await sor(a)).j.komut.varis).toBe("Ankara")
    expect(new Set(a.cagri.map(c => c.model)).size).toBe(2)
    const d = ai(new Error("3036: you have used up your daily free allocation of 10,000 neurons"), TAM)
    expect((await sor(d)).j).toMatchObject({ ok: false, hata: "gunluk" })
    expect(d.cagri).toHaveLength(1)
  })

  test("beklenmeyen değerler ve cümlede geçmeyen bilgiler atılır", async () => {
    const r = await sor(
      ai({
        niyet: "FILTER_STATIONS",
        varis: "Paris",
        yer: 5,
        sarj: 85,
        menzilKm: -4,
        guc: { enAz: 9999 },
        ag: ["Uydurma Şarj", "Trugo"],
        akim: ["ac", "x"],
        cevre: ["uzay"],
        birDurakta: ["restoran", "uzay"],
        herDurakta: ["restoran"],
        banka: ["sahte"],
        tercih: "x",
        yapilamayan: "yok",
        eylem: "<script>",
      }),
    )
    expect(r.j.komut).toMatchObject({
      varis: null,
      yer: null,
      sarj: 10, // yanıttaki 85 değil, cümlede söylenen
      menzilKm: null,
      guc: null,
      ag: [],
      akim: ["ac"],
      cevre: [],
      birDurakta: [],
      herDurakta: ["restoran"],
      banka: [],
      tercih: null,
      yapilamayan: [expect.stringContaining("saat 5")],
    })
    expect(r.j.komut).not.toHaveProperty("eylem")
  })

  test("kısa metin, bozuk yanıt ve hizmet hatası", async () => {
    const w = await worker()
    const e = ortam({ AI: ai() })
    expect((await istek(w, e, YOL, { govde: { metin: " a " } })).durum).toBe(400)
    expect((await istek(w, e, YOL, { govde: "{" })).durum).toBe(400)
    expect((await istek(w, e, YOL, { yontem: "PUT", govde: {} })).durum).toBe(405)
    expect((await sor(ai("metin", "{bozuk}"))).durum).toBe(502)
    expect((await sor(ai({ ...TAM, niyet: "SIL" }, "[]"))).durum).toBe(502)
    expect((await sor(ai(new Error("x"), new Error("y")))).j).toMatchObject({ ok: false, hata: "hizmet" })
  })
})

describe("asistan: sorular", () => {
  test.each([
    ["rota planla", {}, /Nereye/],
    ["yol üstündeki hızlı şarjlar", {}, /Nereye/],
    ["kaç TL tutar", {}, /Ne kadar şarj/],
    ["kaç km giderim", {}, /yüzde kaç/],
  ])("%s", async (metin, ek, soru) => {
    expect((await sor(ai(), {}, { metin, s: 2, ...ek })).j.soru).toMatch(soru)
  })

  test("rota planının bilmediği koşullar söylenir; yol üstünde uygulanır", async () => {
    const plan = await sor(ai(), {}, { metin: "Ankara'ya rota planla, müsait olsun", s: 2 })
    expect(plan.j.komut.yapilamayan).toEqual(["müsaitlik"])
    const yol = await sor(ai(), {}, { metin: "Ankara'ya gidiyorum, müsait olsun", s: 2 })
    expect(yol.j.komut).toMatchObject({ musait: true, yapilamayan: [] })
  })

  test("anlaşılmayan cümlede ve hatada açıklama yazılır", async () => {
    expect((await sor(ai({ niyet: "UNKNOWN" }))).j).toMatchObject({
      ok: false,
      hata: "anlasilmadi",
      ileti: expect.any(String),
    })
    expect((await sor(ai(TAM), { ASISTAN_KISI: sinirlayici(0) })).j.ileti).toMatch(/Bir dakika/)
  })

  test("eksik yoksa sorulmaz; yardım yazısı sunucudan gelir", async () => {
    expect((await sor(ai(), {}, { metin: "yol üstündeki hızlı şarjlar", s: 2, yol: true })).j).not.toHaveProperty(
      "soru",
    )
    expect((await sor(ai(), {}, { metin: "yardım", s: 2 })).j.yazi).toMatch(/Şunları söyleyebilirsin/)
  })
})

const coz = async (metin, yanit) => (await sor(ai(yanit), {}, { metin, s: 2 })).j

describe("asistan: yapay zekânın atladıkları", () => {
  // Canlıda görülen üç yanıt (23.12.2026)
  test("banka, şarj türü ve saat yerel motordan tamamlanır", async () => {
    const g = await coz("Garanti kartım var bana en çok kazandıracak yer neresi olur dersin", {
      niyet: "FIND_CAMPAIGN",
    })
    expect(g).toMatchObject({ kaynak: "yz", komut: { banka: ["garanti"], kampanya: false, yer: null } })
    const k = await coz("Konya merkezde gece kalacağım, otele yakın yavaş şarj bakıyorum", {
      niyet: "SEARCH_LOCATION",
      yer: "Konya",
    })
    expect(k.komut).toMatchObject({ yer: "Konya", akim: ["ac"], yapilamayan: ["otele yakınlık"] })
    const e = await coz("saat beşte Eskişehir'de toplantım var, yetişecek şekilde planla", {
      niyet: "PLAN_ROUTE",
      varis: "Eskişehir",
    })
    expect(e.komut).toMatchObject({ varis: "Eskişehir", yapilamayan: ["saat 5"] })
  })

  test("olumsuz cümlede koşul ters uygulanmaz, atlandığı söylenir", async () => {
    const k = await coz("şu Trugo'lara gitmek istemiyorum artık, bana başka firma bul", { niyet: "SEARCH_NEARBY" })
    expect(k.komut).toMatchObject({ ag: [], agHaric: [], yapilamayan: ["şarj ağı"] })
    const a = await coz("arabam 22 kW üstünü çekmiyor, ona göre istasyon lazım", { niyet: "SEARCH_NEARBY" })
    expect(a.komut).toMatchObject({ guc: null, yapilamayan: ["şarj türü ya da gücü"] })
    const n = await coz("acıktık da Trugo olmasın diyorum, Ankara yolunda şarj 10 kaldı", {
      niyet: "PLAN_ROUTE",
      varis: "Ankara",
      agHaric: ["Trugo"],
    })
    expect(n.komut).toMatchObject({ sarj: null, yapilamayan: ["10 değeri"] })
  })

  test("yanıttaki dolu alan ve başka alana yazılmış sayı değişmez", async () => {
    const t = await coz("şu Trugo'lara gitmek istemiyorum artık, başka firma bul", {
      niyet: "SEARCH_NEARBY",
      agHaric: ["Trugo"],
    })
    expect(t.komut).toMatchObject({ ag: [], agHaric: ["Trugo"], yapilamayan: [] })
    const s = await coz("hanımla Bursa'ya kaçacağız, batarya kırk civarı, yolda kahve şart", {
      niyet: "PLAN_ROUTE",
      varis: "Bursa",
      varisSarj: 40,
    })
    expect(s.komut).toMatchObject({ sarj: null, varisSarj: 40, birDurakta: ["kafe"] })
  })

  test("söylenen sapma sınırı ve yolu kapatma isteği modelin yanlışına karşı korunur", async () => {
    const atlar = await coz("hanımla Van'a kaçıyoruz, en fazla 250 metre sapmayla istasyon baksana bi zahmet", {
      niyet: "SEARCH_ALONG_ROUTE",
      varis: "Van",
      yakinKm: 0.25,
    })
    expect(atlar.komut).toMatchObject({ varis: "Van", sapmaKm: 0.25, yakinKm: null })
    const kapat = await coz("şu yol üstü aramayı kapat gitsin artık yeter bıktım", { niyet: "RESET_FILTERS" })
    expect(kapat.komut).toMatchObject({ niyet: "CLEAR_ROUTE" })
  })

  test("kampanya sorulup banka söylenmediyse bütün kampanyalar", async () => {
    const k = await coz("bana bugün en kârlı yer neresiymiş söylesene", { niyet: "FIND_CAMPAIGN" })
    expect(k.komut).toMatchObject({ banka: [], kampanya: true })
  })

  test("doğrulama ondalıklı sayıyı, kısa il adını ve marka takma adını korur", async () => {
    const a = await coz("Urfa çevresinde 1,5 km içinde Supercharger harici yer bakıyorum", {
      niyet: "SEARCH_LOCATION",
      yer: "Şanlıurfa",
      yakinKm: 1.5,
      agHaric: ["Tesla"],
    })
    expect(a.komut).toMatchObject({ yer: "Şanlıurfa", yakinKm: 1.5, agHaric: ["Tesla"] })
    const b = await coz("500 metre yakınımdaki yerlere bir baksana", { niyet: "SEARCH_NEARBY", yakinKm: 0.5 })
    expect(b.komut).toMatchObject({ yakinKm: 0.5 })
  })
})

const sorYol = async metin => (await sor(ai(new Error("yok")), {}, { metin, s: 2 })).j

describe("asistan: yol üstü listesi", () => {
  const LISTE = [
    "Isparta yolundaki istasyonları göster",
    "Isparta yolu üzerindeki istasyonları göster",
    "Isparta yolu istasyonları",
    "Isparta yolu üstündeki istasyonlar",
    "Isparta güzergahındaki istasyonlar",
    "Isparta güzergahı üzerindeki istasyonlar",
    "Isparta rotasındaki istasyonlar",
    "Isparta istikametindeki istasyonlar",
    "Isparta yönündeki istasyonlar",
    "Isparta'ya giden yoldaki istasyonlar",
    "Isparta'ya kadar olan istasyonlar",
    "Isparta yolu boyunca istasyonlar",
  ]
  test.each(LISTE)("%s", async m => {
    expect((await sorYol(m)).komut).toMatchObject({ niyet: "SEARCH_ALONG_ROUTE", varis: "Isparta", yer: null })
  })

  test.each([
    ["Isparta yolunda yemek yiyebileceğim istasyonlar", "restoran"],
    ["Isparta yolundaki yemek yerleri", "restoran"],
    ["Isparta'ya giderken yol üstünde restoran olan istasyonlar", "restoran"],
    ["Isparta yolu üzerinde köfteci yusuf olan istasyonlar", "kofteciyusuf"],
  ])("yemek yeri süzgeçtir, rota koşulu değildir: %s", async (m, yer) => {
    expect((await sorYol(m)).komut).toMatchObject({
      niyet: "SEARCH_ALONG_ROUTE",
      varis: "Isparta",
      cevre: [yer],
      birDurakta: [],
      herDurakta: [],
    })
  })

  test("mola ya da şarj söylenince durak seçen plan kalır", async () => {
    for (const m of [
      "Ankara'ya gidiyorum yolda Köfteci Yusuf'ta yemek istiyorum",
      "Ankara'ya gidiyorum şarjım %60, yol üstünde köfteci yusuf olan istasyonlar",
      "Ankara'ya rota planla, yolda restoran olsun",
    ]) {
      expect((await sorYol(m)).komut.birDurakta).toHaveLength(1)
    }
  })

  test("yerdeki istasyonlar yol üstü sayılmaz; neye göre arandığı yazılır", async () => {
    const y = await sorYol("Isparta'daki 100 kW üzeri istasyonlar, Trugo olmasın")
    expect(y).toMatchObject({
      komut: { niyet: "SEARCH_LOCATION" },
      olcut: "Isparta çevresinde · 100 kW üzeri · Trugo hariç",
    })
    expect((await sorYol("yakınımda restoranı olan istasyonlar")).olcut).toBe("Yakınında · yanında restoran olan")
    expect((await sorYol("yolda yemek yiyebileceğim istasyonları göster")).soru).toMatch(/Nereye/)
  })
})

describe("asistan: hakkın korunması", () => {
  test("kişinin dakikalık ve sitenin günlük sınırı yalnızca yapay zekâyı durdurur", async () => {
    const ek = { ASISTAN_KISI: sinirlayici(1) }
    expect((await sor(ai(TAM), ek)).durum).toBe(200)
    expect((await sor(ai(TAM), ek)).j).toMatchObject({ ok: false, hata: "sinir" })
    const { DB } = ortam()
    await DB.prepare("INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, 'asistan', '', 1000)").bind(bugun()).run()
    const a = ai(TAM)
    expect((await sor(a, { DB })).j).toMatchObject({ ok: false, hata: "gunluk" })
    expect((await sor(a, { DB }, { metin: "sadece Trugo", s: 2 })).j.kaynak).toBe("yerel")
    expect(a.cagri).toEqual([])
  })

  test("nöron bütçesi: harcanan yazılır, dolunca yapay zekâ çağrılmaz", async () => {
    const { DB } = ortam()
    const ek = { DB, ASISTAN_NORON: "20" }
    // 1.000 giriş ve 100 çıkış belirteci: 9,1 + 2,7 → 12 nöron
    expect((await sor(ai(TAM), ek)).j.kaynak).toBe("yz")
    const r = await DB.prepare("SELECT sayi FROM analiz WHERE olay = 'asistan_noron'").first()
    expect(r.sayi).toBe(12)
    expect((await sor(ai(TAM), ek)).j.kaynak).toBe("yz")
    const a = ai(TAM)
    expect((await sor(a, ek)).j).toMatchObject({ ok: false, hata: "gunluk" })
    expect(a.cagri).toEqual([])
  })

  test("sayılamıyorsa harcanmaz; bütçe ücretsiz hakkı aşamaz", async () => {
    const { DB } = ortam()
    vi.spyOn(DB, "batch").mockImplementation(async l => {
      if (l.some(x => x.sql.includes("analiz"))) throw new Error("D1")
      return Promise.all(l.map(x => x.calistir()))
    })
    const a = ai(TAM)
    expect((await sor(a, { DB })).j).toMatchObject({ ok: false, hata: "gunluk" })
    expect(a.cagri).toEqual([])
    const { noronButcesi } = await import("../asistan/kota.js")
    expect([noronButcesi({}), noronButcesi({ ASISTAN_NORON: "50000" }), noronButcesi({ ASISTAN_NORON: "x" })]).toEqual([
      9000, 10_000, 9000,
    ])
  })

  test("yapay zekâ yanıt veremezse anlaşılan bölüm, anlaşılmayan söylenerek uygulanır", async () => {
    const h = [new Error("x"), new Error("y")]
    const r = await sor(ai(...h), {}, { metin: "sadece Trugo falanfilan", s: 2 })
    expect(r.j).toMatchObject({ kaynak: "yedek", komut: { ag: ["Trugo"], yapilamayan: ["falanfilan"] } })
    // Anlaşılmayan bölüm olumsuzluk içeriyorsa ters bir komut çalıştırılmaz
    expect((await sor(ai(...h), {}, { metin: "Trugo dedim ama yok sakın", s: 2 })).j.ok).toBe(false)
  })

  test("üç hatadan sonra bir dakika çağrılmaz", async () => {
    const w = await worker()
    const a = ai(...Array.from({ length: 12 }, () => new Error("x")))
    const e = ortam({ AI: a })
    const bir = () => asistanaSor(w, e, { metin: ZOR, s: 2 })
    await bir()
    await bir()
    await bir()
    expect(a.cagri).toHaveLength(6)
    expect((await bir()).j).toMatchObject({ ok: false, hata: "hizmet" })
    expect(a.cagri).toHaveLength(6)
  })

  test("aynı cümle ikinci kez sorulmaz; önbellek anahtarında cümle yoktur", async () => {
    const depo = sahteOnbellek()
    const ozel = ai(TAM)
    await sor(ozel)
    // Kişinin kendi sözcüklerini taşıyan yanıt saklanmaz
    expect(depo.size).toBe(0)
    const a = ai({ ...TAM, yapilamayan: [] })
    expect((await sor(a)).j.kaynak).toBe("yz")
    const b = ai()
    expect((await sor(b)).j).toMatchObject({ kaynak: "onbellek", komut: { varis: "Ankara" } })
    expect([...depo.keys()].join()).not.toMatch(/ankara/i)
  })

  test("özellik anahtarları: yerel motor ya da yapay zekâ kapatılabilir", async () => {
    const a = ai({ niyet: "FILTER_STATIONS", ag: ["Trugo"] })
    const g = { metin: "sadece Trugo", s: 2 }
    expect((await sor(a, { ASISTAN_YEREL: "0" }, g)).j).toMatchObject({ kaynak: "yz", komut: { ag: ["Trugo"] } })
    expect((await sor(a, { ASISTAN_YZ: "0" })).j).toMatchObject({ ok: false, hata: "kapali" })
    expect((await sor(a, { ASISTAN_YZ: "0" }, g)).j.kaynak).toBe("yerel")
  })

  test("sayaçlarda cümle, yer ve kişi bilgisi yoktur", async () => {
    const w = await worker()
    const e = ortam({ AI: ai() })
    const c = baglam()
    const r = new Request("https://wattkac.com" + YOL, {
      method: "POST",
      headers: await uye(e),
      body: JSON.stringify({ metin: "Ankara'ya gidiyorum, şarjım 40", s: 2 }),
    })
    await w.fetch(r, e, c)
    await c.bitir()
    const l = (await e.DB.prepare("SELECT olay, deger FROM analiz ORDER BY olay").all()).results
    expect(l.map(x => `${x.olay}:${x.deger}`)).toEqual([
      "asistan_kaynak:yerel",
      "asistan_niyet:SEARCH_ALONG_ROUTE",
      "asistan_sure:<100 ms",
      "yazim:",
    ])
  })
})
