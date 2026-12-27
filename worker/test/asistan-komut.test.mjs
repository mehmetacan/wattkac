// Yerel komut motoru: 380'den fazla Türkçe cümle (veri/*.txt). Dış hizmete ve yapay zekâya gidilmez.
import { readFileSync } from "node:fs"
import { describe, expect, test } from "vitest"
import { acikYola } from "../asistan/liste.js"
import { hazirla } from "../asistan/metin.js"
import { komutTemizle } from "../asistan/sema.js"
import { yerelAnla } from "../asistan/yerel.js"

/** "cümle | niyet | alanlar | bayraklar" satırları, "## bölüm" başlıklarıyla. */
function oku(dosya) {
  let bolum = ""
  return readFileSync(new URL(`veri/${dosya}`, import.meta.url), "utf8")
    .split("\n")
    .flatMap(s => {
      if (s.startsWith("## ")) bolum = s.slice(3)
      if (!s || s.startsWith("#")) return []
      const [cumle, niyet, alanlar, bayrak = ""] = s.split("|")
      return [{ bolum, cumle, niyet, alanlar: JSON.parse(alanlar), bayrak: bayrak.split(" ") }]
    })
}
const TEMEL = oku("asistan-komutlar.txt")
const HEPSI = [...TEMEL, ...oku("asistan-gorulmemis.txt")]
const s = x => hazirla(x).s.trim()
const anla = o => yerelAnla(o.cumle, { yol: o.bayrak.includes("yol"), plan: o.bayrak.includes("plan") })

const niyet = (m, bag) => acikYola(yerelAnla(m, bag).komut, bag, m).niyet

describe("yerel komut motoru", () => {
  test("test kümesi yeterli ve yinelemesiz", () => {
    expect(TEMEL.length).toBeGreaterThanOrEqual(300)
    expect(new Set(HEPSI.map(o => o.cumle)).size).toBe(HEPSI.length)
  })

  test.each(HEPSI)("$bolum: $cumle", o => {
    const { komut, guven } = anla(o)
    if (o.bayrak.includes("yz")) return expect(guven).toBeLessThan(1)
    expect(guven).toBe(1)
    // Beklenmedikçe kimse siteden çıkarılmaz: git yalnızca istenince true
    const eksik = o.bayrak.includes("soru") ? ["varis"] : []
    expect(komut).toMatchObject({ niyet: o.niyet, git: false, ...o.alanlar, eksik })
    // Denetimden değişmeden geçer: yerel motor şema dışında bir şey üretmez
    expect(komutTemizle(komut)).toEqual(komut)
  })

  test("basit komutların en az %90'ı yapay zekâsız çözülür", () => {
    const l = TEMEL.filter(o => !["belirsiz", "karmasik"].includes(o.bolum))
    expect(l.filter(o => anla(o).guven === 1).length / l.length).toBeGreaterThan(0.9)
  })

  test("%95'i 100 ms'nin altında", () => {
    const sure = HEPSI.map(o => {
      const t = performance.now()
      anla(o)
      return performance.now() - t
    }).toSorted((a, b) => a - b)
    expect(sure[Math.floor(sure.length * 0.95)]).toBeLessThan(100)
  })

  test("“anlaşmalı” neyi anlattığı belli değilse sorulur", () => {
    expect(yerelAnla("anlaşmalı istasyonları göster").komut).toMatchObject({ profil: false, eksik: ["anlasma"] })
  })

  test("açık yolda koşullu “planla” ve “en yakın” o yolda aranır; plan açıkken plan kalır", () => {
    const tesla = "Sadece Tesla istasyonlarında şarj olacak şekilde planla"
    expect(niyet(tesla, { yol: true })).toBe("SEARCH_ALONG_ROUTE")
    expect(niyet(tesla, { plan: true })).toBe("PLAN_ROUTE")
    expect(niyet("en yakın Trugo'yu göster", { yol: true })).toBe("SEARCH_ALONG_ROUTE")
    expect(niyet("yakınımdaki istasyonlar", { yol: true })).toBe("SEARCH_NEARBY")
  })

  test.each([
    ["1 km içinde bana uygun en ucuz DC istasyon göster", 1],
    ["500 metre içindeki istasyonlar", 0.5],
    ["300 m içindeki istasyonlar", 0.3],
    ["1,5 km içindeki istasyonlar", 1.5],
    ["2 buçuk km içindeki istasyonlar", 2.5],
  ])("uzaklık yuvarlanmaz: %s", (cumle, km) => {
    const { komut, guven } = yerelAnla(cumle)
    expect(guven).toBe(1)
    expect(komut.yakinKm).toBe(km)
    expect(komutTemizle(komut).yakinKm).toBe(km)
  })

  test("yazıyla sayı, yüzde ve ekler", () => {
    expect(s("yüz elli kW")).toBe("150 kw")
    expect(s("iki yüz elli")).toBe("250")
    expect(s("%80'e")).toBe("yuzde 80")
    expect(s("yirmi altı")).toBe("26")
    expect(s("yüz elli altı olmasın")).toBe("150 alti olmasin")
    expect(s("onu göster")).toBe("onu goster")
    expect(s("1.250 km")).toBe("1250 km")
  })
})
