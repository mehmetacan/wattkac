// Kampanya, tarife, uygulama ve profil verisinin türleri.
import type { Istasyon, SaatliFiyat } from "../istasyon"

type KampTip = "banka" | "ag" | "uygulama"

/** Düzleştirilmiş kampanya: bir bankanın, şarj ağının ya da uygulamanın tek teklifi. */
export type Kamp = {
  /** Kurum kimliği (banka / uygulama id'si ya da ağın id'si). */
  kid: string
  kurum: string
  alt?: string
  tip: KampTip
  /** Geçerli olduğu ağlar; "Tüm şarj istasyonları" (ALL) her yerde demektir. */
  st: string[]
  id?: string
  big?: string
  det?: string
  kosul?: string
  join?: string
  kisa?: string
  bas?: string
  bit?: string
  son?: string
  link?: string
  kontrol?: boolean
  herkese?: boolean
  gunler?: string[]
  ayin_son_gunu?: boolean
  arac?: string[]
  iller?: string[]
  kart?: string
  /** Banka ya da şarj ağı olmayan marka (Vodafone, TokenFlex): "Diğer" sekmesinde bu adla durur. */
  marka?: string
  eklendi?: string
  resmi?: boolean
}

/** kampanyalar.json'daki teklif: kurum alanları düzleştirmede eklenir. */
type Teklif = Omit<Kamp, "kid" | "kurum" | "tip" | "st"> & {
  st?: string[]
}
type Kurum = { id: string; name: string; sub?: string; offers?: Teklif[] }
export type KampanyaDosyasi = {
  bankalar?: Kurum[]
  /** Profilde seçilebilen bütün bankalar; kampanyası olmayanlar da (kaynak: BDDK listeleri). */
  banka_listesi?: { id: string; name: string }[]
  istasyonlar?: { id: string; name: string; own?: Teklif[] }[]
  uygulamalar?: Kurum[]
  /** Bu dönem doğrulanmış kampanyası olmayan bankalar ("Ad (not)"). */
  kampanyasiz_bankalar?: string[]
  /** Son tarama ve son veri değişikliği, YYYY-AA-GG. */
  son_kontrol?: string
  guncelleme?: string
}

/** Bir akım türünün tarifesi: sabit fiyat, aralık ya da saatli fiyat. */
export type AkimTarifesi =
  | number
  | null
  | {
      min?: number
      max?: number
      saatli?: SaatliFiyat[]
      saatli_liste?: string | null
    }
export type Tarife = {
  ac?: AkimTarifesi
  dc?: AkimTarifesi
  adlar?: string[]
  uyg_dahil?: string
  kaynak?: string
  kontrol?: string
  gecerlilik?: string
  not?: string
}
export type TarifeDosyasi = { aglar?: Record<string, Tarife> }

type UygulamaAgi = { ag: string; akim?: string; ad_desen?: string }
export type Uygulama = {
  id: string
  ad: string
  ag?: string
  tur: string
  aglar?: UygulamaAgi[]
  ortuk?: boolean
  play?: string
  app_store?: string
}
export type UygulamaDosyasi = { uygulamalar?: Uygulama[] }

export type ProfilArac = {
  id: string
  marka: string
  model: string
  surum: string
  kwh: number
  wh: number | null
  ac: number | null
  dc: number | null
  k: string
  dk?: number
  dka?: string
  ad?: string
  tk?: number
  brut?: boolean
}
export type Profil = {
  banka: string[]
  ag: string[]
  uyg: string[]
  arac: string
  il: string
  araclar: ProfilArac[]
  agx: string[]
}

export type Akim = "ac" | "dc"

/** Fiyat hesabının kullandığı istasyon alanları. */
export type KIst = Pick<
  Istasyon,
  | "brand"
  | "name"
  | "addr"
  | "hasAc"
  | "hasDc"
  | "pr"
  | "sk"
  | "tz"
  | "ts"
  | "camp"
  | "viaShell"
  | "gunDisi"
  | "shellTrugo"
>

export type Fiyat = {
  v: number
  max: number
  min?: number
  kind: Akim
  own?: boolean
  range?: boolean
  tou?: SaatliFiyat[]
  touNow?: SaatliFiyat
}
export type Hesap = KIst & {
  mode: Akim | null
  price: Fiyat | null
  net?: Indirim | null
}
export type Indirim = { v: number; r: number; c: Kamp; ek?: boolean }

/** İstasyonda şarj başlatılabilen uygulama. */
export type IstasyonUygulamasi = {
  app: Uygulama
  tip: "kendi" | "coklu" | "ortak"
  akim: Akim | null
  ok: boolean
}
