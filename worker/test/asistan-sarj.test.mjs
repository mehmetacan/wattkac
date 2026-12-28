// Çıkış şarjı: sorulur, yanıtı önceki cümleye bağlanır, varış ya da hedef şarjıyla karışmaz.
import { describe, expect, test } from "vitest"
import { komutTemizle } from "../asistan/sema.js"
import { bilmez, sozler } from "../asistan/sozler.js"
import { yanitiBirlestir, yerelAnla } from "../asistan/yerel.js"

const PLAN = { plan: true, yol: true }
const SORU = "Yola çıkarken şarjın yüzde kaç olacak?"
/** Sunucudaki sıra: bilmiyorum ayrılır, yanıt birleştirilir, komut denetlenir, soru bulunur. */
function sor(soz, bag = {}) {
  const { metin, sorma } = bilmez(soz)
  const { komut, guven } = yerelAnla(yanitiBirlestir(metin, bag), bag)
  const k = komutTemizle(komut)
  return { ...k, guven, ...sozler(k, { ...bag, sorma }) }
}

describe("çıkış şarjı", () => {
  test.each([
    ["çıkış şarj yüzdesi 80", 80],
    ["çıkış şarj yüzdesini 80 yap", 80],
    ["çıkış şarjım yüzde 80", 80],
    ["yola yüzde doksanla çıkıyorum", 90],
    ["yola çıkarken şarjım %70 olacak", 70],
    ["başlangıç şarjım 75 olsun", 75],
    ["çıkışta yüzde 85 şarjım var", 85],
    ["çıkış şarj yüzdesi · yüzde 90", 90],
  ])("%s", (cumle, sarj) => {
    expect(sor(cumle, PLAN)).toMatchObject({ niyet: "PLAN_ROUTE", guven: 1, cikis: true, sarj, varisSarj: null })
  })

  test("yüzdesi söylenmediyse dokunulabilir yanıtlarla sorulur", () => {
    for (const c of ["çıkış şarj yüzdesi", "çıkış şarj yüzdesini değiştir"]) expect(sor(c, PLAN).soru).toBe(SORU)
    expect(sor("Mardin'e rota planla")).toMatchObject({ varis: "Mardin", soru: SORU })
    expect(sor("Mardin'e rota planla").secenek).toContain("%80")
  })

  test.each([
    ["Mardin'e rota planla · 80", 80],
    ["Mardin'e rota planla · %80", 80],
    ["Mardin'e rota planla · yüzde seksen beş", 85],
    ["Mardin'e rota planla · şarjım 40", 40],
    ["Mardin'e rota planla · 60 falan", 60],
    ["Mardin'e rota planla · %60 ile çıkarım", 60],
    ["Mardin'e rota planla · tam dolu", 100],
    ["Mardin'e rota planla, şarjım %60", 60],
  ])("%s: sorulmadan planlanır", (cumle, sarj) => {
    expect(sor(cumle)).toMatchObject({ varis: "Mardin", sarj, guven: 1, soru: undefined })
  })

  test("bilmiyorum yanıtında soru yinelenmez", () => {
    for (const y of ["Bilmiyorum", "fark etmez", "emin değilim."])
      expect(sor(`Mardin'e rota planla · ${y}`)).toMatchObject({ varis: "Mardin", sarj: null, soru: undefined })
  })

  test("yanıt yerine yeni yolculuk söylenirse önceki bırakılır", () => {
    expect(sor("Mardin'e rota planla · Ankara'ya git, şarjım yüzde 50")).toMatchObject({ varis: "Ankara", sarj: 50 })
  })

  test("soruya başka bir istekle yanıt verilirse yalnızca o yapılır; tek mesajdaki iki cümle bölünmez", () => {
    expect(sor("Mardin'e rota planla · yakınımdaki DC istasyonları göster")).toMatchObject({
      niyet: "SEARCH_NEARBY",
      varis: null,
      soru: undefined,
    })
    expect(sor("Mardin'e rota planla, şarjım %60. En ucuz olsun")).toMatchObject({ varis: "Mardin", sarj: 60 })
  })

  test("varışta kalacak şarj ve yoldaki şarj çıkış şarjı sayılmaz", () => {
    expect(sor("varışta yüzde 30 kalsın", PLAN)).toMatchObject({ varisSarj: 30, sarj: null, cikis: false })
    expect(sor("şarjım %34 kaldı", PLAN)).toMatchObject({ sarj: 34, cikis: false })
    expect(sor("çıkış şarjım 80, varışta yüzde 20 kalsın", PLAN)).toMatchObject({
      sarj: 80,
      varisSarj: 20,
      cikis: true,
    })
  })

  test("şarjımın yeteceği istasyonlar sorusuna yüzde yanıtı rota planına dönmez", () => {
    expect(sor("şarjımın yeteceği istasyonlar · %30")).toMatchObject({
      niyet: "SEARCH_NEARBY",
      yeter: true,
      sarj: 30,
      cikis: false,
      varis: null,
      soru: undefined,
    })
  })
})
