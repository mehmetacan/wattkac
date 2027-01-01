// Rota planı açıkken sorular ve yol üstünde arama (istemci sürümü 3); önceki sürüm bilmediği niyeti almaz.
import { describe, expect, test } from "vitest"
import { asistanIstek } from "../asistan.js"
import { ortam, uye } from "./yardimci.mjs"

const AI = { run: () => Promise.reject(new Error("testte yapay zekâ yok")) }
const env = ortam({ AI })
async function sor(metin, s = 3, plan = true, ek = {}) {
  const body = JSON.stringify({ metin, s, plan, ...ek })
  // Tarayıcı gövdenin boyunu bayt olarak bildirir
  const headers = { ...(await uye(env)), "content-length": String(Buffer.byteLength(body)) }
  const r = new Request("http://localhost/api/asistan", {
    method: "POST",
    headers,
    body,
  })
  return (await (await asistanIstek(r, null, env)).json()).komut
}

describe("plan açıkken", () => {
  test.each([
    ["dominos hangi istasyonda", { niyet: "LIST_ON_ROUTE", cevre: ["dominos"], durakta: false }],
    ["hangi durakta yemek yiyebilirim", { niyet: "LIST_ON_ROUTE", cevre: ["restoran"], durakta: true }],
    ["yakınında burger king olan istasyon var mı", { niyet: "LIST_ON_ROUTE", cevre: ["burgerking"] }],
    ["en ucuz istasyon hangisi", { niyet: "LIST_ON_ROUTE", sira: "ucuz" }],
    ["dominosu durak olarak ekle", { niyet: "ADD_STOP", cevre: ["dominos"] }],
    ["sonraki durağa kaç km kaldı", { niyet: "PLAN_INFO", bilgi: "sonraki" }],
    ["ne zaman varırım", { niyet: "PLAN_INFO", bilgi: "varis" }],
    ["toplam kaç TL tutar", { niyet: "PLAN_INFO", bilgi: "maliyet" }],
    ["yolda kaç kere duracağım", { niyet: "PLAN_INFO", bilgi: "durak" }],
    ["rotayı özetle", { niyet: "PLAN_INFO", bilgi: "ozet" }],
    ["Afyon'a da uğramak istiyorum", { niyet: "ADD_STOP", ara: ["Afyonkarahisar"], varis: null }],
    ["sonra afyona da uğrayalım", { niyet: "ADD_STOP", ara: ["Afyonkarahisar"], varis: null }],
    ["Afyon üzerinden gidelim", { niyet: "ADD_STOP", ara: ["Afyonkarahisar"], molaYeri: null }],
    ["Afyon'da mola verelim", { niyet: "ADD_STOP", ara: ["Afyonkarahisar"], molaYeri: "Afyonkarahisar", yer: null }],
    ["Afyon'da Domino's'ta yemek istiyorum", { molaYeri: "Afyonkarahisar", birDurakta: ["dominos"] }],
    ["Afyon'u çıkar", { niyet: "REMOVE_STOP", ara: ["Afyonkarahisar"] }],
    ["Afyon'a uğramayalım", { niyet: "REMOVE_STOP", ara: ["Afyonkarahisar"], varis: null }],
    ["Afyon'daki istasyonları göster", { niyet: "SEARCH_LOCATION", yer: "Afyonkarahisar", ara: [] }],
    ["Domino's'ta yemek istiyorum", { niyet: "FIND_NEARBY_POI", birDurakta: ["dominos"] }],
    ["birinci güzergahta dominos var mı", { niyet: "FIND_NEARBY_POI", birDurakta: ["dominos"], siraNo: null }],
    ["hangi güzergahta burger king var", { niyet: "FIND_NEARBY_POI", birDurakta: ["burgerking"] }],
    ["Konya'dan geçmeyelim", { niyet: "REMOVE_STOP", ara: ["Konya"], baslangic: null }],
    ["Konya'ya girmek istemiyorum", { niyet: "REMOVE_STOP", ara: ["Konya"] }],
    ["Afyon'daki durağı çıkar", { niyet: "REMOVE_STOP", ara: ["Afyonkarahisar"], durakta: true }],
    ["Afyon'dan gidelim", { niyet: "ADD_STOP", ara: ["Afyonkarahisar"], baslangic: null }],
    ["öbür yoldan gidelim", { niyet: "PLAN_ROUTE", siraNo: 0 }],
    ["diğer güzergahı seç", { niyet: "PLAN_ROUTE", siraNo: 0 }],
    ["Domino's'ta yemek istiyorum 10 km uzasa da olur", { birDurakta: ["dominos"], ara: [], yer: null }],
    ["ikinci güzergahı seç", { niyet: "PLAN_ROUTE", siraNo: 2 }],
  ])("%s", async (m, beklenen) => expect(await sor(m)).toMatchObject(beklenen))

  test("planı değiştiren ve çevreyi soran cümle başka işe dönmez", async () => {
    expect((await sor("dominosta durmak istiyorum")).birDurakta).toEqual(["dominos"])
    expect((await sor("yakınımdaki DC istasyonlar")).niyet).toBe("SEARCH_NEARBY")
    expect((await sor("ilk durağı değiştir")).niyet).toBe("REPLACE_STATION")
  })

  test("uzun süren konuşmanın önceki sözleri isteği geçersiz kılmaz", async () => {
    // Türkçe harf iki bayttır: en uzun beş söz dört bin baytı geçer
    const once = Array.from({ length: 5 }, () => "ş".repeat(400))
    expect((await sor("ne zaman varırım", 3, true, { once })).niyet).toBe("PLAN_INFO")
  })

  test("önceki istemci ve plansız harita yeni niyetleri almaz", async () => {
    expect((await sor("dominos hangi istasyonda", 2))?.niyet).toBe("FIND_NEARBY_POI")
    expect((await sor("dominos hangi istasyonda", 3, false))?.niyet).toBe("FIND_NEARBY_POI")
  })
})
