// Profil kaydı: localStorage'a yazma ve profildeki seçim değişiklikleri.
// Motorun profili (K.profil) yerinde değiştirilir: motorun bütün işlevleri aynı nesneyi okur.
import { PKEY } from "@/motor/kampanya"
import type { Motor, Profil, ProfilArac } from "@/motor/kampanya"
import { yaz } from "@/lib/depo"
import { ARAC_EN_COK, aracMarka } from "./arac"
import { ILLER } from "./iller"

export const bosProfil = (): Profil => ({
  banka: [],
  ag: [],
  uyg: [],
  arac: "",
  il: "",
  araclar: [],
  agx: [],
})

/** Hesaba ve localStorage'a yazılan biçim. */
export const profilVeri = (P: Profil) => ({
  v: 1,
  banka: P.banka,
  ag: P.ag,
  uyg: P.uyg,
  arac: P.arac,
  il: P.il,
  araclar: P.araclar,
  agx: P.agx.length ? P.agx : undefined,
})

export const profilKaydet = (P: Profil) => yaz(PKEY, JSON.stringify(profilVeri(P)))

/** Motorun denetimine ek olarak bilinmeyen ili boşaltır. */
export const normalle = (K: Motor, j: unknown): Profil => {
  const p = K.normProfile(j)
  if (!ILLER.includes(p.il)) p.il = ""
  return p
}

/** Profili motorun profil nesnesine kopyalar. */
export const profilAta = (K: Motor, p: Profil) => {
  Object.assign(K.profil, p)
}

/** Değer listedeyse çıkarır, değilse ekler. */
export function tersle(l: string[], v: string) {
  const i = l.indexOf(v)
  if (i >= 0) l.splice(i, 1)
  else l.push(v)
}

/** Varsayılan (ilk) aracın markası kampanya eşleşmesinde sayılır; araç kalmadıysa marka da kalmaz. */
const markaGuncelle = (P: Profil) => {
  P.arac = P.araclar[0] ? aracMarka(P.araclar[0].marka) : ""
}

/** i. aracı varsayılan yapar (listenin başına alır). */
export function aracVarsayilan(P: Profil, i: number) {
  const [a] = P.araclar.splice(i, 1)
  P.araclar.unshift(a)
  markaGuncelle(P)
}

export function aracSil(P: Profil, i: number) {
  P.araclar.splice(i, 1)
  if (i === 0) markaGuncelle(P)
}

/** i. aracı değiştirir; i null ise sona ekler. */
export function aracYaz(P: Profil, i: number | null, a: ProfilArac) {
  if (i === null) P.araclar.push(a)
  else P.araclar[i] = a
  if (P.araclar[0] === a) markaGuncelle(P)
}

/** Aracı varsayılan yapar: listede varsa başa alınır, yoksa eklenir (liste doluysa sonuncu çıkar). */
export function aracOneAl(P: Profil, a: ProfilArac) {
  const j = P.araclar.findIndex(y => y.id === a.id)
  if (j >= 0) P.araclar.splice(j, 1)
  else if (P.araclar.length >= ARAC_EN_COK) P.araclar.pop()
  P.araclar.unshift(a)
  markaGuncelle(P)
}

export const ilSec = (P: Profil, il: string) => {
  P.il = ILLER.includes(il) ? il : ""
}
