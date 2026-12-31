import { expect, test } from "vitest"
import { motorKur, type ProfilArac } from "@/motor/kampanya"
import { aracSil, aracYaz } from "./kayit"

const arac = (marka: string): ProfilArac => ({
  id: marka.toLowerCase(),
  marka,
  model: "M",
  surum: "",
  kwh: 60,
  wh: 160,
  ac: 11,
  dc: 100,
  k: "resmi",
})

test("araç silinince marka sıradakine geçer, son araçta boşalır", () => {
  const P = motorKur(null, null, null, null).profil
  aracYaz(P, null, arac("Togg"))
  aracYaz(P, null, arac("Tesla"))
  expect(P.arac).toBe("Togg")
  aracSil(P, 0)
  expect(P.arac).toBe("Tesla")
  aracSil(P, 0)
  expect(P.arac).toBe("")
})
