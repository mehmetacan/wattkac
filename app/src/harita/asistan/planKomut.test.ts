// Plan komutları regresyon testleri: asistan yanıtı ile kesinleşen planın tek doğruluk kaynağından (coz) gelmesi.
import { describe, expect, test, vi } from "vitest"
vi.mock("./calistir", () => ({ PROFIL_BOS: "Profil boş." }))
import type { PlanHali } from "@/lib/planHali"
import { KOSULSUZ } from "@/lib/rotaIstegi"
import { motorKur } from "@/motor/kampanya"
import { coz, enerji } from "@/motor/plan"
import { testAday, testYol } from "@/motor/plan/testYardimci"
import type { Ayar, Durum } from "@/motor/plan/tipler"
import type { Arac } from "@/motor/veri"
import type { Komut } from "./istek"
import { planKomut } from "./planKomut"

const TOGG: Arac = {
  id: "togg-t10x",
  marka: "Togg",
  model: "T10X",
  surum: "V2 RWD Uzun Menzil",
  kwh: 89.6,
  wh: 170,
  dc: 180,
}
const AYAR: Ayar = {
  s0: 80,
  sv: 15,
  si: 15,
  sx: 35,
  sa: 50,
  sm: 85,
  es: false,
  guc: 100,
  sap: 2,
  hz: 120,
  tk: null,
  t0: new Date("2026-05-15T12:00:00+03:00").getTime(),
  ag: false,
}

const bosKomut = (ek: Partial<Komut>): Komut => ({
  niyet: "REPLACE_STATION",
  baslangic: null,
  varis: null,
  yer: null,
  ara: [],
  molaYeri: null,
  molaSaat: null,
  sarj: null,
  cikis: false,
  hedefSarj: null,
  varisSarj: null,
  istasyonSarj: null,
  hiz: null,
  menzilKm: null,
  yeter: false,
  kwh: null,
  akim: null,
  guc: null,
  ag: [],
  agHaric: [],
  agTercih: [],
  agEkle: false,
  uygulama: [],
  banka: [],
  kampanya: false,
  tek: false,
  profil: false,
  musait: false,
  yakinKm: null,
  sapmaKm: null,
  sapmaDk: null,
  cevre: [],
  birDurakta: [],
  herDurakta: [],
  sira: null,
  tercih: null,
  siraNo: null,
  git: false,
  yapilamayan: [],
  ...ek,
})

function senaryoKur() {
  const y = testYol(532, [
    { ad: "Antalya", lat: 36.889, lon: 30.705 },
    { ad: "Ankara", lat: 39.9208, lon: 32.854 },
  ])
  const ad = [
    testAday("d1", 195, { brand: "ZES", name: "Afyon", kw: 180 }),
    testAday("alt2", 360, {
      brand: "Trugo",
      name: "Köfteci Yusuf Bolvadin",
      kw: 180,
    }),
    testAday("d2", 385, { brand: "Shell", name: "Emirdağ", kw: 200 }),
  ]
  const D: Durum = {
    a: TOGG,
    y,
    en: enerji(TOGG, y, AYAR),
    ad,
    ay: AYAR,
    zorla: new Set(),
    haric: new Set(),
  }
  const ilkPlan = coz(D, "hizli")
  const K = motorKur(null, null, null, null)
  return { D, ad, ilkPlan, K }
}

function halKur(s: ReturnType<typeof senaryoKur>, ek: Partial<PlanHali> = {}): PlanHali {
  return {
    st: s.ad.map(a => a.s),
    K: s.K,
    fiyat: () => null,
    ilk: null,
    suz: null,
    dene: () => null,
    yolKoy: vi.fn(),
    araKoy: vi.fn(),
    durakEkle: vi.fn(),
    durakAc: vi.fn(),
    D: s.D,
    plan: s.ilkPlan,
    tur: "hizli",
    ay: AYAR,
    kosul: KOSULSUZ,
    acik: -1,
    degistir: vi.fn(),
    cikar: vi.fn(),
    haric: vi.fn(),
    turSec: vi.fn(),
    ayar: vi.fn(),
    kosulSec: vi.fn(),
    yoldayim: vi.fn(async () => ""),
    sakla: vi.fn(),
    geri: vi.fn(() => true),
    not: vi.fn(),
    ...ek,
  }
}

describe("planKomut — tek doğruluk kaynağı", () => {
  test("ikinci durağı değiştirince asistanın söylediği varış şarjı yeni planın gerçek varış şarjıyla birebir aynıdır", async () => {
    const s = senaryoKur()
    expect(s.ilkPlan?.dur.map(d => d.x.s.id)).toEqual(["d1", "d2"])
    let notYazi = ""
    let secilenYeni = ""
    let secilenEski = ""
    const p = halKur(s, {
      degistir: (eski, yeni) => {
        secilenEski = eski
        secilenYeni = yeni
      },
      not: yazi => {
        notYazi = yazi
      },
    })
    await planKomut(bosKomut({ siraNo: 2 }), p, () => true)
    expect([secilenEski, secilenYeni]).toEqual(["d2", "alt2"])
    const zorla = new Set(s.D.zorla).add(secilenYeni)
    zorla.delete(secilenEski)
    const yeniPlan = coz({ ...s.D, zorla, haric: new Set(s.D.haric).add(secilenEski) }, "hizli")
    const yeniDurak = yeniPlan?.dur.find(d => d.x.s.id === secilenYeni)
    expect(yeniDurak).toBeDefined()
    expect(notYazi).toContain(`%${Math.round(yeniDurak?.var ?? -1)} şarjla varırsın`)
  })

  test("olmayan durak değiştirilmek istenince plan değişmez, kaç durak olduğu yazılır", async () => {
    const s = senaryoKur()
    const p = halKur(s)
    const r = await planKomut(bosKomut({ siraNo: 99 }), p, () => true)
    expect(p.degistir).not.toHaveBeenCalled()
    expect(r).toEqual(expect.stringMatching(/^Rotanda \d+ şarj durağı var\./))
  })

  test("asenkron müsaitlik beklemesi sırasında plan geçersiz olursa eski mesaj yeni plana yazılmaz", async () => {
    const s = senaryoKur()
    const p = halKur(s)
    await planKomut(bosKomut({ siraNo: 2 }), p, () => false)
    expect(p.degistir).not.toHaveBeenCalled()
    expect(p.not).not.toHaveBeenCalled()
  })
})
