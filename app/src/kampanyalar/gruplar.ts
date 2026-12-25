// Kampanyaların kapanan satırlara bölünmesi: "Şarj ağları", "Bankalar" ya da "Diğer" (kullanıcı kararı, 25 Aralık 2026).
import { ALL } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { kartKid, tr, type Durum } from "./durum"

export type Grup = {
  ad: string
  /** Banka kimliği; şarj ağı ve uygulama satırında boş. */
  kid: string
  /** "Diğer" sekmesindeki marka satırı. */
  marka?: boolean
  l: Kamp[]
}

const ayni = (K: Motor, x: string, y: string) => x === y || K.agEsit(x, y)

function bankaGruplari(K: Motor, list: Kamp[]): Grup[] {
  return K.bankalar.map(b => ({ ad: b.name, kid: b.id, l: list.filter(c => !c.marka && kartKid(c) === b.id) }))
}

/** Banka ya da şarj ağı olmayan markaların kampanyaları (Vodafone, TokenFlex); ağın kendi satırında da durur. */
function markaGruplari(list: Kamp[]): Grup[] {
  const adlar = [...new Set(list.flatMap(c => c.marka ?? []))]
  return adlar.map(ad => ({ ad, kid: "", marka: true, l: list.filter(c => c.marka === ad) }))
}

/** Kampanyanın satırı: ağın ve uygulamanın kendisi; bankada tek ağa özelse o ağ, birden çok ağda geçerliyse ortak satır. */
function satirAdi(c: Kamp) {
  if (c.tip !== "banka") return c.kurum
  return c.st.length === 1 ? c.st[0] : ALL
}

/** Her kampanya tek satırdadır: birçok ağda geçen banka kampanyası ağların satırlarında yinelenmez (kullanıcı kararı, 25 Aralık 2026). */
function agGruplari(K: Motor, list: Kamp[]): Grup[] {
  // Ağın kendi kampanyaları banka kampanyalarından önce gelir
  const sirali = [...list.filter(c => c.tip !== "banka"), ...list.filter(c => c.tip === "banka")]
  const adlar = sirali.map(satirAdi)
  // Aynı ağın iki yazılışı ("Enyakıt", "En Yakıt") tek satırdır
  return adlar
    .filter((ad, i) => adlar.findIndex(x => ayni(K, x, ad)) === i)
    .map(ad => ({ ad, kid: "", l: sirali.filter(c => ayni(K, satirAdi(c), ad)) }))
}

function sekmeGruplari(K: Motor, S: Durum, list: Kamp[]) {
  if (S.sekme === "diger") return markaGruplari(list)
  return S.sekme === "banka" ? bankaGruplari(K, list) : agGruplari(K, list)
}

/** Önce profildeki kart ve ağlar, sonra kampanyası çok olanlar; öteki sıralamalarda ilk kampanyanın yeri belirler. */
export function gruplar(K: Motor, S: Durum, list: Kamp[]) {
  const l = sekmeGruplari(K, S, list).filter(g => g.l.length)
  if (S.sort === "kurum") return l.toSorted((a, b) => tr(a.ad, b.ad))
  const yer = (g: Grup) => Math.min(...g.l.map(c => list.indexOf(c)))
  if (S.sort !== "cok") return l.toSorted((a, b) => yer(a) - yer(b))
  const benim = new Set([...K.agler(), ...K.profil.banka])
  const sonra = (g: Grup) => +!(benim.has(g.kid) || benim.has(g.ad))
  return l.toSorted((a, b) => sonra(a) - sonra(b) || b.l.length - a.l.length || tr(a.ad, b.ad))
}

/** Birden çok ağda ya da bütün istasyonlarda geçerli banka kampanyalarının ortak satırı mı. */
export const ortakSatir = (g: Grup) => g.ad === ALL
