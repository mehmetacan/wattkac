// Kampanyaların kapanan satırlara bölünmesi: "Şarj ağları" ya da "Bankalar" (kullanıcı kararı, 25 Aralık 2026).
import { ALL } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { kartKid, tr, type Durum } from "./durum"

export type Grup = {
  ad: string
  /** Banka kimliği; şarj ağı ve uygulama satırında boş. */
  kid: string
  l: Kamp[]
}

const ayni = (K: Motor, x: string, y: string) => x === y || K.agEsit(x, y)

function bankaGruplari(K: Motor, list: Kamp[]): Grup[] {
  return K.bankalar.map(b => ({ ad: b.name, kid: b.id, l: list.filter(c => kartKid(c) === b.id) }))
}

/**
 * Şarj ağının satırında ağın kendi kampanyaları ve orada geçen banka kampanyaları birliktedir; her yerde geçerli olanlar
 * ayrı satırdadır. Çok ağlı uygulama kendi satırında, ayrıca satırı olan ağlarda görünür (yalnızca onun için satır açılmaz).
 */
function agGruplari(K: Motor, list: Kamp[]): Grup[] {
  const banka = list.filter(c => c.tip === "banka")
  const kendi = list.filter(c => c.tip !== "banka")
  // Aynı ağın iki yazılışı ("Enyakıt", "En Yakıt") tek satırdır; ağın kendi kampanyaları önce gelir
  const adlar = [...kendi.map(c => c.kurum), ...banka.flatMap(c => c.st)]
  return adlar
    .filter((ad, i) => adlar.findIndex(x => ayni(K, x, ad)) === i)
    .map(ad => ({ ad, kid: "", l: [...kendi, ...banka].filter(c => [c.kurum, ...c.st].some(x => ayni(K, x, ad))) }))
}

/** Önce profildeki kart ve ağlar, sonra kampanyası çok olanlar; öteki sıralamalarda ilk kampanyanın yeri belirler. */
export function gruplar(K: Motor, S: Durum, list: Kamp[]) {
  const l = (S.sekme === "banka" ? bankaGruplari(K, list) : agGruplari(K, list)).filter(g => g.l.length)
  if (S.sort === "kurum") return l.toSorted((a, b) => tr(a.ad, b.ad))
  const yer = (g: Grup) => Math.min(...g.l.map(c => list.indexOf(c)))
  if (S.sort !== "cok") return l.toSorted((a, b) => yer(a) - yer(b))
  const benim = new Set([...K.agler(), ...K.profil.banka])
  const sonra = (g: Grup) => +!(benim.has(g.kid) || benim.has(g.ad))
  return l.toSorted((a, b) => sonra(a) - sonra(b) || b.l.length - a.l.length || tr(a.ad, b.ad))
}

/** Bütün istasyonlarda geçerli kampanyaların satırı mı. */
export const herYerde = (g: Grup) => g.ad === ALL
