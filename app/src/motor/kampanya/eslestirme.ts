// İstasyon kaydındaki marka / işletmeci / ad metninden şarj ağının bulunması.
import { fold, reEsc } from "@/lib/metin"
import type { Etiketler } from "../istasyon"
import { ALL } from "./kural"
import type { Kamp } from "./tipler"

// Kalıplar sadeleştirilmiş (fold) metne uygulanır; "\b" içeren kalıp düzenli ifadedir, diğerleri düz metin.
const ALIAS: Record<string, string[]> = {
  Eşarj: ["esarj", "enerjisa"],
  "ASTOR Şarj": ["astor"],
  "Shell Recharge": ["shell"],
  "WAT Mobilite": ["wat mobilite", "watmobilite", "\\bwat\\b"],
  "Petrol Ofisi e-POWER": ["petrol ofisi", "\\be-power\\b"],
  "EPSIS Emobility": ["\\bepsis\\b"],
  "As Plus Şarj": ["\\bas ?plus\\b"],
  "i-Şarj": ["\\bi-sarj\\b", "\\bispirli sarj\\b"],
  KES: ["^kes\\b( \\||$)", "\\bklr enerji\\b"],
  "Royal Şarj": ["^royal\\b( \\||$)", "\\broyal sarj\\b", "\\bfederal elektrik\\b"],
  Econ: ["\\benergy charging operator network\\b", "^econ\\b( \\||$)"],
  Spectrum: ["\\bspectrum girisimcilik\\b"],
  "RHG Enertürk": ["\\brhg enerturk\\b", "\\benerturk rhg\\b"],
  "Doğuş Dijital Enerji": ["\\bdogus dijital\\b", "\\bdgdogusgida\\b"],
  Swapp: ["\\bswapp\\b"],
  ŞarjPlus: ["\\bsarj ?plus\\b"],
  "Tam Şarj": ["\\btam ?sarj\\b"],
  "TR Charge": ["\\btr charge\\b"],
  "Meis Charge": ["\\bmeis charge\\b"],
  "Mithra Pod": ["\\bmithra pod\\b"],
  Promaster: ["\\bpromaster\\b"],
  MyPower: ["\\bmypower\\b"],
  EvSolt: ["\\bevsolt\\b"],
  Tripy: ["\\btripy\\b"],
  Checkpoint: ["\\bcheckpoint\\b"],
}
// Kampanyası olmasa da tanınan ağlar.
const KNOWN_EXTRA: Record<string, string[]> = {
  ZES: ["\\bzes\\b"],
  Ovolt: ["\\bovolt\\b", "sharz"],
  Tesla: ["tesla"],
  Beefull: ["beefull"],
  "Aksa Şarj": ["\\baksa\\b"],
  Enyakıt: ["enyakit", "en yakit"],
  "Petrol Ofisi": ["petrol ofisi"],
  Opet: ["\\bopet\\b"],
  BP: ["\\bbp\\b"],
  Aytemiz: ["aytemiz"],
  "Power Şarj": ["powersarj", "power sarj"],
  Zeplin: ["zeplin"],
  Otojet: ["otojet"],
  Oncharge: ["oncharge"],
  "D-Charge": ["d-charge", "d charge"],
  "5 Şarj": ["\\b5 sarj"],
  otoWATT: ["otowatt"],
  Efish: ["efish"],
  EPSIS: ["epsis"],
  "EKA Enerji": ["eka enerji"],
  "Magic Line": ["magic line"],
  "K-Şarj": ["\\bk-sarj\\b", "\\bk sarj\\b", "\\bhunat enerji"],
  "Neva Şarj": ["neva sarj"],
  TOGG: ["\\btogg\\b"],
  "CV Charging": ["charging vehicles", "\\bcv charging\\b", "\\bcw enerji"],
  "Acropol Şarj": ["\\bacropol\\b", "\\bgreenleaf yenilenebilir"],
  Lumicle: ["\\blumicle\\b", "\\blumhouse enerji"],
  Ecojet: ["\\becojet\\b", "\\bekojet\\b", "\\byeni surdurulebilir enerji"],
  Şarjon: ["\\bsarjon\\b"],
  Solinved: ["\\bsolinved\\b"],
  "MKS Şarj": ["\\bmks-sarj\\b", "\\bmks sarj\\b", "\\bmaksem elektro"],
  "AOS Technology": ["\\baostechnology\\b", "\\baos technology\\b"],
  VoltUp: ["\\bvolt ?up\\b"],
  "RST Charge Point": ["\\brst\\b ?(charge|sarj|teknoloji)"],
  "BIG Station": ["\\bbig ?station\\b", "\\bwindmark\\b", "\\bbsx enerji"],
}

type Desen = [string, RegExp]
const desen = (ad: string): Desen => {
  const kaliplar = ALIAS[ad] || KNOWN_EXTRA[ad] || [fold(ad)]
  return [ad, new RegExp(kaliplar.map(p => (p.includes("\\b") ? p : reEsc(p))).join("|"))]
}

/**
 * Ağ desenleri, öncelik sırasıyla: kampanyası olan ağlar, kampanyalarda adı geçen diğer ağlar, kampanyası olmayan bilinen ağlar.
 * Sıra önemlidir: bir metne ilk uyan desen kazanır.
 */
export function agDesenleri(kampanyaAglari: string[], kampanyalar: Kamp[]): Desen[] {
  const adlar = [...kampanyaAglari]
  for (const c of kampanyalar)
    for (const s of c.st)
      if (s !== ALL && !kampanyaAglari.includes(s) && !/uygulama/i.test(s) && !adlar.includes(s)) adlar.push(s)
  for (const n of Object.keys(KNOWN_EXTRA)) if (!adlar.includes(n)) adlar.push(n)
  return adlar.map(desen)
}

const BULUNAN = new WeakMap<Desen[], Map<string, string | null>>()
/** Metinde geçen ilk bilinen ağ; aynı marka metni binlerce istasyonda tekrarlandığından desen listesi başına saklanır. */
function agBul(desenler: Desen[], ham: string) {
  let onbellek = BULUNAN.get(desenler)
  if (!onbellek) BULUNAN.set(desenler, (onbellek = new Map()))
  let ad = onbellek.get(ham)
  if (ad === undefined) {
    const metin = fold(ham)
    ad = desenler.find(([, re]) => re.test(metin))?.[0] ?? null
    onbellek.set(ham, ad)
  }
  return ad
}

/** Önce marka / işletmeci / ağ alanları, onlarda bilinen ağ yoksa istasyon adı aranır. */
export function markaBul(desenler: Desen[], t: Etiketler) {
  for (const parcalar of [[t.brand, t.operator, t.network], [t.name]]) {
    const ham = parcalar.filter(Boolean).join(" | ")
    const ad = ham ? agBul(desenler, ham) : null
    if (ad) return { name: ad, known: true }
  }
  return {
    name: (t.brand || t.operator || t.network || "").trim().slice(0, 28),
    known: false,
  }
}
