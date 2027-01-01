import { expect, test } from "vitest"
import { yerBenzer } from "../asistan/yerBenzer.js"

test.each([
  ["burdura gidiyorum", "bursa"],
  ["antakyaya git", "antalya"],
  ["antalyaya git", "antakya"],
  ["karsa gidelim", "kartal"],
  ["karsa gidelim", "karsiyaka"],
  ["izmite rota", "izmir"],
  ["marmarise rota", "marmara"],
  ["ankaraya gidiyorum", "paris"],
  ["istasyon var mi", "van"],
  ["burda istasyon", "bursa"],
  ["", "ankara"],
])("%s: %s sayılmaz", (s, ad) => expect(yerBenzer(` ${s} `, ad)).toBe(false))

test.each([
  ["isbartaya gidiyorum", "isparta"],
  ["istambula gidiyorum", "istanbul"],
  ["istabula gidiyorum", "istanbul"],
  ["afyona ugra", "afyonkarahisar"],
  ["vana rota", "van"],
  ["orduya git", "ordu"],
  ["marmarise rota", "marmaris"],
  ["izmite rota", "izmit"],
  ["antalya otogarina", "antalya otogari"],
])("%s: %s sayılır", (s, ad) => expect(yerBenzer(` ${s} `, ad)).toBe(true))
