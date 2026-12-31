// Kampanya ve fiyat motoru: harita, kampanyalar, profil ve rota sayfalarının ortak hesapları.
import type { Etiketler } from "../istasyon"
import { veriBaglami, type Baglam } from "./baglam"
import { markaBul } from "./eslestirme"
import { priceFor, stationPrice } from "./fiyat"
import {
  agTum,
  agler,
  appNet,
  aracNorm,
  normProfile,
  profileEmpty,
  profilEsitle,
  profilKur,
  uygSecenek,
} from "./profil"
import {
  appPrice,
  appDeal,
  bestDeal,
  cardPrice,
  conditional,
  enrich,
  generalOffers,
  kampUyar,
  listeDisi,
  netDiscount,
  rotaFiyat,
  stationOffers,
} from "./teklif"
import type { Akim, Hesap, KIst, Kamp, KampanyaDosyasi, TarifeDosyasi, UygulamaDosyasi } from "./tipler"
import {
  agEsit,
  agOzet,
  benimUyg,
  desenOk,
  dolasimAglar,
  kullandigim,
  uygBul,
  uygIdleri,
  uygulamalarOf,
} from "./uygulama"

export * from "./kural"
export * from "./tipler"
export { ARACLAR, PKEY, profilOku } from "./profil"
export { fold } from "@/lib/metin"

/** Profil ve kurum seçimleriyle ilgili işlevler. */
const profilApi = (b: Baglam) => ({
  profileEmpty: () => profileEmpty(b),
  agler: () => agler(b),
  agTum: () => agTum(b),
  appNet: (ad: string) => appNet(b, ad),
  uygSecenek: () => uygSecenek(b),
  aracNorm,
  normProfile: (j: unknown) => normProfile(b, j),
  profilEsitle: () => profilEsitle(b),
  bankName: (id: string) => b.bankalar.find(x => x.id === id)?.name ?? id,
  kampUyar: (c: Kamp) => kampUyar(b, c),
})

/** Uygulama ve ağ eşleştirme işlevleri. */
const uygulamaApi = (b: Baglam) => ({
  agEsit: (x?: string, y?: string) => agEsit(b, x, y),
  brandOf: (t: Etiketler) => markaBul(b.desenler, t),
  desenOk,
  uygulamalarOf: (s: KIst) => uygulamalarOf(b, s),
  uygIdleri: (s: KIst) => uygIdleri(b, s),
  uygBul: (id: string) => uygBul(b, id),
  benimUyg: () => benimUyg(b),
  dolasimAglar: () => dolasimAglar(b),
  agOzet: () => agOzet(b),
  kullandigim: () => kullandigim(b),
})

/** Fiyat ve kampanya hesapları. */
const fiyatApi = (b: Baglam) => ({
  tarOf: b.tarifeBul,
  priceFor: (ag: string, mode: Akim | null, st?: KIst) => priceFor(b.tarifeBul, ag, mode, st),
  stationPrice: (s: KIst, mode: Akim | null) => stationPrice(b.tarifeBul, s, mode),
  stationOffers: (s: KIst) => stationOffers(b, s),
  generalOffers: () => generalOffers(b),
  conditional: (c: Kamp) => conditional(b, c),
  netDiscount: (s: Hesap) => netDiscount(b, s),
  bestDeal: (s: Hesap, acik?: ReadonlySet<string>) => bestDeal(b, s, acik),
  appDeal: (s: Hesap, acik: ReadonlySet<string>) => appDeal(b, s, acik),
  cardPrice,
  appPrice: (s: Hesap, c: Kamp, r: number) => appPrice(b, s, c, r),
  listeDisi: (c: Kamp, s: { tz?: string[] | null }) => listeDisi(b, c, s),
  enrich: (s: KIst) => enrich(b, s),
  rotaFiyat: (s: KIst, ms: number) => rotaFiyat(b, s, ms),
})

/** Veri dosyaları ve tarayıcıdaki ham profil kaydından motoru kurar. */
export function motorKur(
  kamp: KampanyaDosyasi | null,
  tar: TarifeDosyasi | null,
  uyg: UygulamaDosyasi | null,
  profilHam: unknown,
) {
  const v = veriBaglami(kamp, tar, uyg)
  const b: Baglam = { ...v, profil: profilKur(v, profilHam) }
  return { ...b, ...profilApi(b), ...uygulamaApi(b), ...fiyatApi(b) }
}
export type Motor = ReturnType<typeof motorKur>
