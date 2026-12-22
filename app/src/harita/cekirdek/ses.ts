// Sesle arama: tarayıcının ses tanıma hizmeti (Chrome, Safari). Desteklenmeyen tarayıcıda (ör. Firefox) düğme çizilmez.
import { useEffect, useRef, useState } from "react"

type Olay = { results: { transcript: string }[][]; error: string }
type Tanima = {
  lang: string
  addEventListener: (tur: "result" | "error" | "end", f: (e: Olay) => void) => void
  start: () => void
  abort: () => void
}
type Pencere = { SpeechRecognition?: new () => Tanima; webkitSpeechRecognition?: new () => Tanima }

const DINLE = "Dinliyorum…"
const ILETI_MS = 4000

/** `ileti` arama kutusunun ipucu yerinde görünür; `bas` dinlemeyi başlatır, dinlerken basılırsa vazgeçer. */
export function useSes(yaz: (metin: string) => void) {
  const { SpeechRecognition, webkitSpeechRecognition } = window as Pencere
  const Ses = SpeechRecognition ?? webkitSpeechRecognition
  const [ileti, setIleti] = useState("")
  const r = useRef<Tanima>(null)
  const dinliyor = ileti === DINLE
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
      if (e.error !== "aborted") setIleti(e.error === "not-allowed" ? "Mikrofon izni kapalı" : "Duyamadım, tekrar dene")
    })
    s.addEventListener("end", () => setIleti(i => (i === DINLE ? "" : i)))
    s.start()
    setIleti(DINLE)
  }
  return { var: !!Ses, ileti, dinliyor, bas }
}
