import { describe, expect, test } from "vitest"
import { esc, fold, pretty, reEsc, safeUrl, tarKey } from "./metin"

describe("fold", () => {
  test("Türkçe harfleri küçültüp ASCII karşılığına indirir", () => {
    expect(fold("IĞDIR Şarj Çözüm Ünü İzmir")).toBe("igdir sarj cozum unu izmir")
  })

  test("metin olmayan değeri metne çevirir", () => {
    expect(fold(42)).toBe("42")
  })
})

test("tarKey yalnızca harf ve rakam bırakır", () => {
  expect(tarKey("ASTOR Şarj")).toBe("astorsarj")
  expect(tarKey("Petrol Ofisi e-POWER")).toBe("petrolofisiepower")
})

test("reEsc düzenli ifade karakterlerini kaçırır", () => {
  const re = new RegExp(reEsc("a.b*(c)"))
  expect(re.test("a.b*(c)")).toBe(true)
  expect(re.test("axbbc")).toBe(false)
})

test("esc HTML özel karakterlerini kaçırır", () => {
  expect(esc(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;")
  expect(esc(null)).toBe("")
})

test("pretty yalnızca tümü küçük harfli adın ilk harfini büyütür", () => {
  expect(pretty("otojet")).toBe("Otojet")
  expect(pretty("ZES")).toBe("ZES")
  expect(pretty("eŞarj")).toBe("eŞarj")
})

test("safeUrl yalnızca http(s) bağlantısına ve site içi yola izin verir", () => {
  expect(safeUrl("https://ornek.com")).toBe("https://ornek.com")
  expect(safeUrl("javascript:alert(1)")).toBe("#")
  expect(safeUrl("/gizlilik.html")).toBe("/gizlilik.html")
  expect(safeUrl("//ornek.com")).toBe("#")
  expect(safeUrl()).toBe("#")
})
