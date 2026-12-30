import { expect, test } from "vitest"
import { KOSULSUZ, kosulKat } from "@/lib/rotaIstegi"
import { yerAdlari, yerMaskesi } from "@/lib/cevre"
import { takipHesapla } from "./takip"
import { testAday, testIstasyon, testYol } from "./testYardimci"
import type { Durak, Enerji, Plan } from "./tipler"

const y = testYol(300)
/** Her örnek bir dakika sürer. */
const T = Array.from({ length: 3000 }, (_, i) => i * 60)
const en: Enerji = { E: T, T, taban: 0.17, gOrt: 1, sicMin: 10, sicMax: 10, yuks: 0, ort: 0.2 }
const durak = (id: string, km: number): Durak => ({
  x: testAday(id, km),
  var: 20,
  cik: 80,
  kwh: 50,
  tl: 600,
  sarjDk: 30,
  var_t: 0,
  cik_t: 30 * 60_000,
})
const plan: Plan = {
  tur: "ucuz",
  dur: [durak("a", 100), durak("b", 200)],
  varis: 20,
  tl: 1200,
  surusDk: 180,
  sarjDk: 60,
  s0: 80,
  kwh: 80,
  varis_t: 0,
  avmCikan: 0,
}
const hal = (km: number, dog = 5) => takipHesapla({ y, en }, plan, { ilk: km * 1000, dog, t: 0 })

test("sıradaki durak, kalan yol ve varış ilerledikçe değişir", () => {
  expect(hal(40)).toMatchObject({ siradaki: { i: 0, m: 60_000 }, m: 260_000 })
  // Durağın yanındayken durak hâlâ sıradadır, geride kalınca sonraki gelir
  expect(hal(100.05).siradaki?.i).toBe(0)
  expect(hal(100.3).siradaki).toMatchObject({ i: 1, m: 99_700 })
  expect(hal(250)).toMatchObject({ siradaki: null, m: 50_000 })
  expect([hal(299).vardi, hal(299.9).vardi]).toEqual([false, true])
  // Kalan şarj molaları varışa eklenir
  const mola = hal(150).varis_t - hal(250).varis_t
  expect(mola).toBeGreaterThan(30 * 60_000)
})

test("kalıcı biti olmayan zincirler koşulda ayrı ayrı tutulur", () => {
  const k = kosulKat(kosulKat(KOSULSUZ, ["dominos", "avm"], []), ["mado", "yokboyle"], ["dominos"])
  expect(k.zincir).toEqual(["dominos", "mado"])
  expect(yerAdlari(k.bir, k.zincir).map(([, ad]) => ad)).toEqual(["AVM", "Domino's", "Mado"])
  expect(yerAdlari(k.her, k.zincir).map(([, ad]) => ad)).toEqual(["Domino's"])
  const s = testIstasyon("s", { y: 32, z: [["mado", 80]] })
  expect(yerAdlari(yerMaskesi(s, k.zincir) & k.bir, k.zincir).map(([, ad]) => ad)).toEqual(["AVM", "Mado"])
})
