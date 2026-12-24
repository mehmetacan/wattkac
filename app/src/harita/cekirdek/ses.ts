// Sesle arama: tarayıcının ses tanıma hizmeti (Chrome, Safari). Desteklenmeyen tarayıcıda (ör. Firefox) düğme çizilmez.
import { useEffect, useRef, useState } from "react"
import { IOS } from "@/lib/kurulum"
import { iosTanima, sagirKalir } from "./sesIos"

type Olay = { results: ArrayLike<ArrayLike<{ transcript: string }>>; error: string }
export type Tanima = {
  lang: string
  /** Bu ikisi Android uygulamasının ses tanımasında yoktur (wattkac-android → ses.js). */
  interimResults?: boolean
  stop?: () => void
  /** Arka arkaya dinleyemez: duraksamada yeniden başlatılmaz, bölüm bitince cümle biter. */
  readonly tek?: boolean
  addEventListener: (tur: "start" | "result" | "error" | "end" | "speechstart", f: (e: Olay) => void) => void
  start: () => void
  abort: () => void
}
/** `hazirlik`: dinleme hemen başlamaz, başlayınca "start" gelir. */
export type TanimaSinifi = { new (): Tanima; readonly hazirlik?: boolean }
type Pencere = { SpeechRecognition?: TanimaSinifi; webkitSpeechRecognition?: TanimaSinifi }

function sinifBul() {
  const { SpeechRecognition, webkitSpeechRecognition } = window as Pencere
  const Asil = SpeechRecognition ?? webkitSpeechRecognition
  return Asil && "speechSynthesis" in window && sagirKalir(navigator.userAgent, IOS) ? iosTanima(Asil) : Asil
}
const sinif: { Ses?: TanimaSinifi } = {}
/** Tarayıcının ses tanıma sınıfı; yoksa undefined. */
export const tanimaSinifi = () => (sinif.Ses ??= sinifBul())
export const sesHatasi = (kod: string) => (kod === "not-allowed" ? "Mikrofon izni kapalı" : "Duyamadım, tekrar dene")

export const BEKLE = "Hazırlanıyor…"
const DINLE = "Dinliyorum…"
const ILETI_MS = 4000

/** `ileti` arama kutusunun ipucu yerinde görünür; `bas` dinlemeyi başlatır, dinlerken basılırsa vazgeçer. */
export function useSes(yaz: (metin: string) => void) {
  const Ses = tanimaSinifi()
  const [ileti, setIleti] = useState("")
  const r = useRef<Tanima>(null)
  const dinliyor = ileti === DINLE || ileti === BEKLE
  useEffect(() => () => r.current?.abort(), [])
  useEffect(() => {
    if (!ileti || dinliyor) return
    const t = setTimeout(setIleti, ILETI_MS, "")
    return () => clearTimeout(t)
  }, [ileti, dinliyor])
  const bas = () => {
    if (dinliyor || !Ses) return r.current?.abort()
    const s = (r.current = new Ses())
    s.lang = "tr-TR"
    s.addEventListener("result", e => yaz(e.results[0]?.[0]?.transcript ?? ""))
    s.addEventListener("error", e => {
      if (e.error !== "aborted") setIleti(sesHatasi(e.error))
    })
    s.addEventListener("start", () => setIleti(DINLE))
    s.addEventListener("end", () => setIleti(i => (i === DINLE || i === BEKLE ? "" : i)))
    s.start()
    setIleti(Ses.hazirlik ? BEKLE : DINLE)
  }
  return { var: !!Ses, ileti, dinliyor, bas }
}
