// Uzun cümle dinleme: ses tanıma hizmeti ilk duraksamada biter. Burada söylenen bölüm saklanıp yeniden dinlenir; kişi
// susunca ya da düğmeye yeniden dokununca bölümler birleştirilir.
import type { Tanima, TanimaSinifi } from "../cekirdek/ses"

/** Son sözden sonra bu kadar susulursa cümle bitmiş sayılır. */
export const SUS_MS = 3000
/** Durdurulan tanımanın son sonucu en çok bu kadar beklenir. */
const SON_MS = 1500

type Haber = {
  /** Mikrofon açıldı: konuşulabilir. */
  basladi?: () => void
  /** O ana dek söylenenler. */
  ara: (metin: string) => void
  /** Dinleme bitti: söylenenler ("" olabilir) ve varsa hizmetin hata kodu. */
  bitti: (metin: string, hata: string) => void
}
export type Dinleme = { bitir: () => void; vazgec: () => void }

const ekle = (a: string, b: string) => [a, b.trim()].filter(Boolean).join(" ")

type Olaylar = { basladi?: () => void; soz: () => void; sonuc: (metin: string) => void; bitti: (hata: string) => void }

/** Tek dinleme oturumu; başlatılamazsa hatayla biter. */
function oturum(Ses: TanimaSinifi, o: Olaylar) {
  let hata = ""
  const s = new Ses()
  s.lang = "tr-TR"
  if ("interimResults" in s) s.interimResults = true
  if (o.basladi) s.addEventListener("start", o.basladi)
  s.addEventListener("speechstart", o.soz)
  s.addEventListener("result", e => o.sonuc(Array.from(e.results, r => r[0]?.transcript ?? "").join("")))
  s.addEventListener("error", e => (hata = e.error))
  s.addEventListener("end", () => o.bitti(hata))
  s.start()
  return s
}

export function dinle(Ses: TanimaSinifi, { basladi, ara, bitti }: Haber): Dinleme {
  let tamam = ""
  let bolum = ""
  let bitiyor = false
  let kapali = false
  let zaman: ReturnType<typeof setTimeout> | undefined
  let s: Tanima | undefined
  const kapat = () => {
    kapali = true
    clearTimeout(zaman)
  }
  const son = (hata: string) => {
    if (kapali) return
    kapat()
    bitti(ekle(tamam, bolum), hata)
  }
  /** Android uygulamasında (stop yok) süren bölümün kendi bitişi beklenir: söylenen kaybolmaz. */
  const bitir = () => {
    if (bitiyor) return
    bitiyor = true
    clearTimeout(zaman)
    if (!s?.stop) return
    s.stop()
    zaman = setTimeout(son, SON_MS, "")
  }
  /** Söz geldikçe susma süresi baştan başlar. Ara sonuç vermeyen hizmette sessizliği hizmetin kendisi bildirir. */
  const duyuldu = () => {
    if (bitiyor || !s?.stop) return
    clearTimeout(zaman)
    zaman = setTimeout(bitir, SUS_MS)
  }
  const sonuc = (metin: string) => {
    if (kapali) return
    bolum = metin
    ara(ekle(tamam, bolum))
    duyuldu()
  }
  /** Hizmet duraksamada bitti: söz geldiyse bölüm saklanır ve yeniden dinlenir. */
  const oturumBitti = (hata: string) => {
    if (kapali) return
    if (bitiyor || hata || s?.tek || !bolum.trim()) return son(hata)
    tamam = ekle(tamam, bolum)
    bolum = ""
    basla()
  }
  const basla = () => {
    try {
      s = oturum(Ses, { basladi, soz: () => tamam && duyuldu(), sonuc, bitti: oturumBitti })
    } catch {
      son("audio-capture")
    }
  }
  basla()
  return {
    bitir,
    vazgec: () => {
      kapat()
      s?.abort()
    },
  }
}
