import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { motorKur, type Hesap } from "./index"

const KAMP = {
  bankalar: [
    { id: "garanti", name: "Garanti BBVA", offers: [] },
    { id: "akbank", name: "Akbank", offers: [] },
  ],
  uygulamalar: [
    {
      id: "shellrecharge",
      name: "Shell Recharge",
      offers: [
        {
          big: "%50 bonus",
          det: "500 TL+ şarjda",
          st: ["Shell Recharge"],
          kart: "garanti",
          link: "https://www.shell.com.tr/",
        },
      ],
    },
  ],
  istasyonlar: [],
}
const ist = (name: string): Hesap => ({
  brand: "Trugo",
  name,
  addr: "",
  hasAc: false,
  hasDc: true,
  pr: null,
  sk: [],
  tz: [],
  ts: null,
  camp: [],
  mode: "dc",
  price: { v: 14.98, max: 14.98, kind: "dc" },
})
const teklif = (name: string, banka: string[]) => {
  const K = motorKur(KAMP, null, null, { v: 1, banka })
  const s = ist(name)
  K.enrich(s)
  return K.bestDeal(s)
}

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-24T09:00:00Z") }))
afterEach(() => vi.useRealTimers())

test("Shell sahasındaki Trugo: Garanti kartıyla Shell Recharge kampanyası fiyata girer", () => {
  expect(teklif("Shell Yeniköy", ["garanti"])?.v).toBeCloseTo(7.49)
})

test("Shell dışındaki Trugo'da ve başka kartla girmez", () => {
  expect(teklif("Mark Antalya", ["garanti"])).toBeNull()
  expect(teklif("Shell Yeniköy", ["akbank"])).toBeNull()
})
