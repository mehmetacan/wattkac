import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import type { Tanima } from "../cekirdek/ses"
import { SUS_MS, dinle } from "./dinle"

type Dinleyici = Parameters<Tanima["addEventListener"]>[1]

/** Ses tanıma hizmetinin sahtesi; açılan her oturum listeye girer. */
class Sahte implements Tanima {
  static l: Sahte[] = []
  lang = ""
  interimResults? = false
  stop?: () => void = () => this.gonder("end")
  f = new Map<string, Dinleyici>()
  constructor() {
    Sahte.l.push(this)
  }
  addEventListener(tur: string, f: Dinleyici) {
    this.f.set(tur, f)
  }
  start() {}
  abort() {}
  gonder(tur: string, metin = "", error = "") {
    this.f.get(tur)?.({ results: [[{ transcript: metin }]], error })
  }
}
/** Android uygulamasındaki hizmet: ara sonuç ve stop yok. */
class Uygulama extends Sahte {
  override stop = undefined
}
const son = () => Sahte.l[Sahte.l.length - 1]
const kur = (S = Sahte) => {
  const ara = vi.fn()
  const bitti = vi.fn()
  return { d: dinle(S, { ara, bitti }), ara, bitti }
}

beforeEach(() => {
  Sahte.l = []
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe("uzun cümle dinleme", () => {
  test("duraksamada kesilmez: bölümler birleşir, susunca biter", () => {
    const { ara, bitti } = kur()
    son().gonder("result", "Ankara'ya gidiyorum")
    son().gonder("end")
    expect(Sahte.l).toHaveLength(2)
    vi.advanceTimersByTime(SUS_MS - 500)
    son().gonder("speechstart")
    vi.advanceTimersByTime(SUS_MS - 500)
    son().gonder("result", " yolda köfte yiyelim")
    expect(ara).toHaveBeenLastCalledWith("Ankara'ya gidiyorum yolda köfte yiyelim")
    expect(bitti).not.toHaveBeenCalled()
    vi.advanceTimersByTime(SUS_MS)
    expect(bitti).toHaveBeenCalledExactlyOnceWith("Ankara'ya gidiyorum yolda köfte yiyelim", "")
  })

  test("uygulamada süren söz yarıda bırakılmaz, sessizliği hizmet bildirir", () => {
    const { bitti } = kur(Uygulama)
    son().gonder("result", "Bursa'ya git")
    son().gonder("end")
    vi.advanceTimersByTime(SUS_MS * 3)
    expect(bitti).not.toHaveBeenCalled()
    son().gonder("result", "şarjım yüzde kırk")
    son().gonder("end")
    son().gonder("error", "", "no-speech")
    son().gonder("end")
    expect(bitti).toHaveBeenCalledExactlyOnceWith("Bursa'ya git şarjım yüzde kırk", "no-speech")
  })

  test("uygulamada bitir'e basınca son bölüm beklenir", () => {
    const { d, bitti } = kur(Uygulama)
    d.bitir()
    expect(bitti).not.toHaveBeenCalled()
    son().gonder("result", "Konya'ya git")
    son().gonder("end")
    expect(bitti).toHaveBeenCalledExactlyOnceWith("Konya'ya git", "")
  })

  test("hiç söz yoksa hata bildirilir; vazgeçince haber verilmez", () => {
    const a = kur()
    son().gonder("error", "", "no-speech")
    son().gonder("end")
    expect(a.bitti).toHaveBeenCalledExactlyOnceWith("", "no-speech")
    const b = kur()
    son().gonder("result", "x")
    b.d.vazgec()
    son().gonder("end")
    vi.runAllTimers()
    expect(b.bitti).not.toHaveBeenCalled()
  })
})
