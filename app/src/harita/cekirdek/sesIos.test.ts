import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { dinle } from "../asistan/dinle"
import type { Tanima, TanimaSinifi } from "./ses"
import { KES_MS, SESSIZ_MS, SOZ_MS, iosTanima, sagirKalir } from "./sesIos"

type Dinleyici = Parameters<Tanima["addEventListener"]>[1]
const SOZ_BOYU = 1000

/**
 * iOS 27'nin ses tanıması (WebKit 321436'da cihazda ölçülen davranış): ilk dinleme duyar. Sonraki yalnızca arada telefon
 * bir söz söylediyse ve o güne dek hiçbir dinleme kesilmediyse duyar.
 */
const telefon = { oturum: 0, sozSonrasi: false, kesildi: false, son: null as Ios27 | null, sozler: 0 }
class Ios27 implements Tanima {
  lang = ""
  interimResults = false
  private readonly f = new Map<string, Dinleyici>()
  private duyar = false
  private acik = false
  addEventListener(tur: string, f: Dinleyici) {
    this.f.set(tur, f)
  }
  start() {
    this.duyar = !telefon.oturum || (telefon.sozSonrasi && !telefon.kesildi)
    telefon.oturum++
    telefon.sozSonrasi = false
    telefon.son = this
    this.acik = true
    this.ver("start")
  }
  stop() {
    this.kes()
  }
  abort() {
    this.kes()
  }
  /** Kişi konuşur, susunca dinleme kendi biter. */
  konus(metin: string) {
    if (!this.acik || !this.duyar) return
    this.ver("speechstart")
    this.ver("result", metin)
    this.bit()
  }
  private kes() {
    if (!this.acik) return
    telefon.kesildi = true
    this.bit()
  }
  private bit() {
    this.acik = false
    this.ver("end")
  }
  private ver(tur: string, metin = "") {
    this.f.get(tur)?.({ results: [[{ transcript: metin }]], error: "" })
  }
}

class Soz extends EventTarget {
  lang = ""
}
const konusma = { takili: false }

beforeEach(() => {
  Object.assign(telefon, { oturum: 0, sozSonrasi: false, kesildi: false, son: null, sozler: 0 })
  konusma.takili = false
  vi.useFakeTimers()
  vi.stubGlobal("SpeechSynthesisUtterance", Soz)
  vi.stubGlobal("speechSynthesis", {
    cancel: vi.fn(),
    speak: (s: Soz) => {
      telefon.sozler++
      if (konusma.takili) return
      setTimeout(() => {
        telefon.sozSonrasi = true
        s.dispatchEvent(new Event("end"))
      }, SOZ_BOYU)
    },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const ac = (Ses: TanimaSinifi) => {
  const h = { basladi: vi.fn(), ara: vi.fn(), bitti: vi.fn() }
  return { ...h, d: dinle(Ses, h) }
}

describe("iPhone'da arka arkaya dinleme", () => {
  test("sarılmamış ses tanıma ikinci kez duymaz (hatanın kendisi)", () => {
    ac(Ios27)
    telefon.son?.konus("Ankara'ya git")
    vi.advanceTimersByTime(60_000)
    const b = ac(Ios27)
    telefon.son?.konus("Bursa'ya git")
    vi.advanceTimersByTime(60_000)
    expect(b.ara).not.toHaveBeenCalled()
  })

  test("sarılmış ses tanıma her seferinde duyar; her dinlemeden önce telefon konuşur", () => {
    const Ses = iosTanima(Ios27)
    for (const metin of ["Ankara'ya git", "Bursa'ya git", "şarjım yüzde kırk"]) {
      const a = ac(Ses)
      expect(a.basladi).not.toHaveBeenCalled()
      vi.advanceTimersByTime(SOZ_BOYU)
      expect(a.basladi).toHaveBeenCalledOnce()
      telefon.son?.konus(metin)
      expect(a.bitti).toHaveBeenCalledExactlyOnceWith(metin, "")
    }
    expect(telefon).toMatchObject({ oturum: 3, sozler: 3, kesildi: false })
  })

  test("Bitir'e basınca dinleme kesilmez, sonraki dinleme onun bitmesini bekler", () => {
    const Ses = iosTanima(Ios27)
    const a = ac(Ses)
    vi.advanceTimersByTime(SOZ_BOYU)
    a.d.bitir()
    expect(a.bitti).toHaveBeenCalledExactlyOnceWith("", "")
    const b = ac(Ses)
    vi.advanceTimersByTime(SOZ_BOYU)
    expect(telefon).toMatchObject({ oturum: 1, sozler: 1, kesildi: false })
    telefon.son?.konus("geç gelen söz")
    vi.advanceTimersByTime(SOZ_BOYU)
    telefon.son?.konus("İzmir'e git")
    expect(b.bitti).toHaveBeenCalledExactlyOnceWith("İzmir'e git", "")
    expect(a.ara).not.toHaveBeenCalled()
  })

  test("hiç söz yoksa hata bildirilir; mikrofon açık kalmaz", () => {
    const { bitti } = ac(iosTanima(Ios27))
    vi.advanceTimersByTime(SOZ_BOYU + SESSIZ_MS)
    expect(bitti).toHaveBeenCalledExactlyOnceWith("", "no-speech")
    expect(telefon.kesildi).toBe(false)
    vi.advanceTimersByTime(KES_MS)
    expect(telefon.kesildi).toBe(true)
  })

  test("telefon konuşamazsa beklemeden dinlenir; hazırlanırken vazgeçilirse mikrofon açılmaz", () => {
    konusma.takili = true
    const Ses = iosTanima(Ios27)
    const a = ac(Ses)
    vi.advanceTimersByTime(SOZ_MS)
    expect(a.basladi).toHaveBeenCalledOnce()
    telefon.son?.konus("Ankara")
    const b = ac(Ses)
    b.d.vazgec()
    vi.advanceTimersByTime(SOZ_MS)
    expect(telefon.oturum).toBe(1)
  })
})

const safari = (v: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/${v} Mobile/15E148`
test("yalnızca iOS 27 ve sonrasında (ya da sürümü okunamayan iOS tarayıcısında) sarılır", () => {
  expect(sagirKalir(safari("27.2"), true)).toBe(true)
  expect(sagirKalir(safari("26.6"), true)).toBe(false)
  expect(sagirKalir("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) CriOS/143.0", true)).toBe(true)
  expect(sagirKalir("Mozilla/5.0 (Macintosh) Version/27.2 Safari/605.1.15", false)).toBe(false)
})
