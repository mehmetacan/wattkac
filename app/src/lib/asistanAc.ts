// Asistan penceresinin durumu: düğmesi alt çubukta her bölümde durur, pencere haritadadır.
import { useEffect, useState, useSyncExternalStore } from "react"
import { oku, yaz } from "./depo"

/** Asistanın adı: başlıkta, karşılamada ve düğme ipucunda. */
export const ASISTAN_AD = "Faz"
export const ASISTAN_UC = "/api/asistan"

let pencere = false
let cumle = ""
const dinleyen = new Set<() => void>()
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
/** Asistan penceresini açar ya da kapatır; harita bölümü gizliyse pencere bölüm görününce açılır. */
export function asistanPencere(v: boolean, metin = "") {
  pencere = v
  cumle = metin
  for (const f of dinleyen) f()
}
/** Açılınca çalıştırılacak cümle; bir kez verilir. */
export function asistanCumlesi() {
  const m = cumle
  cumle = ""
  return m
}
/** Faz'ın hâli: iş sürerken gözlük takar, iş bitince kısa süre göz kırpar. */
export type FazHal = "bos" | "is" | "hazir"
let hal: FazHal = "bos"
let halT: ReturnType<typeof setTimeout> | undefined
const suren = new Set<object>()
const HAZIR_MS = 3000
function halKoy(v: FazHal) {
  clearTimeout(halT)
  hal = v
  for (const f of dinleyen) f()
  if (v === "hazir") halT = setTimeout(() => halKoy("bos"), HAZIR_MS)
}
/** İş başladı; dönen işlev iş bitince (ya da vazgeçilince) çağrılır: sonuç varsa Faz göz kırpar. Son iş bitene dek gözlük kalır. */
export function fazIsi() {
  const is = {}
  suren.add(is)
  halKoy("is")
  return (sonucVar: boolean) => {
    if (suren.delete(is) && !suren.size) halKoy(sonucVar ? "hazir" : "bos")
  }
}
/** Arka planda süren iş (yol hesabı): bitince sonuç olup olmadığı sorulur. */
export function fazIzle(is: Promise<unknown>, sonucVar: () => boolean) {
  void is.then(sonucVar, () => false).then(fazIsi())
}
export const useFazHali = () => useSyncExternalStore(abone, () => hal)
export const useAsistanPencere = () => useSyncExternalStore(abone, () => pencere)

const ANAHTAR = "wk.asistan"
/** Asistan sunucuda açık mı; açıksa oturumda bir kez sorulur. Kapalıysa ya da öğrenilemezse düğmesi çizilmez. */
export function useAsistanAcik() {
  const [acik, setAcik] = useState(() => oku(ANAHTAR, "session") === "1")
  useEffect(() => {
    if (oku(ANAHTAR, "session") === "1") return
    void fetch(ASISTAN_UC)
      .then(r => (r.ok ? r.json() : null))
      .then((j: { acik?: boolean } | null) => {
        if (!j) return
        yaz(ANAHTAR, j.acik ? "1" : "0", "session")
        setAcik(!!j.acik)
      })
      .catch(() => undefined)
  }, [])
  return acik
}
