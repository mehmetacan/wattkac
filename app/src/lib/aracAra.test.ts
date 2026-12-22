import { expect, test } from "vitest"
import type { Arac } from "@/motor/veri"
import { aracSuz } from "./aracAra"

const arac = (marka: string, model: string, surum = "", ad?: string): Arac => ({
  id: `${marka}-${model}-${surum}`,
  marka,
  model,
  surum,
  ad,
  kwh: 60,
  wh: 160,
})
const L = [
  arac("Hyundai", "IONIQ 5", "AWD 63 kWh"),
  arac("Hyundai", "IONIQ 6", "RWD"),
  arac("Togg", "T10X", "V1 RWD"),
  arac("Togg", "T10X", "V2 RWD"),
  arac("Volkswagen", "ID.4", "Pro"),
]
const bul = (q: string, l = L) => aracSuz(l, q).map(a => `${a.model} ${a.surum}`)

test("yalnızca adı uyan araçlar kalır", () => {
  expect(bul("togg")).toEqual(["T10X V1 RWD", "T10X V2 RWD"])
  expect(bul("ioniq 6")).toEqual(["IONIQ 6 RWD"])
  expect(bul("İD4")).toEqual(["ID.4 Pro"])
  expect(bul("vw golf")).toEqual([])
})

test("sürüm adıyla ve takma adla da bulunur, boş aramada hepsi", () => {
  expect(bul("t10x v2")).toEqual(["T10X V2 RWD"])
  expect(bul("bizim", [arac("Togg", "T10X", "V2", "Bizim araba")])).toHaveLength(1)
  expect(bul("  ")).toHaveLength(L.length)
})
